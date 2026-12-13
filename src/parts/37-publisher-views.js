function publisherConnectionRows(items) {
  const linked = items.filter(item => item.remote && !publisherNeedsSave(item));
  const names = linked.slice(0, 2).map(item => esc(item.name || item.remote.file)).join('、');
  const summary = linked.length > 2 ? names + ' 等 ' + linked.length + ' 个合集' : names;
  const association = linked.length
    ? {title:'已关联 · ' + summary, value:'关联其他合集'}
    : {title:'关联已有发布', desc:'从自己的 GitHub 选择已有合集，保留原链接'};

  // Older records know the owner, but never recorded a browser login. An explicit logout clears the hint.
  const owners = [...new Set(linked.map(item => item.remote.owner).filter(Boolean))];
  const last = data.settings.publisherLastLogin;
  const login = publisherAccount || (last ?? (owners.length === 1 ? owners[0] : ''));
  const account = login
    ? {title:'GitHub · @' + esc(login), value:publisherAccount ? '已连接' : last ? '上次使用' : '合集作者'}
    : {title:'连接 GitHub', desc:'授权发布服务读写全部 Gist，包括未公开的文件'};
  return _msSetRow({act:'associate', icon:'fa-link', ...association}) +
    _msSetRow({act:'account', icon:'fa-user', ...account}) +
    _msSetRow({act:'logout', icon:'fa-right-from-bracket', title:'断开此浏览器的连接'});
}

