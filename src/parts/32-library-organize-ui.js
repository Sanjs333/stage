let stageLibraryScopeSerial = 0;

function makeStageLibraryScope(target = {}) {
  const branches = [];
  const makeBranch = (name, {group, folder, kind, parent} = {}) => {
    const branch = { index: branches.length, name, group, folder, kind, parent, rows: [] };
    branches.push(branch);
    return branch;
  };
  const groups = new Map();
  const folderOwners = new Map();
  for (const group of data.groups) {
    const branch = makeBranch(group.name || "未命名分组", {group, kind: "group"});
    branch.folders = new Map();
    groups.set(group.id, branch);
    for (const folder of Array.isArray(group.subGroups) ? group.subGroups : []) {
      if (!folder?.id) continue;
      branch.folders.set(folder.id, makeBranch(folder.name || "未命名文件夹", {folder, parent: branch.index, kind: "folder"}));
      if (!folderOwners.has(folder.id)) folderOwners.set(folder.id, new Set());
      folderOwners.get(folder.id).add(branch);
    }
    branch.direct = makeBranch("未分类", {parent: branch.index, kind: "direct"});
  }
  const ungrouped = makeBranch("未分组", {kind: "ungrouped"});
  const dedicated = new Map();
  const rows = [];
  const byId = new Map();
  for (const prompt of data.prompts) {
    if (!isStageLibraryOrganizable(prompt) || byId.has(prompt.id)) continue;
    let group = groups.get(prompt.groupId);
    if (!group && isStageCharacterOnly(prompt)) {
      if (!dedicated.has(prompt.character)) {
        const branch = makeBranch("角色专属 · " + getCharDisplayName(prompt.character), {kind: "character"});
        branch.direct = makeBranch("未分类", {parent: branch.index, kind: "direct"});
        branch.folders = new Map(getCharFolders(prompt.character).map((item) => [item.id,
          makeBranch(item.name, {folder: item, parent: branch.index, kind: "folder"})]));
        dedicated.set(prompt.character, branch);
      }
      group = dedicated.get(prompt.character);
    }
    if (!group) group = ungrouped;
    const folderId = group.kind === "character" ? prompt.charFolderId : prompt.subGroupId;
    const folder = group.folders?.get(folderId) || group.direct;
    const title = prompt.title || "未命名";
    const series = String(prompt.series || "").trim();
    const seriesLabel = formatStageSeriesName(series);
    const path = [group.name, folder?.name, seriesLabel].filter(Boolean).join(" / ");
    const row = { id: prompt.id, index: rows.length, title, path, series, seriesLabel, groupIndex: group.index, folderIndex: folder?.index,
      search: `${title} ${path}`.normalize("NFKC").toLowerCase() };
    rows.push(row);
    byId.set(row.id, row);
    group.rows.push(row);
    folder?.rows.push(row);
  }

  const selected = new Set();
  const expanded = new Set();
  const explicitIds = typeof target.promptIds !== "string" && typeof target.promptIds?.[Symbol.iterator] === "function";
  if (target.promptId != null || explicitIds) {
    if (byId.has(target.promptId)) selected.add(target.promptId);
    if (explicitIds) for (const id of target.promptIds) if (byId.has(id)) selected.add(id);
  } else {
    let group = target.groupId === "_ungrouped" ? ungrouped : groups.get(target.groupId);
    if (target.groupId == null && target.folderId != null) {
      const owners = folderOwners.get(target.folderId);
      if (owners?.size === 1) group = owners.values().next().value;
    }
    // A stale or ambiguous location must not implicitly select its parent or the whole library.
    const branch = target.folderId == null || target.folderId === "" || (group === ungrouped && target.folderId === SUBGROUP_NONE) ? group
      : target.folderId === SUBGROUP_NONE ? group?.direct : group?.folders?.get(target.folderId);
    for (const row of branch?.rows || []) selected.add(row.id);
    if (selected.size && branch.parent != null) {
      expanded.add(branch.parent);
      expanded.add(branch.index);
    }
  }
  if (selected.size === 1) {
    const row = byId.get(selected.values().next().value);
    expanded.add(row.groupIndex);
    if (row.folderIndex != null && branches[row.groupIndex].folders?.size) expanded.add(row.folderIndex);
  }
  return {
    selected, rows, branches, expanded, entryRow: byId.get(target.promptId),
    groups: [...groups.values(), ...dedicated.values(), ungrouped].filter((group) => group.rows.length), query: "",
  };
}

function groupStageLibraryScopeRows(rows) {
  // Like the library, group by the stored name; the display brackets are not part of the grouping rule.
  const blocks = [];
  const series = new Map();
  for (const row of rows) {
    if (!row.seriesLabel) {
      blocks.push([row]);
      continue;
    }
    if (!series.has(row.series)) {
      const block = [];
      series.set(row.series, block);
      blocks.push(block);
    }
    series.get(row.series).push(row);
  }
  return blocks.flat();
}

