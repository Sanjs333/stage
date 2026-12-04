const BATCH_STAGE_PAGE_SIZE = 12;
const BATCH_STAGE_PASTE_LIMIT = 2 * 1024 * 1024;
const BATCH_STAGE_REVIEW_LABELS = {
  "unclosed-marker": "剧场标记未闭合",
  "unexpected-close-marker": "孤立的结束标记",
  "unparsed-fragment": "未归类的原文",
  "missing-title": "未识别到标题",
  "missing-content": "正文为空",
  "heading-only": "正文只有标题",
  "request-failed": "识别请求失败",
  "invalid-response": "识别结果无法读取",
  "cancelled": "识别已停止",
  "line-too-long": "原文单行过长，请手动拆分",
  "chunk-boundary": "可能跨批，请核对条目边界",
  "conflicting-lines": "识别的原文范围重叠",
  "unrecognized": "未识别到条目边界",
};
const BATCH_STAGE_RETRY_REASONS = new Set(["request-failed", "invalid-response", "cancelled"]);

function batchStageReviewMessage(reason) {
  return Object.hasOwn(BATCH_STAGE_REVIEW_LABELS, reason) ? BATCH_STAGE_REVIEW_LABELS[reason] : reason;
}

function newBatchStageSession() {
  return {
    mode: "paste", paste: "", files: [], rows: [], pendingJson: [], pendingText: [], sourceDocuments: [], mappedAuditDocuments: [], dedupEnabled: false, dedupText: [], errors: [],
    nextRowId: 1, newGroupName: "", targetGroupId: "", page: 0, filter: "all",
    pendingCommit: null, busy: false, readProgress: null, aiAction: null, aiRemaining: null,
  };
}

function batchStageExactMatch(items, name) {
  if (!name) return null;
  const key = String(name).trim().toLowerCase();
  const matches = items.filter((item) => String(item.name || "").trim().toLowerCase() === key);
  return matches.length === 1 ? matches[0] : null;
}

function batchStageDupKey(text) {
  return String(text || "").replace(/\r\n?/g, "\n").trim();
}

function batchStageSeriesOptions(groupId) {
  // Only the AI catalog skips generic names; manual choices stay untouched.
  const names = [...new Set(data.prompts.filter((p) => (p.groupId || "") === groupId)
    .map((p) => String(p.series || "").trim()).filter((name) => !batchStageAiIsGenericSeriesName(name)))].sort((a, b) => a.localeCompare(b));
  return names.map((name, index) => ({id: `series-${index + 1}`, name}));
}

function batchStageAiSeriesResolver(session, groupId, {series = [], allowNewSeries = false} = {}) {
  const byId = new Map(series.map(({id, name}) => [id, name]));
  let byName, byBareName;
  const keyOf = (name) => name.normalize("NFKC").toLowerCase();
  return (item) => {
    if (byId.has(item.seriesId)) return byId.get(item.seriesId);
    const name = allowNewSeries ? batchStageAiNewSeriesName(item.newSeries) : "";
    if (!name) return "";
    if (!byName) {
      byName = new Map();
      byBareName = new Map();
      for (const rows of [data.prompts, session.rows]) for (const row of rows) {
        if ((row.groupId || "") !== (groupId || "")) continue;
        const existing = String(row.series || "").trim();
        if (!existing) continue;
        const key = keyOf(existing);
        const bareKey = keyOf(unwrapStageName(existing));
        if (!byName.has(key)) byName.set(key, existing);
        if (!byBareName.has(bareKey)) byBareName.set(bareKey, existing);
      }
    }
    const key = keyOf(name);
    const existing = byName.get(key) || byBareName.get(keyOf(unwrapStageName(name)));
    if (existing) return existing;
    byName.set(key, name);
    return name;
  };
}

function batchStageAiFolderPlacement(groupId, proposal, {folders = [], allowNewFolder = false} = {}) {
  const group = groupId && groupId !== "_new" ? getGroup(groupId) : null;
  if (proposal.folderId && folders.some(({id}) => id === proposal.folderId) && getSubGroup(group?.id, proposal.folderId)) {
    return {folderId: proposal.folderId};
  }
  const name = allowNewFolder && (group || groupId === "_new") ? batchStageAiNewFolderName(proposal.newFolder) : "";
  if (!name) return {};
  const existing = stageFindNamedFolder(group, name);
  return existing ? {folderId: existing.id} : {newFolder: name};
}

function batchStageDraftNewTags(...lists) {
  const names = new Map();
  for (const list of lists) {
    if (!Array.isArray(list)) continue;
    for (const value of list) {
      const name = stageLibraryOrganizeNewTagName(value);
      if (!name) continue;
      const key = stageLibraryOrganizeTagKey(name);
      if (!names.has(key)) names.set(key, name);
    }
  }
  return [...names.values()];
}

function batchStageAddRows(session, rows, source, {fromAi = false, locallyParsed = false, placement = null, aiOptions, auditSource, mappedJson = false, knownBodies, libraryKeys} = {}) {
  const already = knownBodies ?? new Set([...data.prompts, ...session.rows].map((row) => batchStageDupKey(row.content)).filter(Boolean));
  const groupId = placement ? placement.groupId : session.targetGroupId || null;
  const group = getGroup(groupId);
  const folders = isSubGroupEnabled(group) ? getSubGroups(group) : [];
  const definedTags = data.settings.definedTags || [];
  const resolveSeries = fromAi && !placement?.series ? batchStageAiSeriesResolver(session, groupId, aiOptions) : null;
  const added = [];
  const library = session.dedupEnabled ? (libraryKeys ?? batchStageLocalLibraryKeys()) : null;
  for (const item of rows) {
    const title = batchStageCleanTitle(item.title);
    const content = String(item.content || "");
    const key = batchStageDupKey(content);
    const duplicate = !!key && already.has(key);
    if (key) already.add(key);
    const originalTitle = item.originalTitle || title;
    const review = batchStageAuditOnlyHeading({title: originalTitle, content}) ? "heading-only" :
      item.review || (!title.trim() ? "未识别到标题" : !key ? "正文为空" : "");
    const folder = batchStageExactMatch(folders, item.category);
    const tagIds = new Set(placement?.tagIds || []);
    const needsTitle = !title && !!key && (item.needsTitle === true || (locallyParsed && (!item.review || item.review === "missing-title")));
    const useSuggestions = fromAi && (!item.review || needsTitle);
    const suggestedFolder = useSuggestions && !placement?.folderId && !placement?.newFolder && !folder
      ? batchStageAiFolderPlacement(groupId, item, aiOptions) : {};
    const suggestedSeries = useSuggestions && resolveSeries?.(item);
    if (useSuggestions) for (const id of item.tagIds || []) {
      if (definedTags.some((tag) => tag.id === id)) tagIds.add(id);
    }
    const newTags = useSuggestions && review !== "heading-only" && aiOptions?.allowNewTags === true
      ? batchStageDraftNewTags(item.newTags) : [];
    const unmatchedTags = [];
    for (const name of item.tags || []) {
      const tag = batchStageExactMatch(definedTags, name);
      if (tag) tagIds.add(tag.id);
      else unmatchedTags.push(String(name));
    }
    let provenance = {auditSource, startLine: item.startLine, endLine: item.endLine,
      auditSpan: {title: originalTitle, titleLine: item.titleLine, bodyStart: item.bodyStartLine, bodyEnd: item.bodyEndLine,
        local: locallyParsed && (!item.review || item.review === "missing-title")}};
    if (mappedJson) {
      const mapped = {name: source, kind: "mapped", mappedTitle: title, text: title ? title.replace(/[\r\n]+/g, " ") + "\n" + content : content};
      (session.mappedAuditDocuments ??= []).push(mapped);
      const endLine = batchStageAuditLines(mapped).length - 1;
      provenance = {auditSource: mapped, startLine: 1, endLine,
        auditSpan: {title, titleLine: title ? 1 : null, bodyStart: title ? 2 : 1, bodyEnd: endLine}};
    }
    added.push({
      id: "r" + session.nextRowId++, title, content,
      groupId, folderId: placement?.folderId || (!placement?.newFolder && folder?.id) || suggestedFolder.folderId || null,
      ...(placement?.newFolder || suggestedFolder.newFolder ? {newFolder: placement?.newFolder || suggestedFolder.newFolder} : {}),
      tagIds: [...tagIds], source, category: item.category || "", series: placement?.series || suggestedSeries || "",
      ...(newTags.length ? {newTags} : {}),
      locallyParsed: locallyParsed && (!item.review || needsTitle),
      ...(needsTitle ? {needsTitle: true} : {}),
      ...(item.originalTitle && item.originalTitle !== title ? {originalTitle: item.originalTitle} : {}),
      ...(typeof item.originalContent === "string" ? {originalContent: item.originalContent} : {}),
      ...provenance, duplicate, unmatchedTags,
      ...(mappedJson ? {auditMapped: {title, content}} : {}),
      retryAi: fromAi && BATCH_STAGE_RETRY_REASONS.has(item.review),
      review,
      include: !review && !duplicate, confirmed: false,
    });
  }
  for (const row of added) {
    if (library) batchStageSetDuplicateFlag(row, batchStageIsLocalDuplicate(row, library));
    session.rows.push(row);
  }
  return added;
}

function batchStageImportViewIsCurrent(session, page) {
  const view = currentView();
  return view && view.session === session && (!page || view.name === page);
}

function batchStageQueueSource(session, source) {
  if (!source.text.trim()) {
    session.errors.push({ name: source.name, message: "内容为空" });
    return;
  }
  // Keep the original read-only text, even after recognition or JSON mapping consumes the queue entry.
  session.sourceDocuments.push(source);
  if (source.kind === "json") {
    session.pendingJson.push(source);
  } else {
    source = {...source, auditSource: source};
    let result;
    try { result = parseBatchStageText(source.text); }
    catch (_) {
      session.pendingText.push(source);
      return;
    }
    if (result.format === "free" || !result.rows.length) session.pendingText.push(source);
    else batchStageAddRows(session, result.rows, source.name, {locallyParsed: true, auditSource: source.auditSource});
  }
}

function renderStageImportMenu() {
  const $p = setupPage("导入");
  const $b = $p.find("#ms-body");
  $b.html(`<div class="ms-bi-form ms-bi-entry-menu">${_msSetRow({
    id: "ms-open-batch-import", nav: "batch-import", icon: "fa-list-check",
    title: "批量导入", desc: "粘贴文本或导入文件，预览后写入剧场库", focusable: true,
  })}${_msSetRow({
    id: "ms-open-backup-import", act: "import", icon: "fa-file-import", title: "导入备份",
    desc: "从小剧场的 JSON 备份恢复数据", chevron: true, focusable: true,
  })}</div>`);
  $p.find("#ms-footer").hide();
  bindAllEvents();
  _msBindSetRows($p);
  $b.on("click.ms", "#ms-open-backup-import", () => $p.find("#ms-file-input").trigger("click"));
}

function addBatchStageFiles(session, files) {
  if (session.busy || !files?.length) return false;
  const available = Math.max(0, batchStageLimits.files - session.files.length);
  const added = Array.prototype.slice.call(files, 0, available);
  if (added.length) {
    session.mode = "file";
    session.files = [...session.files, ...added];
  }
  if (added.length < files.length) {
    toast("warning", `每批最多 ${batchStageLimits.files} 个文件，${files.length - added.length} 个未添加。`);
  }
  return added.length > 0;
}

function removeBatchStageFile(session, index) {
  if (session.busy || !Number.isInteger(index) || index < 0 || index >= session.files.length) return false;
  session.files = session.files.filter((_, i) => i !== index);
  return true;
}

function openBatchStageImport(files) {
  const session = newBatchStageSession();
  addBatchStageFiles(session, files);
  navigateTo({name: "batch-import", session});
}

async function routeSingleStageJsonDrop(file, originalView) {
  try {
    // Avoid reading an unbounded file just to decide which import entry to use.
    if (file.size <= BATCH_STAGE_PASTE_LIMIT) {
      const parsed = JSON.parse((await file.text()).replace(/^\uFEFF/, ""));
      if (currentView() !== originalView) return;
      if (parsed?._miniStage === true ||
          (Array.isArray(parsed?.prompts) && Array.isArray(parsed?.groups) && Array.isArray(parsed?.tags))) {
        doImport(file);
        return;
      }
    }
  } catch (_) { /* Mapping view reports invalid JSON without switching to legacy backup import. */ }
  if (currentView() === originalView) openBatchStageImport([file]);
}

function showBatchStageFormatHelp() {
  showModal({
    title: "可选整理格式",
    iconType: "info",
    icon: "fa-file-lines",
    modalStyle: "width:440px;",
    body: `<div class="ms-macro-info" style="margin:0;">
      <div class="ms-macro-info-title">标题写在开头标记后</div>
      <pre class="ms-bi-format-example"><code>【剧场】最后一班车
这里是正文。
【/剧场】</code></pre>
      <div class="ms-macro-info-title">标题另起一行</div>
      <pre class="ms-bi-format-example"><code>【剧场】
标题：雨夜便利店
这里是另一条正文。
【/剧场】</code></pre>
    </div>`,
    buttons: [{ text: "知道了", cls: "primary", primary: true, value: true }],
  });
}

function batchStageTargetTrigger(s) {
  if (s.targetGroupId === "_new") return buildStageGroupPickerTrigger(null, null, s.newGroupName + "（待创建）");
  return buildStageGroupPickerTrigger(getGroup(s.targetGroupId), null);
}

