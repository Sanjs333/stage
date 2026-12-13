import { action, github, fail } from './gists.mjs';
import { connectPage, pairSocket } from './pair.mjs';

const utf8 = new TextEncoder();
const b64 = bytes => btoa(String.fromCharCode(...bytes)).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '');
const random = () => b64(crypto.getRandomValues(new Uint8Array(32)));
const cookie = (name, value, ttl) => '__Host-' + name + '=' + value + '; Secure; HttpOnly; Path=/; SameSite=Lax; Max-Age=' + ttl;
async function cipher(env, name, iv) {
  const digest = await crypto.subtle.digest('SHA-256', utf8.encode(env.COOKIE_SECRET));
  const key = await crypto.subtle.importKey('raw', digest, 'AES-GCM', false, ['encrypt', 'decrypt']);
  return [{ name: 'AES-GCM', iv, additionalData: utf8.encode(name) }, key];
}
async function seal(env, name, fields, ttl) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const msg = utf8.encode(JSON.stringify({ ...fields, exp: Date.now() + ttl * 1000 }));
  const bytes = await crypto.subtle.encrypt(...await cipher(env, name, iv), msg);
  return cookie(name, b64(new Uint8Array([...iv, ...new Uint8Array(bytes)])), ttl);
}
async function read(req, env, name) {
  const prefix = '__Host-' + name + '=';
  const encoded = req.headers.get('cookie')?.split(/;\s*/).find(v => v.startsWith(prefix))?.slice(prefix.length);
  if (!encoded) return;
  try {
    const padded = encoded.replaceAll('-', '+').replaceAll('_', '/').padEnd(Math.ceil(encoded.length / 4) * 4, '=');
    const raw = Uint8Array.from(atob(padded), x => x.charCodeAt(0));
    const bytes = await crypto.subtle.decrypt(...await cipher(env, name, raw.slice(0, 12)), raw.slice(12));
    const payload = JSON.parse(new TextDecoder().decode(bytes));
    if (payload.exp > Date.now()) return payload;
  } catch { /* Expired or rotated cookie. */ }
}

// Only fixed, public error categories may leave the callback. Never echo provider text or codes.
const authErrors = new Map([
  ['access_denied','denied'], ['incorrect_client_credentials','app'], ['redirect_uri_mismatch','redirect'],
  ['bad_verification_code','code'], ['unverified_user_email','email'], ['application_suspended','suspended'],
]);
export async function handle(req, env, html) {
  const { origin, pathname, searchParams } = new URL(req.url);
  const headers = new Headers({ 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer',
    'X-Frame-Options': 'DENY', 'X-Content-Type-Options': 'nosniff',
    'Content-Security-Policy': "default-src 'none'; script-src 'self'; style-src 'unsafe-inline'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'" });
  const redirect = location => { headers.set('Location', location); return new Response(null, { status: 303, headers }); };
  const json = (body, status = 200) => Response.json(body, { status, headers });
  const failed = reason => redirect('/?error=' + reason);
  let step = 'flow';
  try {
    if (pathname === '/connect' && req.method === 'POST') {
      headers.set('Content-Type', 'text/html; charset=utf-8');
      headers.set('Cross-Origin-Opener-Policy', 'same-origin');
      headers.set('Content-Security-Policy', headers.get('Content-Security-Policy').replace("connect-src 'self'", "connect-src 'self' " + origin.replace(/^http/, 'ws')));
      return new Response(await connectPage(req, html.page), {headers});
    }
    if (pathname === '/pair') return await pairSocket(req, env, origin);
    if (req.method === 'GET' && (pathname === '/' || pathname === '/popup.js')) {
      const script = pathname === '/popup.js';
      headers.set('Content-Type', (script ? 'text/javascript' : 'text/html') + '; charset=utf-8');
      return new Response(script ? html.script : html.page, { headers });
    }
    if (!env.CLIENT_ID || !env.CLIENT_SECRET || !(env.COOKIE_SECRET?.length >= 32)) fail('发布服务尚未完成配置。', 503);
    const redirect_uri = origin + '/callback';
    if (req.method === 'GET' && pathname === '/login') {
      const state = random(), verifier = random();
      const challenge = b64(new Uint8Array(await crypto.subtle.digest('SHA-256', utf8.encode(verifier))));
      headers.append('Set-Cookie', await seal(env, 'flow', { state, verifier }, 600));
      return redirect('https://github.com/login/oauth/authorize?' + new URLSearchParams({
        client_id: env.CLIENT_ID.trim(), redirect_uri, scope: 'gist', state, code_challenge: challenge, code_challenge_method: 'S256',
      }));
    }
    if (req.method === 'GET' && pathname === '/callback') {
      const flow = await read(req, env, 'flow');
      if (!flow) return failed('flow');
      if (flow.state !== searchParams.get('state')) return failed('state');
      headers.append('Set-Cookie', cookie('flow', '', 0));
      if (searchParams.has('error')) return failed(authErrors.get(searchParams.get('error')) || 'authorize');
      if (!searchParams.get('code')) return failed('code');
      step = 'exchange';
      const res = await fetch('https://github.com/login/oauth/access_token', {
        method: 'POST', redirect: 'manual', signal: AbortSignal.timeout(25000),
        headers: { Accept: 'application/json', 'User-Agent':'mini-stage-publisher', 'Content-Type':'application/x-www-form-urlencoded' },
        body: new URLSearchParams({ client_id: env.CLIENT_ID.trim(), client_secret: env.CLIENT_SECRET.trim(), redirect_uri,
          code: searchParams.get('code'), code_verifier: flow.verifier }).toString(),
      });
      if (res.status >= 300 && res.status < 400) return failed('exchange');
      const auth = await res.json();
      if (!res.ok || !auth.access_token) return failed(authErrors.get(auth.error) || 'exchange');
      if (!auth.scope?.split(/[, ]+/).includes('gist')) return failed('scope');
      step = 'profile';
      const { id, login } = await github(auth.access_token, '/user');
      if (!id || !login) return failed('profile');
      step = 'session';
      headers.append('Set-Cookie', await seal(env, 'session', { token: auth.access_token, account: { id, login } }, Math.min(auth.expires_in || 604800, 604800)));
      return redirect('/?connected');
    }
    if (req.method !== 'POST' || pathname !== '/api' || req.headers.get('origin') !== origin || req.headers.get('content-type') !== 'application/json') fail('无效请求', 403);
    const input = await req.json();
    if (input.op === 'logout') {
      headers.append('Set-Cookie', cookie('session', '', 0));
      return json({ ok: true });
    }
    const session = await read(req, env, 'session');
    // A pre-login poll can arrive after the OAuth callback sets a new cookie.
    // Only an authenticated GitHub rejection should invalidate that session.
    if (!session) return json({error:'请连接 GitHub'}, 401);
    return json(await action(session, input));
  } catch (err) {
    if (pathname === '/api' && err.status === 401) headers.append('Set-Cookie', cookie('session', '', 0));
    if (pathname === '/callback') return failed(step);
    return json({ error: err.status ? err.message : '无法确认请求结果，请检查网络和云端记录。' }, err.status || 502);
  }
}