function renderStageLibraryScope($body, scope, { busy = false, onChange = () => {} } = {}) {
  const ns = ".msStageLibraryScope";
  $body.off(ns);
  if (!scope.rows.length) {
    $body.html('<div class="ms-set-desc">库中没有可整理的剧场。</div>');
    return;
  }

  const prefix = `ms-library-scope-${++stageLibraryScopeSerial}-`;
  const pageSize = 40;
  const disabled = busy ? " disabled" : "";
  let matches = [];
  const leafRows = new Map();

  function listRows(key) {
    if (key === "search") return matches;
    const index = Number(key);
    if (!leafRows.has(index)) leafRows.set(index, groupStageLibraryScopeRows(scope.branches[index].rows));
    return leafRows.get(index);
  }

  function promptMarkup(rows, offset, showPath, end = offset + pageSize) {
    return rows.slice(offset, end).map((row, index) => {
      const inSeries = !showPath && !!row.seriesLabel;
      const heading = inSeries && rows[offset + index - 1]?.series !== row.series
        ? `<div class="ms-ls-series"><i class="fa-solid fa-layer-group" aria-hidden="true"></i><span class="ms-ls-name" title="${escAttr(row.seriesLabel)}">${esc(row.seriesLabel)}</span></div>` : "";
      return `${heading}
      <label class="ms-check-item ms-exp-prompt-item ms-ls-prompt${inSeries ? " ms-ls-in-series" : ""}">
        <input type="checkbox" class="ms-ls-check" data-stage-library-prompt="${row.index}"${scope.selected.has(row.id) ? " checked" : ""}${disabled}>
        <span class="ms-ls-prompt-text"><span class="ms-ls-name" title="${escAttr(row.title)}">${esc(row.title)}</span>${showPath ? `<small class="ms-ls-path ms-ls-name" title="${escAttr(row.path)}">${esc(row.path)}</small>` : ""}</span>
      </label>`;
    }).join("");
  }

  function listMarkup(key) {
    const rows = listRows(key);
    // In the preview's branch, render through the selected row's page before locating it.
    const entryIndex = key !== "search" && scope.entryRow ? rows.indexOf(scope.entryRow) : -1;
    const end = pageSize * Math.max(1, Math.ceil((entryIndex + 1) / pageSize));
    return promptMarkup(rows, 0, key === "search", end) + (rows.length > end
      ? `<button type="button" class="ms-tbtn" data-stage-library-more="${key}" data-offset="${end}">显示更多</button>` : "");
  }

  function branchContents(branch) {
    if (!branch.folders?.size) return listMarkup(branch.index);
    const folders = [...branch.folders.values()].filter((folder) => folder.rows.length);
    if (branch.direct.rows.length) folders.push(branch.direct);
    return folders.map(branchMarkup).join("");
  }

  function branchMarkup(branch) {
    const expanded = scope.expanded.has(branch.index);
    const group = branch.group;
    const isIP = !!group && isIPGroup(group);
    const avatar = group && (isIP || (group.iconMode === "custom" && group.iconUrl) || (group.iconMode === "char" && group.iconCharKey));
    const color = group?.color || branch.folder?.color;
    const icon = avatar ? buildGroupAvatarHTML(group, 20) : `<i class="fa-solid ${branch.kind === "folder" ? "fa-folder-open" : branch.kind === "character" ? "fa-user-tag" : group ? "fa-folder" : "fa-inbox"}" aria-hidden="true"${color ? ` style="color:${escAttr(color)};"` : ""}></i>`;
    const name = branch.parent == null ? branch.name : `${scope.branches[branch.parent].name} / ${branch.name}`;
    return `<div>
      <div class="ms-exp-group-toggle${branch.parent == null ? "" : " ms-ls-folder"}" data-stage-library-row>
        <i class="fa-solid fa-angle-right ms-exp-arrow${expanded ? " open" : ""}" aria-hidden="true"></i>
        <input type="checkbox" class="ms-ls-check" aria-label="选择${escAttr(name)}中的全部剧场" data-stage-library-check="${branch.index}"${disabled}>
        ${icon}<button type="button" class="ms-ls-branch" data-stage-library-branch="${branch.index}" aria-controls="${prefix}${branch.index}" aria-expanded="${expanded}">
          <span class="ms-ls-name" title="${escAttr(branch.name)}">${esc(branch.name)}</span>${isIP ? '<small class="ms-ls-ip">IP</small>' : ""}<span class="ms-exp-gcnt" data-stage-library-total></span>
        </button>
      </div>
      <div class="ms-exp-group-body${expanded ? " open" : ""}" id="${prefix}${branch.index}">${expanded ? branchContents(branch) : ""}</div>
    </div>`;
  }

  $body.html(`<div class="ms-library-scope">
    <div class="ms-form-row ms-ls-toolbar">
      <label class="ms-check-item"><input type="checkbox" class="ms-ls-check" data-stage-library-all${disabled}>全部剧场 (${scope.rows.length})</label>
      <input type="search" class="ms-search" data-stage-library-search aria-label="搜索剧场名称、分组、文件夹或系列" placeholder="搜索剧场、分组、文件夹、系列" value="${escAttr(scope.query)}">
    </div>
    <div class="ms-set-desc ms-ls-search-status" role="status" data-stage-library-search-status></div>
    <div data-stage-library-browse>${scope.groups.map(branchMarkup).join("")}</div>
    <div class="ms-ls-results" data-stage-library-results hidden></div>
  </div>`);
  const $picker = $body.find(".ms-library-scope");
  const $browse = $picker.find("[data-stage-library-browse]");
  const $results = $picker.find("[data-stage-library-results]");
  const $status = $picker.find("[data-stage-library-search-status]");
  const all = $picker.find("[data-stage-library-all]")[0];

  function syncSelection() {
    const count = scope.selected.size;
    all.checked = count === scope.rows.length;
    all.indeterminate = count > 0 && count < scope.rows.length;
    $picker.find("[data-stage-library-prompt]").each(function () {
      this.checked = scope.selected.has(scope.rows[this.dataset.stageLibraryPrompt].id);
    });
    $picker.find("[data-stage-library-check]").each(function () {
      const branch = scope.branches[this.dataset.stageLibraryCheck];
      const total = branch.rows.length;
      let selected = 0;
      for (const row of branch.rows) if (scope.selected.has(row.id)) selected++;
      this.checked = selected === total;
      this.indeterminate = selected > 0 && selected < total;
      this.parentElement.querySelector("[data-stage-library-total]").textContent = `(${selected}/${total})`;
    });
  }

  function refreshSearch() {
    const query = scope.query.normalize("NFKC").toLowerCase().trim();
    $browse.prop("hidden", !!query);
    $results.prop("hidden", !query);
    if (query) {
      const terms = query.split(/\s+/);
      matches = scope.rows.filter((row) => terms.every((term) => row.search.includes(term)));
      $status.text(matches.length ? `找到 ${matches.length} 条剧场` : "没有匹配的剧场");
      $results.html(listMarkup("search"));
    } else {
      matches = [];
      $status.empty();
      $results.empty();
    }
  }

  function changeSelection(rows, checked) {
    let changed = false;
    for (const { id } of rows) {
      if (checked === scope.selected.has(id)) continue;
      if (checked) scope.selected.add(id);
      else scope.selected.delete(id);
      changed = true;
    }
    syncSelection();
    if (changed) onChange();
  }

  $body.on(`input${ns}`, "[data-stage-library-search]", function () {
    scope.query = this.value;
    refreshSearch();
  }).on(`click${ns}`, "[data-stage-library-row]", function (event) {
    if (event.target.matches("input")) return;
    const button = this.querySelector("[data-stage-library-branch]");
    const index = Number(button.dataset.stageLibraryBranch);
    const expanded = !scope.expanded.has(index);
    const content = this.nextElementSibling;
    if (expanded) {
      scope.expanded.add(index);
      if (!content.hasChildNodes()) {
        $(content).html(branchContents(scope.branches[index]));
        syncSelection();
      }
    } else {
      scope.expanded.delete(index);
    }
    content.classList.toggle("open", expanded);
    button.setAttribute("aria-expanded", String(expanded));
    this.querySelector(".ms-exp-arrow").classList.toggle("open", expanded);
  }).on(`click${ns}`, "[data-stage-library-more]", function () {
    const key = this.dataset.stageLibraryMore;
    const rows = listRows(key);
    const offset = Number(this.dataset.offset);
    if (offset >= rows.length) return;
    const parent = this.parentElement;
    $(this).before(promptMarkup(rows, offset, key === "search"));
    if (offset + pageSize >= rows.length) $(this).remove();
    else this.dataset.offset = offset + pageSize;
    parent.querySelector(`[data-stage-library-prompt="${rows[offset].index}"]`)?.focus();
  }).on(`change${ns}`, "[data-stage-library-prompt]", function () {
    if (!busy) changeSelection([scope.rows[this.dataset.stageLibraryPrompt]], this.checked);
  }).on(`change${ns}`, "[data-stage-library-check]", function () {
    if (!busy) changeSelection(scope.branches[this.dataset.stageLibraryCheck].rows, this.checked);
  }).on(`change${ns}`, "[data-stage-library-all]", function () {
    if (!busy) changeSelection(scope.rows, this.checked);
  });
  refreshSearch();
  syncSelection();
}

