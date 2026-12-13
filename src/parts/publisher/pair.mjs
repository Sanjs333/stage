import { fail } from './gists.mjs';

function site(value) {
  try {
    if (/^https?:\/\//.test(value) && new URL(value).origin === value && value.length <= 512) return value;
  } catch {}
  fail('无法确认酒馆地址，请从小剧场重新连接。', 403);
}

export async function connectPage(req, page) {
  const origin = site(req.headers.get('origin'));
  if (req.headers.get('content-type') !== 'application/x-www-form-urlencoded' || Number(req.headers.get('content-length')) > 80) fail('无效请求');
  const body = await req.text();
  if (!/^pair=[a-f0-9]{64}$/.test(body)) fail('无效请求');
  // Only browser-supplied Origin is used for display and matching remembered grants.
  const attributes = ' data-pair="' + body.slice(5) + '" data-site="' + encodeURIComponent(origin) + '"';
  return page.replace('<html ', '<html' + attributes + ' ');
}

export function pairSocket(req, env, origin) {
  const protocol = req.headers.get('sec-websocket-protocol') || '';
  const match = /^(stage|popup)-([a-f0-9]{64})(?:-([a-zA-Z0-9%.~-]{1,1536}))?$/.exec(protocol);
  if (req.method !== 'GET' || req.headers.get('upgrade')?.toLowerCase() !== 'websocket' || !match) fail('无效连接', 403);
  const [, role, nonce, encoded] = match;
  const from = site(req.headers.get('origin'));
  if (role === 'popup' ? from !== origin || !encoded : encoded || from === origin) fail('无效来源', 403);
  let source = from;
  if (encoded) {
    try { source = decodeURIComponent(encoded); } catch { fail('无效来源', 403); }
    site(source);
  }
  const id = env.PAIRS.idFromName(JSON.stringify([source, nonce]));
  // Never forward OAuth cookies or the original request headers into the relay.
  return env.PAIRS.get(id).fetch(origin + '/' + role, {headers:{Upgrade:'websocket', 'Sec-WebSocket-Protocol':protocol}});
}

// One short-lived, two-party relay. Hibernation retains sockets, not message bodies.
export class PublishPair {
  constructor(ctx) { this.ctx = ctx; }
  fetch(req) {
    const role = new URL(req.url).pathname.slice(1);
    const peers = this.ctx.getWebSockets();
    if (peers.length >= 2 || this.ctx.getWebSockets(role).length) return new Response(null, {status:409});
    const [client, server] = Object.values(new WebSocketPair());
    this.ctx.acceptWebSocket(server, [role]);
    this.ctx.storage.setAlarm(Date.now() + (peers.length ? 610000 : 30000));
    if (peers.length) this.ctx.getWebSockets('stage')[0].send('{"type":"ready"}');
    return new Response(null, {status:101, webSocket:client, headers:{'Sec-WebSocket-Protocol':req.headers.get('sec-websocket-protocol')}});
  }
  webSocketMessage(ws, message) {
    const peer = this.ctx.getWebSockets().find(other => other !== ws);
    if (!peer || typeof message !== 'string' || message.length > 1100000 || new TextEncoder().encode(message).length > 1100000) return this.close();
    const sent = ws.deserializeAttachment() || 0;
    if (sent >= 2) return this.close();
    ws.serializeAttachment(sent + 1);
    peer.send(message);
  }
  close() {
    for (const ws of this.ctx.getWebSockets()) ws.close(1000, 'done');
    return this.ctx.storage.deleteAlarm();
  }
  webSocketError() { return this.close(); }
  webSocketClose() { return this.close(); }
  alarm() { return this.close(); }
}