function bindBatchStageTargetPicker($p, $b, v) {
  const s = v.session;
  const $trigger = $b.find("#ms-batch-target");
  function closePicker(restoreFocus = false) {
    $p.find("#ms-gp-popup").remove();
    $p.off("pointerdown.ms-gp keydown.ms-gp");
    $b.off("scroll.ms-gp");
    $trigger.removeClass("open").attr("aria-expanded", "false");
    if (restoreFocus) $trigger[0]?.focus({ preventScroll: true });
  }
  function selectGroup(id) {
    s.targetGroupId = id;
    $p.find("#ms-batch-target").html(batchStageTargetTrigger(s));
    closePicker(true);
  }
  $trigger.on("click.ms", function () {
    if (s.busy) return;
    if ($p.find("#ms-gp-popup").length) return closePicker(true);
    const $popup = $(buildStageGroupPickerPopup(true)).appendTo($p);
    const counts = new Map();
    for (const row of data.prompts) {
      const id = row.groupId || "";
      counts.set(id, (counts.get(id) || 0) + 1);
    }
    const groups = [null, ...data.groups, ...(s.newGroupName ? [{id: "_new", name: s.newGroupName + "（待创建）"}] : [])];
    $popup.find("#ms-gp-summary").text(data.groups.length + " 组");
    let layoutPicker;
    let bodyScrollTop;
    function renderRows(query = "") {
      const key = query.trim().toLowerCase();
      const html = groups.map((g) => {
        const id = g?.id || "";
        const name = g?.name || "未分组";
        if (!name.toLowerCase().includes(key)) return "";
        const selected = s.targetGroupId === id;
        return `<div class="ms-gp-row${selected ? " sel" : ""}" data-batch-pick="${escAttr(id)}" role="button" tabindex="0" aria-pressed="${selected}">
          ${g ? buildGroupAvatarHTML(g, 26) : '<div class="ms-gp-ico"><i class="fa-solid fa-inbox"></i></div>'}
          <div class="ms-gp-info"><div class="ms-gp-name" title="${escAttr(name)}">${esc(name)}</div>
          <div class="ms-gp-meta"><span><i class="fa-solid fa-masks-theater"></i>${counts.get(id) || 0} 条剧场</span></div></div>
          ${selected ? '<i class="fa-solid fa-check ms-gp-check" aria-hidden="true"></i>' : ""}</div>`;
      }).join("");
      $popup.find("#ms-gp-list").html(html || '<div class="ms-gp-empty"><i class="fa-solid fa-magnifying-glass"></i>没有匹配的分组</div>');
      layoutPicker?.();
    }
    $trigger.addClass("open").attr("aria-expanded", "true");
    renderRows();
    layoutPicker = watchStageOverlayLayout($p[0], $popup[0], () => {
      positionStageGroupPicker($p, $trigger);
      bodyScrollTop = $b[0].scrollTop;
    });
    $popup.addClass("visible");
    const $selected = $popup.find(".ms-gp-row.sel");
    if ($selected.length) $popup.find("#ms-gp-list").scrollTop(Math.max(0, $selected[0].offsetTop - 75));
    $popup.find("#ms-gp-close")[0]?.focus({ preventScroll: true });
    $popup.on("input", "#ms-gp-search", function () { renderRows(this.value); });
    $popup.on("click", "#ms-gp-close", () => closePicker(true));
    $popup.on("click keydown", "[data-batch-pick]", function (event) {
      if (event.type === "keydown" && event.key !== "Enter" && event.key !== " ") return;
      event.preventDefault();
      selectGroup(this.dataset.batchPick);
    });
    $popup.on("click", "#ms-gp-newgroup", async function () {
      closePicker();
      const name = await msPrompt("", {
        title: "新建分组", placeholder: "分组名称", defaultValue: s.newGroupName,
        validate: (value) => value?.trim() ? null : "名称不能为空",
      });
      if (currentView() !== v) return;
      if (!name?.trim()) return $trigger[0].focus({ preventScroll: true });
      s.newGroupName = name.trim();
      selectGroup("_new");
    });
    $p.on("pointerdown.ms-gp", function (event) {
      if (!$(event.target).closest("#ms-gp-popup, #ms-batch-target, .ms-modal-overlay").length) closePicker();
    });
    $b.on("scroll.ms-gp", () => {
      if ($b[0].scrollTop !== bodyScrollTop) closePicker();
    });
    $p.on("keydown.ms-gp", function (event) {
      if (event.key !== "Escape") return;
      event.stopPropagation();
      event.preventDefault();
      closePicker(true);
    });
  });
}

function renderBatchStageFileSelection(s, busy) {
  if (!s.files.length) return "";
  return `<div class="ms-imp-preview-title" id="ms-batch-file-count">已选 ${s.files.length} 个文件</div>
    <ul class="ms-imp-preview-list ms-page-list" aria-labelledby="ms-batch-file-count">${s.files.map((file, i) => {
      const name = batchStageDisplayName(file.name);
      return `<li><i class="fa-solid fa-file-lines" aria-hidden="true"></i><div class="ms-bi-file-name" title="${escAttr(name)}">${esc(name)}</div>
        <button type="button" class="ms-card-qbtn" data-batch-remove-file="${i}" title="从列表移除" aria-label="移除 ${escAttr(name)}"${busy}><i class="fa-solid fa-xmark" aria-hidden="true"></i></button></li>`;
    }).join("")}</ul>`;
}

function refreshBatchStageFileSelection($b, s) {
  const $selection = $b.find("#ms-batch-file-selection");
  const scroll = $selection.find("ul").scrollTop() || 0;
  $selection.html(renderBatchStageFileSelection(s, s.busy ? " disabled" : ""));
  $selection.find("ul").scrollTop(scroll);
}

function renderBatchStageFileField(s, busy) {
  return `<div class="ms-bi-file-field">
    <input type="file" id="ms-batch-files" accept=".txt,.md,.zip,.docx,.json" multiple hidden${busy}>
    <div class="ms-imp-preview ms-bi-file-chooser" role="group" aria-labelledby="ms-batch-file-title">
      <span class="ms-set-ico" aria-hidden="true"><i class="fa-solid fa-file-arrow-up"></i></span>
      <div>
        <div class="ms-imp-preview-title" id="ms-batch-file-title">剧场文件</div>
        <div class="ms-set-desc" id="ms-batch-file-types">TXT、MD、ZIP、DOCX、JSON · 可多选</div>
      </div>
      <button type="button" class="ms-tbtn" id="ms-batch-file-picker" aria-describedby="ms-batch-file-types"${busy}><i class="fa-solid fa-plus" aria-hidden="true"></i> 添加文件</button>
    </div>
    <div class="ms-bi-file-selection" id="ms-batch-file-selection">${renderBatchStageFileSelection(s, busy)}</div>
  </div>`;
}

function renderBatchStageReadProgress(progress) {
  const {text, percent} = progress || {text: "正在准备预览…"};
  return `<div class="ms-bi-read-progress">
    <div class="ms-bi-read-status ms-import-opt-desc">
      <span id="ms-batch-read-progress" role="status">${esc(text)}</span>
      <span id="ms-batch-read-percent" aria-hidden="true">${percent === undefined ? "" : `${percent}%`}</span>
    </div>
    <progress id="ms-batch-read-bar" max="100" aria-label="当前步骤进度"${percent === undefined ? "" : ` value="${percent}"`}></progress>
  </div>`;
}

function renderBatchStageInput(v) {
  const s = v.session ||= newBatchStageSession();
  const $p = setupPage("批量导入");
  const $b = $p.find("#ms-body");
  const $footer = $p.find("#ms-footer");
  const busy = s.busy ? " disabled" : "";
  $b.html(`<div class="ms-bi-form ms-bi-input">
    <div class="ms-set-seg" role="tablist" aria-label="导入来源">
      ${[["paste", "fa-paste", "粘贴文本"], ["file", "fa-file-import", "导入文件"]].map(([mode, icon, label]) => `<button type="button" class="ms-set-segbtn${s.mode === mode ? " active" : ""}" id="ms-batch-mode-${mode}" data-batch-source-mode="${mode}" role="tab" aria-selected="${s.mode === mode}" aria-controls="ms-batch-source-panel" tabindex="${s.mode === mode ? 0 : -1}"${busy}><i class="fa-solid ${icon}" aria-hidden="true"></i>${label}</button>`).join("")}
    </div>
    <div class="ms-set-field"><div class="ms-field">
      <label id="ms-batch-target-label" for="ms-batch-target">默认放入分组</label>
      <button type="button" class="ms-gp-trigger" id="ms-batch-target" aria-labelledby="ms-batch-target-label ms-batch-target" aria-haspopup="dialog" aria-expanded="false" aria-controls="ms-gp-popup"${busy}>${batchStageTargetTrigger(s)}</button>
    </div></div>
    ${_msSetRow({title: "导入前去重", desc: "可选。跳过与本地剧场库正文完全相同的条目，不发送给 AI。",
      icon: "fa-clone", sw: "ms-batch-dedup-input", on: s.dedupEnabled, disabled: s.busy})}
    ${_msSetRow({id: "ms-batch-format-help", act: "batch-format-help", icon: "fa-file-lines", title: "可选整理格式", focusable: true})}
    <div class="ms-form" id="ms-batch-source-panel" role="tabpanel" aria-labelledby="ms-batch-mode-${s.mode}">
      ${s.mode === "paste" ? `<div class="ms-field"><label for="ms-batch-paste">剧场文本</label><textarea id="ms-batch-paste" rows="6" placeholder="粘贴一条或多条剧场"${busy}></textarea></div>` : renderBatchStageFileField(s, busy)}
    </div>
  </div>`);
  $b.find("#ms-batch-paste").val(s.paste);
  $footer.html(`${s.busy ? renderBatchStageReadProgress(s.readProgress) : ""}
    <div class="ms-form-btns ms-bi-footer-actions">${s.busy ? '<button type="button" class="ms-tbtn" id="ms-batch-cancel-read">取消</button>' : '<button type="button" class="ms-tbtn primary" id="ms-batch-read"><i class="fa-solid fa-eye" aria-hidden="true"></i> 生成预览</button>'}</div>`).show();
  bindAllEvents();
  _msBindSetRows($p);
  bindBatchStageTargetPicker($p, $b, v);
  $b.on("click.ms", "#ms-batch-format-help", showBatchStageFormatHelp);
  function selectSource(mode) {
    if (s.busy || mode === s.mode) return;
    s.mode = mode;
    renderBatchStageInput(v);
    $b.find("#ms-batch-mode-" + mode)[0]?.focus({ preventScroll: true });
  }
  $b.on("click.ms", "[data-batch-source-mode]", function () { selectSource(this.dataset.batchSourceMode); });
  $b.on("keydown.ms", "[data-batch-source-mode]", function (event) {
    const mode = event.key === "Home" ? "paste" : event.key === "End" ? "file" :
      (event.key === "ArrowLeft" || event.key === "ArrowRight") ? (s.mode === "paste" ? "file" : "paste") : "";
    if (!mode) return;
    event.preventDefault();
    selectSource(mode);
  });
  $b.on("input.ms", "#ms-batch-paste", function () { s.paste = this.value; });
  $b.on("change.ms", "#ms-batch-dedup-input", function () { s.dedupEnabled = this.checked; });
  $b.on("click.ms", "#ms-batch-file-picker", () => $b.find("#ms-batch-files").trigger("click"));
  $b.on("change.ms", "#ms-batch-files", function () {
    const added = addBatchStageFiles(s, this.files);
    this.value = ""; // The same file can be picked again after being removed.
    if (added) refreshBatchStageFileSelection($b, s);
  });
  $b.on("click.ms", "[data-batch-remove-file]", function () {
    const index = Number(this.dataset.batchRemoveFile);
    if (!removeBatchStageFile(s, index)) return;
    refreshBatchStageFileSelection($b, s);
    const selector = s.files.length ? `[data-batch-remove-file="${Math.min(index, s.files.length - 1)}"]` : "#ms-batch-file-picker";
    $b.find(selector)[0]?.focus();
  });
  $footer.on("click.ms", "#ms-batch-cancel-read", () => s.abort?.abort());
  $footer.on("click.ms", "#ms-batch-read", async function () {
    if (s.busy) return;
    if (s.targetGroupId === "_new" && !s.newGroupName.trim()) return toast("warning", "请输入新分组名称");
    if (s.mode === "file" && !s.files.length) return toast("warning", "请先添加文件");
    if (s.mode === "paste" && !s.paste.trim()) return toast("warning", "请先粘贴剧场文本");
    if (s.mode === "paste" && s.paste.length > BATCH_STAGE_PASTE_LIMIT) return toast("warning", "粘贴的文本太长，请拆成多批");
    const controller = new AbortController();
    const signal = controller.signal;
    s.busy = true;
    s.abort = controller;
    const isCurrent = () => batchStageImportViewIsCurrent(s, "batch-import");
    const setProgress = (text, percent) => {
      const previous = s.readProgress;
      s.readProgress = {text, percent};
      if (!isCurrent()) return;
      if (text !== previous?.text) $footer.find("#ms-batch-read-progress").text(text);
      if (percent === previous?.percent) return;
      const $bar = $footer.find("#ms-batch-read-bar");
      if (percent === undefined) $bar.removeAttr("value");
      else $bar.attr("value", percent);
      $footer.find("#ms-batch-read-percent").text(percent === undefined ? "" : `${percent}%`);
    };
    try {
      renderBatchStageInput(v);
      $footer.find("#ms-batch-cancel-read")[0]?.focus({ preventScroll: true });
      const result = s.mode === "file" ? await readBatchStageFiles(s.files, { signal, onProgress({stage, name, index, total, percent}) {
        const label = stage === "docx" ? "正在解压 DOCX 正文" : stage === "docx-text" ? "正在提取 DOCX 文字" :
          stage === "zip" ? "正在解压 ZIP" : "正在读取文件";
        setProgress(`${label}（文件 ${index}/${total}）：${name}`, percent);
      }}) : {
        sources: [{name: "粘贴的文本", kind: batchStageIsPastedJson(s.paste) ? "json" : "text", text: s.paste}], errors: [],
      };
      batchStageAbort(signal);
      if (!isCurrent()) return;
      const total = result.sources.length;
      setProgress("正在生成导入预览…", total ? 0 : undefined);
      // A new read gets a new draft; going back to the source never mutates the old draft in place.
      const draft = {...s, rows: [], pendingText: [], pendingJson: [], sourceDocuments: [], mappedAuditDocuments: [], dedupText: [], errors: [...result.errors], nextRowId: 1, busy: false, abort: null, readProgress: null};
      for (let index = 0; index < total; index++) {
        if (index % 8 === 0) {
          // Let progress and cancel events run between groups of local parsing work.
          await new Promise((resolve) => setTimeout(resolve, 0));
          batchStageAbort(signal);
          if (!isCurrent()) return;
        }
        batchStageQueueSource(draft, result.sources[index]);
        if ((index + 1) % 8 === 0 || index + 1 === total) {
          setProgress("正在生成导入预览…", Math.floor((index + 1) * 100 / total));
        }
      }
      if (draft.dedupEnabled) batchStageUpdateLocalDedup(draft);
      void openBatchStageReview(draft);
    } catch (error) {
      if (!signal.aborted && isCurrent()) toast("error", "读取失败：" + (error?.message || "未知错误"));
    } finally {
      s.busy = false;
      s.abort = null;
      s.readProgress = null;
      if (isCurrent()) {
        renderBatchStageInput(v);
        if (signal.aborted) $footer.find("#ms-batch-read")[0]?.focus({ preventScroll: true });
      }
    }
  });
}