const STAGE_LIBRARY_REVIEW_PAGE = 12;

function isStageLibraryOrganizable(prompt) {
  return !!prompt && typeof prompt.id === "string" && !prompt.id.startsWith("_builtin_") &&
    prompt.groupId !== "_builtin_guide_group" && typeof prompt.content === "string" && !!prompt.content.trim();
}

function openStageLibraryOrganize(target = {}) {
  if (!data.prompts.some(isStageLibraryOrganizable)) return toast("info", "暂无可整理的剧场");
  if (target.promptId && !isStageLibraryOrganizable(getPrompt(target.promptId))) return;
  const scope = makeStageLibraryScope(target);
  const view = {name: "library-organize", scope, phase: "scope", page: 0, results: []};
  navigateTo(view);
  // Navigate first: renderView restores the panel's scroll after rendering the scope.
  if (!scope.entryRow || currentView() !== view) return;
  const $panel = $("#" + PANEL_ID);
  const body = $panel.find("#ms-body")[0];
  const label = body?.querySelector(`[data-stage-library-prompt="${scope.entryRow.index}"]`)?.closest(".ms-ls-prompt");
  if (!label) return;
  const zoom = body.currentCSSZoom || parseFloat(getComputedStyle($panel[0]).zoom) || 1;
  const top = (label.getBoundingClientRect().top - body.getBoundingClientRect().top) / zoom;
  body.scrollTop += top - body.clientTop - body.clientHeight * 0.25;
}

function guardStageLibraryOrganizeBack(v) {
  if (v.busy || v.confirming) {
    toast("info", v.abort ? "请先停止整理" : "请等当前操作完成");
    return true;
  }
  if (v._discardApproved || (!v.pending && !v.results.length && !v.batch?.remaining.size)) return false;
  v.confirming = true;
  msConfirm(v.pending ? "已提交的改动尚未确认保存。离开后将放弃本次预览和待整理条目。" :
    "离开后将放弃本次预览和待整理条目，已保存的改动不受影响。", {
    title: "离开整理预览？", type: "warning", okText: "离开",
  }).then((ok) => {
    if (!ok || currentView() !== v) return;
    v._discardApproved = true;
  }).finally(() => {
    v.confirming = false;
    if (v._discardApproved && currentView() === v) navigateBack();
  });
  return true;
}

function stageLibrarySnapshot(prompt) {
  return {id: prompt.id, title: String(prompt.title || ""), content: prompt.content, groupId: prompt.groupId || "",
    folderId: prompt.subGroupId || "", series: String(prompt.series || ""), tagIds: [...(prompt.tags || [])]};
}

function stageLibrarySelection(v) {
  return data.prompts.filter((prompt) => v.scope.selected.has(prompt.id) && isStageLibraryOrganizable(prompt));
}

function stageLibraryCatalogs(rows) {
  const scopes = new Map();
  for (const row of rows) {
    if (scopes.has(row.groupId)) continue;
    const group = row.groupId ? getGroup(row.groupId) : null;
    const seriesEligible = !row.groupId || !!group;
    scopes.set(row.groupId, {
      name: group?.name || (row.groupId ? "分组已不存在" : "无普通分组"),
      folders: group && isSubGroupEnabled(group) ? getSubGroups(group).map(({id, name}) => ({id, name})) : [],
      folderEligible: !!group,
      series: seriesEligible ? batchStageSeriesOptions(row.groupId) : [], seriesEligible,
    });
  }
  return scopes;
}

function makeStageLibraryOrganizePlan(rows, authorization) {
  const {tagIds, allowNewTags, ...options} = authorization;
  // Refresh only the confirmed IDs for sending. The full catalog is for local deduplication only.
  const knownTags = data.settings.definedTags;
  const catalog = batchStageAiCatalog(knownTags, batchStageAiIsGenericTagName);
  const tags = tagIds.map((id) => catalog.get(id)).filter(Boolean);
  return planStageLibraryOrganize(rows, {scopes: stageLibraryCatalogs(rows), tags, knownTags, allowNewTags: allowNewTags === true, ...options});
}

function confirmStageLibraryOrganize(rows) {
  const scopes = stageLibraryCatalogs(rows);
  const tags = [...batchStageAiCatalog(data.settings.definedTags, batchStageAiIsGenericTagName).values()];
  const newFolder = rows.some((row) => scopes.get(row.groupId).folderEligible);
  const newSeries = rows.some((row) => scopes.get(row.groupId).seriesEligible);
  const prefix = "ms-lo";
  const switches = [
    ["folders", "发送已有子文件夹", "", newFolder],
    ["new-folder", "允许建议新文件夹", "", newFolder],
    ["series", "发送已有系列", "", newSeries],
    ["new-series", "允许建议新系列", "", newSeries],
    ["library-new-tags", "允许建议新标签", "", true],
    ["stream", "流式接收", "", true],
  ];
  return showModal({
    title: `AI 整理 · ${rows.length} 条`, iconType: "question", cancelValue: null,
    body: `<div class="ms-modal-message">所选内容将发送至当前API模型处理</div>
      ${renderStageAiOrganizeOptions(prefix, switches, tags, {showTagDescription: false})}
      ${renderStageAiOrganizePreferenceFields(prefix, "例如：精简重复段落，保留角色设定。", {
        preferencesHelp: "用于标签、文件夹、系列及标题命名（不改写正文）。",
        preferencesExample: "例如：条目较多时按场景细分子文件夹，根据剧场内容划分同系列、对分类、标签的要求等。",
        bodyHelp: "仅按此处要求改写正文，留空则保留原文。",
      })}
      <div class="ms-import-opt-desc">调整文件夹或系列时，AI将参考条目的现有分类。</div>
      <div class="ms-import-opt-desc">发送已有标签后，AI可建议增删标签，但不会删除标签定义。</div>
      <div class="ms-import-opt-desc">同系列中同名但内容不同的条目，AI可建议区分标题，确认后才会生效。</div>
      <div class="ms-import-opt-desc ms-bi-ai-error" id="ms-lo-error" role="alert"></div>`,
    onShow: ($modal, _close, fit) => bindStageAiOrganizeControls($modal, fit),
    onEscape: dismissStageAiPromptPopup,
    buttons: [{text: "取消", value: null}, {text: "开始整理", primary: true, cls: "primary", action: ($modal) => {
      const {preferences, tags: selectedTags} = readStageAiOrganizeOptions($modal, prefix, switches, tags);
      const authorization = {
        tagIds: selectedTags.map(({id}) => id), allowNewTags: preferences["library-new-tags"] === true,
        sendFolders: preferences.folders === true, allowNewFolder: preferences["new-folder"] === true,
        sendSeries: preferences.series === true, allowNewSeries: preferences["new-series"] === true,
        ...readStageAiOrganizeInstructions($modal, prefix),
      };
      const plan = makeStageLibraryOrganizePlan(rows, authorization);
      if (!plan.issue) {
        rememberStageAiOrganizePreferences(preferences);
        return {plan, authorization, stream: preferences.stream === true};
      }
      $modal.find("#ms-lo-error").text("请开启一项可用的整理选项，或填写整理偏好或正文改写要求。未发送请求。");
      return false;
    }}],
  });
}