function renderPublisher(view) {
  const $p = setupPage('我的发布'), items = getPublishedCollections();
  $p.find('#ms-toolbar').html(buildToolbar({back:true, search:false, add:true, addId:'ms-pub-new', addTitle:'新建发布'}));
  const html = items.map(item => {
    const snapshot = publisherSnapshot(publisherPayload(item));
    const n = publisherChanges(item.snapshot, snapshot).length;
    const pending = publisherNeedsSave(item);
    const status = !item.remote ? '草稿' : n ? '<span style="color:var(--ms-accent)">' + n + ' 项待推送</span>' : '已是最新';
    return '<div class="ms-nav-item" data-pub="' + escAttr(item.key) + '">' +
      '<div class="ms-nav-icon" style="background:rgba(var(--ms-accent-rgb),.12);color:var(--ms-accent)"><i class="fa-solid fa-cloud-arrow-up"></i></div>' +
      '<div class="ms-nav-info"><div class="ms-nav-title">' + esc(item.name) + '</div><div class="ms-nav-note">' +
      (pending ? '待保存 · ' : item.remote ? '已关联 · ' : '') + snapshot.items.length + ' 条 · ' + status + (item.remote ? ' · ' + esc(formatDate(Date.parse(item.remote.updated))) : '') +
      '</div></div>' + (item.remote ? '<button type="button" class="ms-tbtn" data-pub-copy title="复制订阅链接" aria-label="复制「' + escAttr(item.name) + '」的订阅链接">复制链接</button>' : '') +
      '<i class="ms-nav-chevron fa-solid fa-angle-right"></i></div>';
  }).join('');
  const cloud = STAGE_PUBLISH_ORIGIN ? publisherConnectionRows(items) :
    _msSetNote('在线发布尚未启用，可先在本地保存草稿。');
  $p.find('#ms-body').html((html || '<div class="ms-empty"><i class="fa-solid fa-cloud-arrow-up"></i>分享你的创作<br>选好剧场，发布后即可用同一链接更新。<br><br><button class="ms-btn primary" id="ms-pub-start">新建合集</button></div>') +
    '<div class="ms-divider"></div>' + cloud);
  $p.find('#ms-footer').hide();
  bindAllEvents();
  $p.find('#ms-pub-new,#ms-pub-start').on('click', () => navigateTo({name:'publisher-new'}));
  $p.find('[data-pub]').on('click', function(e){
    const key = this.dataset.pub;
    if ($(e.target).closest('[data-pub-copy]').length) {
      const item = items.find(p => p.key === key);
      if (item?.remote) return publisherCopy(item.remote);
      return;
    }
    const item = items.find(p => p.key === key);
    if (item?.remote && publisherNeedsSave(item)) return publisherRun(this, async () => {
      await publisherStore(item, {association:true});
      if (currentView() === view) navigateTo({name:'publisher-detail', key});
    });
    navigateTo({name:'publisher-detail', key});
  });
  $p.find('[data-set-act]').on('click', function(){
    const op = this.dataset.setAct;
    publisherRun(this, async onReady => {
      if (op === 'associate') return publisherAssociate(view);
      const user = await publisherWindow({op}, op === 'account' ? onReady : undefined);
      publisherRememberLogin(op === 'account' ? user.login : '');
      if (currentView() === view) renderView();
      toast('success', publisherAccount ? '已连接 @' + esc(publisherAccount) : '已断开此浏览器的连接');
      await flushSave();
    });
  });
}
function publishSelectedGroup(groupId, name, prompts, options) {
  const whole = prompts.length === getPromptsInGroup(groupId).length;
  const known = getPublishedCollections().filter(item => item.auto && item.groups.includes(groupId));
  if (whole && known.length === 1) return navigateTo({name:'publisher-detail', key:known[0].key});
  navigateTo({name:'publisher-new', draft:{...publisherDraft(), ...options, name,
    groups:whole ? [groupId] : [], ids:whole ? [] : prompts.map(p=>p.id)}});
}
function renderPublisherNew(view) {
  view.draft ??= publisherDraft();
  renderExport(view);
}
function publisherFormStart(item) {
  return '<div class="ms-form"><div class="ms-field"><label for="ms-pub-name">合集名称</label>' +
    '<input type="text" maxlength="100" id="ms-pub-name" placeholder="选择分组后自动填写" value="' + escAttr(item.name) + '"></div>' +
    '<div class="ms-section-label">选择发布内容</div>';
}
function publisherFormEnd(item) {
  return '<div class="ms-divider"></div>' + _msSetRow({sw:'ms-pub-auto', on:item.auto, title:'自动收录新增剧场',
    desc:'<span id="ms-pub-scope"></span>'}) +
    '<details' + (item.includeCharacter || item.snapshot?.characters?.hash ? ' open' : '') + '><summary class="ms-section-label">发布选项</summary><div class="ms-export-opts-tight">' +
    chk('ms-pub-groups', item.includeGroups?'checked':'','包含分组及所选文件夹名称、颜色') +
    chk('ms-pub-tags', item.includeTags?'checked':'','包含标签') +
    chk('ms-pub-prefix', item.prefixes?'checked':'','包含分组的单篇与多篇前缀正文') +
    chk('ms-pub-character', item.includeCharacter?'checked':'','包含角色绑定、生日及祝福（含 HTML 海报）') +
    chk('ms-pub-cgroups', item.includeCharGroups?'checked':'','包含 IP 分组（需先勾选角色绑定）') + '</div></details>' +
    '<div class="ms-set-note" id="ms-pub-character-info" aria-live="polite"></div>' +
    '<div class="ms-set-note">仅手动推送。包含所选剧场的正文、简介、署名和系列。历史和使用记录不会上传。持有链接的人都能阅读。</div></div>';
}
function publisherPick(view, selected, gid, whole) {
  const d = view.draft, $p = $('#' + PANEL_ID);
  const groups = new Set(d.groups);
  if (whole && gid !== '_ungrouped') groups.add(gid);
  else groups.delete(gid);
  d.groups = [...groups];
  const list = data.prompts.filter(p => selected.has(p.id));
  d.ids = list.filter(p => !d.auto || !groups.has(p.groupId)).map(p=>p.id);
  if (!view.typed && list.length) {
    const g = getGroup(list[0].groupId);
    if (g && list.every(p=>p.groupId===g.id)) d.name = g.name.slice(0,100);
    $p.find('#ms-pub-name').val(d.name);
  }
  $p.find('#ms-pub-count').text('已选 ' + list.length + ' 条');
  $p.find('#ms-pub-scope').text(!d.auto ? '只保留当前选择，新增剧场需手动勾选。' : groups.size ?
    '跟随分组 · ' + d.groups.map(id=>getGroup(id)?.name || '已删除').join('、') + '。新增剧场需手动推送。' :
    '勾选整个分组后，新增剧场会自动加入合集，仍需手动推送。');
  $p.find('#ms-pub-prefix').prop('disabled', !d.includeGroups);
  $p.find('#ms-pub-cgroups').prop('disabled', !d.includeCharacter);
  const hasCloud = !!d.snapshot?.characters?.hash;
  const $note = $p.find('#ms-pub-character-info').toggle(!!d.includeCharacter || hasCloud);
  if (d.includeCharacter || hasCloud) {
    const characters = publisherCharacterInfo(publisherPayload(d));
    const notes = [];
    if (d.includeCharacter) notes.push(characters.hash ? characters.summary + '。包含通用版及各年份祝福，持有链接的人可提前查看。' : '所选剧场尚未绑定角色。');
    if (publisherCharacterRemoval(d.snapshot, {characters})) notes.push('当前选择会移除部分云端角色或生日数据，推送前请核对。');
    $note.text(notes.join(' '));
  }
}
function bindPublisherForm($p, view, selected) {
  const d = view.draft;
  view.typed ??= !!d.name;
  $p.find('#ms-title').text(view.edit ? '编辑发布' : '新建发布');
  $p.find('#ms-toolbar .ms-form-title').text('选择发布内容');
  const publish = !view.edit && STAGE_PUBLISH_ORIGIN;
  $p.find('#ms-footer').html('<span id="ms-pub-count"></span><div class="ms-form-btns"><button class="ms-btn ' + (publish?'':'primary') + '" id="ms-pub-save">' +
    (view.edit?'保存修改':'保存草稿') + '</button>' + (publish?'<button class="ms-btn primary" id="ms-pub-send">发布合集</button>':'') + '</div>').show();
  $p.find('#ms-pub-name').on('input', function(){ d.name=this.value; view.typed=!!d.name; });
  $p.find('#ms-pub-auto').attr({'role':'switch', 'aria-describedby':'ms-pub-scope'});
  $p.find('#ms-pub-auto,#ms-pub-groups,#ms-pub-tags,#ms-pub-prefix,#ms-pub-character,#ms-pub-cgroups').on('change', () => {
    d.auto = $p.find('#ms-pub-auto').is(':checked');
    d.includeGroups = $p.find('#ms-pub-groups').is(':checked');
    d.includeTags = $p.find('#ms-pub-tags').is(':checked');
    d.includeCharacter = $p.find('#ms-pub-character').is(':checked');
    d.includeCharGroups = d.includeCharacter && $p.find('#ms-pub-cgroups').is(':checked');
    $p.find('#ms-pub-cgroups').prop('checked',d.includeCharGroups);
    d.prefixes = d.includeGroups && $p.find('#ms-pub-prefix').is(':checked');
    $p.find('#ms-pub-prefix').prop('checked',d.prefixes);
    publisherPick(view,selected);
  });
  publisherPick(view,selected);
  $p.find('#ms-pub-save,#ms-pub-send').on('click',function(){
    publisherRun(this, async () => {
      const item = {...d, name:d.name.trim()};
      if (!item.name || !selected.size) throw Error('请填写合集名称并选择剧场');
      if (this.id === 'ms-pub-send') return publisherSend(view,item,publisherPayload(item));
      if (view.edit) item.review = true;
      await publisherStore(item);
      if (currentView() !== view) return;
      if (view.edit) return navigateBack();
      viewStack[viewStack.length-1] = {name:'publisher-detail', key:item.key};
      renderView();
    });
  });
}
function renderPublisherDetail(view) {
  const item = getPublishedCollections().find(p=>p.key===view.key);
  if (!item) return navigateBack();
  const $p = setupPage(item.name), remote = item.remote;
  const payload = publisherPayload(item), snapshot = publisherSnapshot(payload), changes = publisherChanges(item.snapshot,snapshot);
  let html = _msSetHead(remote ? (remote.public?'公开合集':'持链接可读') + ' · @' + esc(remote.owner) : '本地草稿',
    remote ? '上次发布 ' + esc(formatDate(Date.parse(remote.updated))) + ' · ' + item.snapshot.items.length + ' 条' : '保存草稿不会上传内容，发布后即可复制订阅链接。');
  if (publisherCharacterRemoval(item.snapshot, snapshot)) {
    html += _msSetNote('云端 · ' + esc(item.snapshot.characters.summary) + '。本次推送会移除部分角色或生日数据，请核对「发布内容与选项」。');
  }
  if (changes.length) {
    html += _msSetHead(remote ? '待推送变更 · ' + changes.length : '待发布内容 · ' + changes.length);
    html += '<div class="ms-page-list" style="--ms-page-list-limit:180px">' + changes.map(([type,title])=>
      _msSetNote('<span style="color:var(--ms-accent)">' + type + '</span>　' + esc(title))).join('') + '</div>';
    if (changes.some(c=>c[0]==='移除')) html += _msSetNote('移除不会删除读者已导入的副本。');
  }
  html += _msSetRow({act:'edit',title:'发布内容与选项',icon:'fa-list-check',value:payload.prompts.length+' 条',chevron:true,
    desc:item.auto && item.groups.length ? '跟随 ' + esc(item.groups.map(id=>getGroup(id)?.name || '已删除').join('、')) : '手动选择'});
  if (remote && STAGE_PUBLISH_ORIGIN) html += _msSetRow({act:'check',title:'核对云端版本',icon:'fa-arrows-rotate',desc:'在其他设备更新后，重新比较差异'});
  if (item.log.length) html += '<details><summary class="ms-set-row">本地发布记录</summary>' + item.log.map(x=>_msSetNote(esc(formatDate(x.time))+' · '+x.count+' 条 · '+x.changes+' 项变更')).join('') + '</details>';
  html += _msSetRow({act:'remove',danger:true,title:remote?'解除本地关联':'删除草稿',icon:'fa-trash'});
  $p.find('#ms-body').html(html);
  const active = payload.prompts.length && changes.length;
  $p.find('#ms-footer').html((remote?'<button class="ms-btn" id="ms-pub-link">复制订阅链接</button>':'<span>已选 '+payload.prompts.length+' 条</span>') +
    (STAGE_PUBLISH_ORIGIN ? '<button class="ms-btn primary" id="ms-pub-send" ' + (active?'':'disabled')+'>' + (!payload.prompts.length?'请选择内容':!remote?'发布合集':active?'推送更新':'已是最新')+'</button>' : '<span>在线发布尚未启用</span>')).show();
  bindAllEvents();
  $p.find('#ms-pub-send').on('click',function(){ publisherRun(this,()=>publisherSend(view,item,payload)); });
  $p.find('#ms-pub-link').on('click',()=>publisherCopy(remote));
  $p.find('#ms-body [data-set-act]').on('click',async function(){
    if (publisherBusy) return toast('info','请先完成当前操作');
    switch(this.dataset.setAct) {
      case 'edit': return navigateTo({name:'publisher-new',edit:true,draft:JSON.parse(JSON.stringify(item))});
      case 'check': return publisherRun(this,()=>publisherAssociate(view,item));
      case 'remove':
        if (await msConfirm(remote?'只解除本地关联，云端文件和原订阅链接均保留。':'只删除草稿，剧场内容仍会保留。',{title:item.name,dangerous:true,okText:'确定'})) {
          data.settings.publishedCollections = getPublishedCollections().filter(p=>p.key!==item.key);
          saveData(); navigateBack();
        }
    }
  });
}
