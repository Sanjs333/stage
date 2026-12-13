// Operator-configured origin only. Never accept a publishing endpoint from imported data.
const STAGE_PUBLISH_ORIGIN = "https://mini-stage-publisher.sanjkkx.workers.dev";
let publisherBusy = false;
let publisherAccount = '';
// Remember only the display name. A saved name cannot confirm a browser login.
function publisherRememberLogin(login) {
  publisherAccount = login;
  if (data.settings.publisherLastLogin === login) return;
  data.settings.publisherLastLogin = login;
  saveData();
}
const publisherSaveSequences = new WeakMap();
function publisherNeedsSave(item) {
  return (publisherSaveSequences.get(item) || 0) > _stageSaved;
}
function getPublishedCollections() {
  if (!Array.isArray(data.settings.publishedCollections)) data.settings.publishedCollections = [];
  return data.settings.publishedCollections;
}
const publisherOptionDefaults = {
  includeGroups:true, includeTags:true, prefixes:true, includeCharacter:false, includeCharGroups:false,
};
function publisherOptions(saved = data.settings.publisherOptions) {
  const options = {...publisherOptionDefaults};
  for (const key of Object.keys(options)) {
    if (typeof saved?.[key] === 'boolean') options[key] = saved[key];
  }
  return options;
}
function publisherDraft(options = data.settings.publisherOptions) {
  return { key: uid(), name: '', groups: [], ids: [], auto: true, ...publisherOptions(options), log: [] };
}
function rememberPublisherOptions(changes) {
  const options = publisherOptions();
  if (!Object.keys(options).some(key => typeof changes[key] === 'boolean' && changes[key] !== options[key])) return;
  data.settings.publisherOptions = publisherOptions({...options, ...changes});
  saveData();
}
function publisherSelection(draft) {
  const groups = new Set(draft.auto ? draft.groups : []), ids = new Set(draft.ids);
  return data.prompts.filter(p => p.groupId !== '_builtin_guide_group' && (ids.has(p.id) || groups.has(p.groupId)));
}
function publisherPayload(draft) {
  const characters = draft.includeCharacter === true;
  const base = buildExportPayload(publisherSelection(draft), draft.includeGroups, draft.includeTags, false,
    characters, characters && draft.includeCharGroups === true);
  // Export also supports full local backups. Publish only the fields needed by subscribers.
  base.prompts = base.prompts.map(p => ({
    id: p.id, sourceId: p.sourceId || p.id, title: p.title, content: p.content, author: p.author || '',
    series: p.series || '', description: p.description || '', tags: draft.includeTags ? p.tags || [] : [],
    groupId: draft.includeGroups ? p.groupId || null : null,
    subGroupId: draft.includeGroups ? p.subGroupId || null : null,
    ...(characters && p.character ? {character:p.character, character_name:p.character_name} : {}),
  }));
  base.tags = base.tags.map(({id, name, color}) => ({id, name, color}));
  base.groups = base.groups.map(g => {
    const used = new Set(base.prompts.filter(p => p.groupId === g.id).map(p => p.subGroupId));
    const subGroups = (g.subGroups || []).filter(s => used.has(s.id)).map(({id, name, color}) => ({id, name, color}));
    const group = { id: g.id, name: g.name, color: g.color, subGroups, subGroupEnabled: !!subGroups.length };
    if (draft.prefixes) {
      group.stagePrefix = g.stagePrefix || '';
      group.multiStagePrefix = g.multiStagePrefix || '';
    }
    return group;
  });
  // Export also supports backups. Exclude notes, icons, unused prefixes and local ownership flags.
  base.charGroups = base.charGroups.map(({id, name, color, charKeys, charDisplayOrder}) =>
    ({id, name, color, charKeys, charDisplayOrder}));
  for (const [key, greeting] of Object.entries(base.charBirthdayMessages)) {
    const versions = Object.entries(greeting.versions).filter(([,v]) => v?.message?.trim());
    base.charBirthdayMessages[key] = {versions:Object.fromEntries(versions.map(([year,v]) => [year, {
      year, message:v.message, authorName:v.authorName || '', contentType:v.contentType === 'html' ? 'html' : 'text',
      updatedAt:v.updatedAt || 0,
    }]))};
  }
  base.collectionName = draft.name;
  return base;
}
function publisherCharacterInfo(payload) {
  const {prompts, charGroups, charBirthdays, charBirthdayMessages} = payload;
  const bound = prompts.filter(p=>p.character);
  const groups = Array.isArray(charGroups) ? charGroups : [];
  const dates = Object.keys(charBirthdays || {});
  const greetings = Object.entries(charBirthdayMessages || {}).flatMap(([key,m]) =>
    Object.keys(m?.versions || (m?.message ? {default:m} : {})).map(year=>[key,year]));
  // Detect missing characters and individual years without storing the birthday content.
  const ids = [
    ...bound.map(p=>['binding',p.sourceId || p.id,p.character]),
    ...groups.flatMap(g=>Array.isArray(g?.charKeys) ? g.charKeys.map(k=>['ip',g.id || g.name,k]) : []),
    ...dates.map(k=>['date',k]), ...greetings.map(([k,y])=>['message',k,y]),
  ].map(entry=>fastDualHash(JSON.stringify(entry)));
  const summary = [new Set(bound.map(p=>p.character)).size + ' 个角色',dates.length + ' 个生日',
    greetings.length + ' 份祝福',groups.length + ' 个 IP 分组'].join(' · ');
  const hash = ids.length ? fastDualHash(JSON.stringify([bound.map(p=>[p.sourceId || p.id,p.character,p.character_name]),
    groups,charBirthdays,charBirthdayMessages])) : '';
  return {ids, summary, hash};
}
function publisherCharacterRemoval(before, after) {
  const keep = new Set(after.characters.ids);
  return before?.characters?.ids.some(id=>!keep.has(id)) || false;
}
function publisherSnapshot(payload) {
  const {prompts, exportedAt, collectionName, ...metadata} = payload;
  const characters = publisherCharacterInfo(payload);
  if (characters.hash) Object.assign(metadata, {charGroups:[], charBirthdays:{}, charBirthdayMessages:{}});
  return {
    items: prompts.map(p => ({ id: p.sourceId || p.id, title: p.title, hash: fastDualHash(JSON.stringify({...p, id: p.sourceId || p.id})) })),
    meta: fastDualHash(JSON.stringify(metadata)), name: collectionName, characters,
  };
}
function publisherChanges(before, after) {
  const old = new Map((before?.items || []).map(p => [p.id, p]));
  const changes = [];
  for (const item of after.items) {
    const last = old.get(item.id);
    if (!last || last.hash !== item.hash) changes.push([last ? '修改' : '新增', item.title]);
    old.delete(item.id);
  }
  for (const item of old.values()) changes.push(['移除', item.title]);
  if ((before?.characters?.hash || '') !== after.characters.hash) {
    changes.push([before?.characters?.hash ? '修改' : '新增', '角色与生日信息 · ' + after.characters.summary]);
  }
  if (before && before.meta !== after.meta) changes.push(['修改', '分组、标签或附加信息']);
  if (before && before.name !== after.name) changes.push(['修改', '合集名称']);
  return changes;
}
function publisherLink(remote) {
  return 'https://gist.githubusercontent.com/' + encodeURIComponent(remote.owner) + '/' + encodeURIComponent(remote.id) + '/raw/' + encodeURIComponent(remote.file);
}
function publisherWindow(request, onReady) {
  if (!STAGE_PUBLISH_ORIGIN) throw Error('发布服务尚未启用，仍可在本地编辑合集并保存草稿。');
  // SillyTavern's COOP severs window.opener and reports popup.closed on navigation.
  // Submit from a fresh same-origin document so the browser supplies the tavern Origin.
  const popup = window.open('about:blank', '_blank', 'popup,width=480,height=580');
  if (!popup) throw Error('请允许酒馆打开发布窗口，然后重试。');
  const nonce = Array.from(crypto.getRandomValues(new Uint8Array(32)), b => b.toString(16).padStart(2,'0')).join('');
  let socket;
  try {
    const doc = popup.document;
    const policy = doc.createElement('meta');
    policy.name = 'referrer'; policy.content = 'origin'; doc.head.append(policy);
    doc.body.textContent = '正在连接小剧场发布服务…';
    const form = doc.createElement('form'), input = doc.createElement('input');
    form.method = 'post'; form.action = STAGE_PUBLISH_ORIGIN + '/connect';
    input.type = 'hidden'; input.name = 'pair'; input.value = nonce;
    form.append(input); doc.body.append(form);
    socket = new WebSocket(STAGE_PUBLISH_ORIGIN.replace(/^http/, 'ws') + '/pair', 'stage-' + nonce);
    form.submit();
  } catch {
    socket?.close(); popup.close();
    throw Error('无法打开发布服务，请检查浏览器的弹窗和网络设置。');
  }
  return new Promise((resolve, reject) => {
    let sent = false, uploaded = false;
    let timer = setTimeout(() => end(null, '未能连接发布窗口，请检查网络后重试。'), 30000);
    const leave = () => socket.close();
    window.addEventListener('pagehide', leave);
    function end(value, error) {
      clearTimeout(timer);
      window.removeEventListener('pagehide', leave);
      socket.onclose = socket.onmessage = null;
      socket.close();
      error ? reject(Error(error)) : resolve(value);
    }
    socket.onclose = () => end(null, uploaded ? '发布连接中断，请先核对云端记录。' : '发布窗口已关闭或连接中断，请重新连接。');
    socket.onmessage = e => {
      try {
        const msg = JSON.parse(e.data);
        if (!sent && msg.type === 'ready') {
          sent = true;
          clearTimeout(timer);
          timer = setTimeout(() => end(null, '发布操作超时，请重新连接。若已提交，请先核对云端记录。'), 600000);
          const {payload, ...summary} = request;
          socket.send(JSON.stringify({type:'request', request:summary, count:payload?.prompts.length}));
          onReady?.();
        } else if (sent && msg.type === 'upload' && request.op === 'save' && !uploaded) {
          uploaded = true;
          socket.send(JSON.stringify({type:'payload', payload:request.payload}));
        } else if (sent && msg.type === 'result') end(msg.data, msg.error);
        else throw Error();
      } catch { end(null, '发布窗口返回异常，请重新连接。'); }
    };
  });
}
async function publisherRun(button, task) {
  if (publisherBusy) return toast('info', '请先完成当前发布操作');
  const label = button.innerHTML;
  publisherBusy = true;
  button.disabled = true;
  button.textContent = button.dataset.setAct === 'account' ? '正在连接发布窗口…' : '处理中…';
  try { await task(() => { button.textContent = '请在发布窗口完成连接…'; }); }
  catch (e) { if (e.message !== '已取消') toast('warning', e.message, 8000); }
  finally { publisherBusy = false; button.disabled = false; button.innerHTML = label; }
}
async function publisherStore(item, {association = false} = {}) {
  const writable = () => !!_stageRevision && !_stageWriteConflict && !_stageResetting && !_stageResetAttempt && !_stageResetDone;
  if (association && !writable()) {
    throw Error('酒馆当前无法保存关联，请先处理存档问题。');
  }
  const items = getPublishedCollections();
  const index = items.findIndex(p => p.key === item.key);
  if (index >= 0) items[index] = item;
  else items.unshift(item);
  saveData();
  // A previous autosave can finish without including this edit.
  const sequence = _stageDirty;
  publisherSaveSequences.set(item, sequence);
  while (_stageSaved < sequence && writable()) {
    if (await flushSave()) continue;
    if (!association || !writable() || !await msConfirm('关联暂未写入酒馆，刷新后可能丢失。重试只保存到酒馆，不会推送到 GitHub。',
      {title:'关联尚未保存', okText:'重试保存', cancelText:'稍后再试'})) break;
  }
  if (!_stageRevision || _stageResetDone || _stageSaved < sequence) {
    if (association) throw Error('关联尚未保存，请先不要刷新页面。');
    toast('warning', '发布记录尚未写入酒馆，请不要关闭页面。可从「关联已有发布」恢复。', 9000);
  }
}
async function publisherCopy(remote) {
  const url = publisherLink(remote);
  try { await copyToClipboard(url); toast('success', '已复制订阅链接'); }
  catch { await msPrompt('请手动复制订阅链接', {defaultValue:url, title:'订阅链接'}); }
}
function publisherAdopt(item, cloud) {
  const {payload, ...remote} = cloud;
  return { ...item, remote, snapshot: publisherSnapshot(payload) };
}
async function publisherAssociate(view, existing) {
  const cloud = await publisherWindow(existing ? {op:'read', id:existing.remote.id, file:existing.remote.file} : {op:'choose'});
  if (currentView() !== view) return;
  const linked = getPublishedCollections().find(p => p.remote?.id === cloud.id && p.remote.file === cloud.file);
  if (!existing && linked) {
    publisherRememberLogin(cloud.owner);
    if (publisherNeedsSave(linked)) await publisherStore(linked, {association:true});
    if (currentView() === view) navigateTo({name:'publisher-detail', key:linked.key});
    return;
  }
  let item = existing;
  if (!item) {
    const ids = new Set(cloud.payload.prompts.map(p => p.sourceId || p.id));
    // Linking skips the options form. Do not expand an existing publication's scope from local preferences.
    item = {...publisherDraft({prefixes:false}), name:String(cloud.payload.collectionName || cloud.title).slice(0,100), auto:false,
      ids:data.prompts.filter(p => ids.has(p.sourceId || p.id)).map(p => p.id)};
  }
  const next = publisherAdopt(item, cloud);
  const changes = publisherChanges(next.snapshot, publisherSnapshot(publisherPayload(next)));
  if (next.snapshot.characters.hash) changes.unshift(['云端角色数据', next.snapshot.characters.summary + '。关联不会导入这些数据，请核对发布选项。']);
  const ok = await msConfirm('云端有 ' + cloud.payload.prompts.length + ' 条，本地选中 ' + publisherSelection(next).length + ' 条。\n' +
    '确认后将关联保存到酒馆，不修改本地剧场，也不会推送。\n' + changes.slice(0,6).map(c=>c.join(' · ')).join('\n'),
    {title:existing ? '以此云端版本重新比较？' : '关联已有发布', okText:'确认关联'});
  if (!ok || currentView() !== view) return;
  next.review = true;
  publisherRememberLogin(cloud.owner);
  try {
    await publisherStore(next, {association:true});
  } catch (error) {
    if (currentView() === view && publisherNeedsSave(next)) renderView();
    throw error;
  }
  toast('success', existing ? '已保存云端版本记录' : '关联已保存到酒馆，无需推送', 2500);
  if (currentView() === view) existing ? renderView() : navigateTo({name:'publisher-detail', key:item.key});
}
async function publisherSend(view, item, payload) {
  const snapshot = publisherSnapshot(payload);
  if (!snapshot.items.length) throw Error('请至少选择一条剧场');
  if (new Set(snapshot.items.map(p=>p.id)).size !== snapshot.items.length) throw Error('选中内容中有重复来源，请先取消重复条目。');
  if (new TextEncoder().encode(JSON.stringify(payload)).length > 950000) throw Error('合集超过 950 KB，请拆分后再发布。');
  const changes = publisherChanges(item.snapshot, snapshot);
  if (item.remote && !changes.length) return toast('info', '已是最新');
  const removed = changes.filter(c=>c[0]==='移除').length;
  const characters = snapshot.characters;
  const characterRemoval = publisherCharacterRemoval(item.snapshot, snapshot);
  if (item.remote && !item.snapshot?.characters)
    throw Error('旧关联缺少角色记录，请先「核对云端版本」，以免误删生日和祝福。');
  if (characterRemoval) {
    const ok = await msConfirm('本次推送会移除云端已有的角色绑定、IP 分组、生日或部分年份的祝福。\n云端 · ' +
      item.snapshot.characters.summary + '\n本次 · ' + characters.summary + '\n如需保留，请取消并核对发布选项和本地数据。',
      {title:'确认移除云端角色数据？',dangerous:true,okText:'移除并继续'});
    if (!ok || currentView() !== view) return;
  }
  const remote = await publisherWindow({...item.remote, op:'save', name:item.name, payload,
    characterSummary:characters.hash ? characters.summary : '', characterRemoval,
    review: !!item.review || !!removed || characterRemoval || (item.snapshot?.characters?.hash || '') !== characters.hash, removed});
  publisherRememberLogin(remote.owner);
  const next = {...item, remote, snapshot, review:false, log:[{time:Date.now(), count:snapshot.items.length, changes:changes.length}, ...item.log].slice(0,20)};
  await publisherStore(next);
  if (currentView() === view) {
    if (view.name === 'publisher-new') viewStack[viewStack.length - 1] = {name:'publisher-detail', key:item.key};
    renderView();
  }
  if (item.remote) toast('success', '已推送更新，订阅链接保持不变');
  else if (await msConfirm('「' + item.name + '」已发布，读者可用同一链接持续接收更新。',
    {title:'发布成功', okText:'复制订阅链接', cancelText:'完成'})) await publisherCopy(remote);
}