function stageLibrarySamePrompt(current, before) {
  if (!isStageLibraryOrganizable(current)) return false;
  return String(current.title || "") === before.title && current.content === before.content &&
    (current.groupId || "") === before.groupId && (current.subGroupId || "") === before.folderId &&
    String(current.series || "") === before.series && (current.tags || []).length === before.tagIds.length &&
    before.tagIds.every((tag, i) => tag === current.tags[i]);
}

function stageLibraryTagNameIndex() {
  const byName = new Map();
  for (const tag of data.settings.definedTags) {
    const key = stageLibraryOrganizeTagKey(tag.name);
    if (tag.id && key && !byName.has(key)) byName.set(key, tag);
  }
  return byName;
}

function stageLibraryIdea(before, suggestion, allowNewTags) {
  const tags = [...new Set((suggestion.tagIds || []).filter((id) => !before.tagIds.includes(id)))];
  const removedTags = [...new Set((suggestion.removeTagIds || []).filter((id) => before.tagIds.includes(id)))];
  const newTags = new Map();
  if (allowNewTags === true && Array.isArray(suggestion.newTags)) {
    for (const value of suggestion.newTags) {
      const name = typeof value === "string" ? stageLibraryOrganizeNewTagName(value) : "";
      if (!name) continue;
      const key = stageLibraryOrganizeTagKey(name);
      if (key && !newTags.has(key)) newTags.set(key, name);
    }
  }
  const folderId = before.groupId && Object.hasOwn(suggestion, "folderId") ? suggestion.folderId : undefined;
  const newFolder = before.groupId && folderId === undefined ? batchStageAiNewFolderName(suggestion.newFolder) : "";
  const series = typeof suggestion.series === "string" ? suggestion.series : undefined;
  const content = typeof suggestion.content === "string" && suggestion.content.trim() && suggestion.content !== before.content ? suggestion.content : null;
  const newTitle = stageAiExistingTitle(suggestion.newTitle, before.title);
  if (folderId === undefined && !newFolder && series === undefined && !tags.length && !removedTags.length &&
      !newTags.size && content === null && !newTitle) return null;
  return {before, tags, removedTags, newTags: [...newTags.values()], allowNewTags: allowNewTags === true, folderId, newFolder, series, newTitle, content,
    selected: stageLibrarySamePrompt(getPrompt(before.id), before)};
}

function stageLibraryPatch(entry) {
  const {before} = entry;
  if (!stageLibrarySamePrompt(getPrompt(before.id), before)) return null;
  const patch = {};
  const group = before.groupId ? getGroup(before.groupId) : null;
  if (group) {
    if (entry.folderId === null && before.folderId) patch.subGroupId = null;
    else if (entry.folderId && entry.folderId !== before.folderId && isSubGroupEnabled(group) && getSubGroup(group.id, entry.folderId)) {
      patch.subGroupId = entry.folderId;
    } else if (entry.newFolder) {
      const folder = stageFindNamedFolder(group, entry.newFolder);
      if (!folder) patch.newFolder = entry.newFolder;
      else if (folder.id !== before.folderId) patch.subGroupId = folder.id;
    }
  }
  if (entry.series !== undefined && entry.series !== before.series && (!before.groupId || group)) patch.series = entry.series;
  if (entry.tags.length || entry.removedTags.length || entry.newTags.length) {
    const removed = new Set(entry.removedTags);
    const ids = new Set(before.tagIds.filter((id) => !removed.has(id)));
    const originalCount = ids.size;
    // With new tags enabled, returned IDs can also be resolved from proposed names.
    // Otherwise existing-tag suggestions retain the normal exact-ID semantics.
    const nameKeys = entry.allowNewTags
      ? new Set([...ids].map(getTag).filter(Boolean).map((tag) => stageLibraryOrganizeTagKey(tag.name))) : null;
    for (const id of entry.tags) {
      const tag = getTag(id);
      if (!tag || ids.has(id) || removed.has(id)) continue;
      const key = nameKeys ? stageLibraryOrganizeTagKey(tag.name) : "";
      if (key && nameKeys.has(key)) continue;
      ids.add(id);
      if (key) nameKeys.add(key);
    }
    if (removed.size || ids.size > originalCount) patch.tags = [...ids];
    // Keep the reviewed names stable even if a matching tag appears while the confirmation is open.
    if (nameKeys && entry.newTags.length) {
      const newTags = entry.newTags.filter((name) => !nameKeys.has(stageLibraryOrganizeTagKey(name)));
      if (newTags.length) patch.newTags = newTags;
    }
  }
  if (entry.newTitle) patch.title = entry.newTitle;
  if (entry.content !== null && entry.content !== before.content && entry.content.trim()) patch.content = entry.content;
  return Object.keys(patch).length ? patch : null;
}

function renderStageLibraryReviewUpdate(v, focus) {
  const $body = $("#" + PANEL_ID).find("#ms-body");
  const scroll = $body.scrollTop();
  renderStageLibraryOrganize(v, focus);
  $body.scrollTop(scroll);
}

async function startStageLibraryOrganize(v) {
  if (v.busy || v.confirming || v.phase !== "scope") return;
  const rows = stageLibrarySelection(v).map(stageLibrarySnapshot);
  if (!rows.length) return;
  v.confirming = true;
  let confirmed;
  try { confirmed = await confirmStageLibraryOrganize(rows); }
  finally { v.confirming = false; }
  if (!confirmed || currentView() !== v) return;
  if (rows.some((row) => !stageLibrarySamePrompt(getPrompt(row.id), row))) {
    v.status = "所选剧场已变化，请检查范围后重新开始。";
    v.aiFailureResponse = null;
    renderStageLibraryOrganize(v, "#ms-lo-start");
    return;
  }
  // Use the confirmed order for card actions. Each new plan has its own local row indexes.
  const round = rows.map((before, index) => ({index, before}));
  v.batch = {
    authorization: confirmed.authorization, stream: confirmed.stream, completed: 0, skipped: 0,
    remaining: new Map(round.map(({index, before: {id, groupId, folderId}}) => [index, {id, groupId, folderId}])),
  };
  v.aiFailureResponse = null;
  return executeStageLibraryOrganize(v, round, confirmed.plan, false);
}