function batchStageIsPastedJson(text) {
  if (!/^\s*[\[{]/.test(text)) return false;
  try {
    const value = JSON.parse(text.trim());
    return !!value && typeof value === "object";
  } catch (_) { return false; }
}

function batchStageDraftGroupName(session, row) {
  const series = formatStageSeriesName(row.series);
  if (row.groupId === "_new") return [session.newGroupName.trim() + "（待创建）", series].filter(Boolean).join(" / ");
  const group = getGroup(row.groupId);
  const folder = group && row.folderId ? getSubGroup(group.id, row.folderId) : null;
  return [group ? group.name : "未分组", folder?.name, series].filter(Boolean).join(" / ");
}

function batchStageDraftFolderLabel(row) {
  if (!row.newFolder || row.folderId) return "";
  const group = row.groupId && row.groupId !== "_new" ? getGroup(row.groupId) : null;
  const existing = stageFindNamedFolder(group, row.newFolder);
  return existing?.name || `${row.newFolder}（待新建）`;
}

function batchStageIsWritable() {
  return !!_stageRevision && !_stageResetting && !_stageResetAttempt && !_stageResetDone && !_stageWriteConflict;
}

function batchStageCanInclude(row) {
  return !row.localDuplicate && !!(row.title.trim() || row.content.trim());
}

function batchStageIsPreviewRow(row) {
  return !row.localDuplicate;
}

function batchStageCounts(s) {
  const visible = s.rows.filter(batchStageIsPreviewRow);
  return {
    visible,
    selected: visible.filter((r) => r.include && batchStageCanInclude(r)),
    confirmed: visible.filter((r) => r.include && r.confirmed && batchStageCanInclude(r)),
    review: visible.filter((r) => r.review || r.duplicate),
  };
}

function batchStageRenderRow(s, row, busy) {
  const proposedFolder = batchStageDraftFolderLabel(row);
  const retryKey = `retry:${row.id}`;
  const retryActive = s.aiAction === retryKey;
  const retryLabel = retryActive ? "停止识别此段" : "重试识别此段";
  return `<div class="ms-card ms-bi-row${row.include ? " selected" : ""}" data-batch-row="${escAttr(row.id)}">
    <button type="button" class="ms-card-check" data-batch-toggle="${escAttr(row.id)}" aria-pressed="${!!row.include}" aria-label="${row.include ? "取消选择" : "选择"} ${escAttr(truncate(row.title || "未命名", 32))}"${batchStageCanInclude(row) ? "" : " disabled"}><i class="fa-solid fa-check" aria-hidden="true"></i></button>
    <button type="button" class="ms-card-info" data-batch-preview="${escAttr(row.id)}" style="min-width:0;background:transparent;border:0;text-align:left;padding:0;cursor:pointer;">
      <div class="ms-card-title">${esc(row.title || "未命名")}</div>
      <div class="ms-card-meta"><span><i class="fa-solid fa-folder" aria-hidden="true"></i> ${esc(batchStageDraftGroupName(s, row))}</span>${proposedFolder ? `<span class="ms-bi-new-folder"><i class="fa-solid fa-folder-plus" aria-hidden="true"></i> ${esc(proposedFolder)}</span>` : ""}${row.confirmed ? '<span><i class="fa-solid fa-check" aria-hidden="true"></i> 已确认</span>' : ""}${row.review ? `<span><i class="fa-solid fa-circle-exclamation" aria-hidden="true"></i> ${esc(batchStageReviewMessage(row.review))}</span>` : ""}${row.duplicate ? '<span><i class="fa-solid fa-clone" aria-hidden="true"></i> 正文疑似重复</span>' : ""}</div>
      ${row.originalTitle ? `<div class="ms-card-meta">原标题：${esc(row.originalTitle)}</div>` : ""}
      ${row.category && !row.folderId && !row.newFolder ? `<div class="ms-card-meta">原分类：${esc(truncate(row.category, 100))}（未映射）</div>` : ""}
      ${row.unmatchedTags?.length ? `<div class="ms-card-meta">未匹配标签：${esc(truncate(row.unmatchedTags.join("、"), 100))}</div>` : ""}
      <div class="ms-card-preview">${esc(truncate(row.content.replace(/\s+/g, " "), 160))}</div>
      ${row.tagIds.length ? `<div class="ms-card-meta">${sortTagIds(row.tagIds).map((id) => getTag(id)).filter(Boolean).map((t) => `<span class="ms-tag-chip" style="background:${CSS.supports("color", t.color) ? escAttr(t.color) : "var(--ms-accent)"}">${esc(t.name)}</span>`).join("")}</div>` : ""}
      ${row.newTags?.length ? `<div class="ms-card-meta"><span><i class="fa-solid fa-tags" aria-hidden="true"></i> 建议新标签：${esc(row.newTags.join("、"))}</span></div>` : ""}
    </button>
    ${row.retryAi && !row.localDuplicate && !row.title.trim() && !row.confirmed ? `<button type="button" class="ms-card-qbtn" data-batch-retry-ai="${escAttr(row.id)}" data-batch-ai="${escAttr(retryKey)}" title="${retryLabel}" aria-label="${retryLabel}"${retryActive ? "" : busy}><i class="fa-solid ${retryActive ? "fa-stop" : "fa-rotate-right"}" aria-hidden="true"></i></button>` : ""}
    <button type="button" class="ms-card-qbtn" data-batch-preview="${escAttr(row.id)}" title="预览 / 编辑" aria-label="预览 / 编辑"><i class="fa-solid fa-eye" aria-hidden="true"></i></button>
  </div>`;
}

function batchStageStopAi(s, key) {
  if (!key || s.aiAction !== key || !s.abort) return false;
  s.abort.abort();
  return true;
}

function renderBatchStagePendingText(s, busy) {
  const sources = s.pendingText;
  return `<section aria-labelledby="ms-bi-pending-text-title">
    <div class="ms-imp-preview-title" id="ms-bi-pending-text-title">待识别文本</div>
    <div class="ms-import-opt-desc">可保留为一条草稿，也可以交给 AI 识别。</div>
    ${sources.map((source, i) => `<div class="ms-bi-text-source">
      <div class="ms-bi-text-source-name"><i class="fa-solid fa-file-lines" aria-hidden="true"></i> ${esc(source.name)}${source.fragment ? ` <span class="ms-import-opt-desc">· 第 ${(source.lineOffset || 0) + 1} 行起</span>` : ""}</div>
      <div class="ms-form-btns ms-bi-text-actions">
        <button type="button" class="ms-tbtn" data-batch-text="${i}"${busy}><i class="fa-solid fa-file-circle-plus" aria-hidden="true"></i> 作为一条</button>
      </div>
    </div>`).join("")}
  </section>`;
}

function openBatchStageReview(session) {
  const view = {name: "batch-import-review", session};
  navigateTo(view);
  if (!session.pendingJson.length && !session.pendingText.length) return offerBatchStageSuggestions(session);
}

function offerBatchStageSuggestions(session) {
  const view = currentView();
  if (view?.name !== "batch-import-review" || view.session !== session) return;
  return batchStageSuggest(session, (focusAi) => refreshBatchStageReview(view, focusAi), {offerPreview: true});
}

function refreshBatchStageReview(view, focusAi) {
  const $body = $("#" + PANEL_ID + " #ms-body");
  const top = $body.scrollTop();
  renderBatchStageReview(view);
  $body.scrollTop(top);
  if (focusAi) $body.find("[data-batch-ai]").filter((_, el) => el.dataset.batchAi === focusAi)[0]?.focus({preventScroll: true});
}

function batchStageSearchKey(text) {
  return String(text || "").normalize("NFKC").toLowerCase().replace(/\s+/g, " ").trim();
}

const batchStagePreviewSearchCache = new WeakMap();

function batchStagePreviewMatches(row, query) {
  let keys = batchStagePreviewSearchCache.get(row);
  if (!keys || keys.title !== row.title || keys.content !== row.content) {
    keys = {title: row.title, content: row.content, titleKey: batchStageSearchKey(row.title), contentKey: batchStageSearchKey(row.content)};
    batchStagePreviewSearchCache.set(row, keys);
  }
  return keys.titleKey.includes(query) || keys.contentKey.includes(query);
}

function batchStagePreviewPage(s, count) {
  const query = batchStageSearchKey(s.previewQuery);
  const scope = s.filter === "review" ? count.review : s.filter === "confirmed" ? count.confirmed : count.visible;
  const matches = query ? scope.filter((row) => batchStagePreviewMatches(row, query)) : scope;
  const pages = Math.max(1, Math.ceil(matches.length / BATCH_STAGE_PAGE_SIZE));
  s.page = Math.min(pages - 1, Math.max(0, s.page));
  return {query, total: matches.length, pages, rows: matches.slice(s.page * BATCH_STAGE_PAGE_SIZE, (s.page + 1) * BATCH_STAGE_PAGE_SIZE)};
}

function renderBatchStageReview(v) {
  const s = v.session;
  const $p = setupPage("导入预览");
  const count = batchStageCounts(s);
  const totalRows = count.visible.length;
  const dedupCount = s.rows.length - totalRows;
  const hasPreviewWork = totalRows > 0 || s.pendingText.length > 0 || s.pendingJson.length > 0;
  $p.find("#ms-count").text(totalRows + " 条待导入");
  const $b = $p.find("#ms-body");
  const $toolbar = $p.find("#ms-toolbar");
  const $searchButton = $('<button type="button" class="ms-hbtn" id="ms-batch-search-toggle" title="搜索导入预览" aria-label="搜索导入预览" aria-controls="ms-batch-search-box"><i class="fa-solid fa-magnifying-glass" aria-hidden="true"></i></button>');
  $toolbar.append('<div class="ms-toolbar-actions"></div><div class="ms-bi-preview-search" id="ms-batch-search-box" hidden><input type="search" class="ms-search" id="ms-batch-search" placeholder="搜索标题或正文" aria-label="搜索标题或正文"><button type="button" class="ms-hbtn" id="ms-batch-search-clear" title="清除搜索" aria-label="清除搜索"><i class="fa-solid fa-xmark" aria-hidden="true"></i></button><span class="ms-import-opt-desc" id="ms-batch-search-count" role="status"></span></div>');
  $toolbar.find(".ms-toolbar-actions").append($searchButton);
  if (s.sourceDocuments.length) $toolbar.find(".ms-toolbar-actions").append(
    '<button type="button" class="ms-tbtn ms-bi-source-search-toggle" id="ms-batch-source-search" aria-haspopup="dialog" title="搜索源文件" aria-label="搜索源文件"><i class="fa-solid fa-file-lines" aria-hidden="true"></i><span>搜原文</span></button>');
  const $search = $toolbar.find("#ms-batch-search").val(s.previewQuery || "");
  function showSearch(open) {
    s.previewSearch = open;
    $searchButton.attr("aria-expanded", String(open));
    $toolbar.find("#ms-batch-search-box").prop("hidden", !open);
  }
  showSearch(!!s.previewSearch);
  const busy = s.busy || !!s.pendingCommit ? " disabled" : "";
  const localSuggestions = batchStageLocalSuggestions(s, count.selected);
  const suggestionsActive = s.aiAction === "suggestions";
  const remainingActive = s.aiAction === "remaining";
  const remaining = batchStageAiRemaining(s);
  const pendingAi = remaining && (remaining.sources.length || remaining.rows.length);
  const remainingText = pendingAi ? [remaining.sources.length && `${remaining.sources.length} 段文本`,
    remaining.rows.length && `${remaining.rows.length} 条草稿`].filter(Boolean).join("、") : "";
  // Keep the retry control on screen while it is the only way to stop that request.
  const retryBusy = s.aiAction?.startsWith("retry:") ? " disabled" : "";
  $searchButton.prop("disabled", !!retryBusy);
  $toolbar.find("#ms-batch-source-search").prop("disabled", !!busy);
  $toolbar.find("#ms-batch-search, #ms-batch-search-clear").prop("disabled", !!retryBusy);
  $b.html(`<div class="ms-bi-form ms-bi-review"><div class="ms-form ms-bi-review-tools">
    ${s.errors.length ? `<details class="ms-details"${!hasPreviewWork ? " open" : ""}><summary class="ms-summary">有 ${s.errors.length} 项未能读取</summary><ul class="ms-imp-preview-list">${s.errors.map((error) => `<li>${esc(error.name)}：${esc(error.message)}</li>`).join("")}</ul></details>` : ""}
    ${s.pendingJson.length ? _msSetRow({id: "ms-batch-map", act: "batch-map", icon: "fa-file-code",
      title: `映射 JSON 字段（${s.pendingJson.length} 份）`, desc: "相同结构只需设置一次。映射后可和其他文件一起让 AI 整理。",
      chevron: true, focusable: !busy}) : ""}
    ${s.pendingText.length ? renderBatchStagePendingText(s, busy) : ""}
    ${hasPreviewWork || s.dedupEnabled ? `<div class="ms-form-row ms-bi-audit-tools">
      ${totalRows ? `<div class="ms-imp-preview-title">${totalRows} 条 · 已选 ${count.selected.length} · 已确认 ${count.confirmed.length} · 待检查 ${count.review.length}</div>` : ""}
      <div class="ms-bi-audit-buttons">${totalRows ? `<button type="button" class="ms-tbtn" id="ms-batch-sequential"${busy || (count.visible.some(batchStageDetailPending) ? "" : " disabled")}><i class="fa-solid fa-list-check" aria-hidden="true"></i> 逐条检查</button>` : ""}
        <button type="button" class="ms-tbtn${s.dedupEnabled ? " active" : ""}" id="ms-batch-audit" aria-haspopup="dialog" aria-pressed="${!!s.dedupEnabled}"${busy}><i class="fa-solid fa-clone" aria-hidden="true"></i> 导入前去重</button>
        ${hasPreviewWork ? `<button type="button" class="ms-tbtn" id="ms-batch-ai-audit" aria-haspopup="dialog" title="重新整理未对上的原文，补齐漏项或拆分误合并条目"${busy}><i class="fa-solid fa-wand-magic-sparkles" aria-hidden="true"></i> AI 二次整理</button>` : ""}</div>
    </div>` : ""}
    ${s.dedupEnabled ? `<div class="ms-import-opt-desc">已启用本地去重：跳过 ${dedupCount} 条草稿、${s.dedupText.length} 段原文，不发送给 AI，也不写入剧场库。</div>` : ""}
    ${totalRows ? `<div class="ms-import-opt-desc">抽查后可导入已选，逐条确认后可只导入已确认项。待检查和疑似重复默认不勾选。</div>
      <div class="ms-form-row" role="group" aria-label="预览筛选" style="align-items:center;">
        ${[["all", "全部"], ["review", "待检查"], ["confirmed", "已确认"]].map(([key, label]) => `<button type="button" class="ms-tbtn${s.filter === key ? " active" : ""}" data-batch-filter="${key}" aria-pressed="${s.filter === key}"${retryBusy}>${label}</button>`).join("")}
        <button type="button" class="ms-tbtn" id="ms-batch-select-ready"${busy}>选中正常条目</button><button type="button" class="ms-tbtn" id="ms-batch-clear-select"${busy}>取消全选</button>
        <button type="button" class="ms-tbtn" id="ms-batch-move"${busy || (!count.selected.length ? " disabled" : "")}><i class="fa-solid fa-folder-open" aria-hidden="true"></i> 移动已选</button></div>` : ""}
    ${localSuggestions || s.pendingText.length || s.pendingJson.length || suggestionsActive ? _msSetRow({id: "ms-batch-request-suggestions", act: "batch-suggestions",
      icon: suggestionsActive ? "fa-stop" : "fa-wand-magic-sparkles",
      title: suggestionsActive ? "停止整理" : pendingAi ? "重新选择整理选项" : "AI 整理",
      desc: pendingAi && !suggestionsActive ? "按新选项开始一轮整理，将替换本轮待整理范围" :
        s.pendingJson.length && !suggestionsActive ? "先确认如何处理尚未映射的 JSON，再开始整理" :
         s.pendingText.length ? `识别 ${s.pendingText.length} 份文本，可同时整理已映射或已识别的条目` : "整理本批已选条目，也可补标题",
      chevron: !suggestionsActive, focusable: suggestionsActive || !busy}) : ""}
    ${pendingAi && !s.busy ? `<div class="ms-import-opt-desc">待整理：${remainingText}。可先导入已选条目，继续整理时不会重复发送已完成的内容。</div>` : ""}
    ${renderStageAiStatus(s.progress, {
      streaming: s.aiStreaming, continuing: remainingActive && !s.aiStreaming, textId: "ms-batch-stream-text",
      response: s.busy ? null : s.aiFailureResponse,
      action: renderBatchStageRemainingButton(pendingAi, remainingActive, busy),
    })}
    ${s.pendingCommit ? `<div><div class="ms-imp-preview-title">${s.busy ? "正在保存剧场库…" : "尚未确认保存成功"}</div>${s.busy ? "" : '<div class="ms-import-opt-desc">不会重复添加这些条目，可重试保存。</div><div class="ms-form-row ms-bi-option-actions"><button type="button" class="ms-tbtn primary" id="ms-batch-retry-save">重试保存</button></div>'}</div>` : ""}
  </div>
  <div id="ms-batch-preview-rows"></div></div>`);
  const $results = $b.find("#ms-batch-preview-rows");
  const footer = $p.find("#ms-footer");
  footer.html(`<nav id="ms-batch-review-pager" class="ms-bi-review-pager" aria-label="导入预览分页" hidden></nav>
    ${totalRows && !s.pendingCommit ? `<div class="ms-form-btns ms-bi-footer-actions"><button type="button" class="ms-tbtn" data-batch-commit="confirmed"${busy || (!count.confirmed.length ? " disabled" : "")}>仅导入已确认 (${count.confirmed.length})</button><button type="button" class="ms-tbtn primary" data-batch-commit="selected"${busy || (!count.selected.length ? " disabled" : "")}>导入已选 (${count.selected.length})</button></div>` : ""}`);
  function renderResults(moveToResults) {
    const {query, total, pages, rows} = batchStagePreviewPage(s, count);
    $toolbar.find("#ms-batch-search-count").text(query ? `${total} 条匹配` : "");
    $results.html(rows.length ? rows.map((row) => batchStageRenderRow(s, row, busy)).join("") : totalRows ?
      `<div class="ms-empty">${query ? "没有匹配的剧场" : "没有符合筛选的条目"}</div>` : !hasPreviewWork ?
        `<div class="ms-empty"><i class="fa-solid fa-file-circle-exclamation" aria-hidden="true"></i>${dedupCount || s.dedupText.length ? "去重后没有可预览的剧场" : "没有可预览的剧场"}</div>` : "");
    footer.find("#ms-batch-review-pager").prop("hidden", pages < 2).html(pages > 1 ? `
      <button type="button" class="ms-hbtn" data-batch-page="-1" aria-label="上一页"${s.page === 0 ? " disabled" : retryBusy}><i class="fa-solid fa-angle-left" aria-hidden="true"></i></button>
      <span class="ms-import-opt-desc" aria-live="polite">${s.page + 1} / ${pages} 页</span>
      <button type="button" class="ms-hbtn" data-batch-page="1" aria-label="下一页"${s.page + 1 === pages ? " disabled" : retryBusy}><i class="fa-solid fa-angle-right" aria-hidden="true"></i></button>` : "");
    footer.toggle(pages > 1 || (totalRows > 0 && !s.pendingCommit));
    if (moveToResults) $b.scrollTop($b.scrollTop() + $results[0].getBoundingClientRect().top - $b[0].getBoundingClientRect().top);
  }
  function searchPreview(value) {
    if (retryBusy || (s.previewQuery || "") === value) return;
    s.previewQuery = value;
    s.page = 0;
    renderResults(true);
  }
  renderResults(false);
  bindAllEvents();
  const refresh = (focusAi) => refreshBatchStageReview(v, focusAi);
  _msBindSetRows($p);
  const $suggest = $b.find("#ms-batch-request-suggestions").attr("data-batch-ai", "suggestions");
  if (busy && !suggestionsActive) $suggest.attr("aria-disabled", "true");
  if (busy) $b.find("#ms-batch-map").attr("aria-disabled", "true");
  $b.on("click.ms", "[data-batch-filter]", function () { s.filter = this.dataset.batchFilter; s.page = 0; refresh(); });
  $toolbar.on("click.ms", "#ms-batch-source-search", () => {
    if (!s.busy && !s.pendingCommit && !s.aiConfirmOpen) void showBatchStageSourceSearch(s);
  });
  $toolbar.on("click.ms", "#ms-batch-search-toggle", () => {
    showSearch(!s.previewSearch);
    if (s.previewSearch) $search[0].focus();
    else if (s.previewQuery) { $search.val(""); searchPreview(""); }
  });
  $toolbar.on("click.ms", "#ms-batch-search-clear", () => { $search.val(""); searchPreview(""); $search[0].focus(); });
  $toolbar.on("compositionstart.ms", "#ms-batch-search", function () { $(this).data("composing", true); });
  $toolbar.on("compositionend.ms", "#ms-batch-search", function () { $(this).data("composing", false); searchPreview(this.value); });
  $toolbar.on("input.ms", "#ms-batch-search", function () { if (!$(this).data("composing")) searchPreview(this.value); });
  footer.on("click.ms", "[data-batch-page]", function () {
    const dir = this.dataset.batchPage;
    const restore = document.activeElement === this;
    s.page += Number(dir);
    renderResults(true);
    if (restore) (footer.find(`[data-batch-page="${dir}"]:enabled`)[0] || footer.find("[data-batch-page]:enabled")[0])?.focus({preventScroll: true});
  });
  $b.on("click.ms", "#ms-batch-audit", () => void showBatchStageImportDedup(v, refresh));
  $b.on("click.ms", "#ms-batch-ai-audit", () => void showBatchStageReorganization(v, refresh));
  $b.on("click.ms", "[data-batch-toggle]", function () {
    if (s.busy || s.pendingCommit) return;
    const row = count.visible.find((r) => r.id === this.dataset.batchToggle);
    if (row && batchStageCanInclude(row)) { row.include = !row.include; if (row.include) row.skipped = false; refresh(); }
  });
  $b.on("click.ms", "#ms-batch-select-ready", function () { count.visible.forEach((r) => { if (!r.review && !r.duplicate && !r.skipped && batchStageCanInclude(r)) r.include = true; }); refresh(); });
  $b.on("click.ms", "#ms-batch-clear-select", function () { count.visible.forEach((r) => { r.include = false; }); refresh(); });
  $b.on("click.ms", "#ms-batch-move", () => batchStageMoveSelected(s, refresh));
  $b.on("click.ms", "[data-batch-preview], #ms-batch-sequential", function () {
    if (s.busy || s.pendingCommit) return;
    const sequential = this.id === "ms-batch-sequential";
    const row = sequential ? count.visible.find(batchStageDetailPending) : count.visible.find((r) => r.id === this.dataset.batchPreview);
    if (row) navigateTo({name: "batch-import-detail", session: s, rowId: row.id, sequential});
  });
  $b.on("click.ms", ".ms-ai-response-btn", () => showStageAiResponse(s.aiFailureResponse));
  $b.on("click.ms", "[data-batch-ai='remaining']", () => {
    if (!batchStageStopAi(s, "remaining")) void continueBatchStageImport(s, refresh);
  });
  $b.on("click.ms", "#ms-batch-map", () => {
    if (s.busy || s.pendingCommit || s.aiConfirmOpen) return;
    if (s.pendingJson.length) navigateTo({name: "batch-import-json", session: s});
  });
  $b.on("click.ms", "[data-batch-text]", function () {
    if (s.busy || s.pendingCommit || s.aiConfirmOpen) return;
    const source = s.pendingText[Number(this.dataset.batchText)];
    if (!source) return;
    batchStageAddRows(s, [{title: "", content: source.text, review: "未分条，请查看原文",
      startLine: (source.lineOffset || 0) + 1, endLine: (source.lineOffset || 0) + batchStageAiLines(source.text).length - 1}], source.name,
      {placement: source.placement, auditSource: source.auditSource});
    s.pendingText = s.pendingText.filter((x) => x !== source);
    refresh();
  });
  $b.on("click.ms", "[data-batch-retry-ai]", function () {
    if (batchStageStopAi(s, this.dataset.batchAi)) return;
    const row = count.visible.find((r) => r.id === this.dataset.batchRetryAi);
    if (row?.retryAi && !s.busy && !s.pendingCommit) void batchStageRecognizeSources(s, [{name: row.source, text: row.content, replaces: row}], refresh);
  });
  $b.on("click.ms", "#ms-batch-request-suggestions", () => {
    if (!batchStageStopAi(s, "suggestions")) void batchStageSuggest(s, refresh, {wholeBatch: true});
  });
  $b.on("click.ms", "#ms-batch-retry-save", () => void batchStageFinishCommit(s, refresh));
  footer.on("click.ms", "[data-batch-commit]", function () { void batchStageCommit(s, this.dataset.batchCommit, refresh); });
}

async function batchStageMoveSelected(s, refresh) {
  if (s.busy || s.pendingCommit) return;
  const rows = batchStageCounts(s).selected;
  const list = [{id: null, label: "未分组", folderId: null}];
  for (const g of data.groups) {
    list.push({id: g.id, label: g.name, folderId: null});
    if (isSubGroupEnabled(g)) for (const folder of getSubGroups(g)) list.push({id: g.id, label: g.name + " / " + folder.name, folderId: folder.id});
  }
  if (s.newGroupName.trim()) list.push({id: "_new", label: s.newGroupName.trim() + "（待创建）", folderId: null});
  const value = await showModal({
    title: "移动已选剧场", iconType: "info", icon: "fa-folder-open",
    body: `<div class="ms-modal-message">为已选的 ${rows.length} 条设置归属。</div><div class="ms-field"><select id="ms-batch-move-choice" aria-label="归属">${list.map((x, i) => `<option value="${i}">${esc(x.label)}</option>`).join("")}</select></div>`,
    buttons: [{text: "取消", value: null}, {text: "应用", primary: true, cls: "primary", action: ($modal) => $modal.find("#ms-batch-move-choice").val()}],
    cancelValue: null,
  });
  if (value == null || !batchStageImportViewIsCurrent(s, "batch-import-review")) return;
  const choice = list[Number(value)];
  if (!choice) return;
  rows.forEach((r) => {
    if (r.groupId !== choice.id) r.series = "";
    r.groupId = choice.id;
    r.folderId = choice.folderId;
    delete r.newFolder;
  });
  refresh();
}

function batchStageAiChoices(groupId, {folder = true, series = true} = {}) {
  const group = getGroup(groupId);
  const seriesEligible = series && (!groupId || groupId === "_new" || !!group);
  return {
    folders: folder && isSubGroupEnabled(group) ? getSubGroups(group).map(({id, name}) => ({id, name})) : [],
    newFolderEligible: folder && (!!group || groupId === "_new"),
    tags: [...batchStageAiCatalog(data.settings.definedTags, batchStageAiIsGenericTagName).values()],
    series: seriesEligible && groupId !== "_new" ? batchStageSeriesOptions(groupId) : [],
    seriesEligible,
  };
}

function batchStageDraftNeedsTitle(row) {
  return row.needsTitle === true && !row.title.trim() && !!row.content.trim();
}

function batchStageLocalSuggestions(session, selected, withSources = false) {
  const selectedRows = new Set(selected);
  const rows = session.rows.filter((row) => !row.localDuplicate && !row.confirmed && !row.skipped && !row.metadataSuggested &&
    (batchStageDraftNeedsTitle(row) ? (!row.duplicate || selectedRows.has(row)) :
      row.locallyParsed && !row.review && selectedRows.has(row)));
  if (!rows.length && !withSources) return null;
  const firstGroupId = rows[0]?.groupId || "";
  const groupId = !withSources && rows.every((row) => (row.groupId || "") === firstGroupId) ? firstGroupId : session.targetGroupId || "";
  const groupRows = rows.filter((row) => (row.groupId || "") === groupId);
  const choices = batchStageAiChoices(groupId, {
    folder: withSources || groupRows.some((row) => !row.folderId && !row.newFolder),
    series: withSources || groupRows.some((row) => !row.series),
  });
  return {rows, groupId, choices: {...choices, canSuggestTitles: rows.some(batchStageDraftNeedsTitle)}};
}

function stageAiOrganizePreferences() {
  const saved = data.settings.aiOrganizePreferences;
  return stageIsObject(saved) ? saved : {};
}

function rememberStageAiOrganizePreferences(changes) {
  const previous = stageAiOrganizePreferences();
  const next = {...previous, ...changes};
  if (JSON.stringify(previous) === JSON.stringify(next)) return;
  data.settings.aiOrganizePreferences = next;
  saveData();
}

function readStageAiOrganizeOptions($modal, prefix, switches, tags) {
  const checked = (id) => $modal.find(`#${id}`).prop("checked") === true;
  const preferences = Object.fromEntries(switches.filter(([, , , available]) => available)
    .map(([key]) => [key, checked(`${prefix}-${key}`)]));
  const sendTags = tags.length > 0 && checked("ms-batch-recognize-tags");
  const selected = tags.filter((_, i) => checked(`ms-batch-ai-tag-${i}`));
  if (tags.length) Object.assign(preferences, {sendTags, tagIds: selected.map(({id}) => id)});
  return {preferences, sendTags, tags: sendTags ? selected : []};
}

function renderStageAiOrganizeOptions(prefix, switches, tags, {showTagDescription = true} = {}) {
  const prefs = stageAiOrganizePreferences();
  return `<div class="ms-bi-recognize-options" role="group" aria-label="整理选项">${switches.map(([key, title, desc, available]) => _msSetRow({
    title, desc, sw: `${prefix}-${key}`, on: available && prefs[key] === true, disabled: !available,
  })).join("")}${renderBatchStageAiTags(tags, prefs, showTagDescription)}</div>`;
}

function renderBatchStageAiTags(tags, prefs, showDescription) {
  const toggle = `ms-batch-recognize-tags`;
  const total = tags.length;
  const remembered = Array.isArray(prefs.tagIds) ? new Set(prefs.tagIds) : null;
  const selected = tags.map(({id}) => !remembered || remembered.has(id));
  const count = selected.filter(Boolean).length;
  const row = _msSetRow({title: "发送已有标签", sw: toggle, on: total > 0 && prefs.sendTags === true, disabled: !total,
    desc: showDescription && (total ? "「通用」等泛用标签不发送" : "暂无可发送的内容标签"),
    value: total ? `<button type="button" class="ms-tbtn ms-bi-ai-tag-disclosure" aria-controls="ms-batch-ai-tag-panel" aria-expanded="false" aria-label="选择发送的标签，已选 ${count} / ${total}">
      <span>${count}/${total}</span><i class="fa-solid fa-angle-down" aria-hidden="true"></i></button>` : "",
  });
  if (!total) return row;
  return row + `<div id="ms-batch-ai-tag-panel" class="ms-bi-ai-tag-panel" hidden>
    <div class="ms-bi-ai-tag-tools"><button type="button" class="ms-tbtn" data-batch-ai-tags="all">全选</button><button type="button" class="ms-tbtn" data-batch-ai-tags="none">清空</button></div>
    <div class="ms-tag-row ms-bi-ai-tag-list ms-page-list" role="group" aria-label="选择要发送的标签">${tags.map(({name}, i) => `<label class="ms-tag-toggle ms-bi-ai-tag">
      <input type="checkbox" id="ms-batch-ai-tag-${i}"${selected[i] ? " checked" : ""}><i class="fa-solid fa-check" aria-hidden="true"></i><span>${esc(name)}</span></label>`).join("")}</div>
  </div>`;
}

function bindBatchStageAiTags($modal, fitLayout) {
  const $panel = $modal.find("#ms-batch-ai-tag-panel");
  if (!$panel.length) return;
  const $trigger = $modal.find(".ms-bi-ai-tag-disclosure");
  const $inputs = $panel.find('input[type="checkbox"]');
  const updateCount = () => {
    const selected = $inputs.filter(":checked").length;
    $trigger.find("span").text(`${selected}/${$inputs.length}`);
    $trigger.attr("aria-label", `选择发送的标签，已选 ${selected} / ${$inputs.length}`);
  };
  $trigger.on("click", () => {
    const opening = $panel.prop("hidden");
    $panel.prop("hidden", !opening);
    $trigger.attr("aria-expanded", String(opening));
    fitLayout?.();
  });
  $inputs.on("change", updateCount);
  $panel.on("click", "[data-batch-ai-tags]", function () {
    $inputs.prop("checked", this.dataset.batchAiTags === "all");
    updateCount();
  });
}

function renderStageAiOrganizePreferenceFields(prefix, bodyExample, {
  preferencesHelp = "用于标签、子文件夹、系列和标题命名，不改写正文。新建分类仍以所选选项为准。",
  preferencesExample = "例如：条目较多时按场景细分子文件夹；同系列标题采用「系列名｜场景」。",
  bodyHelp = "仅按此处要求改写正文。留空则保留原文。",
} = {}) {
  const field = (kind, label, help, placeholder, rows) => {
    const id = `${prefix}-${kind}`;
    return `<div class="ms-field ms-bi-ai-notes">
      <div class="ms-bi-ai-notes-head">
        <label for="${id}">${label}<span>（可选）</span></label>
        <div class="ms-bi-ai-notes-actions">
          <button type="button" class="ms-md-btn ms-bi-ai-preset-trigger" data-ai-prompt-kind="${kind}" title="${label}提示词" aria-label="${label}提示词" aria-expanded="false" aria-controls="${id}-presets"><i class="fa-solid fa-bolt" aria-hidden="true"></i></button>
          <button type="button" class="ms-md-btn ms-fs-edit-btn" data-fs-target="#${id}" data-fs-title="编辑${label}" title="全屏编辑" aria-label="全屏编辑${label}" aria-haspopup="dialog"><i class="fa-solid fa-up-right-and-down-left-from-center" aria-hidden="true"></i></button>
        </div>
      </div>
      <div class="ms-import-opt-desc" id="${id}-help">${esc(help)}</div>
      <div class="ms-bi-ai-prompt-input">
        <div id="${id}-presets" class="ms-qp-popup ms-bi-ai-preset-popup" role="group" aria-label="${label}提示词" hidden>
          <div class="ms-bi-ai-preset-chips"></div>
          <button type="button" class="ms-qp-popup-manage" aria-haspopup="dialog"><i class="fa-solid fa-gear" aria-hidden="true"></i> 管理</button>
        </div>
        <textarea id="${id}" class="ms-modal-textarea" rows="${rows}" aria-describedby="${id}-help" placeholder="${escAttr(placeholder)}"></textarea>
      </div>
    </div>`;
  };
  return field("preferences", STAGE_AI_PROMPT_LABELS.preferences, preferencesHelp, preferencesExample, 3) +
    field("notes", STAGE_AI_PROMPT_LABELS.notes, bodyHelp, bodyExample, 4);
}

function setStageAiPromptPopup($field, open) {
  const $trigger = $field.find(".ms-bi-ai-preset-trigger");
  $field.find(".ms-bi-ai-preset-popup").prop("hidden", !open);
  $trigger.attr("aria-expanded", String(open));
  return $trigger[0];
}

function dismissStageAiPromptPopup($modal) {
  const $open = $modal.find(".ms-bi-ai-preset-popup:not([hidden])");
  if (!$open.length) return false;
  setStageAiPromptPopup($open.closest(".ms-bi-ai-notes"), false)?.focus({ preventScroll: true });
  return true;
}

function bindStageAiOrganizeControls($modal, fitLayout) {
  bindBatchStageAiTags($modal, fitLayout);
  const refresh = ($field, kind) => $field.find(".ms-bi-ai-preset-chips").html(
    renderQuickPhraseChips(getBatchAiPromptPresets(kind), { useTitles: true }),
  );
  $modal.on("click", ".ms-bi-ai-preset-trigger", function () {
    const $field = $(this).closest(".ms-bi-ai-notes");
    const open = this.getAttribute("aria-expanded") !== "true";
    $modal.find(".ms-bi-ai-preset-popup:not([hidden])").each(function () {
      setStageAiPromptPopup($(this).closest(".ms-bi-ai-notes"), false);
    });
    if (open) {
      refresh($field, this.dataset.aiPromptKind);
      setStageAiPromptPopup($field, true);
    }
    fitLayout?.();
  });
  $modal.on("click", ".ms-bi-ai-preset-popup .ms-qp-popup-manage", async function () {
    const $field = $(this).closest(".ms-bi-ai-notes");
    const kind = $field.find(".ms-bi-ai-preset-trigger")[0].dataset.aiPromptKind;
    await openBatchAiPromptPresets(kind, $field.find("textarea").val());
    if (this.isConnected) {
      refresh($field, kind);
      fitLayout?.();
    }
  });
  $modal.on("click", ".ms-bi-ai-preset-popup .ms-qp-chip", async function () {
    const $field = $(this).closest(".ms-bi-ai-notes");
    const kind = $field.find(".ms-bi-ai-preset-trigger")[0].dataset.aiPromptKind;
    const preset = getBatchAiPromptPresets(kind).find((entry) => entry.id === this.dataset.qpid);
    if (!preset) return;
    const $input = $field.find("textarea");
    const draft = $input.val();
    if (draft.trim() && draft !== preset.content) {
      const field = STAGE_AI_PROMPT_LABELS[kind];
      const ok = await msConfirm(`当前${field}已有内容，是否用「${preset.title}」替换？`, {
        title: `替换${field}？`, okText: "替换并填入",
      });
      if (!ok) return;
    }
    const input = $input[0];
    if (!input.isConnected || input.value !== draft) return;
    if (draft !== preset.content) $input.val(preset.content).trigger("input").trigger("change");
    setStageAiPromptPopup($field, false);
    fitLayout?.();
    input.focus({ preventScroll: true });
  });
}

function readStageAiOrganizeInstructions($modal, prefix) {
  return {organizePreferences: String($modal.find(`#${prefix}-preferences`).val() || "").trim(),
    notes: String($modal.find(`#${prefix}-notes`).val() || "").trim()};
}

function confirmBatchStageAi({recognize = false, offerPreview = false, batch, groupName, choices, makePlan}) {
  const groupLabel = `「${esc(groupName)}」`;
  const noEligibleSeries = "当前归属没有可整理系列的条目";
  const prefix = "ms-batch-recognize";
  const allowTitle = recognize || choices.canSuggestTitles;
  const switches = [
    ...allowTitle ? [["new-title", "为缺少标题的条目起标题", "此选项只为无标题条目起名。", true]] : [],
    ["folders", "发送已有子文件夹", choices.folders.length ? `发送${groupLabel}下的文件夹名称，供 AI 匹配` :
      "当前没有可匹配的文件夹，可在继续整理时发送已保存的文件夹", choices.newFolderEligible],
    ["new-folder", "允许建议新文件夹", choices.newFolderEligible ? `在${groupLabel}下建议新文件夹，确认导入时才创建` : "仅能在已有或待创建的分组下建议", choices.newFolderEligible],
    ["series", "发送已有系列", !choices.seriesEligible ? noEligibleSeries : choices.series.length ?
      `发送${groupLabel}中可匹配的已有系列` : "当前没有可匹配的系列，可在继续整理时发送已保存的系列", choices.seriesEligible],
    ["new-series", "允许建议新系列", choices.seriesEligible ? "可与已有系列同时开启，没有合适的已有系列时按剧情或设定建议" : noEligibleSeries, choices.seriesEligible],
    ["new-tags", "允许建议新标签", "只建议能筛选同类剧场的主题、设定或情境标签，不按单条标题、格式或泛称随意新建。若发送已有标签，优先复用合适的标签，并沿用其命名风格；不发送也可建议。可在预览中移除，确认导入才写入。", true],
    ["stream", "流式接收", "显示接收进度，已通过校验的结果可先预览", true],
  ];
  const message = recognize ? "待识别的内容会发送给酒馆当前连接的API模型，由AI辅助整理。" :
    (offerPreview ? "已识别出剧场条目，可以直接预览。" : "") + "开始整理后，内容会发送给酒馆当前连接的API模型。";
  return showModal({
    title: batch ? "AI 整理" : recognize ? "用 AI 识别标题和正文？" : "AI 整理建议", iconType: "question", cancelValue: null,
    body: `<div class="ms-modal-message">${message}</div>${batch ? `<div class="ms-import-opt-desc">${[
      batch.sources ? `识别 ${batch.sources} 份文本` : "",
      batch.rows ? `按所选选项整理最多 ${batch.rows} 条已有草稿` : "",
    ].filter(Boolean).join("，")}。同一次请求返回。</div>${batch.pendingJson ?
      `<div class="ms-import-opt-desc">${batch.pendingJson} 份 JSON 尚未映射，不会随本次发送，仍留在导入预览中。</div>` : ""}` : ""}
      ${renderStageAiOrganizeOptions(prefix, switches, choices.tags)}
      ${renderStageAiOrganizePreferenceFields("ms-batch-ai", "例如：去掉与剧场无关的编辑说明，保留剧情、角色设定和扮演指令。")}
      <div class="ms-import-opt-desc">同系列中内容不同但标题相同的条目，AI 可建议区分标题；改名先在预览中检查。</div>
      <div class="ms-import-opt-desc ms-bi-ai-error" id="ms-batch-recognize-error" role="alert"></div>`,
    onShow: ($modal, _close, fitLayout) => bindStageAiOrganizeControls($modal, fitLayout),
    onEscape: dismissStageAiPromptPopup,
    buttons: [
      {text: offerPreview ? "直接预览" : "取消", value: null},
      {text: batch || offerPreview ? "开始整理" : recognize ? "开始识别" : "获取建议", primary: true, cls: "primary", action: ($modal) => {
        const {preferences, sendTags, tags} = readStageAiOrganizeOptions($modal, prefix, switches, choices.tags);
        const chosen = {
          sendFolders: preferences.folders === true, sendSeries: preferences.series === true,
          folders: preferences.folders ? choices.folders : [], series: preferences.series ? choices.series : [], tags,
          allowNewFolder: preferences["new-folder"] === true, allowNewSeries: preferences["new-series"] === true,
          allowNewTitle: preferences["new-title"] === true,
          allowNewTags: preferences["new-tags"] === true, knownTags: data.settings.definedTags,
        };
        Object.assign(chosen, readStageAiOrganizeInstructions($modal, "ms-batch-ai"));
        const plan = makePlan(chosen);
        if (!plan.issue) {
          rememberStageAiOrganizePreferences(preferences);
          return {plan, ...chosen, stream: preferences.stream === true};
        }
        const error = recognize ? "没有可识别的内容。未发送请求。" : sendTags && !chosen.tags.length ?
          "请选择要发送的标签，或开启其他整理选项。未发送请求。" : "请开启一项可用的整理选项，或填写整理偏好或正文改写要求。未发送请求。";
        $modal.find("#ms-batch-recognize-error").text(error);
        return false;
      }},
    ],
  });
}

function batchStageAiFailureMessage(issue, requestError) {
  if (issue === "empty-response") return "AI 请求已结束，未收到正文。";
  if (issue === "host-stopped") return "酒馆已停止本轮生成。";
  if (issue === "request-failed" && stageAiConnectionReset(requestError)) {
    return "AI 请求连接中断（ECONNRESET）。请查看酒馆服务端日志，先用同一 API 在普通聊天里测试，再用少量条目试整理。如果多个 API 都中断，请检查酒馆共用的代理或网络出口。";
  }
  if (issue === "request-failed") return requestError ? `AI 请求失败：${requestError}` : "AI 请求失败，接口未提供具体原因。";
  return "AI 返回的结果无法读取。";
}

function renderStageAiResponseButton(response) {
  return response ? '<button type="button" class="ms-tbtn ms-ai-response-btn" title="查看 AI 原始返回" aria-label="查看 AI 原始返回"><i class="fa-solid fa-file-code" aria-hidden="true"></i></button>' : "";
}

function renderBatchStageRemainingButton(available, active, disabled) {
  if (active) return '<button type="button" class="ms-tbtn ms-ai-continue-btn ms-ai-stop-btn" data-batch-ai="remaining"><i class="fa-solid fa-stop" aria-hidden="true"></i><span>停止整理</span></button>';
  if (!available) return "";
  return `<button type="button" class="ms-tbtn ms-ai-continue-btn" data-batch-ai="remaining" title="仅发送待整理的内容；点击会再发一次 AI 请求"${disabled}><i class="fa-solid fa-play" aria-hidden="true"></i><span>继续整理剩余</span></button>`;
}

function renderStageAiStatus(message, {streaming = false, continuing = false, response, action = "", textId} = {}) {
  const actions = renderStageAiResponseButton(response) + action;
  if (!message && !actions) return "";
  const active = streaming || continuing;
  const icon = streaming ? "fa-wave-square" : continuing ? "fa-rotate" : actions ? "fa-circle-exclamation" : "";
  return `<div class="ms-ai-status${active ? " ms-ai-status-activity" : actions ? " ms-ai-status-notice" : " ms-import-opt-desc"}">
    <div class="ms-ai-status-message" role="status"${streaming ? ' aria-live="off"' : ""}>
      ${icon ? `<i class="fa-solid ${icon}" aria-hidden="true"></i>` : ""}<span${textId ? ` id="${textId}"` : ""}>${esc(message || "")}</span></div>
    ${actions ? `<div class="ms-ai-status-actions">${actions}</div>` : ""}
  </div>`;
}

function showStageAiResponse(response) {
  if (!response) return;
  const {text, partial} = response;
  const hasText = text.length > 0;
  return showModal({
    title: "AI 原始返回", icon: "fa-file-code", modalStyle: "width:min(680px,100%);",
    body: `<div class="ms-modal-message">${hasText ? (partial ?
      "回复可能不完整。以下为已接收的全部文本，未作修改。" :
      "以下为收到的全部文本，未作修改。") : "本次请求没有返回可查看的文本。"}</div>${hasText ?
      '<pre class="ms-ai-response-text" tabindex="0" aria-label="AI 返回原文"></pre>' : ""}`,
    onShow: ($modal) => $modal.find(".ms-ai-response-text").text(text),
    buttons: [
      {text: "关闭"},
      ...hasText ? [{text: "复制原文", cls: "primary", action: async () => {
        try {
          await copyToClipboard(text);
          toast("success", "已复制 AI 返回原文");
        } catch (_) {
          toast("error", "复制失败，可手动选择原文复制");
        }
        return false;
      }}] : [],
    ],
  });
}

// Only observed data changes the phase. A local clock measures waiting, not API health.
function trackStageAiProgress({signal, stream, waiting, isCurrent, setStatus}) {
  const startedAt = performance.now();
  let lastBodyAt = startedAt;
  let body = "";
  let sawReasoning = false;
  let stopped = false;
  let closed = false;
  let previous;
  function update() {
    if (closed || !isCurrent()) return;
    const now = performance.now();
    const elapsed = Math.floor((now - startedAt) / 1000);
    const idle = Math.floor((now - lastBodyAt) / 1000);
    const length = body.length;
    const waitingLabel = sawReasoning ? "已收到思考数据 · 尚未收到正文" : waiting;
    const label = stopped ? "酒馆已停止生成 · 正在结束请求…" : length ?
      `已收到正文 · ${length.toLocaleString()} 字符${idle >= 5 ? ` · ${idle} 秒未更新` : ""}` :
      `${waitingLabel}${elapsed ? ` · 已等待 ${elapsed} 秒` : ""}`;
    if (label === previous) return;
    previous = label;
    setStatus(label);
  }
  const timer = setInterval(() => {
    if (!isCurrent()) close();
    else update();
  }, 250);
  function close() {
    if (closed) return;
    closed = true;
    clearInterval(timer);
    signal.removeEventListener("abort", close);
  }
  signal.addEventListener("abort", close, {once: true});
  if (signal.aborted) close();
  else update();
  return {
    close,
    onStream: stream ? (text) => {
      if (closed || stopped || !text || body === text || (!body && !text.trim())) return;
      const first = !body;
      body = text;
      lastBodyAt = performance.now();
      if (first) update();
    } : undefined,
    onReasoning: stream ? () => {
      if (closed || stopped || sawReasoning) return;
      sawReasoning = true;
      if (!body) update();
    } : undefined,
    onStop: () => {
      stopped = true;
      update();
      clearInterval(timer);
    },
  };
}

function batchStageAiDraftSnapshot(row) {
  return {row, title: row.title, content: row.content, groupId: row.groupId};
}

function batchStageAiRemaining(s) {
  const pending = s.aiRemaining;
  if (!pending) return null;
  const activeRows = new Set(s.rows);
  const activeText = new Set(s.pendingText);
  // A confirmed, removed or manually rewritten draft does not need another model pass.
  return {sources: pending.sources.filter((source) => source.replaces ?
    activeRows.has(source.replaces) && !source.replaces.localDuplicate && !source.replaces.confirmed && !source.replaces.skipped &&
      !source.replaces.title.trim() && source.replaces.content === source.text &&
      (source.replaces.groupId || "") === pending.groupId : activeText.has(source)),
    rows: pending.rows.filter(({row, title, content, groupId}) => activeRows.has(row) &&
      !row.localDuplicate && !row.confirmed && !row.skipped && row.title === title && row.content === content && row.groupId === groupId),
  };
}

function batchStageAiRoundInput(rows, groupId) {
  return rows.map((row) => ({...row,
    folderEligible: (row.groupId || "") === groupId && !row.folderId && !row.newFolder,
    seriesEligible: (row.groupId || "") === groupId && !row.series,
  }));
}

function continueBatchStageImport(s, refresh) {
  if (s.busy || s.pendingCommit || s.aiConfirmOpen || !batchStageImportViewIsCurrent(s, "batch-import-review")) return;
  const pending = s.aiRemaining;
  if (!pending) return;
  const {sources, rows: snapshots} = batchStageAiRemaining(s);
  const rows = snapshots.map(({row}) => row);
  if ((pending.targetGroupId !== null && s.targetGroupId !== pending.targetGroupId) || !(sources.length || rows.length)) {
    s.aiRemaining = null;
    s.progress = sources.length || rows.length ? "目标分组已变更，请重新选择整理选项。" : "没有需要继续整理的内容。";
    return refresh();
  }
  const {groupId, selection: authorized} = pending;
  const choices = batchStageAiChoices(groupId);
  const tagIds = new Set(authorized.tags.map(({id}) => id));
  const options = {...authorized,
    folders: authorized.sendFolders ? choices.folders : [], series: authorized.sendSeries ? choices.series : [],
    tags: choices.tags.filter(({id}) => tagIds.has(id)),
    allowNewFolder: authorized.allowNewFolder && choices.newFolderEligible,
    allowNewSeries: authorized.allowNewSeries && choices.seriesEligible,
    allowNewTags: authorized.allowNewTags === true, knownTags: data.settings.definedTags,
  };
  const input = batchStageAiRoundInput(rows, groupId);
  const plan = planBatchStageImport(sources, input, {...options, titleGroupId: groupId});
  if (plan.issue) {
    s.aiRemaining = null;
    s.progress = "待整理内容已不符合当前选项，未发送请求。";
    return refresh();
  }
  return executeBatchStageSuggestions(s, refresh, {sources, rows, input, groupId, selection: {...options, plan}}, "remaining");
}

async function batchStageRecognizeSources(s, sources, refresh) {
  if (s.busy || s.pendingCommit || s.aiConfirmOpen || !sources.length) return;
  const retry = sources.length === 1 ? sources[0].replaces : null;
  if (!retry || retry.localDuplicate || retry.confirmed || retry.skipped || retry.title.trim()) return;
  const groupId = retry.groupId || "";
  const auditSource = batchStageAuditRetrySource(retry);
  sources = sources.map((source) => ({...source, auditSource, lineOffset: auditSource ? retry.startLine - 1 : 0}));
  let selection;
  s.aiConfirmOpen = true;
  try {
    selection = await confirmBatchStageAi({recognize: true, groupName: batchStageDraftGroupName(s, {groupId}),
      choices: batchStageAiChoices(groupId, {folder: !retry.folderId && !retry.newFolder, series: !retry.series}),
      makePlan: (options) => planBatchStageImport(sources, [], {...options, titleGroupId: groupId}),
    });
  } finally { s.aiConfirmOpen = false; }
  if (!selection || s.busy || s.pendingCommit || !batchStageImportViewIsCurrent(s, "batch-import-review") ||
      !s.rows.includes(retry) || retry.confirmed || retry.skipped || retry.title.trim() ||
      retry.content !== sources[0].text || (retry.groupId || "") !== groupId) return;
  if (!auditSource) batchStageLockAuditRanges(s, retry);
  return executeBatchStageSuggestions(s, refresh, {sources, rows: [], input: [], groupId, selection, targetGroupId: null}, `retry:${retry.id}`);
}

function batchStageApplyRecognized(s, sources, results, groupId, selection) {
  let metadataIncomplete = false;
  let rewriteIncomplete = false;
  let unrecognized = false;
  let recognizedCount = 0;
  const remaining = [];
  results.forEach((result, i) => {
    const source = sources[i];
    const {rows, remainingTexts, remainingStartLines} = result;
    const count = result.recognizedCount ?? rows.filter(({review}) => !review || review === "missing-title").length;
    metadataIncomplete ||= !!result.metadataIncomplete || rows.some((row) => row.metadataIncomplete);
    unrecognized ||= rows.some((row) => !!row.review);
    rewriteIncomplete ||= !!result.rewriteIncomplete || rows.some((row) => row.rewriteIncomplete);
    recognizedCount += count;
    // If nothing could be recovered, retain the existing source (or retry draft) intact.
    if (!rows.length && remainingTexts.length === 1 && remainingTexts[0] === source.text) {
      remaining.push(source);
      return;
    }
    const fragments = remainingTexts.map((text, index) => ({...source, text, fragment: true,
      lineOffset: (source.lineOffset || 0) + (remainingStartLines[index] || 1) - 1,
      replaces: undefined, placement: source.placement || source.replaces}));
    if (source.replaces && !count) return;
    const offset = source.lineOffset || 0;
    const withLines = rows.map((row) => batchStageOffsetRow(row, offset));
    if (source.replaces) {
      batchStageReplaceAiReview(s, source.replaces, withLines, selection, source.auditSource, !fragments.length);
      s.pendingText.push(...fragments);
    } else {
      const placement = source.placement && (source.placement.groupId || "") === groupId ?
        source.placement : {groupId: groupId || null};
      batchStageAddRows(s, withLines, source.name, {fromAi: true, placement, aiOptions: selection, auditSource: source.auditSource});
      const position = s.pendingText.indexOf(source);
      if (position !== -1) s.pendingText.splice(position, 1, ...fragments);
    }
    remaining.push(...fragments);
  });
  return {metadataIncomplete, rewriteIncomplete, unrecognized, recognizedCount, remaining};
}

function batchStageOffsetRow(row, offset) {
  const result = {...row};
  for (const key of ["startLine", "endLine", "titleLine", "bodyStartLine", "bodyEndLine"]) {
    if (Number.isSafeInteger(row[key])) result[key] += offset;
  }
  return result;
}

function batchStageReplaceAiReview(s, oldRow, results, aiOptions, auditSource, completeSource) {
  const position = s.rows.indexOf(oldRow);
  if (position < 0 || oldRow.confirmed || oldRow.title.trim()) return;
  s.rows.splice(position, 1);
  const previousLength = s.rows.length;
  batchStageAddRows(s, results, oldRow.source, {fromAi: true, placement: oldRow, aiOptions, auditSource});
  const replacements = s.rows.splice(previousLength);
  // Keep pending labels on a one-to-one replacement, not on new fragments or split entries.
  if (completeSource && replacements.length === 1 && !replacements[0].review && oldRow.newTags?.length) {
    const row = replacements[0];
    const newTags = batchStageDraftNewTags(oldRow.newTags, row.newTags);
    if (newTags.length) row.newTags = newTags;
  }
  s.rows.splice(position, 0, ...replacements);
  s.filter = "all";
}

async function batchStageSuggest(s, refresh, {offerPreview = false, wholeBatch = false} = {}) {
  if (s.busy || s.pendingCommit || s.aiConfirmOpen || !batchStageImportViewIsCurrent(s, "batch-import-review")) return;
  if (wholeBatch && s.pendingJson.length) {
    const review = currentView();
    const canSkip = batchStageLocalSuggestions(s, batchStageCounts(s).selected, !!s.pendingText.length);
    let next;
    s.aiConfirmOpen = true;
    try {
      next = await showModal({
        title: "整理前：映射 JSON 字段", icon: "fa-file-code", cancelValue: null,
        body: `<div class="ms-modal-message">还有 ${s.pendingJson.length} 份 JSON 未映射。请先指定正文、标题等字段，再把这些条目与本批其他文件一起整理。</div>
          <div class="ms-import-opt-desc">映射在本地完成，不会向 AI 发送请求。${canSkip ? "也可以仅整理其余内容，未映射的文件仍留在预览中。" : ""}</div>`,
        buttons: [
          {text: "取消", value: null},
          ...canSkip ? [{text: "仅整理其余内容", value: "skip"}] : [],
          {text: "先去映射", value: "map", cls: "primary", primary: true},
        ],
      });
    } finally { s.aiConfirmOpen = false; }
    if (currentView() !== review || s.busy || s.pendingCommit) return;
    if (next === "map") {
      navigateTo({name: "batch-import-json", session: s, resumeAi: () => {
        if (currentView() === review && !s.pendingJson.length) void batchStageSuggest(s, refresh, {wholeBatch: true});
      }});
      return;
    }
    if (next !== "skip") return;
  }
  const sources = wholeBatch ? [...s.pendingText] : [];
  const local = batchStageLocalSuggestions(s, batchStageCounts(s).selected, !!sources.length);
  if (!local) return;
  const {rows, groupId, choices} = local;
  const targetGroupId = s.targetGroupId;
  const input = batchStageAiRoundInput(rows, groupId);
  let selection;
  s.aiConfirmOpen = true;
  try {
    selection = await confirmBatchStageAi({offerPreview, recognize: !!sources.length,
      batch: wholeBatch ? {sources: sources.length, rows: rows.length, pendingJson: s.pendingJson.length} : null,
      groupName: batchStageDraftGroupName(s, {groupId}), choices,
      makePlan: (options) => planBatchStageImport(sources, input, {...options, titleGroupId: groupId})});
  } finally { s.aiConfirmOpen = false; }
  if (!selection || s.busy || s.pendingCommit || !batchStageImportViewIsCurrent(s, "batch-import-review")) return;
  if (s.targetGroupId !== targetGroupId || sources.some((source) => !s.pendingText.includes(source))) return;
  return executeBatchStageSuggestions(s, refresh, {sources, rows, groupId, input, selection, targetGroupId});
}

async function executeBatchStageSuggestions(s, refresh, context, action = "suggestions") {
  const {sources, rows, groupId, input, selection} = context;
  const targetGroupId = action === "remaining" ? s.aiRemaining.targetGroupId : context.targetGroupId;
  const stoppedStatus = "已停止整理。本轮未更新预览。";
  const isInScope = (row) => (row.groupId || "") === groupId;
  // The local dedupe catalog is refreshed on continuation, not retained as authorization.
  const {plan, knownTags, ...authorization} = selection;
  const round = {sources, rows: rows.map(batchStageAiDraftSnapshot), groupId, targetGroupId, selection: authorization};
  s.aiRemaining = round;
  s.busy = true;
  const controller = new AbortController();
  s.abort = controller;
  s.aiAction = action;
  s.aiStreaming = selection.stream;
  if (action !== "remaining") s.aiFailureResponse = null;
  const {close: closeProgress, ...progress} = trackStageAiProgress({
    signal: controller.signal, stream: selection.stream,
    waiting: selection.stream ? "等待首段正文…" : action === "remaining" ? "正在整理剩余内容…" :
      sources.length ? "正在识别和整理…" : "正在获取整理建议…",
    isCurrent: () => s.abort === controller && batchStageImportViewIsCurrent(s, "batch-import-review"),
    setStatus: (label) => {
      s.progress = label;
      $("#" + PANEL_ID).find("#ms-batch-stream-text").text(label);
    },
  });
  try {
    refresh(s.aiAction);
    const reply = await runBatchStageImport(plan, {signal: controller.signal, stream: selection.stream, ...progress});
    if (controller.signal.aborted || reply.issue === "cancelled") {
      s.progress = stoppedStatus;
      return;
    }
    const {suggestions, errors, sources: results, completedIndexes, remainingIndexes} = reply;
    if (reply.response) s.aiFailureResponse = reply.response;
    const rewrittenRows = [];
    const resolveSeries = batchStageAiSeriesResolver(s, groupId, selection);
    for (const suggestion of suggestions) {
      const row = rows[suggestion.index];
      if (!row) continue;
      if (isInScope(row)) {
        if (!row.folderId && !row.newFolder && input[suggestion.index].folderEligible) {
          Object.assign(row, batchStageAiFolderPlacement(row.groupId, suggestion, selection));
        }
        if (!row.series && input[suggestion.index].seriesEligible !== false) row.series = resolveSeries(suggestion);
      }
      row.tagIds = [...new Set([...row.tagIds, ...(suggestion.tagIds || []).filter((id) => selection.tags.some((tag) => tag.id === id))])];
      if (selection.allowNewTags === true && suggestion.newTags?.length) {
        const newTags = batchStageDraftNewTags(row.newTags, suggestion.newTags);
        if (newTags.length) row.newTags = newTags;
      }
      if (selection.allowNewTitle && typeof suggestion.newTitle === "string" && batchStageDraftNeedsTitle(row)) {
        row.title = suggestion.newTitle;
        row.needsTitle = false;
        row.review = "";
      } else if (!row.review && row.title && typeof suggestion.newTitle === "string" && suggestion.newTitle !== row.title) {
        row.originalTitle ??= row.title;
        row.title = suggestion.newTitle;
        if (row.title === row.originalTitle) delete row.originalTitle;
      }
      if (typeof suggestion.content === "string" && suggestion.content !== row.content) {
        if (typeof row.originalContent !== "string") row.originalContent = row.content;
        row.content = suggestion.content;
        rewrittenRows.push(row);
      }
    }
    for (const index of completedIndexes) if (rows[index] && !rows[index].needsTitle) rows[index].metadataSuggested = true;
    for (const row of rewrittenRows) {
      batchStageDetailRefreshDuplicate(s.rows, row);
      if (row.duplicate) row.include = false;
    }
    const recognized = batchStageApplyRecognized(s, sources, results, groupId, selection);
    if (s.dedupEnabled) batchStageUpdateLocalDedup(s);
    const missing = new Set(remainingIndexes);
    const pending = {...round, sources: recognized.remaining, rows: round.rows.filter((_entry, index) => missing.has(index))};
    s.aiRemaining = pending.sources.length || pending.rows.length ? pending : null;
    const progressed = recognized.recognizedCount + completedIndexes.length;
    if (!s.aiRemaining && !reply.issue && !errors.length && !reply.response) s.aiFailureResponse = null;
    if (reply.issue === "request-failed" || reply.issue === "host-stopped" || reply.issue === "empty-response") {
      s.progress = batchStageAiFailureMessage(reply.issue, reply.requestError);
      if (progressed) s.progress += ` 已保留本轮完成的 ${progressed} 条结果。`;
    } else if (s.aiRemaining && progressed) s.progress = `本轮已完成 ${progressed} 条，结果已加入预览。`;
    else if (!progressed && reply.issue === "invalid-response") s.progress = batchStageAiFailureMessage(reply.issue);
    else if (s.aiRemaining) s.progress = "部分结果缺失或未通过校验。";
    else if (recognized.rewriteIncomplete) s.progress = "部分正文未能按要求改写，原文已保留。";
    else if (errors.length || recognized.metadataIncomplete) s.progress = "部分整理结果未通过校验，可在预览中检查。";
    else if (reply.issue) s.progress = "已保留本轮通过校验的结果，请检查导入预览。";
    else if (recognized.unrecognized) s.progress = "有未能识别的内容，请在预览中检查。";
    else s.progress = "整理完成，请检查导入预览。";
  } catch (error) {
    if (!controller.signal.aborted) toast("error", "获取建议失败：" + (error?.message || "未知错误"));
    s.progress = controller.signal.aborted ? stoppedStatus : "未完成，可以重试或手动整理。";
  } finally {
    closeProgress();
    s.busy = false;
    s.abort = null;
    s.aiAction = null;
    s.aiStreaming = false;
    if (batchStageImportViewIsCurrent(s, "batch-import-review")) refresh(s.aiRemaining ? "remaining" : action);
  }
}

async function batchStageCommit(s, mode, refresh) {
  if (s.busy || s.pendingCommit) return;
  if (!batchStageIsWritable()) return toast("error", "剧场库暂不可写，请先处理存储问题");
  const count = batchStageCounts(s);
  const rows = mode === "confirmed" ? count.confirmed : count.selected;
  if (!rows.length) return;
  const reviewCount = rows.filter((r) => r.review || r.duplicate).length;
  const pending = s.pendingText.length + s.pendingJson.length;
  const folderNote = rows.some((row) => row.newFolder) ? "\n会按所选条目的建议创建子文件夹，同一分组下的同名文件夹会复用。" : "";
  const tagNote = rows.some((row) => row.newTags?.length) ? "\n只会为本次写入的条目新建或复用它们保留的建议标签。" : "";
  const ok = await msConfirm(`将追加 ${rows.length} 条剧场，不覆盖已有内容。${folderNote}${tagNote}${reviewCount ? `\n其中 ${reviewCount} 条待检查或疑似重复。` : ""}${pending ? `\n另有 ${pending} 份来源待处理，不会写入。` : ""}${rows.length < count.visible.length ? "\n其余条目仍留在预览。" : ""}`, {title: mode === "confirmed" ? "导入已确认的剧场" : "导入已选剧场", okText: "确认写入"});
  if (!ok || s.busy || s.pendingCommit || !batchStageImportViewIsCurrent(s, "batch-import-review")) return;
  if (!batchStageIsWritable()) return toast("error", "剧场库暂不可写，未导入");
  for (const row of rows) {
    if (row.groupId && row.groupId !== "_new" && !getGroup(row.groupId)) return toast("error", "有剧场的目标分组已不存在，请先修改归属");
    if (row.folderId && !getSubGroup(row.groupId, row.folderId)) return toast("error", "有剧场的目标文件夹已不存在，请先修改归属");
    if (row.newFolder && (!row.groupId || row.folderId || !batchStageAiNewFolderName(row.newFolder))) {
      return toast("error", "有剧场的待建文件夹无效，请先修改归属");
    }
    if (row.tagIds.some((tagId) => !getTag(tagId))) return toast("error", "有剧场的目标标签已不存在，请先修改标签");
  }
  const needsGroup = rows.some((r) => r.groupId === "_new");
  if (needsGroup && !s.newGroupName.trim()) return toast("warning", "请输入新分组名称");
  const newGroup = needsGroup ? createGroup(s.newGroupName.trim(), {deferSave: true}) : null;
  const tagsByName = new Map();
  if (rows.some((row) => row.newTags?.length)) {
    for (const tag of data.settings.definedTags) {
      const key = stageLibraryOrganizeTagKey(tag.name);
      if (!tagsByName.has(key)) tagsByName.set(key, tag);
    }
  }
  for (const row of rows) {
    const groupId = row.groupId === "_new" ? newGroup.id : row.groupId;
    const folder = row.newFolder && stageResolveNamedFolder(getGroup(groupId), row.newFolder);
    const tagIds = new Set(row.tagIds);
    const newTags = batchStageDraftNewTags(row.newTags);
    if (newTags.length) {
      const assigned = new Set(row.tagIds.map((id) => stageLibraryOrganizeTagKey(getTag(id)?.name)));
      for (const name of newTags) {
        const key = stageLibraryOrganizeTagKey(name);
        if (assigned.has(key)) continue;
        let tag = tagsByName.get(key);
        if (!tag) {
          tag = createTag(name, {deferSave: true});
          tagsByName.set(key, tag);
        }
        tagIds.add(tag.id);
      }
    }
    createPrompt({title: row.title.trim() || "未命名", content: row.content, author: row.author, series: row.series, character: row.character,
      groupId, subGroupId: folder?.id || row.folderId, tags: [...tagIds]}, {deferSave: true});
  }
  if (newGroup) {
    s.rows.forEach((r) => { if (r.groupId === "_new") r.groupId = newGroup.id; });
    if (s.targetGroupId === "_new") s.targetGroupId = newGroup.id;
    if (s.aiRemaining) {
      if (s.aiRemaining.groupId === "_new") s.aiRemaining.groupId = newGroup.id;
      if (s.aiRemaining.targetGroupId === "_new") s.aiRemaining.targetGroupId = newGroup.id;
      for (const snapshot of s.aiRemaining.rows) if (snapshot.groupId === "_new") snapshot.groupId = newGroup.id;
    }
    for (const source of s.pendingText) {
      if (source.placement?.groupId === "_new") source.placement = {...source.placement, groupId: newGroup.id};
    }
    s.newGroupName = "";
  }
  for (const row of s.rows) {
    if (!row.newFolder) continue;
    const existing = stageFindNamedFolder(row.groupId && getGroup(row.groupId), row.newFolder);
    if (existing) {
      row.folderId = existing.id;
      delete row.newFolder;
    }
  }
  saveData();
  s.pendingCommit = {rowIds: new Set(rows.map((r) => r.id)), sequence: _stageDirty};
  await batchStageFinishCommit(s, refresh);
}

async function batchStageFinishCommit(s, refresh) {
  if (s.busy || !s.pendingCommit) return;
  s.busy = true;
  refresh();
  const pending = s.pendingCommit;
  try {
    // An unrelated autosave may already be in flight; ensure this batch's sequence is included.
    if (_stageSaved < pending.sequence && await flushSave() && _stageSaved < pending.sequence) await flushSave();
    if (_stageSaved < pending.sequence) return;
    s.rows = s.rows.filter((r) => {
      if (!pending.rowIds.has(r.id)) return true;
      batchStageRememberImportedAuditRange(s, r);
      return false;
    });
    s.pendingCommit = null;
    s.filter = "all";
    s.page = 0;
    toast("success", "已导入 " + pending.rowIds.size + " 条剧场");
    if (batchStageImportViewIsCurrent(s, "batch-import-review") && !s.rows.some(batchStageIsPreviewRow) && !s.pendingText.length && !s.pendingJson.length && !s.errors.length) navigateTo({name: "list"}, true);
  } finally {
    s.busy = false;
    if (batchStageImportViewIsCurrent(s, "batch-import-review")) refresh();
  }
}

// Keep the shared Markdown appearance, but never attach untrusted markup or
// resource URLs to the live document. A template's contents are inert.
function renderBatchStageDraftMarkdown(text) {
  if (!text) return renderMd("");
  const template = document.createElement("template");
  template.innerHTML = renderMd(text);
  const plainTags = /^(?:br|strong|em|del|h[1-6]|blockquote|ul|ol|thead|tbody|tr|th|td)$/;
  const styledTags = {
    hr: ["ms-md-hr"],
    li: ["ms-task", "ms-task-done"],
    table: ["ms-md-table"],
    span: ["ms-quote-text"],
    code: ["ms-ic"],
    pre: ["ms-codeblock"],
    details: ["ms-details"],
    summary: ["ms-summary"],
    div: ["ms-details-body"],
  };
  for (const el of template.content.querySelectorAll("*")) {
    const tag = el.localName;
    if (el.namespaceURI !== "http://www.w3.org/1999/xhtml") {
      el.replaceWith(el.textContent);
    } else if (tag === "img") {
      const alt = el.getAttribute("alt");
      el.replaceWith(alt ? "[图片未加载：" + alt + "]" : "[图片未加载]");
    } else if (tag === "a") {
      el.replaceWith(...el.childNodes);
    } else if (tag === "input") {
      if (!el.classList.contains("ms-task-cb") || el.type !== "checkbox") {
        el.remove();
        continue;
      }
      const checked = el.hasAttribute("checked");
      for (const { name } of Array.from(el.attributes)) el.removeAttribute(name);
      el.setAttribute("type", "checkbox");
      el.setAttribute("class", "ms-task-cb");
      el.setAttribute("disabled", "");
      if (checked) el.setAttribute("checked", "");
    } else if (plainTags.test(tag) || Object.hasOwn(styledTags, tag)) {
      const classes = (styledTags[tag] || []).filter((cls) => el.classList.contains(cls));
      for (const { name } of Array.from(el.attributes)) el.removeAttribute(name);
      if (classes.length) el.className = classes.join(" ");
    } else {
      el.replaceWith(el.textContent);
    }
  }
  return template.innerHTML;
}

function batchStageDetailPending(row) {
  return !row.localDuplicate && !row.confirmed && !row.skipped;
}

function batchStageDetailNextPending(rows, index) {
  for (let i = index + 1; i < rows.length; i++) {
    if (batchStageDetailPending(rows[i])) return rows[i];
  }
  return null;
}

function batchStageDetailCanInclude(row) {
  return !row.localDuplicate && !!(String(row.title || "").trim() || String(row.content || "").trim());
}

function batchStageDetailColor(color) {
  return color && CSS.supports("color", color) ? color : "";
}

function batchStageDetailRefreshDuplicate(rows, row) {
  const key = (content) => String(content || "").replace(/\r\n?/g, "\n").trim();
  const body = key(row.content);
  row.duplicate = !!body && (data.prompts.some((other) => key(other.content) === body) ||
    rows.some((other) => other !== row && key(other.content) === body));
}

function batchStageDetailWarnings(row) {
  const reasons = {
    "missing-title": "缺少标题",
    "missing-content": "缺少正文",
    "unclosed-marker": "未找到对应的结束标记",
    "unexpected-close-marker": "结束标记前没有对应的开始标记",
    "unparsed-fragment": "这段原文未能自动归入剧场",
  };
  const notes = [];
  if (!String(row.title || "").trim()) notes.push(reasons["missing-title"]);
  if (!String(row.content || "").trim()) notes.push(reasons["missing-content"]);
  else if (batchStageAuditOnlyHeading(row)) notes.push("正文仅有标题，可对照原文核实");
  if (row.review && !["missing-title", "missing-content", "未识别到标题", "正文为空"].includes(row.review))
    notes.push(Object.hasOwn(reasons, row.review) ? reasons[row.review] : batchStageReviewMessage(row.review));
  if (row.duplicate) notes.push("疑似重复，请与剧场库中的内容核对");
  return notes;
}

function renderBatchStageDetail(v) {
  const session = v.session;
  const rows = session.rows;
  const visible = rows.filter(batchStageIsPreviewRow);
  const index = visible.findIndex((row) => row.id === v.rowId);
  const row = visible[index];
  if (!row) {
    navigateBack();
    return;
  }

  const warnings = batchStageDetailWarnings(row);
  const notices = warnings.length
    ? `<div class="ms-char-count" style="padding:4px 14px;text-align:left;overflow-wrap:anywhere;"><i class="fa-solid fa-circle-exclamation" aria-hidden="true"></i> ${warnings.map(esc).join(" · ")}</div>`
    : "";
  const pendingGroup = batchStageDetailPendingGroup(session, row);
  if (v.editing) {
    renderBatchStageDetailEditor(v, row, pendingGroup, notices);
    return;
  }

  const title = row.title || "未命名";
  const $p = setupPage(title);
  const $toolbar = $p.find("#ms-toolbar");
  const $body = $p.find("#ms-body");
  const $footer = $p.find("#ms-footer");
  const $count = $p.find("#ms-count");
  $count.text("导入预览");
  $p.off("keydown.ms-preview-nav");

  const render = function () {
    renderBatchStageDetail(v);
    $body.scrollTop(0);
  };
  const goTo = function (other) {
    if (!other) return;
    v.rowId = other.id;
    v.editing = false;
    render();
  };
  const advance = function () {
    const next = batchStageDetailNextPending(visible, index);
    if (next) goTo(next);
    else navigateBack();
  };
  const group = row.groupId === "_new" ? pendingGroup : row.groupId ? getGroup(row.groupId) : null;
  const folder = group && group !== pendingGroup && row.folderId ? getSubGroup(group.id, row.folderId) : null;
  const groupName = group?.name || (row.groupId ? "分组已不存在" : "未分组");
  const proposedFolder = batchStageDraftFolderLabel(row);
  const chip = (icon, name, color) => buildPvChip(icon, name, escAttr(batchStageDetailColor(color)));
  const seriesName = formatStageSeriesName(row.series);
  const meta = chip("fa-folder", groupName, group?.color) +
    (folder ? chip("fa-folder-open", folder.name, folder.color) : proposedFolder ? `<span class="ms-bi-new-folder">${chip("fa-folder-plus", proposedFolder)}</span>` : "") +
    (seriesName ? chip("fa-layer-group", seriesName, "var(--ms-accent)") : "");
  const position = `${index + 1}/${visible.length}`;
  const prev = visible[index - 1];
  const next = visible[index + 1];
  // Navigation skips deduplicated drafts; merging still requires adjacent drafts in the source order.
  const canMergeNext = !!next && rows[rows.indexOf(row) + 1] === next;
  const navButton = (action, label, icon, enabled) =>
    `<button type="button" class="ms-hbtn" data-batch-detail="${action}" title="${label}" aria-label="${label}"${enabled ? "" : ' disabled style="opacity:0.2;"'}><i class="fa-solid ${icon}" aria-hidden="true"></i></button>`;
  $toolbar.html(`<button type="button" class="ms-hbtn" id="ms-go-back" title="返回列表" aria-label="返回列表"><i class="fa-solid fa-angle-left" aria-hidden="true"></i></button>
    <div class="ms-pv-meta ms-bi-detail-meta" title="${escAttr([groupName, folder?.name || proposedFolder, seriesName].filter(Boolean).join(" / "))}">${meta}</div>
    <span style="font-size:10px;color:var(--SmartThemeQuoteColor,#666);flex-shrink:0;white-space:nowrap;">${position}</span>
    ${navButton("prev", "上一条", "fa-angle-up", prev)}${navButton("next", "下一条", "fa-angle-down", next)}`);
  const tagChips = sortTagIds(row.tagIds || []).map((id) => {
    const tag = getTag(id);
    return tag ? `<span class="ms-tag-chip" style="background:${escAttr(batchStageDetailColor(tag.color))};margin-right:4px;">${esc(tag.name)}</span>` : "";
  }).join("");
  const stats = countStats(row.content);
  const status = row.skipped ? "已跳过" : !row.include ? "未纳入导入" : row.confirmed ? "已逐条确认" : v.sequential ? "待逐条确认" : "待导入";
  const category = row.category ? `<div>原分类：${esc(row.category)}</div>` : "";
  const source = row.source ? `<div>来源：${esc(row.source)}${Number.isInteger(row.startLine) && Number.isInteger(row.endLine) ? ` · 原文第 ${row.startLine}${row.endLine === row.startLine ? "" : `–${row.endLine}`} 行` : ""}</div>` : "";
  const unmatched = row.unmatchedTags?.length ? `<div>未匹配标签：${esc(row.unmatchedTags.join("、"))}</div>` : "";
  const mayToggleInclude = row.include || batchStageDetailCanInclude(row);
  const canRestoreOriginal = typeof row.originalContent === "string" && row.originalContent !== row.content;
  $body.html(`
    <div class="ms-preview-actions ms-bi-preview-actions">
      <button type="button" class="ms-pa" data-batch-detail="edit"><i class="fa-solid fa-pen" aria-hidden="true"></i>编辑</button>
      ${(batchStageAuditAnchor(row) || row.auditMapped) ? '<button type="button" class="ms-pa" data-batch-detail="audit"><i class="fa-solid fa-clipboard-check" aria-hidden="true"></i> AI 检查此条</button>' : ""}
      ${row.newFolder ? '<button type="button" class="ms-pa" data-batch-detail="remove-folder"><i class="fa-solid fa-folder-minus" aria-hidden="true"></i>取消文件夹建议</button>' : ""}
      ${row.originalTitle ? '<button type="button" class="ms-pa" data-batch-detail="restore-title"><i class="fa-solid fa-rotate-left" aria-hidden="true"></i>恢复原标题</button>' : ""}
      ${canRestoreOriginal ? '<button type="button" class="ms-pa" data-batch-detail="restore-original"><i class="fa-solid fa-rotate-left" aria-hidden="true"></i>恢复原文</button>' : ""}
      ${canMergeNext ? '<button type="button" class="ms-pa" data-batch-detail="merge"><i class="fa-solid fa-link" aria-hidden="true"></i>与下一条合并</button>' : ""}
      <button type="button" class="ms-pa" data-batch-detail="include" title="${row.include ? "从本次导入中排除此条" : "在本次导入中保留此条"}"${mayToggleInclude ? "" : ' disabled style="opacity:.5;"'}><i class="fa-solid ${row.include ? "fa-minus" : "fa-plus"}" aria-hidden="true"></i>${row.include ? "排除此条" : "纳入导入"}</button>
    </div>
    ${tagChips ? `<div style="padding:6px 14px;">${tagChips}</div>` : ""}
    ${row.newTags?.length ? `<div style="padding:6px 14px;">
      <div class="ms-import-opt-desc">建议新标签（确认导入时新建或复用，点击可移除）</div>
      <div class="ms-tag-row">${row.newTags.map((name, i) => `<button type="button" class="ms-tbtn" data-batch-remove-new-tag="${i}" aria-label="移除建议标签：${escAttr(name)}"><i class="fa-solid fa-xmark" aria-hidden="true"></i> ${esc(name)}</button>`).join("")}</div>
    </div>` : ""}
    <div style="padding:2px 14px;font-size:10px;color:var(--SmartThemeQuoteColor,#666);display:flex;justify-content:space-between;gap:6px;">
      <span>${stats.chars} 字 · ${stats.lines} 行</span><span>${status}</span>
    </div>
    ${source || category || unmatched || row.originalTitle ? `<div style="padding:2px 14px;font-size:11px;color:var(--SmartThemeQuoteColor,#666);overflow-wrap:anywhere;">${row.originalTitle ? `<div>原标题：${esc(row.originalTitle)}</div>` : ""}${source}${category}${unmatched}</div>` : ""}
    ${notices}
    <div class="ms-preview-content">${renderBatchStageDraftMarkdown(row.content)}</div>`);

  const nextPending = v.sequential ? batchStageDetailNextPending(rows, index) : null;
  const canConfirm = v.sequential && batchStageDetailPending(row) && batchStageDetailCanInclude(row);
  const confirmText = row.include ? (nextPending ? "确认并看下一条" : "确认并返回列表") :
    (nextPending ? "纳入并确认 · 下一条" : "纳入并确认 · 返回列表");
  const advanceText = batchStageDetailPending(row)
    ? nextPending ? "跳过" : "跳过并返回"
    : nextPending ? "下一条待确认" : "返回列表";
  $footer.html(`<div class="ms-form-btns ms-bi-footer-actions">
    ${v.sequential ? `<button type="button" class="ms-tbtn" data-batch-detail="advance" title="${batchStageDetailPending(row) ? "跳过此条并取消勾选，之后仍可手动纳入" : "不改变当前条目的状态"}">${advanceText}</button>` : '<button type="button" class="ms-tbtn" data-batch-detail="back"><i class="fa-solid fa-angle-left" aria-hidden="true"></i> 返回列表</button>'}
    ${canConfirm ? `<button type="button" class="ms-tbtn primary" data-batch-detail="confirm" title="${row.include ? "只标记为已确认，不写入剧场库" : "勾选并标记为已确认，不写入剧场库"}"><i class="fa-solid fa-check" aria-hidden="true"></i> ${confirmText}</button>` : ""}
  </div>`).show();

  bindAllEvents();
  $toolbar.on("click.ms", '[data-batch-detail="prev"]', () => goTo(prev));
  $toolbar.on("click.ms", '[data-batch-detail="next"]', () => goTo(next));
  $body.on("click.ms", '[data-batch-detail="edit"]', function () {
    v.editing = true;
    render();
  });
  $body.on("click.ms", "[data-batch-remove-new-tag]", function () {
    const index = Number(this.dataset.batchRemoveNewTag);
    if (!Number.isInteger(index) || !row.newTags?.[index]) return;
    row.newTags.splice(index, 1);
    if (!row.newTags.length) delete row.newTags;
    row.confirmed = false;
    const scrollTop = $body.scrollTop();
    renderBatchStageDetail(v);
    $body.scrollTop(scrollTop);
    ($body.find("[data-batch-remove-new-tag]")[Math.min(index, (row.newTags?.length || 0) - 1)] ||
      $body.find('[data-batch-detail="edit"]')[0])?.focus({preventScroll: true});
  });
  $body.on("click.ms", '[data-batch-detail="audit"]', () => void showBatchStageRowAudit(v, row, render));
  $body.on("click.ms", '[data-batch-detail="remove-folder"]', () => {
    delete row.newFolder;
    row.confirmed = false;
    render();
  });
  $body.on("click.ms", '[data-batch-detail="restore-title"]', () => {
    if (!row.originalTitle) return;
    row.title = row.originalTitle;
    delete row.originalTitle;
    row.confirmed = false;
    render();
    $body.find('[data-batch-detail="edit"]')[0]?.focus({preventScroll: true});
  });
  $body.on("click.ms", '[data-batch-detail="restore-original"]', async function () {
    if (!canRestoreOriginal) return;
    const original = row.originalContent;
    const previous = row.content;
    const ok = await msConfirm("将此条正文替换为 AI 改写前的原文。当前正文（含手动修改）会被覆盖，其他条目不变。", {
      title: "恢复原文", type: "warning", okText: "恢复原文",
    });
    if (!ok || currentView() !== v || v.rowId !== row.id || v.editing || !rows.includes(row) ||
        row.originalContent !== original || row.content !== previous) return;
    row.content = original;
    row.confirmed = false;
    if (!batchStageDetailCanInclude(row)) row.include = false;
    if (["missing-content", "正文为空"].includes(row.review) && original.trim()) row.review = "";
    batchStageDetailRefreshDuplicate(rows, row);
    if (session.dedupEnabled) batchStageUpdateLocalDedup(session);
    render();
  });
  $body.on("click.ms", '[data-batch-detail="include"]', function () {
    if (!mayToggleInclude) return;
    row.include = !row.include;
    row.confirmed = false;
    if (row.include && row.skipped) row.skipped = false;
    const scrollTop = $body.scrollTop();
    renderBatchStageDetail(v);
    $body.scrollTop(scrollTop);
  });
  $body.on("click.ms", '[data-batch-detail="merge"]', async function () {
    if (!canMergeNext) return;
    const ok = await msConfirm("将「" + truncate(next.title || "未命名", 24) + "」的标题和正文追加到当前条目的正文。保留当前条目的归属、标签及勾选状态。", {
      title: "与下一条合并", type: "warning", okText: "合并草稿",
    });
    const mergeIndex = rows.indexOf(row);
    if (!ok || currentView() !== v || v.rowId !== row.id || v.editing ||
        session.rows !== rows || mergeIndex < 0 || rows[mergeIndex + 1] !== next ||
        row.localDuplicate || next.localDuplicate) return;
    batchStageLockAuditRanges(session, row, next);
    (row.auditMergedAnchors ??= []).push(...[batchStageAuditAnchor(next), ...(next.auditMergedAnchors || [])].filter(Boolean));
    const tail = [next.title, next.content].filter(Boolean).join("\n");
    row.content = [row.content, tail].filter(Boolean).join("\n\n");
    row.auditEdited = true;
    row.confirmed = false;
    row.needsTitle = false;
    row.review = "已合并，请核对条目边界";
    rows.splice(mergeIndex + 1, 1);
    batchStageDetailRefreshDuplicate(rows, row);
    if (session.dedupEnabled) batchStageUpdateLocalDedup(session);
    render();
  });
  $footer.on("click.ms", '[data-batch-detail="back"]', navigateBack);
  $footer.on("click.ms", '[data-batch-detail="advance"]', function () {
    if (batchStageDetailPending(row)) {
      row.include = false;
      row.skipped = true;
    }
    advance();
  });
  $footer.on("click.ms", '[data-batch-detail="confirm"]', function () {
    if (!canConfirm) return;
    row.include = true;
    row.confirmed = true;
    advance();
  });
  $p.on("keydown.ms-preview-nav", function (e) {
    if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey ||
        $(e.target).closest("input, textarea, select, button, summary, [contenteditable], .ms-modal-overlay").length)
      return;
    const other = e.key === "ArrowUp" || e.key === "ArrowLeft" ? prev
      : e.key === "ArrowDown" || e.key === "ArrowRight" ? next : null;
    if (other) {
      e.preventDefault();
      goTo(other);
    }
  });
}

function batchStageDetailPendingGroup(session, row) {
  const name = String(session.newGroupName || "").trim();
  if (!name && row.groupId !== "_new") return null;
  return { id: "_new", name: (name || "新分组") + "（待创建）", subGroups: [] };
}

function batchStageDetailSaveFields(session, row, form, initial) {
  let changed = false;
  const update = (key, value) => {
    if (row[key] === value) return;
    row[key] = value;
    changed = true;
  };
  for (const key of ["title", "author", "series"]) {
    if (form[key] === initial[key]) continue;
    const value = form[key].trim();
    if (key === "title" && value !== row.title) {
      row.auditEdited = true;
      delete row.originalTitle;
    }
    update(key, value);
  }
  // Compare against the initial DOM value, not the raw text. Metadata-only
  // edits must not normalize line endings or drop whitespace from the source.
  if (form.content !== initial.content) {
    row.auditEdited = true;
    update("content", form.content);
    batchStageDetailRefreshDuplicate(session.rows, row);
  }
  if (form.groupId !== initial.groupId) update("groupId", form.groupId || null);
  const folder = form.groupId && form.groupId !== "_new" && form.subGroupId &&
    getSubGroup(form.groupId, form.subGroupId) ? form.subGroupId : null;
  if ((row.folderId || null) !== folder) update("folderId", folder);
  if (row.newFolder && (form.groupId !== initial.groupId || folder)) {
    delete row.newFolder;
    changed = true;
  }
  const sameTags = form.tags.length === initial.tags.length && initial.tags.every((id) => form.tags.includes(id));
  if (!sameTags) update("tagIds", [...form.tags]);
  if (form.character !== initial.character) update("character", form.character);
  if (changed) row.confirmed = false;
  if (session.dedupEnabled && changed) batchStageUpdateLocalDedup(session);
  if (!batchStageDetailCanInclude(row)) row.include = row.confirmed = false;
  if ((row.needsTitle || ["missing-title", "未识别到标题"].includes(row.review)) && String(row.title || "").trim()) {
    row.needsTitle = false;
    row.review = row.content.trim() ? "" : "missing-content";
  }
  if (changed && batchStageAuditOnlyHeading(row)) {
    row.review = "heading-only";
    row.include = false;
  } else if (["heading-only", "missing-content", "正文为空"].includes(row.review) && row.content.trim()) {
    row.review = row.title.trim() ? "" : "missing-title";
  }
}

function renderBatchStageDetailEditor(v, row, pendingGroup, notices) {
  const session = v.session;
  const $p = $("#" + PANEL_ID).off("keydown.ms-preview-nav");
  const render = () => {
    renderBatchStageDetail(v);
    $p.find("#ms-body").scrollTop(0);
  };
  const finish = () => {
    v.editing = false;
    render();
  };
  renderEdit(v, {
    prompt: {
      title: row.title || "", content: row.content || "", groupId: row.groupId || "",
      subGroupId: row.groupId === "_new" ? null : row.folderId || null,
      author: row.author, series: row.series, character: row.character, tags: row.tagIds,
    },
    pendingGroup, notices: notices + (row.newFolder ? `<div class="ms-char-count" style="padding:4px 14px;text-align:left;">建议文件夹：${esc(batchStageDraftFolderLabel(row))}。更改归属会清除此建议。</div>` : ""),
    renderMarkdown: renderBatchStageDraftMarkdown,
    onCancel: finish,
    onSave(form, initial) {
      batchStageDetailSaveFields(session, row, form, initial);
      finish();
    },
    async onSplit({ textarea, readEditForm, initialDraft, isDraftEditorCurrent, leaveDraftEditor }) {
      const at = textarea.selectionStart;
      const body = textarea.value;
      if (at !== textarea.selectionEnd || !body.slice(0, at).trim() || !body.slice(at).trim()) {
        toast("warning", "请把光标放在要拆分的位置，两边都需要有正文");
        textarea.focus();
        return;
      }
      const tagNote = row.newTags?.length ? "建议新标签仅保留在原条目。" : "";
      const ok = await msConfirm("光标前的正文留在当前条目，后面的正文变为新条目。新条目会沿用归属、标签、作者、系列和绑定角色，暂不勾选。" + tagNote, {
        title: "拆分导入草稿", okText: "拆分",
      });
      const index = session.rows.indexOf(row);
      if (!ok || !isDraftEditorCurrent() || v.rowId !== row.id || textarea.value !== body || index < 0) return;
      batchStageDetailSaveFields(session, row, readEditForm(), initialDraft);
      // A CRLF is one textarea character but still two in the original source.
      let rawAt = at;
      for (let i = 0; i < rawAt; i++) {
        if (row.content[i] === "\r" && row.content[i + 1] === "\n") {
          rawAt++;
          i++;
        }
      }
      let id;
      const ids = new Set(session.rows.map((other) => other.id));
      if (!Number.isSafeInteger(session.nextRowId) || session.nextRowId < 1) session.nextRowId = 1;
      do id = "r" + session.nextRowId++; while (ids.has(id));
      batchStageLockAuditRanges(session, row);
      const splitRow = {
        id, title: "", content: row.content.slice(rawAt), groupId: row.groupId, folderId: row.folderId,
        ...(row.newFolder ? {newFolder: row.newFolder} : {}),
        tagIds: [...(row.tagIds || [])], author: row.author || "", series: row.series || "", character: row.character || "",
        include: false, confirmed: false, review: "missing-title", source: row.source,
      };
      row.content = row.content.slice(0, rawAt);
      row.confirmed = false;
      session.rows.splice(index + 1, 0, splitRow);
      batchStageDetailRefreshDuplicate(session.rows, row);
      batchStageDetailRefreshDuplicate(session.rows, splitRow);
      leaveDraftEditor();
      v.rowId = splitRow.id;
      render();
      $p.find("#ms-edit-title").focus();
    },
  });
}
