export const fail = (message, status = 400) => { throw Object.assign(new Error(message), { status }); };

export async function github(token, path, method = 'GET', body) {
  const response = await fetch('https://api.github.com' + path, {
    // Workers compatibility date 2025-05-01 supports manual redirects. Reject them below.
    method, redirect: 'manual', signal: AbortSignal.timeout(25000),
    headers: { Authorization: 'Bearer ' + token, 'User-Agent': 'mini-stage-publisher',
      Accept: 'application/vnd.github+json', 'Content-Type': 'application/json' },
    body: body && JSON.stringify(body),
  });
  if (response.status === 401) fail('请重新连接 GitHub', 401);
  if (response.status === 404) fail('找不到这个合集，请检查 GitHub 账号或链接。', 404);
  if (!response.ok) fail('GitHub 请求失败（' + response.status + '），请稍后再试。', 502);
  return response.json();
}
const validName = name => typeof name === 'string' && /^[^/\\\x00-\x1f]+\.json$/i.test(name);
function isStage(value) {
  return value?._miniStage === true && Array.isArray(value.prompts) && value.prompts.length > 0 &&
    value.prompts.every(p => typeof p?.id === 'string' && p.id && typeof p.title === 'string' && typeof p.content === 'string');
}
function info(gist, file, account) {
  if (gist.owner?.id !== account.id) fail('请连接发布这个合集的 GitHub 账号。', 403);
  const item = gist.files?.[file];
  const revision = gist.history?.[0]?.version;
  if (!revision || !item || item.truncated || !item.content) fail('不能读取完整的订阅文件，请检查文件名与大小。');
  let payload;
  try { payload = JSON.parse(item.content); } catch {}
  if (!isStage(payload)) fail('仅支持关联小剧场导出的非空 JSON 合集。');
  return { id: gist.id, owner: account.login, ownerId: account.id, revision, file,
    public: gist.public, title: gist.description || file, updated: gist.updated_at, payload };
}
export async function action(session, input) {
  const { token, account } = session;
  const { op, id, file, name, payload, revision, ownerId } = input;
  if (op === 'account') return account;
  if (op === 'list') {
    const page = Number(input.page);
    if (!Number.isSafeInteger(page) || page < 1) fail('页码无效');
    const list = await github(token, '/gists?per_page=100&page=' + page);
    return { more: list.length === 100, entries: list.filter(g => g.owner?.id === account.id).flatMap(g =>
      Object.keys(g.files).filter(validName).map(file => ({ id: g.id, file, title: g.description || file, public: g.public })) ) };
  }
  if (op !== 'read' && op !== 'save') fail('操作无效');
  const create = op === 'save' && id === undefined;
  const target = create ? 'mini-stage.json' : file;
  if (!create) {
    if (typeof id !== 'string' || !/^[a-f0-9]{5,64}$/i.test(id) || !validName(file)) fail('合集地址无效');
    const current = info(await github(token, '/gists/' + id), file, account);
    if (op === 'read') return current;
    if (current.revision !== revision || current.public !== input.public || ownerId !== account.id)
      fail('云端版本、可见范围或账号已变动。请先在小剧场重新核对云端版本。', 409);
  }
  if (ownerId !== account.id || typeof name !== 'string' || !name.trim() || name.length > 100 || !isStage(payload)) fail('账号或发布内容无效');
  const content = JSON.stringify(payload);
  if (new TextEncoder().encode(content).length > 950000) fail('合集超过 950 KB，请拆分后再发布。');
  const files = { [target]: { content } };
  const gist = create
    ? await github(token, '/gists', 'POST', { public: false, description: name, files })
    : await github(token, '/gists/' + id, 'PATCH', { files });
  const committed = await github(token, '/gists/' + gist.id);
  if (committed.files?.[target]?.content !== content) fail('云端内容与提交不一致，请先检查云端版本。', 409);
  const result = info(committed, target, account);
  delete result.payload;
  return result;
}