function continueStageLibraryOrganize(v) {
  if (v.busy || v.pending || v.confirming || v.phase !== "review" || !v.batch?.remaining.size) return;
  const {remaining, authorization} = v.batch;
  const round = [];
  for (const [index, {id, groupId, folderId}] of remaining) {
    const prompt = getPrompt(id);
    // Retain the original scope: do not send deleted entries or entries moved elsewhere.
    if (!isStageLibraryOrganizable(prompt) || (prompt.groupId || "") !== groupId || (prompt.subGroupId || "") !== folderId) {
      remaining.delete(index);
      v.batch.skipped++;
    } else round.push({index, before: stageLibrarySnapshot(prompt)});
  }
  const plan = round.length ? makeStageLibraryOrganizePlan(round.map(({before}) => before), authorization) : null;
  if (!plan || plan.issue === "empty") {
    v.batch.skipped += remaining.size;
    remaining.clear();
    v.status = "没有符合当前整理选项的待处理条目。";
    renderStageLibraryReviewUpdate(v, "#ms-lo-heading");
    return;
  }
  if (plan.issue) {
    v.status = "无法准备待整理条目，未发送请求。";
    renderStageLibraryReviewUpdate(v, "#ms-lo-heading");
    return;
  }
  return executeStageLibraryOrganize(v, round, plan, true);
}

function mergeStageLibraryOrganizeRound(v, round, reply) {
  const {suggestions, requestedIndexes, completedIndexes, remainingIndexes} = reply;
  if (![suggestions, requestedIndexes, completedIndexes, remainingIndexes].every(Array.isArray)) {
    throw new Error("整理结果缺少条目状态");
  }
  const requested = new Set(requestedIndexes);
  const completed = new Set(completedIndexes);
  const pending = new Set(remainingIndexes);
  const byIndex = new Map(suggestions.map((item) => [item.index, item]));
  const batch = v.batch;
  round.forEach(({index, before}, localIndex) => {
    if (!batch.remaining.has(index)) return;
    if (!requested.has(localIndex)) {
      batch.remaining.delete(index);
      batch.skipped++;
      return;
    }
    if (!completed.has(localIndex) || pending.has(localIndex)) return;
    const suggestion = byIndex.get(localIndex);
    const idea = suggestion && stageLibraryIdea(before, suggestion, batch.authorization.allowNewTags);
    if (idea) v.results.push({index, ...idea});
    batch.remaining.delete(index);
    batch.completed++;
  });
  v.results.sort((a, b) => a.index - b.index);
}

function stopStageLibraryOrganize(v) {
  if (!v.abort || v.abort.signal.aborted) return;
  v.abort.abort();
  v.status = "正在停止整理…";
  const status = $("#" + PANEL_ID).find("#ms-lo-stream-status-text")[0];
  if (status) status.textContent = v.status;
  // Keep keyboard focus on the stop button until the preview is restored.
  $("#" + PANEL_ID).find("#ms-lo-stop").attr("aria-disabled", "true");
}

async function executeStageLibraryOrganize(v, round, plan, retrying) {
  const {stream} = v.batch;
  const abort = new AbortController();
  v.abort = abort;
  v.busy = true;
  v.streaming = stream;
  const {close: closeProgress, ...progress} = trackStageAiProgress({
    signal: abort.signal, stream, waiting: stream ? "等待首段正文…" : `正在整理 ${round.length} 条剧场…`,
    isCurrent: () => v.abort === abort && currentView() === v,
    setStatus: (label) => {
      v.status = label;
      $("#" + PANEL_ID).find("#ms-lo-stream-status-text").text(label);
    },
  });
  try {
    if (retrying) renderStageLibraryReviewUpdate(v, "#ms-lo-stop");
    else renderStageLibraryOrganize(v, "#ms-lo-stop");
    const reply = await runStageLibraryOrganize(plan, {signal: abort.signal, stream, ...progress});
    mergeStageLibraryOrganizeRound(v, round, reply);
    const remaining = v.batch.remaining.size;
    const hasErrors = reply.errors?.length > 0;
    if (reply.response) v.aiFailureResponse = reply.response;
    else if (!abort.signal.aborted && !reply.issue && !remaining && !hasErrors) v.aiFailureResponse = null;
    if (abort.signal.aborted) v.status = "已停止整理。";
    else if (reply.issue === "request-failed" || reply.issue === "host-stopped" || reply.issue === "empty-response") {
      v.status = batchStageAiFailureMessage(reply.issue, reply.requestError);
    }
    else if (reply.issue === "cancelled") v.status = "整理已中止。";
    else if (reply.issue === "invalid-response") v.status = "未收到有效的整理结果。";
    else if (remaining) v.status = "部分结果缺失或无效。";
    else {
      v.status = !v.results.length ? (v.batch.skipped ? "没有待应用的整理建议。" : "整理已完成，无需应用改动。") : "";
      if (reply.issue || hasErrors) v.status += "已忽略无效的整理结果。";
    }
  } catch (error) {
    v.status = abort.signal.aborted ? "已停止整理。" : `整理未完成：${error?.message || "未知错误"}`;
  } finally {
    closeProgress();
    v.abort = null;
    v.busy = false;
    v.streaming = false;
    v.phase = "review";
    if (currentView() === v) {
      if (retrying) renderStageLibraryReviewUpdate(v, v.batch.remaining.size ? "#ms-lo-continue" : "#ms-lo-heading");
      else {
        renderStageLibraryOrganize(v, "#ms-lo-heading");
        $("#" + PANEL_ID).find("#ms-body").scrollTop(0);
      }
    }
  }
}

function stageLibrarySelectedIdeas(v) {
  return v.results.filter((entry) => entry.selected && stageLibraryPatch(entry));
}

async function applyStageLibraryOrganize(v) {
  if (v.busy || v.pending || v.confirming || v.phase !== "review") return;
  if (!batchStageIsWritable()) return toast("error", "剧场库暂不可写，请先处理存储问题");
  const proposals = v.results.flatMap((entry) => {
    const patch = entry.selected && stageLibraryPatch(entry);
    return patch ? [{entry, patch}] : [];
  });
  if (!proposals.length) return renderStageLibraryOrganize(v);
  const rewrites = proposals.filter(({patch}) => Object.hasOwn(patch, "content")).length;
  const renames = proposals.filter(({patch}) => Object.hasOwn(patch, "title")).length;
  const folders = proposals.filter(({patch}) => Object.hasOwn(patch, "subGroupId") || patch.newFolder).length;
  const newFolders = proposals.some(({patch}) => patch.newFolder);
  const folderNote = folders ? `其中 ${folders} 条会调整文件夹位置。${newFolders ? "缺少的文件夹会新建，同名文件夹会复用。" : ""}` : "";
  const seriesChanges = proposals.filter(({patch}) => Object.hasOwn(patch, "series")).length;
  const tagged = proposals.filter(({patch}) => patch.tags || patch.newTags).length;
  const removedTags = proposals.filter(({entry, patch}) => patch.tags && entry.before.tagIds.some((id) => !patch.tags.includes(id))).length;
  const namedTags = proposals.some(({patch}) => patch.newTags);
  const tagNote = tagged ? `其中 ${tagged} 条会调整标签${removedTags ? `（${removedTags} 条含移除标签）` : ""}。${namedTags ? "缺少的标签会新建，同名标签会复用。" : ""}` : "";
  v.confirming = true;
  let apply;
  try {
    apply = await msConfirm(`将应用 ${proposals.length} 条剧场的整理建议。${folderNote}${seriesChanges ? `其中 ${seriesChanges} 条会调整系列归属。` : ""}${tagNote}${renames ? `其中 ${renames} 条会更新标题。` : ""}${rewrites ? `其中 ${rewrites} 条会更新正文。` : ""}未选中的剧场不会修改。`, {
      title: "应用整理建议？", okText: "确认应用",
    });
  } finally { v.confirming = false; }
  if (!apply || currentView() !== v || v.busy || !batchStageIsWritable()) return;
  // Validate every selected row before creating anything shared by more than one proposal.
  const valid = proposals.filter(({entry, patch}) => {
    if (!entry.selected) return false;
    const current = stageLibraryPatch(entry);
    if (current && JSON.stringify(current) === JSON.stringify(patch)) return true;
    entry.selected = false;
    return false;
  });
  const applied = new Set();
  const tagsByName = valid.some(({patch}) => patch.newTags) ? stageLibraryTagNameIndex() : null;
  for (const {entry, patch: {newFolder, newTags, ...patch}} of valid) {
    if (newFolder) {
      const group = getGroup(entry.before.groupId);
      const folder = group && stageResolveNamedFolder(group, newFolder);
      if (!folder?.id) {
        entry.selected = false;
        continue;
      }
      patch.subGroupId = folder.id;
    }
    if (newTags) {
      const ids = new Set(patch.tags ?? entry.before.tagIds);
      for (const name of newTags) {
        const key = stageLibraryOrganizeTagKey(name);
        let tag = tagsByName.get(key);
        if (!tag) {
          tag = createTag(name, {deferSave: true});
          tagsByName.set(key, tag);
        }
        ids.add(tag.id);
      }
      patch.tags = [...ids];
    }
    updatePrompt(entry.before.id, patch, {deferSave: true});
    applied.add(entry.before.id);
  }
  if (applied.size !== proposals.length) v.status = "部分剧场或整理选项已变化，已跳过，请检查剩余条目。";
  if (!applied.size) return renderStageLibraryOrganize(v);
  saveData();
  v.pending = {applied, sequence: _stageDirty};
  await finishStageLibraryOrganize(v);
}

async function finishStageLibraryOrganize(v) {
  if (v.busy || !v.pending) return;
  v.busy = true;
  renderStageLibraryReviewUpdate(v, "#ms-lo-heading");
  const {applied, sequence} = v.pending;
  let leave = false;
  try {
    if (_stageSaved < sequence && await flushSave() && _stageSaved < sequence) await flushSave();
    if (_stageSaved < sequence) return;
    v.pending = null;
    v.results = v.results.filter((entry) => !applied.has(entry.before.id));
    toast("success", `已整理 ${applied.size} 条剧场`);
    leave = !v.results.length && !v.batch?.remaining.size;
  } finally {
    v.busy = false;
    if (currentView() === v) {
      if (leave) navigateBack();
      else renderStageLibraryReviewUpdate(v, v.pending ? "#ms-lo-retry" : v.batch?.remaining.size ? "#ms-lo-continue" : "#ms-lo-heading");
    }
  }
}

function renderStageLibraryIdea(entry, disabled, tagsByName) {
  const {before} = entry;
  const patch = stageLibraryPatch(entry);
  const group = before.groupId && getGroup(before.groupId);
  const folder = group && patch?.subGroupId ? getSubGroup(group.id, patch.subGroupId) : null;
  const active = !!(patch && entry.selected);
  const title = before.title || "未命名";
  const existingSeries = before.series && formatStageSeriesName(before.series);
  const unavailable = !stageLibrarySamePrompt(getPrompt(before.id), before) ? "剧场已变化，无法应用" : "没有可应用的改动";
  const chips = [
    ...(folder ? [buildPvChip("fa-folder-open", `移至 · ${folder.name}`)] : patch?.subGroupId === null
      ? [buildPvChip("fa-folder-open", "移回分组顶层")] : patch?.newFolder ? [
        `<span class="ms-lo-new-folder" title="${escAttr(patch.newFolder)}">${buildPvChip("fa-folder-plus", `移至新文件夹 · ${patch.newFolder}`)}</span>`,
      ] : []),
    ...(patch?.series !== undefined ? [buildPvChip("fa-layer-group", patch.series
      ? `归入系列 · ${formatStageSeriesName(patch.series)}` : "移出原系列")] : []),
    ...(patch?.tags || []).filter((id) => !before.tagIds.includes(id)).map((id) => buildPvChip("fa-tag", `添加标签 · ${getTag(id).name}`)),
    ...(patch?.tags ? before.tagIds.filter((id) => !patch.tags.includes(id)).map((id) =>
      buildPvChip("fa-tag", `移除标签 · ${getTag(id)?.name || id}`)) : []),
    ...(patch?.newTags || []).map((name) => {
      const existing = tagsByName?.get(stageLibraryOrganizeTagKey(name));
      const label = existing ? `复用标签 · ${existing.name}` : `待新建标签 · ${name}`;
      const removeLabel = escAttr(`移除建议（${label}）`);
      return `<button type="button" class="ms-tbtn ms-pv-chip" data-lo-remove-new-tag="${entry.index}" data-lo-new-tag-index="${entry.newTags.indexOf(name)}"
        aria-label="${removeLabel}" title="${removeLabel}"${disabled}><span class="ms-pv-chip-label">${esc(label)}</span><i class="fa-solid fa-xmark" aria-hidden="true"></i></button>`;
    }),
    ...(patch?.title ? [`<button type="button" class="ms-tbtn ms-pv-chip" data-lo-keep-title="${entry.index}"
      aria-label="保留原标题，不使用建议标题：${escAttr(patch.title)}" title="点击保留原标题"${disabled}><span class="ms-pv-chip-label">建议标题：${esc(patch.title)}</span><i class="fa-solid fa-xmark" aria-hidden="true"></i></button>`] : []),
    ...(entry.content !== null ? [buildPvChip("fa-pen", "正文改写")] : []),
  ];
  return `<article class="ms-card ms-bi-row ms-lo-idea${active ? " selected" : ""}">
    <button type="button" class="ms-card-check" data-lo-toggle="${entry.index}" aria-pressed="${active}"
      aria-label="${active ? "取消选择" : "选择"} ${escAttr(title)}"${!patch || disabled ? " disabled" : ""}>
      <i class="fa-solid fa-check" aria-hidden="true"></i></button>
    <div class="ms-card-info"><div class="ms-card-title" id="ms-lo-idea-title-${entry.index}" tabindex="-1">${esc(title)}</div>
      <div class="ms-card-meta">${esc(group?.name || (isStageCharacterOnly(getPrompt(before.id)) ? "角色专属" : before.groupId ? "分组已不存在" : "未分组"))}${before.folderId ?
        ` · ${esc(getSubGroup(before.groupId, before.folderId)?.name || "原文件夹")}` : ""}${existingSeries ? ` · ${esc(existingSeries)}` : ""}${!patch ? ` · ${unavailable}` : ""}</div>
      ${chips.length ? `<div class="ms-pv-meta ms-lo-chips">${chips.join("")}</div>` : ""}
    </div>
    ${entry.content !== null ? `<details class="ms-details ms-lo-compare" data-lo-compare="${entry.index}"${entry.expanded ? " open" : ""}>
      <summary class="ms-summary">查看正文对照</summary>
      <div class="ms-lo-bodies">
        <div class="ms-field" data-lo-text="${escAttr(before.content)}"><label for="ms-lo-before-${entry.index}">原正文</label><textarea id="ms-lo-before-${entry.index}" class="ms-modal-textarea" rows="4" readonly>${"\n" + esc(before.content)}</textarea></div>
        <div class="ms-field" data-lo-text="${escAttr(entry.content)}"><label for="ms-lo-after-${entry.index}">建议正文（可编辑）</label><textarea id="ms-lo-after-${entry.index}" data-lo-body="${entry.index}" class="ms-modal-textarea" rows="4"${disabled ? " disabled" : ""}>${"\n" + esc(entry.content)}</textarea></div>
      </div></details>` : ""}</article>`;
}

function renderStageLibraryOrganize(v, focus) {
  const review = v.phase === "review";
  const $p = setupPage(review ? "整理预览" : "AI 整理");
  const $body = $p.find("#ms-body");
  const $footer = $p.find("#ms-footer");
  const $count = $p.find("#ms-count");
  const selectCount = () => stageLibrarySelection(v).length;
  const chosen = () => stageLibrarySelectedIdeas(v).length;
  const progress = v.abort ? renderStageAiStatus(v.status, {
    streaming: v.streaming, continuing: !v.streaming, textId: "ms-lo-stream-status-text",
    action: `<button type="button" class="ms-tbtn ms-ai-stop-btn" id="ms-lo-stop"${v.abort.signal.aborted ? ' aria-disabled="true"' : ""}>
      <i class="fa-solid fa-stop" aria-hidden="true"></i><span>停止整理</span></button>`,
  }) : "";
  const note = progress ? "" : renderStageAiStatus(v.status, {response: v.aiFailureResponse});
  const off = v.busy || v.pending ? " disabled" : "";
  if (!review) {
    $p.find("#ms-toolbar").append('<span class="ms-form-title">选择整理范围</span>');
    const startButton = `<button type="button" class="ms-tbtn primary" id="ms-lo-start"${!selectCount() ? " disabled" : ""}>
      <i class="fa-solid fa-wand-magic-sparkles" aria-hidden="true"></i> <span>整理选项</span></button>`;
    $body.html(`<div class="ms-lo-scope"><div id="ms-lo-scope"></div>${note}</div>`);
    $footer.html(progress || `<div class="ms-form-btns ms-bi-footer-actions">${startButton}</div>`).show();
    const update = () => {
      const count = selectCount();
      $count.text(`已选 ${count} 条`);
      $footer.find("#ms-lo-start").prop("disabled", !count && !v.abort);
    };
    update();
    renderStageLibraryScope($body.find("#ms-lo-scope"), v.scope, {busy: !!v.busy, onChange: update});
  } else {
    const pages = Math.max(1, Math.ceil(v.results.length / STAGE_LIBRARY_REVIEW_PAGE));
    v.page = Math.min(v.page, pages - 1);
    const start = v.page * STAGE_LIBRARY_REVIEW_PAGE;
    const entries = v.results.slice(start, start + STAGE_LIBRARY_REVIEW_PAGE);
    const tagsByName = entries.some((entry) => entry.newTags.length) ? stageLibraryTagNameIndex() : null;
    const selected = chosen();
    const {completed, skipped, remaining} = v.batch;
    const total = completed + skipped + remaining.size;
    $count.text(`已选 ${selected} / ${v.results.length}`);
    $body.html(`<div class="ms-bi-form ms-lo-page"><div class="ms-form ms-bi-review-tools">
      <div class="ms-imp-preview-title" id="ms-lo-heading" tabindex="-1" aria-describedby="ms-lo-summary">${v.results.length} 条整理建议</div>
      <div class="ms-import-opt-desc" id="ms-lo-summary">已完成 ${completed} / ${total} 条 · 待整理 ${remaining.size} 条${skipped ? ` · 已跳过 ${skipped} 条` : ""}</div>
      ${v.results.length ? '<div class="ms-import-opt-desc">只应用勾选的建议。原有标题和分组不会改变。</div>' : ""}
      ${tagsByName ? '<div class="ms-import-opt-desc">可点击带 × 的标签，单独移除该建议；其它建议不受影响。</div>' : ""}
      ${remaining.size ? '<div class="ms-import-opt-desc">继续整理仅发送待整理条目，不会重复发送已完成的条目。</div>' : ""}${note}
      ${v.pending ? `<div class="ms-set-desc" role="status">${v.busy ? "正在保存剧场库…" : "尚未确认保存，可重试。不会重复应用建议。"}</div>` : ""}
      ${v.results.length ? `<div class="ms-form-row"><button type="button" class="ms-tbtn" id="ms-lo-select-all"${off}>选中可应用项</button>
        <button type="button" class="ms-tbtn" id="ms-lo-select-none"${off}>取消全选</button></div>` : ""}
      </div>${entries.map((entry) => renderStageLibraryIdea(entry, off, tagsByName)).join("")}
      ${pages > 1 ? `<div class="ms-form-row ms-lo-pager"><button type="button" class="ms-hbtn" data-lo-page="-1" aria-label="上一页"${off || (!v.page ? " disabled" : "")}><i class="fa-solid fa-angle-left" aria-hidden="true"></i></button>
        <span class="ms-import-opt-desc">${v.page + 1} / ${pages}</span><button type="button" class="ms-hbtn" data-lo-page="1" aria-label="下一页"${off || (v.page === pages - 1 ? " disabled" : "")}><i class="fa-solid fa-angle-right" aria-hidden="true"></i></button></div>` : ""}
      </div>`);
    const continueButton = remaining.size ? `<button type="button" class="ms-tbtn" id="ms-lo-continue" title="按已确认的选项发送一次 AI 请求"${off}>继续整理剩余</button>` : "";
    const applyButton = v.results.length ? `<button type="button" class="ms-tbtn primary" id="ms-lo-apply"${off || (!selected ? " disabled" : "")}>应用已选 (${selected})</button>` : "";
    const actions = progress || `<button type="button" class="ms-tbtn" id="ms-lo-scope-back"${off}>调整范围</button>
      ${v.pending ? `<button type="button" class="ms-tbtn primary" id="ms-lo-retry"${v.busy ? " disabled" : ""}>重试保存</button>` : continueButton + applyButton}`;
    $footer.html(`<div class="ms-form-btns ms-bi-footer-actions ms-lo-footer-actions">${actions}</div>`).show();
  }
  bindAllEvents();
  $body.on("click.ms", ".ms-ai-response-btn", () => showStageAiResponse(v.aiFailureResponse));
  $footer.on("click.ms", "#ms-lo-stop", () => stopStageLibraryOrganize(v));
  $footer.on("click.ms", "#ms-lo-continue", () => void continueStageLibraryOrganize(v));
  $footer.on("click.ms", "#ms-lo-start", () => void startStageLibraryOrganize(v));
  $footer.on("click.ms", "#ms-lo-apply", () => void applyStageLibraryOrganize(v));
  $footer.on("click.ms", "#ms-lo-retry", () => void finishStageLibraryOrganize(v));
  $footer.on("click.ms", "#ms-lo-scope-back", async () => {
    if (v.busy || v.pending || v.confirming) return;
    let ok = true;
    if (v.results.length || v.batch?.remaining.size) {
      v.confirming = true;
      try { ok = await msConfirm("调整范围将放弃本次预览和待整理条目，已保存的改动不受影响。", {title: "调整整理范围？", okText: "调整范围"}); }
      finally { v.confirming = false; }
    }
    if (ok && currentView() === v) {
      v.phase = "scope";
      v.scope = makeStageLibraryScope({promptIds: v.scope.selected});
      v.results = [];
      v.page = 0;
      v.batch = null;
      v.aiFailureResponse = null;
      v.status = "";
      renderStageLibraryOrganize(v, "#ms-lo-start");
      $body.scrollTop(0);
    }
  });
  $body.on("click.ms", "[data-lo-toggle], #ms-lo-select-all, #ms-lo-select-none", function () {
    if (v.busy || v.pending || v.confirming) return;
    const index = this.dataset.loToggle;
    if (index !== undefined) {
      const entry = v.results.find((item) => item.index === Number(index));
      if (entry && stageLibraryPatch(entry)) entry.selected = !entry.selected;
    } else for (const entry of v.results) entry.selected = this.id === "ms-lo-select-all" && !!stageLibraryPatch(entry);
    renderStageLibraryReviewUpdate(v, index !== undefined ? `[data-lo-toggle="${Number(index)}"]` : `#${this.id}`);
  });
  $body.on("click.ms", "[data-lo-keep-title]", function () {
    if (this.disabled || !review || v.busy || v.pending || v.confirming || currentView() !== v) return;
    const entry = v.results.find((item) => item.index === Number(this.dataset.loKeepTitle));
    if (!entry || !stageLibraryPatch(entry)?.title) return;
    entry.newTitle = "";
    const patch = stageLibraryPatch(entry);
    if (!patch) entry.selected = false;
    renderStageLibraryReviewUpdate(v, patch ? `[data-lo-toggle="${entry.index}"]` : `#ms-lo-idea-title-${entry.index}`);
  });
  $body.on("click.ms", "[data-lo-remove-new-tag]", function () {
    if (this.disabled || !review || v.busy || v.pending || v.confirming || currentView() !== v) return;
    const entry = v.results.find((item) => item.index === Number(this.dataset.loRemoveNewTag));
    const index = Number(this.dataset.loNewTagIndex);
    if (!entry || !Number.isInteger(index)) return;
    const position = stageLibraryPatch(entry)?.newTags?.indexOf(entry.newTags[index]);
    if (position == null || position < 0) return;
    entry.newTags.splice(index, 1);
    const patch = stageLibraryPatch(entry);
    if (!patch) entry.selected = false;
    const tags = patch?.newTags || [];
    const next = tags[Math.min(position, tags.length - 1)];
    const focus = next !== undefined
      ? `[data-lo-remove-new-tag="${entry.index}"][data-lo-new-tag-index="${entry.newTags.indexOf(next)}"]`
      : patch ? `[data-lo-toggle="${entry.index}"]` : `#ms-lo-idea-title-${entry.index}`;
    renderStageLibraryReviewUpdate(v, focus);
  });
  $body.on("input.ms", "[data-lo-body]", function () {
    this.parentElement.dataset.loText = this.value;
    if (v.busy || v.pending || v.confirming) return;
    const entry = v.results.find((item) => item.index === Number(this.dataset.loBody));
    if (!entry) return;
    entry.content = this.value;
    const selected = chosen();
    const patch = stageLibraryPatch(entry);
    const $toggle = $body.find(`[data-lo-toggle="${entry.index}"]`);
    $toggle.prop("disabled", !patch).attr("aria-pressed", !!(patch && entry.selected));
    $toggle.closest(".ms-card").toggleClass("selected", !!(patch && entry.selected));
    $count.text(`已选 ${selected} / ${v.results.length}`);
    $footer.find("#ms-lo-apply").text(`应用已选 (${selected})`).prop("disabled", !selected);
  });
  $body.find("[data-lo-compare]").on("toggle.ms", function () {
    const entry = v.results.find((item) => item.index === Number(this.dataset.loCompare));
    if (entry) entry.expanded = this.open;
  });
  $body.on("click.ms", "[data-lo-page]", function () {
    if (v.busy || v.pending || v.confirming) return;
    v.page += Number(this.dataset.loPage);
    renderStageLibraryOrganize(v, "#ms-lo-heading");
    $body.scrollTop(0);
  });
  if (focus) $p.find(focus)[0]?.focus({preventScroll: true});
}
