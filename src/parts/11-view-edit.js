function buildStageGroupPickerTrigger(g, sg, name = "未分组") {
  var h = g
    ? '<span class="ms-gp-trig-dot" style="background:' +
      escAttr(g.color || "#888") +
      ';"></span>'
    : '<span class="ms-gp-trig-dot none"></span>';
  h +=
    '<span class="ms-gp-trig-main"><span class="ms-gp-trig-name">' +
    esc(g ? g.name : name) +
    "</span>";
  if (sg) {
    h +=
      '<span class="ms-gp-trig-sub" title="文件夹：' +
      escAttr(sg.name) +
      '"><i class="fa-solid fa-folder"></i><span>' +
      esc(sg.name) +
      "</span></span>";
  }
  h += '</span><i class="fa-solid fa-angle-down ms-gp-trig-chev"></i>';
  return h;
}

function buildStageGroupPickerPopup(groupsOnly = false, canCreate = true) {
  var title = groupsOnly ? "选择分组" : "选择分组 / 文件夹";
  var placeholder = groupsOnly ? "搜索分组..." : "搜索分组或文件夹...";
  return (
    '<div id="ms-gp-popup"' + (groupsOnly ? ' class="ms-bi-group-popup"' : "") + ' role="dialog" aria-label="' + title + '">' +
      '<div class="ms-gp-head"><div class="ms-gp-head-t"><i class="fa-solid fa-layer-group"></i>' + title + '</div>' +
      '<span class="ms-gp-head-n" id="ms-gp-summary"></span>' +
      '<button type="button" class="ms-gp-x" id="ms-gp-close" title="关闭"><i class="fa-solid fa-xmark"></i></button></div>' +
      '<div class="ms-gp-searchwrap"><input type="text" class="ms-gp-search" id="ms-gp-search" autocomplete="off" autocapitalize="none" autocorrect="off" spellcheck="false" inputmode="search" enterkeyhint="search" placeholder="' + placeholder + '"></div>' +
      '<div class="ms-gp-list" id="ms-gp-list"></div>' +
      (canCreate ? '<div class="ms-gp-foot"><button type="button" class="ms-gp-newgroup" id="ms-gp-newgroup"><i class="fa-solid fa-plus"></i>新建分组</button></div>' : "") +
      "</div>"
  );
}

function positionStageGroupPicker($p, $trig) {
  const pop = $p.find("#ms-gp-popup")[0];
  const trigger = $trig[0];
  const panel = $p[0];
  if (!pop || !trigger) return;
  const list = pop.querySelector("#ms-gp-list");
  // DOM rects include the panel's zoom. The popup uses layout coordinates in the panel's padding box.
  const zoom = parseFloat(getComputedStyle(panel).zoom) || 1;
  function anchor() {
    const p = panel.getBoundingClientRect();
    const t = trigger.getBoundingClientRect();
    return {
      top: (t.top - p.top) / zoom - panel.clientTop,
      bottom: (t.bottom - p.top) / zoom - panel.clientTop,
      left: (t.left - p.left) / zoom - panel.clientLeft,
      width: t.width / zoom,
    };
  }
  const edge = 6;
  const gap = 5;
  let box = anchor();
  if (pop.classList.contains("ms-bi-group-popup")) {
    pop.style.width = Math.max(0, Math.min(box.width, panel.clientWidth - 2 * edge)) + "px";
  } else {
    // Use the shared picker width, as the series picker does on both desktop and mobile.
    pop.style.removeProperty("width");
  }
  list.style.removeProperty("max-height");
  if (pop.classList.contains("ms-bi-group-popup")) {
    fitStageFloatingOverlay(panel, box.bottom + gap + pop.offsetHeight + edge + panel.offsetHeight - panel.clientHeight);
    box = anchor();
    pop.style.width = Math.max(0, Math.min(box.width, panel.clientWidth - 2 * edge)) + "px";
  }
  const below = panel.clientHeight - box.bottom - gap - edge;
  const above = box.top - gap - edge;
  const openUp = pop.offsetHeight > below && above > below;
  const chrome = pop.offsetHeight - list.offsetHeight;
  const room = Math.min(panel.clientHeight - 2 * edge, Math.max(openUp ? above : below, chrome + Math.min(48, list.offsetHeight)));
  if (pop.offsetHeight > room) list.style.maxHeight = Math.max(0, room - chrome) + "px";
  const top = openUp ? box.top - pop.offsetHeight - gap : box.bottom + gap;
  pop.style.top = Math.max(edge, Math.min(top, panel.clientHeight - pop.offsetHeight - edge)) + "px";
  pop.style.left = Math.max(edge, Math.min(box.left, panel.clientWidth - pop.offsetWidth - edge)) + "px";
}

function setupEditMarkdownPreview(form, panel, renderMarkdown) {
  const body = form.parentElement;
  const fields = form.querySelector(".ms-edit-fields");
  const ta = form.querySelector("#ms-edit-content");
  const toggleButton = form.querySelector('[data-md="preview-toggle"]');
  const splitButton = form.querySelector('[data-md="draft-split"]');
  const actions = form.querySelector(".ms-edit-preview-actions");
  const returnButton = actions.querySelector("#ms-preview-return-edit");
  const topButton = actions.querySelector("#ms-preview-scroll-top");
  const bottomButton = actions.querySelector("#ms-preview-scroll-bottom");
  const findBar = form.querySelector("#ms-find-bar");
  let pane, scroller, mode, resize, layout, editBodyTop, editFieldsTop;
  let ratio = 0;
  const maxScroll = (el) => Math.max(0, el.scrollHeight - el.clientHeight);
  function getMode() {
    if (panel.classList.contains("ms-focus-mode")) return "focus";
    return panel.classList.contains("ms-panel-fullscreen") ? "fullscreen" : "floating";
  }
  function range(nextMode = mode) {
    const target = nextMode === "focus" ? pane : fields;
    const end = maxScroll(target);
    // The title, tags and toolbar above the Markdown are not part of its scroll ratio.
    const zoom = parseFloat(getComputedStyle(panel).zoom) || 1;
    const start = target === fields ? Math.max(0, Math.min(end,
      fields.scrollTop + (pane.getBoundingClientRect().top - fields.getBoundingClientRect().top) / zoom - fields.clientTop,
    )) : 0;
    return { target, start, end };
  }
  function refresh() {
    if (!pane) return;
    const nextMode = getMode();
    const { target, start, end } = range(nextMode);
    if (nextMode !== mode) {
      mode = nextMode;
      scroller = target;
      if (target === pane) fields.scrollTop = 0;
      if (end > start) target.scrollTop = start + ratio * (end - start);
    }
    if (end > start) ratio = Math.max(0, Math.min(1, (target.scrollTop - start) / (end - start)));
    topButton.setAttribute("aria-disabled", String(target.scrollTop <= 1));
    bottomButton.setAttribute("aria-disabled", String(end - target.scrollTop <= 1));
  }
  function disconnectPreview() {
    resize.disconnect();
    layout.disconnect();
    stageLifetime.signal.removeEventListener("abort", disconnectPreview);
  }
  function syncLayout() {
    if (form.parentElement !== body || (!form.isConnected && !stageSuspended)) disconnectPreview();
    else refresh();
  }
  fields.addEventListener("scroll", (e) => { if (e.currentTarget === scroller) refresh(); }, { passive: true });
  function moveToEdge(e) {
    if (!pane) return;
    refresh();
    if (e.currentTarget.getAttribute("aria-disabled") === "true") return;
    const { target, end } = range();
    // Top includes the edit toolbar when the preview shares the page scrollport.
    target.scrollTo({ top: e.currentTarget === topButton ? 0 : end,
      behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
  }
  function toggle() {
    const wasPreviewing = !!pane;
    if (pane) {
      refresh();
      disconnectPreview();
      pane.remove();
      pane = scroller = mode = null;
      form.classList.remove("ms-edit-previewing");
      actions.hidden = true;
      ta.hidden = false;
      if (form.querySelector('[data-md="find"].active')) $(findBar).show();
      fields.scrollTop = editFieldsTop;
      body.scrollTop = editBodyTop;
      ta.scrollTop = ratio * maxScroll(ta);
      $(ta).trigger("scroll");
      toggleButton.focus({ preventScroll: true });
    } else {
      const end = maxScroll(ta);
      ratio = end ? ta.scrollTop / end : 0;
      editFieldsTop = fields.scrollTop;
      editBodyTop = body.scrollTop;
      ta.hidden = true;
      form.classList.add("ms-edit-previewing");
      $(findBar).hide();
      form.querySelectorAll("#ms-edit-scroll-top, #ms-edit-scroll-bottom").forEach((btn) => btn.classList.remove("visible"));
      pane = document.createElement("div");
      pane.id = "ms-edit-preview-pane";
      pane.className = "ms-preview-content";
      pane.innerHTML = renderMarkdown(ta.value);
      ta.parentElement.append(pane);
      actions.hidden = false;
      refresh();
      pane.addEventListener("scroll", () => { if (scroller === pane) refresh(); }, { passive: true });
      pane.addEventListener("load", refresh, true);
      resize = new ResizeObserver(syncLayout);
      resize.observe(pane);
      resize.observe(fields);
      layout = new MutationObserver(syncLayout);
      layout.observe(body, { childList: true });
      layout.observe(panel, { attributes: true, attributeFilter: ["class"] });
      stageLifetime.signal.addEventListener("abort", disconnectPreview, { once: true });
      returnButton.focus({ preventScroll: true });
    }
    if (splitButton) splitButton.disabled = !wasPreviewing;
    toggleButton.classList.toggle("active", !wasPreviewing);
    toggleButton.setAttribute("aria-pressed", String(!wasPreviewing));
    toggleButton.title = wasPreviewing ? "预览" : "返回编辑";
    toggleButton.firstElementChild.className = "fa-solid " + (wasPreviewing ? "fa-eye" : "fa-eye-slash");
  }
  topButton.addEventListener("click", moveToEdge);
  bottomButton.addEventListener("click", moveToEdge);
  returnButton.addEventListener("click", toggle);
  return { toggle, refresh };
}

function promptCharFolderName(key, folder = null) {
  return msPrompt("", {
    title: folder ? "重命名角色文件夹" : "新建角色文件夹",
    icon: folder ? "fa-pen" : "fa-folder-plus",
    defaultValue: folder?.name || "",
    placeholder: "文件夹名称",
    validate(value) {
      if (!value.trim()) return "请输入文件夹名称";
      if (getCharFolders(key).some((item) => item.id !== folder?.id && item.name === value.trim())) return "该角色已有同名文件夹";
    },
  });
}

// Draft adapters reuse the form and pickers, not the standalone edit lifecycle.
function renderEdit(v, draftMode = null) {
  if (!draftMode && v.promptId && !getPrompt(v.promptId)) {
    toast("warning", "这条剧场不存在了，可能已被删除");
    navigateBack();
    return;
  }
  const pendingGroup = draftMode?.pendingGroup;
  const resolveGroup = (id) => id && id === pendingGroup?.id ? pendingGroup : id ? getGroup(id) : null;
  const renderEditMarkdown = draftMode?.renderMarkdown || renderMd;
  var pr = draftMode ? draftMode.prompt : v.promptId ? getPrompt(v.promptId) : null,
    isNew = !pr;
  const title = isNew ? "" : pr.title,
    content = isNew ? "" : pr.content;
  const groupId = isNew ? v.defaultGroupId || "" : pr.groupId || "";
  const g = resolveGroup(groupId);
  var editSubGroupId = isNew ? v.defaultSubGroupId || null : pr.subGroupId || null;
  let editCharacter = isNew ? v.defaultCharacter || "" : pr.character || "";
  let editCharFolderId = getCharFolder(editCharacter, isNew ? v.defaultCharFolderId : pr.charFolderId)?.id || null;
  var _lastEditGid = groupId;
  const author = isNew
    ? g && g.defaultAuthor
      ? g.defaultAuthor
      : data.settings.defaultAuthor || ""
    : pr.author || "";
  const series = isNew ? v.defaultSeries || "" : pr.series || "";
  const promptTags = isNew ? [] : pr.tags || [];
  if (!draftMode && !v._savedEditState && !v._draftChecked) {
    v._draftChecked = true;
    var draft = loadDraft();
    if (
      draft &&
      draft.savedAt &&
      Date.now() - draft.savedAt < 86400000 &&
      Date.now() - draft.savedAt > 5000 &&
      (!draft.charKey || draft.charKey === getCurrentCharKeySafe())
    ) {
      var draftHasContent =
        (draft.title && draft.title.trim()) ||
        (draft.content && draft.content.trim());
      var draftMatchesCurrent;
      if (v.promptId) {
        draftMatchesCurrent = draft.promptId === v.promptId;
      } else {
        draftMatchesCurrent = !draft.promptId;
      }
      if (draftHasContent && draftMatchesCurrent) {
        v._pendingDraft = draft;
      }
    }
  }

  if (!draftMode) {
    editDirty = false;
    editSnapshot = JSON.stringify({
      title,
      content,
      groupId,
      author,
      series,
      tags: promptTags,
      character: editCharacter,
      charFolderId: editCharFolderId,
      subGroupId: editSubGroupId,
    });
  }
  const pageTitle = draftMode ? "编辑导入条目" : isNew ? "新建小剧场" : "编辑小剧场";
  var $p = setupPage(isNew || draftMode ? pageTitle : "编辑", pageTitle);
  if (draftMode) $p.find("#ms-count").text("导入预览");
  var _editInitialTitleText = isNew ? "新建小剧场" : pr.title || "未命名";
  $p.find("#ms-toolbar").html(
    (draftMode
      ? '<button type="button" class="ms-hbtn" id="ms-edit-draft-back" title="返回预览" aria-label="返回预览"><i class="fa-solid fa-angle-left"></i></button>'
      : '<button class="ms-hbtn" id="ms-go-back"><i class="fa-solid fa-angle-left"></i></button>') +
      '<span class="ms-edit-current-title" id="ms-edit-current-title" style="flex:1;min-width:0;font-size:13px;font-weight:600;color:var(--SmartThemeBodyColor,#ddd);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;padding:0 6px;">' +
      esc(_editInitialTitleText) +
      "</span>",
  );
  function buildCharBindUI() {
    var curKey = getCurrentCharKeySafe();
    var curName = curKey ? getCharDisplayName(curKey) : "";
    var h = "";
    if (editCharacter && !isLocalCharKey(editCharacter)) {
      var lostName = String(editCharacter).replace(/\.[^.]+$/, "");
      h +=
        '<span class="ms-tag-toggle" style="background:rgba(var(--ms-danger-rgb),0.15);color:var(--ms-danger);border-color:var(--ms-danger);cursor:default;" title="本地找不到这张卡，建议去「失联角色」处理"><i class="fa-solid fa-user-slash" style="margin-right:3px;"></i>失联：' +
        esc(truncate(lostName, 14)) +
        "</span>";
      h +=
        '<button class="ms-tbtn" id="ms-char-unbind" style="padding:3px 8px;font-size:11px;"><i class="fa-solid fa-xmark"></i> 解绑</button>';
    } else if (editCharacter) {
      var bn = getCharDisplayName(editCharacter);
      var bnTip = String(editCharacter).replace(/\.[^.]+$/, "");
      var _editAp = getCharAvatarPathSafe(editCharacter);
      var _editAvH = _editAp
        ? '<img src="' +
          esc(_editAp) +
          '" style="width:14px;height:14px;border-radius:3px;object-fit:cover;vertical-align:middle;margin-right:3px;" onerror="this.style.display=\'none\';this.nextElementSibling&&(this.nextElementSibling.style.display=\'\');">'
        : '<i class="fa-solid fa-user-check" style="margin-right:3px;"></i>';
      h +=
        '<span class="ms-tag-toggle active" title="' +
        esc(bnTip) +
        '" style="background:#b48cc8;cursor:default;">' +
        _editAvH +
        esc(bn) +
        "</span>";
      h +=
        '<button class="ms-tbtn" id="ms-char-unbind" style="padding:3px 8px;font-size:11px;"><i class="fa-solid fa-xmark"></i> 解绑</button>';
    }
    if (curKey && editCharacter !== curKey) {
      h +=
        '<button class="ms-tbtn" id="ms-char-bind-current" style="padding:3px 8px;font-size:11px;color:var(--ms-accent);border-color:var(--ms-accent);"><i class="fa-solid fa-user-plus"></i> ' +
        (editCharacter ? "改绑当前 (" : "绑定到当前 (") +
        esc(truncate(curName, 12)) +
        ")</button>";
    }
    var recent = Array.isArray(data.settings.recentBoundChars)
      ? data.settings.recentBoundChars
          .filter(function (k) {
            return (
              k && isLocalCharKey(k) && k !== editCharacter && k !== curKey
            );
          })
          .slice(0, 3)
      : [];
    recent.forEach(function (k) {
      var dn = getCharDisplayName(k);
      var ap = getCharAvatarPathSafe(k);
      var av = ap
        ? '<img src="' +
          esc(ap) +
          '" style="width:14px;height:14px;border-radius:3px;object-fit:cover;vertical-align:middle;margin-right:3px;" onerror="this.style.display=\'none\';this.onerror=null;">'
        : '<i class="fa-solid fa-user" style="font-size:10px;margin-right:3px;opacity:0.6;"></i>';
      h +=
        '<button class="ms-tbtn ms-char-bind-recent" data-rk="' +
        escAttr(k) +
        '" style="padding:3px 8px;font-size:11px;" title="最近：' +
        escAttr(dn) +
        '">' +
        av +
        esc(truncate(dn, 8)) +
        "</button>";
    });
    h +=
      '<button class="ms-tbtn" id="ms-char-bind-search" style="padding:3px 8px;font-size:11px;"><i class="fa-solid fa-magnifying-glass"></i> 搜索绑定</button>';
    if (!editCharacter && !curKey && recent.length === 0) {
      h +=
        '<span style="font-size:10px;color:var(--SmartThemeQuoteColor,#666);margin-left:4px;">未打开角色卡，仅能搜索绑定</span>';
    }
    return h;
  }

  function refreshCharacterFields() {
    $p.find("#ms-edit-char-wrap").html(buildCharBindUI());
    const $field = $p.find("#ms-edit-char-folder-field");
    if (isLocalCharKey(editCharacter)) {
      const options = getCharFolders(editCharacter).map((folder) =>
        '<option value="' + escAttr(folder.id) + '">' + esc(folder.name) + '</option>',
      );
      $field.find("select").html('<option value="">角色主页</option>' + options.join("")).val(editCharFolderId || "");
      $field.show();
    } else $field.hide();
    refreshGroupTrigger();
    refreshSeriesTrigger();
  }

  function changeEditCharacter(key) {
    if (key !== editCharacter) editCharFolderId = null;
    editCharacter = key;
    if (key && !draftMode) recordRecentBoundChar(key);
    $p.find("#ms-edit-tags").html(buildTagsUI());
    refreshCharacterFields();
    markDirty();
  }

  function getEditGid() {
    return $p.find("#ms-edit-group").val() || "";
  }

  function _gpCollectCounts() {
    var byGroup = Object.create(null),
      bySub = Object.create(null),
      ungrouped = 0;
    data.prompts.forEach(function (p) {
      if (isStageUngrouped(p)) ungrouped++;
      var gid = p.groupId || "";
      if (!gid) return;
      byGroup[gid] = (byGroup[gid] || 0) + 1;
      if (p.subGroupId) {
        var k = gid + "|" + p.subGroupId;
        bySub[k] = (bySub[k] || 0) + 1;
      }
    });
    return { byGroup, bySub, ungrouped };
  }

  function _gpGroupStat(g, counts) {
    var subs = getSubGroups(g);
    var total = counts.byGroup[g.id] || 0;
    var inFolders = 0;
    subs.forEach(function (sg) {
      inFolders += counts.bySub[g.id + "|" + sg.id] || 0;
    });
    return {
      total: total,
      folders: subs.length,
      loose: Math.max(0, total - inFolders),
    };
  }

  function buildGroupTriggerHTML() {
    var gid = getEditGid();
    var g = resolveGroup(gid);
    var sg = g && g !== pendingGroup && editSubGroupId ? getSubGroup(gid, editSubGroupId) : null;
    const emptyLabel = isLocalCharKey(editCharacter) ? "不另设分组" : "未分组";
    return buildStageGroupPickerTrigger(g, sg, draftMode && gid ? "分组已不存在" : emptyLabel);
  }

  function refreshGroupTrigger() {
    $p.find("#ms-edit-group-trigger").html(buildGroupTriggerHTML());
  }

  function applyGroupPick(gid, sgid) {
    var $h = $p.find("#ms-edit-group");
    var prev = $h.val() || "";
    gid = gid || "";
    sgid = sgid || null;
    var same = prev === gid && editSubGroupId === sgid;
    $h.val(gid);
    if (prev !== gid) {
      _lastEditGid = gid;
      $h.trigger("change");
    }
    editSubGroupId = sgid;
    refreshGroupTrigger();
    if (!same) markDirty();
  }

  var _gpExpanded = new Set();
  var _gpKw = "";

  function closeGroupPicker() {
    if (!$p.find("#ms-gp-popup").length) return;
    $p.find("#ms-gp-popup").remove();
    $p.off("pointerdown.ms-gp");
    $p.off("keydown.ms-gp");
    $p.find("#ms-body").off("scroll.ms-gp");
    $p.find("#ms-edit-group-trigger").removeClass("open").attr("aria-expanded", "false");
  }

  function _gpRenderList() {
    var $list = $p.find("#ms-gp-list");
    if (!$list.length) return;
    var counts = _gpCollectCounts();
    var lkw = _gpKw.trim().toLowerCase();
    var curGid = getEditGid();
    var groups = pendingGroup ? data.groups.concat(pendingGroup) : data.groups;
    var totalFolders = 0;
    data.groups.forEach(function (g) {
      totalFolders += getSubGroups(g).length;
    });
    $p.find("#ms-gp-summary").text(
      groups.length + " 组 · " + totalFolders + " 文件夹",
    );
    var h = "";
    var matched = 0;
    const hasCharacter = isLocalCharKey(editCharacter);
    const noneLabel = hasCharacter ? "不另设分组" : "未分组";
    if (!lkw || noneLabel.includes(lkw) || "未分组".includes(lkw)) {
      matched++;
      var noneSel = !curGid;
      h +=
        '<div class="ms-gp-row' +
        (noneSel ? " sel" : "") +
        '" data-gp-gid="">' +
        '<div class="ms-gp-ico"><i class="fa-solid fa-inbox"></i></div>' +
        '<div class="ms-gp-info"><div class="ms-gp-name">' + noneLabel + '</div>' +
        '<div class="ms-gp-meta"><span>' +
        (hasCharacter ? "保留角色专属归属" : '<i class="fa-solid fa-masks-theater"></i>' + counts.ungrouped + " 条剧场") +
        "</span></div></div>" +
        (noneSel ? '<i class="fa-solid fa-check ms-gp-check"></i>' : "") +
        "</div>";
    }
    groups.forEach(function (g) {
      var pending = g === pendingGroup;
      var subs = pending ? [] : getSubGroups(g);
      var gHit = !lkw || (g.name || "").toLowerCase().indexOf(lkw) >= 0;
      var subHits = subs.filter(function (sg) {
        return !lkw || (sg.name || "").toLowerCase().indexOf(lkw) >= 0;
      });
      if (lkw && !gHit && subHits.length === 0) return;
      matched++;
      var st = _gpGroupStat(g, counts);
      var isCurG = curGid === g.id;
      var expanded = !pending && (_gpExpanded.has(g.id) || (!!lkw && subHits.length > 0));
      h +=
        '<div class="ms-gp-row' +
        (isCurG ? " sel" : "") +
        '" data-gp-gid="' +
        escAttr(g.id) +
        '">' +
        buildGroupAvatarHTML(g, 26) +
        '<div class="ms-gp-info"><div class="ms-gp-name" title="' +
        escAttr(g.name) +
        '">' +
        esc(g.name) +
        "</div>" +
        '<div class="ms-gp-meta"><span><i class="fa-solid fa-masks-theater"></i>' +
        st.total +
        " 条</span>" +
        (st.folders > 0
          ? '<span class="ms-gp-m-fold"><i class="fa-solid fa-folder"></i>' +
            st.folders +
            " 个文件夹</span>"
          : '<span style="opacity:0.6;"><i class="fa-regular fa-folder-open"></i>无文件夹</span>') +
        (isIPGroup(g) ? '<span class="ms-gp-ipbadge">IP</span>' : "") +
        "</div></div>" +
        (isCurG && (pending || !editSubGroupId)
          ? '<i class="fa-solid fa-check ms-gp-check"></i>'
          : "") +
        (lkw || pending || (draftMode && !st.folders)
          ? ""
          : '<button type="button" class="ms-gp-exp' +
            (expanded ? " open" : "") +
            '" data-gp-exp="' +
            escAttr(g.id) +
            '" title="展开/收起文件夹"><i class="fa-solid fa-angle-right"></i></button>') +
        "</div>";
      if (!expanded) return;
      h += '<div class="ms-gp-subs">';
      subHits.forEach(function (sg) {
        var c = counts.bySub[g.id + "|" + sg.id] || 0;
        var sSel = isCurG && editSubGroupId === sg.id;
        h +=
          '<div class="ms-gp-srow' +
          (sSel ? " sel" : "") +
          '" data-gp-gid="' +
          escAttr(g.id) +
          '" data-gp-sgid="' +
          escAttr(sg.id) +
          '">' +
          '<i class="fa-solid fa-folder ms-gp-sico"' +
          (sg.color ? ' style="color:' + escAttr(sg.color) + ';"' : "") +
          "></i>" +
          '<div class="ms-gp-sname" title="' +
          escAttr(sg.name) +
          '">' +
          esc(sg.name) +
          "</div>" +
          '<span class="ms-gp-scnt">' +
          c +
          "</span>" +
          (draftMode ? ""
            : '<div class="ms-gp-sacts">' +
            '<button type="button" class="ms-gp-sbtn" data-gp-ren="' +
            escAttr(sg.id) +
            '" data-gp-g="' +
            escAttr(g.id) +
            '" title="重命名文件夹"><i class="fa-solid fa-pen"></i></button>' +
            '<button type="button" class="ms-gp-sbtn del" data-gp-del="' +
            escAttr(sg.id) +
            '" data-gp-g="' +
            escAttr(g.id) +
            '" title="删除文件夹"><i class="fa-solid fa-trash"></i></button>' +
            "</div>") +
          (sSel ? '<i class="fa-solid fa-check ms-gp-check"></i>' : "") +
          "</div>";
      });
      if (!lkw) {
        var looseSel = isCurG && !editSubGroupId;
        h +=
          '<div class="ms-gp-srow none' +
          (looseSel ? " sel" : "") +
          '" data-gp-gid="' +
          escAttr(g.id) +
          '" data-gp-sgid="">' +
          '<i class="fa-solid fa-folder-open ms-gp-sico"></i>' +
          '<div class="ms-gp-sname">未分类</div>' +
          '<span class="ms-gp-scnt">' +
          st.loose +
          "</span>" +
          (looseSel ? '<i class="fa-solid fa-check ms-gp-check"></i>' : "") +
          "</div>";
        if (!draftMode) h +=
          '<button type="button" class="ms-gp-addfold" data-gp-addfold="' +
          escAttr(g.id) +
          '"><i class="fa-solid fa-folder-plus"></i>在此分组新建文件夹</button>';
      }
      h += "</div>";
    });
    if (matched === 0) {
      h +=
        '<div class="ms-gp-empty"><i class="fa-solid fa-magnifying-glass"></i>没有匹配的分组或文件夹</div>';
    } else if (!draftMode && !lkw && groups.length === 0) {
      h +=
        '<div class="ms-gp-empty" style="padding:12px 10px;"><i class="fa-regular fa-folder-open"></i>还没有任何分组，点下方按钮新建</div>';
    }
    $list.html(h);
  }

  function _gpPosition() {
    positionStageGroupPicker($p, $p.find("#ms-edit-group-trigger"));
  }

  function openGroupPicker() {
    closeGroupPicker();
    closeSeriesPicker();
    $p.find("#ms-char-search-popup").remove();
    _gpKw = "";
    var curGid = getEditGid();
    if (curGid) _gpExpanded.add(curGid);
    $p.append(buildStageGroupPickerPopup(false, !draftMode));
    $p.find("#ms-edit-group-trigger").addClass("open").attr("aria-expanded", "true");
    _gpRenderList();
    var $pop = $p.find("#ms-gp-popup");
    watchStageOverlayLayout($p[0], $pop[0], _gpPosition);
    $pop.addClass("visible");
    var $selRow = $pop.find(".ms-gp-row.sel").first();
    if ($selRow.length) {
      var lEl = $pop.find("#ms-gp-list")[0];
      var off = $selRow[0].offsetTop - 40;
      if (off > 0) lEl.scrollTop = off;
    }
    $pop.on("click", "#ms-gp-close", function () {
      closeGroupPicker();
    });
    $pop.on("input", "#ms-gp-search", function () {
      _gpKw = $(this).val() || "";
      _gpRenderList();
      _gpPosition();
    });
    $pop.on("click", "[data-gp-exp]", function (e) {
      e.stopPropagation();
      var gid = $(this).attr("data-gp-exp");
      if (_gpExpanded.has(gid)) _gpExpanded.delete(gid);
      else _gpExpanded.add(gid);
      _gpRenderList();
      _gpPosition();
    });
    $pop.on("click", ".ms-gp-srow", function (e) {
      e.stopPropagation();
      applyGroupPick(
        $(this).attr("data-gp-gid") || "",
        $(this).attr("data-gp-sgid") || null,
      );
      closeGroupPicker();
    });
    $pop.on("click", ".ms-gp-row", function () {
      applyGroupPick($(this).attr("data-gp-gid") || "", null);
      closeGroupPicker();
    });
    $pop.on("click", "[data-gp-ren]", function (e) {
      if (draftMode) return;
      e.stopPropagation();
      var sgid = $(this).attr("data-gp-ren");
      var gid = $(this).attr("data-gp-g");
      var sg = getSubGroup(gid, sgid);
      if (!sg) return;
      msPrompt("", {
        title: "重命名文件夹",
        defaultValue: sg.name || "",
        placeholder: "文件夹名称",
        validate: function (val) {
          if (!val || !val.trim()) return "名称不能为空";
          return null;
        },
      }).then(function (name) {
        if (!name || !name.trim()) return;
        updateSubGroup(gid, sgid, { name: name.trim() });
        _gpRenderList();
        _gpPosition();
        refreshGroupTrigger();
        toast("success", "已重命名");
      });
    });
    $pop.on("click", "[data-gp-del]", function (e) {
      if (draftMode) return;
      e.stopPropagation();
      var sgid = $(this).attr("data-gp-del");
      var gid = $(this).attr("data-gp-g");
      var sg = getSubGroup(gid, sgid);
      if (!sg) return;
      var cnt = getPromptsInSubGroup(gid, sgid).length;
      msConfirm(
        cnt > 0
          ? "其中 " +
              cnt +
              " 条剧场会移出文件夹，变为「未分类」，剧场本身不会被删除。"
          : "这个空文件夹将被删除。",
        {
          title: "删除文件夹「" + truncate(sg.name, 14) + "」？",
          type: "danger",
          dangerous: true,
          okText: "删除",
        },
      ).then(function (ok) {
        if (!ok) return;
        deleteSubGroup(gid, sgid, "none");
        if (editSubGroupId === sgid) {
          editSubGroupId = null;
          refreshGroupTrigger();
          markDirty();
        }
        _gpRenderList();
        _gpPosition();
        toast("success", "已删除文件夹");
      });
    });
    $pop.on("click", "[data-gp-addfold]", function (e) {
      if (draftMode) return;
      e.stopPropagation();
      var gid = $(this).attr("data-gp-addfold");
      msPrompt("", {
        title: "新建文件夹",
        placeholder: "例如：日常 / 剧情 / 节日",
        validate: function (val) {
          if (!val || !val.trim()) return "名称不能为空";
          return null;
        },
      }).then(function (name) {
        if (!name || !name.trim()) return;
        var sg = createSubGroup(gid, name.trim());
        if (!sg) return;
        _gpExpanded.add(gid);
        applyGroupPick(gid, sg.id);
        _gpRenderList();
        _gpPosition();
        toast("success", "已新建文件夹并选中");
      });
    });
    $pop.on("click", "#ms-gp-newgroup", function (e) {
      if (draftMode) return;
      e.stopPropagation();
      msPrompt("", {
        title: "新建分组",
        placeholder: "分组名称",
        validate: function (val) {
          if (!val || !val.trim()) return "名称不能为空";
          return null;
        },
      }).then(function (name) {
        if (!name || !name.trim()) return;
        var g = createGroup(name.trim());
        if (!g) return;
        _gpExpanded.add(g.id);
        applyGroupPick(g.id, null);
        _gpRenderList();
        _gpPosition();
        toast("success", "已新建分组并选中");
      });
    });
    $p.on("pointerdown.ms-gp", function (ev) {
      if (
        $(ev.target).closest(
          "#ms-gp-popup, #ms-edit-group-trigger, .ms-modal-overlay",
        ).length
      )
        return;
      closeGroupPicker();
    });
    const body = $p.find("#ms-body")[0];
    const scrollTop = body.scrollTop;
    $(body).on("scroll.ms-gp", function () {
      if (body.scrollTop !== scrollTop) closeGroupPicker();
    });
    $p.on("keydown.ms-gp", function (ev) {
      if (ev.key === "Escape" || ev.key === "Esc") {
        ev.stopPropagation();
        closeGroupPicker();
        $p.find("#ms-edit-group-trigger").focus();
      }
    });
  }
  var _spKw = "";

  function getEditSeries() {
    return $p.find("#ms-edit-series").val() || "";
  }

  // 角色系列独立于普通分组。展示、重命名和移除必须使用相同范围。
  function editSeriesScope() {
    const key = editCharacter;
    const gid = getEditGid();
    if (!key) return (p) => !p.character && (p.groupId || "") === gid;
    const folderId = editCharFolderId;
    if (folderId) return (p) => p.character === key && p.charFolderId === folderId;
    const folders = new Set(getCharFolders(key).map((folder) => folder.id));
    return (p) => p.character === key && !folders.has(p.charFolderId);
  }

  function _spCollectSeries() {
    const inScope = editSeriesScope();
    const gid = getEditGid();
    // 裸对象会让「constructor」「toString」这类系列名命中原型属性，于是
    // map[sn] 判真但从未初始化，下一行读 undefined.subs 会直接抛 TypeError
    var map = Object.create(null);
    var order = [];
    data.prompts.forEach(function (p) {
      if (!inScope(p)) return;
      var sn = String(p.series || "").trim();
      if (!sn) return;
      if (!map[sn]) {
        map[sn] = { name: sn, count: 0, subs: {} };
        order.push(sn);
      }
      map[sn].count++;
      if (editCharacter) return;
      var sgk =
        p.subGroupId && getSubGroup(gid, p.subGroupId) ? p.subGroupId : "";
      map[sn].subs[sgk] = (map[sn].subs[sgk] || 0) + 1;
    });
    return { map: map, order: order };
  }

  function _spSubLabel(gid, subs) {
    var keys = Object.keys(subs || {});
    if (keys.length === 0) return "";
    var names = keys.map(function (k) {
      if (!k) return "未分类";
      var sg = getSubGroup(gid, k);
      return sg ? sg.name : "未分类";
    });
    if (names.length <= 2) return names.join("、");
    return names.slice(0, 2).join("、") + " 等 " + names.length + " 处";
  }

  function buildSeriesTriggerHTML() {
    var cur = getEditSeries();
    if (!cur) {
      return (
        '<span class="ms-gp-trig-dot none"></span>' +
        '<span class="ms-gp-trig-main"><span class="ms-gp-trig-name" style="opacity:0.7;">无系列</span></span>' +
        '<i class="fa-solid fa-angle-down ms-gp-trig-chev"></i>'
      );
    }
    var info = _spCollectSeries();
    var item = info.map[cur];
    var badge = item
      ? '<span class="ms-gp-trig-sub" title="当前位置共 ' +
        escAttr(String(item.count)) +
        ' 条使用这个系列"><i class="fa-solid fa-masks-theater"></i><span>' +
        item.count +
        " 条</span></span>"
      : '<span class="ms-gp-trig-sub" title="当前位置还没有其它剧场用这个系列名"><i class="fa-solid fa-plus"></i><span>新系列</span></span>';
    const seriesLabel = formatStageSeriesName(cur);
    return (
      '<span class="ms-gp-trig-dot" style="background:var(--ms-accent);"></span>' +
      '<span class="ms-gp-trig-main"><span class="ms-gp-trig-name" title="' +
      escAttr(seriesLabel) +
      '">' +
      esc(seriesLabel) +
      "</span>" +
      badge +
      '</span><i class="fa-solid fa-angle-down ms-gp-trig-chev"></i>'
    );
  }

  function refreshSeriesTrigger() {
    $p.find("#ms-edit-series-trigger").html(buildSeriesTriggerHTML());
  }

  function applySeriesPick(name) {
    var next = String(name || "").trim();
    var prev = getEditSeries();
    $p.find("#ms-edit-series").val(next);
    refreshSeriesTrigger();
    if (next !== prev) markDirty();
  }

  function closeSeriesPicker() {
    if (!$p.find("#ms-sp-popup").length) return;
    $p.find("#ms-sp-popup").remove();
    $p.off("pointerdown.ms-sp");
    $p.off("keydown.ms-sp");
    $p.find("#ms-body").off("scroll.ms-sp");
    $p.find("#ms-edit-series-trigger").removeClass("open").attr("aria-expanded", "false");
  }

  function _spRenderList() {
    var $list = $p.find("#ms-sp-list");
    if (!$list.length) return;
    var gid = getEditGid();
    var g = resolveGroup(gid);
    var info = _spCollectSeries();
    var cur = getEditSeries();
    var names = info.order.slice();
    if (cur && names.indexOf(cur) < 0) names.push(cur);
    names.sort(function (a, b) {
      if (a === cur) return -1;
      if (b === cur) return 1;
      var ca = info.map[a] ? info.map[a].count : 0;
      var cb = info.map[b] ? info.map[b].count : 0;
      if (ca !== cb) return cb - ca;
      return a.localeCompare(b, "zh-CN");
    });
    const location = editCharacter
      ? truncate(getCharDisplayName(editCharacter), 8) + " / " + truncate(getCharFolder(editCharacter, editCharFolderId)?.name || "角色主页", 8)
      : g ? truncate(g.name, 8) : "未分组";
    $p.find("#ms-sp-summary").text(
      location +
        " · " +
        info.order.length +
        " 个系列",
    );
    var lkw = _spKw.trim().toLowerCase();
    var h = "";
    var matched = 0;
    if (!lkw || "无系列".indexOf(lkw) >= 0) {
      matched++;
      var noneSel = !cur;
      h +=
        '<div class="ms-gp-row' +
        (noneSel ? " sel" : "") +
        '" data-sp-name="">' +
        '<div class="ms-gp-ico"><i class="fa-solid fa-ban"></i></div>' +
        '<div class="ms-gp-info"><div class="ms-gp-name">无系列</div>' +
        '<div class="ms-gp-meta"><span>不归入任何系列，在列表里单独显示</span></div></div>' +
        (noneSel ? '<i class="fa-solid fa-check ms-gp-check"></i>' : "") +
        "</div>";
    }
    names.forEach(function (sn) {
      if (lkw && sn.toLowerCase().indexOf(lkw) < 0) return;
      matched++;
      var item = info.map[sn];
      var cnt = item ? item.count : 0;
      var isSel = cur === sn;
      var subLabel = item ? _spSubLabel(gid, item.subs) : "";
      const seriesLabel = formatStageSeriesName(sn);
      h +=
        '<div class="ms-gp-row' +
        (isSel ? " sel" : "") +
        '" data-sp-name="' +
        escAttr(sn) +
        '">' +
        '<div class="ms-gp-ico" style="color:var(--ms-accent);"><i class="fa-solid fa-layer-group"></i></div>' +
        '<div class="ms-gp-info"><div class="ms-gp-name" title="' +
        escAttr(seriesLabel) +
        '">' +
        esc(seriesLabel) +
        "</div>" +
        '<div class="ms-gp-meta">' +
        (cnt > 0
          ? '<span><i class="fa-solid fa-masks-theater"></i>' +
            cnt +
            " 条</span>"
          : '<span style="opacity:0.7;"><i class="fa-solid fa-plus"></i>新系列</span>') +
        (subLabel
          ? '<span class="ms-gp-m-fold"><i class="fa-solid fa-folder"></i>' +
            esc(subLabel) +
            "</span>"
          : "") +
        "</div></div>" +
        (!draftMode && cnt > 0
          ? '<div class="ms-gp-sacts">' +
            '<button type="button" class="ms-gp-sbtn" data-sp-ren="' +
            escAttr(sn) +
            '" title="重命名当前位置的这个系列"><i class="fa-solid fa-pen"></i></button>' +
            '<button type="button" class="ms-gp-sbtn del" data-sp-clr="' +
            escAttr(sn) +
            '" title="移除当前位置的这个系列"><i class="fa-solid fa-trash"></i></button>' +
            "</div>"
          : "") +
        (isSel ? '<i class="fa-solid fa-check ms-gp-check"></i>' : "") +
        "</div>";
    });
    if (matched === 0) {
      h +=
        '<div class="ms-gp-empty"><i class="fa-solid fa-magnifying-glass"></i>没有匹配的系列' +
        (lkw
          ? '<br><span style="font-size:10px;opacity:0.8;">按回车即可用这个名字新建</span>'
          : "") +
        "</div>";
    } else if (!lkw && info.order.length === 0) {
      h +=
        '<div class="ms-gp-empty" style="padding:12px 10px;"><i class="fa-solid fa-layer-group"></i>这里还没有系列，点下方按钮新建</div>';
    }
    $list.html(h);
  }

  function _spPosition() {
    var $pop = $p.find("#ms-sp-popup");
    var $trig = $p.find("#ms-edit-series-trigger");
    if (!$pop.length || !$trig.length) return;
    var tr = $trig[0].getBoundingClientRect();
    var pr = $p[0].getBoundingClientRect();
    var $list = $pop.find("#ms-sp-list");
    $list.css("max-height", "");
    // DOM rect 已包含面板 zoom，写入 top/left 前须换回布局像素。
    var _z = 1;
    try {
      _z = parseFloat(getComputedStyle($p[0]).zoom) || 1;
    } catch (e) {}
    var trTop = (tr.top - pr.top) / _z;
    var trBottom = (tr.bottom - pr.top) / _z;
    var trLeft = (tr.left - pr.left) / _z;
    var prH = pr.height / _z;
    var prW = pr.width / _z;
    var below = prH - trBottom - 11;
    var above = trTop - 11;
    var openUp = false;
    if ($pop[0].offsetHeight > below && above > below) openUp = true;
    var room = Math.max(96, openUp ? above : below);
    var chrome = $pop[0].offsetHeight - ($list[0].offsetHeight || 0);
    if ($pop[0].offsetHeight > room) {
      $list.css("max-height", Math.max(64, room - chrome) + "px");
    }
    var popH = $pop[0].offsetHeight;
    var popW = $pop[0].offsetWidth || 296;
    var left = trLeft;
    var maxLeft = prW - popW - 8;
    if (left > maxLeft) left = maxLeft;
    if (left < 8) left = 8;
    var top = openUp ? trTop - popH - 5 : trBottom + 5;
    if (top < 6) top = 6;
    $pop.css({ top: top + "px", left: left + "px" });
  }

  function openSeriesPicker() {
    closeSeriesPicker();
    closeGroupPicker();
    $p.find("#ms-char-search-popup").remove();
    _spKw = "";
    $p.append(
      '<div id="ms-sp-popup" role="dialog" aria-label="选择系列">' +
        '<div class="ms-gp-head"><div class="ms-gp-head-t"><i class="fa-solid fa-layer-group"></i>选择系列</div>' +
        '<span class="ms-gp-head-n" id="ms-sp-summary"></span>' +
        '<button type="button" class="ms-gp-x" id="ms-sp-close" title="关闭"><i class="fa-solid fa-xmark"></i></button></div>' +
        '<div class="ms-gp-searchwrap"><input type="text" class="ms-gp-search" id="ms-sp-search" autocomplete="off" autocapitalize="none" autocorrect="off" spellcheck="false" inputmode="search" enterkeyhint="search" placeholder="搜索本组系列，或输入新名称后回车..."></div>' +
        '<div class="ms-gp-list" id="ms-sp-list"></div>' +
        '<div class="ms-gp-foot"><button type="button" class="ms-gp-newgroup" id="ms-sp-newseries"><i class="fa-solid fa-plus"></i>新建系列</button></div>' +
        "</div>",
    );
    $p.find("#ms-edit-series-trigger").addClass("open").attr("aria-expanded", "true");
    _spRenderList();
    _spPosition();
    var $pop = $p.find("#ms-sp-popup");
    $pop.addClass("visible");
    var $selRow = $pop.find(".ms-gp-row.sel").first();
    if ($selRow.length) {
      var lEl = $pop.find("#ms-sp-list")[0];
      var off = $selRow[0].offsetTop - 40;
      if (off > 0) lEl.scrollTop = off;
    }
    $pop.on("click", "#ms-sp-close", function () {
      closeSeriesPicker();
    });
    $pop.on("input", "#ms-sp-search", function () {
      _spKw = $(this).val() || "";
      _spRenderList();
      _spPosition();
    });
    $pop.on("keydown", "#ms-sp-search", function (ev) {
      if (ev.key !== "Enter") return;
      ev.preventDefault();
      var kw = ($(this).val() || "").trim();
      if (!kw) return;
      /* 列表过滤是不区分大小写的子串匹配，直接拿输入去新建会造出「衣柜」和
         「衣柜大公开」这种裂开的两个系列，所以回车先往已有系列上靠。 */
      var _spOrder = _spCollectSeries().order || [];
      var _kwLow = kw.toLowerCase();
      var _exact = null;
      var _subHits = [];
      _spOrder.forEach(function (sn) {
        var _low = String(sn).toLowerCase();
        if (_low === _kwLow) _exact = sn;
        else if (_low.indexOf(_kwLow) >= 0) _subHits.push(sn);
      });
      applySeriesPick(
        _exact || (_subHits.length === 1 ? _subHits[0] : kw),
      );
      closeSeriesPicker();
    });
    $pop.on("click", ".ms-gp-row", function () {
      applySeriesPick($(this).attr("data-sp-name") || "");
      closeSeriesPicker();
    });
    $pop.on("click", "[data-sp-ren]", function (e) {
      if (draftMode) return;
      e.stopPropagation();
      var src = $(this).attr("data-sp-ren");
      const inScope = editSeriesScope();
      msPrompt("把「" + src + "」重命名为：", {
        title: "重命名系列",
        icon: "fa-layer-group",
        defaultValue: src,
        placeholder: "新的系列名",
        validate: function (val) {
          if (!val || !val.trim()) return "名称不能为空";
          return null;
        },
      }).then(function (name) {
        if (!name || !name.trim()) return;
        var next = name.trim();
        if (next === src) return;
        var changed = 0;
        data.prompts.forEach(function (pp) {
          if (!inScope(pp)) return;
          if (String(pp.series || "").trim() !== src) return;
          pp.series = next;
          _invalidateLc(pp);
          changed++;
        });
        if (changed > 0) saveData();
        if (getEditSeries() === src) applySeriesPick(next);
        _spRenderList();
        _spPosition();
        toast("success", "已重命名 " + changed + " 条");
      });
    });
    $pop.on("click", "[data-sp-clr]", function (e) {
      if (draftMode) return;
      e.stopPropagation();
      var src = $(this).attr("data-sp-clr");
      const inScope = editSeriesScope();
      var affected = data.prompts.filter(function (pp) {
        return (
          inScope(pp) && String(pp.series || "").trim() === src
        );
      });
      msConfirm(
        "当前位置的 " +
          affected.length +
          " 条剧场会移出这个系列，变成「无系列」。剧场内容不会被删除。",
        {
          title: "移除系列" + formatStageSeriesName(truncate(unwrapStageName(src), 14)) + "？",
          type: "danger",
          dangerous: true,
          okText: "移除",
        },
      ).then(function (ok) {
        if (!ok) return;
        affected.forEach(function (pp) {
          pp.series = "";
          _invalidateLc(pp);
        });
        saveData();
        if (getEditSeries() === src) applySeriesPick("");
        _spRenderList();
        _spPosition();
        toast("success", "已移除系列");
      });
    });
    $pop.on("click", "#ms-sp-newseries", function (e) {
      e.stopPropagation();
      msPrompt("", {
        title: "新建系列",
        icon: "fa-layer-group",
        defaultValue: _spKw.trim(),
        placeholder: "例如：衣柜大公开",
        validate: function (val) {
          if (!val || !val.trim()) return "名称不能为空";
          return null;
        },
      }).then(function (name) {
        if (!name || !name.trim()) return;
        if (draftMode && !isDraftEditorCurrent()) return;
        applySeriesPick(name.trim());
        closeSeriesPicker();
      });
    });
    $p.on("pointerdown.ms-sp", function (ev) {
      if (
        $(ev.target).closest(
          "#ms-sp-popup, #ms-edit-series-trigger, .ms-modal-overlay",
        ).length
      )
        return;
      closeSeriesPicker();
    });
    const body = $p.find("#ms-body")[0];
    const scrollTop = body.scrollTop;
    $(body).on("scroll.ms-sp", function () {
      if (body.scrollTop !== scrollTop) closeSeriesPicker();
    });
    $p.on("keydown.ms-sp", function (ev) {
      if (ev.key === "Escape" || ev.key === "Esc") {
        ev.stopPropagation();
        closeSeriesPicker();
        $p.find("#ms-edit-series-trigger").focus();
      }
    });
  }
  let editTags = [...promptTags];
  const stats = countStats(content);
  let _editTagTab = "used";
  let _editTagExpandedMappings = new Set();

  function _getEditUsedTagIds() {
    var $sel = $p.find("#ms-edit-group");
    var curGid = $sel.length > 0 ? $sel.val() || null : groupId || null;
    var used = new Set();
    editTags.forEach(function (tid) {
      if (getTag(tid)) used.add(tid);
    });
    data.prompts.forEach(function (p) {
      if (v.promptId && p.id === v.promptId) return;
      var pgid = p.groupId || null;
      if (curGid ? pgid !== curGid : editCharacter ? p.character !== editCharacter : !isStageUngrouped(p)) return;
      (p.tags || []).forEach(function (tid) {
        if (getTag(tid)) used.add(tid);
      });
    });
    return used;
  }

  function _getEditMappingInfo() {
    var primaryMap = {},
      memberMap = {},
      children = {};
    (data.settings.tagMappings || []).forEach(function (m) {
      if (!Array.isArray(m.tagIds) || m.tagIds.length === 0) return;
      var primary = m.primaryTagId;
      if (!primary || m.tagIds.indexOf(primary) < 0) primary = m.tagIds[0];
      if (!primary || !getTag(primary)) return;
      primaryMap[primary] = m;
      children[m.id] = [];
      m.tagIds.forEach(function (tid) {
        if (tid !== primary && getTag(tid)) {
          if (!memberMap[tid]) memberMap[tid] = m;
          children[m.id].push(tid);
        }
      });
    });
    return { primaryMap: primaryMap, memberMap: memberMap, children: children };
  }

  function _buildEditTagChip(t, mappingInfo, isChild, ownershipBadge) {
    var a = editTags.includes(t.id);
    var mapping = !isChild ? mappingInfo.primaryMap[t.id] : null;
    var childIds = mapping ? mappingInfo.children[mapping.id] : null;
    var hasChildren = childIds && childIds.length > 0;
    var isExpanded = mapping && _editTagExpandedMappings.has(mapping.id);

    var bgStyle = a ? "background:" + t.color + ";" : "";
    var dashStyle = isChild ? "border-style:dashed;" : "";

    var inner = `<span class="ms-edit-tag-name" title="${escAttr(t.name)}">${esc(t.name)}</span>`;
    if (hasChildren) {
      inner +=
        ' <span class="ms-edit-tag-expand" data-toggle-edit-mapping="' +
        mapping.id +
        '" style="display:inline-flex;align-items:center;gap:2px;font-size:9px;background:rgba(var(--ms-accent-rgb),0.15);color:var(--ms-accent);padding:1px 5px;border-radius:3px;margin-left:3px;cursor:pointer;">' +
        '<i class="fa-solid fa-angle-' +
        (isExpanded ? "down" : "right") +
        '" style="font-size:8px;"></i>' +
        childIds.length +
        "</span>";
    }
    if (ownershipBadge) inner += ownershipBadge;
    if (a) inner += '<i class="fa-solid fa-xmark ms-tag-x"></i>';

    return (
      '<span class="ms-tag-toggle' +
      (a ? " active" : "") +
      '" data-tag-id="' +
      t.id +
      '" style="' +
      bgStyle +
      dashStyle +
      '">' +
      inner +
      "</span>"
    );
  }

  function buildTagsTabsHTML() {
    var usedIds = _getEditUsedTagIds();
    var mappingInfo = _getEditMappingInfo();
    var usedCount = 0,
      globalCount = 0;
    data.settings.definedTags.forEach(function (t) {
      var inGroup = usedIds.has(t.id);
      if (inGroup) {
        if (mappingInfo.memberMap[t.id]) return;
        usedCount++;
      } else {
        globalCount++;
      }
    });
    var h = "";
    h +=
      '<button class="ms-tbtn ms-edit-tag-tab' +
      (_editTagTab === "used" ? " active" : "") +
      '" aria-pressed="' + (_editTagTab === "used") + '" data-tag-tab="used" style="padding:2px 8px;font-size:10px;"><i class="fa-solid fa-check-circle" style="margin-right:3px;font-size:9px;"></i>本组 (' +
      usedCount +
      ")</button>";
    h +=
      '<button class="ms-tbtn ms-edit-tag-tab' +
      (_editTagTab === "global" ? " active" : "") +
      '" aria-pressed="' + (_editTagTab === "global") + '" data-tag-tab="global" style="padding:2px 8px;font-size:10px;"><i class="fa-solid fa-tags" style="margin-right:3px;font-size:9px;"></i>全局 (' +
      globalCount +
      ")</button>";
    return h;
  }

  function buildTagsUI() {
    var h = "";
    var usedIds = _getEditUsedTagIds();
    var mappingInfo = _getEditMappingInfo();
    data.settings.definedTags.forEach(function (t) {
      var actualSection = usedIds.has(t.id) ? "used" : "global";
      if (actualSection !== _editTagTab) return;
      if (_editTagTab === "used" && mappingInfo.memberMap[t.id]) return;

      h += _buildEditTagChip(t, mappingInfo, false, "");

      if (_editTagTab === "used") {
        var mapping = mappingInfo.primaryMap[t.id];
        if (mapping && _editTagExpandedMappings.has(mapping.id)) {
          mappingInfo.children[mapping.id].forEach(function (childId) {
            var childTag = getTag(childId);
            if (!childTag) return;
            var childActualSection = usedIds.has(childId) ? "used" : "global";
            var ownershipBadge = "";
            if (childActualSection !== _editTagTab) {
              var label = childActualSection === "used" ? "本组" : "全局";
              var bgC =
                childActualSection === "used"
                  ? "background:rgba(var(--ms-accent-rgb),0.22);color:var(--ms-accent);"
                  : "background:rgba(255,255,255,0.12);color:var(--SmartThemeQuoteColor,#aaa);";
              ownershipBadge =
                '<span style="font-size:8px;padding:1px 4px;border-radius:3px;margin-left:3px;' +
                bgC +
                '">' +
                label +
                "</span>";
            }
            h += _buildEditTagChip(childTag, mappingInfo, true, ownershipBadge);
          });
        }
      }
    });

    if (!h && _editTagTab === "global") h = '<span class="ms-edit-tags-empty">暂无其他全局标签</span>';
    if (!draftMode) h +=
      '<span class="ms-add-tag-btn" id="ms-quick-add-tag"><i class="fa-solid fa-plus"></i></span>';

    $p.find("#ms-edit-tags-tabs").html(buildTagsTabsHTML());
    return h;
  }

  function readEditForm() {
    return {
      title: $p.find("#ms-edit-title").val() || "",
      content: $p.find("#ms-edit-content").val() || "",
      groupId: $p.find("#ms-edit-group").val() || "",
      author: $p.find("#ms-edit-author").val() || "",
      series: $p.find("#ms-edit-series").val() || "",
      tags: [...editTags],
      character: editCharacter,
      charFolderId: editCharFolderId,
      subGroupId: editSubGroupId,
    };
  }

  function markDirty() {
    if (draftMode) return;
    editDirty = JSON.stringify(readEditForm()) !== editSnapshot;
    // 元数据改动也需要保存草稿；从子页面返回时没有改动则不保存。
    if (editDirty) {
      scheduleDraftSave();
    } else if (_editDraftTimer) {
      clearTimeout(_editDraftTimer);
      _editDraftTimer = null;
      pendingEditDraft = null;
    }
  }
  var _draftBannerH = "";
  if (!draftMode && v._pendingDraft) {
    var _d = v._pendingDraft;
    var _dAge = Math.round((Date.now() - _d.savedAt) / 60000);
    var _dTimeStr =
      _dAge < 60 ? _dAge + " 分钟前" : Math.round(_dAge / 60) + " 小时前";
    var _dMatch = _d.promptId === (v.promptId || null);
    _draftBannerH =
      '<div id="ms-draft-banner" style="padding:8px 12px;background:rgba(var(--ms-accent-rgb),0.10);border:1px solid rgba(var(--ms-accent-rgb),0.25);border-radius:8px;margin-bottom:8px;display:flex;align-items:center;gap:8px;flex-wrap:wrap;font-size:12px;"><i class="fa-solid fa-clock-rotate-left" style="color:var(--ms-accent);flex-shrink:0;"></i><span style="flex:1;min-width:0;color:var(--SmartThemeBodyColor,#ccc);">检测到 ' +
      _dTimeStr +
      " 的未保存草稿" +
      (_dMatch
        ? ""
        : "（来自另一条剧场「" + esc(truncate(_d.title, 15)) + "」）") +
      '</span><button class="ms-tbtn" id="ms-draft-restore" style="padding:3px 10px;font-size:11px;color:var(--ms-accent);border-color:var(--ms-accent);"><i class="fa-solid fa-rotate-left" style="margin-right:3px;"></i>恢复</button><button class="ms-tbtn" id="ms-draft-discard" style="padding:3px 10px;font-size:11px;"><i class="fa-solid fa-xmark" style="margin-right:3px;"></i>丢弃</button></div>';
  }
  $p.find("#ms-body").html(`<div class="ms-form-edit"><div class="ms-edit-fields">${_draftBannerH}${draftMode?.notices || ""}
      <div class="ms-form-row"><div class="ms-field" style="flex:1;"><label>标题</label><input type="text" id="ms-edit-title" placeholder="小剧场名字" value="${esc(title)}"></div><div class="ms-field" style="flex:1;"><label>系列 <span style="font-weight:350;opacity:0.5;">(同系列自动聚合)</span></label><input type="hidden" id="ms-edit-series" value="${escAttr(series)}"><div class="ms-gp-trigger" id="ms-edit-series-trigger" tabindex="0" role="button" aria-haspopup="dialog" aria-expanded="false" title="点击选择或新建系列"></div></div></div>
      <div class="ms-form-row ms-row-nowrap"><div class="ms-field" style="flex:1.35;"><label>分组 / 文件夹</label><input type="hidden" id="ms-edit-group" value="${escAttr(groupId || "")}"><div class="ms-gp-trigger" id="ms-edit-group-trigger" tabindex="0" role="button" aria-haspopup="dialog" aria-expanded="false" title="点击选择分组或文件夹"></div></div><div class="ms-field ms-field-author" style="flex:1;"><label>作者</label><input type="text" id="ms-edit-author" placeholder="署名" value="${esc(author)}"></div></div>
      <div class="ms-field"><label>绑定角色 <span style="font-weight:350;opacity:0.5;">(可选，绑定后会出现在角色专属页)</span></label><div id="ms-edit-char-wrap" style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;"></div></div>
      <div class="ms-field" id="ms-edit-char-folder-field" style="display:none;">
        <label for="ms-edit-char-folder">角色文件夹</label>
        <div class="ms-form-row ms-row-nowrap">
          <div style="position:relative;flex:1;min-width:0;">
            <select id="ms-edit-char-folder" style="cursor:pointer;text-overflow:ellipsis;padding-right:28px;"></select>
            <i class="fa-solid fa-angle-down ms-gp-trig-chev" aria-hidden="true" style="position:absolute;right:10px;top:50%;transform:translateY(-50%);pointer-events:none;"></i>
          </div>
          ${draftMode ? "" : '<button type="button" class="ms-tbtn" id="ms-edit-char-folder-create" style="flex-shrink:0;" title="新建角色文件夹"><i class="fa-solid fa-folder-plus"></i> 新建文件夹</button>'}
        </div>
      </div>
      <div class="ms-field"><div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;"><label style="margin:0;">标签</label><div id="ms-edit-tags-tabs" style="display:flex;gap:4px;">${buildTagsTabsHTML()}</div></div><div class="ms-tag-row" id="ms-edit-tags">${buildTagsUI()}</div></div>
      <div class="ms-field ms-content-field">
        <label>内容</label>
        <div class="ms-md-toolbar">
          <button class="ms-md-btn" data-md="bold" title="粗体"><i class="fa-solid fa-bold"></i></button>
          <button class="ms-md-btn" data-md="italic" title="斜体"><i class="fa-solid fa-italic"></i></button>
          <button class="ms-md-btn" data-md="strike" title="删除线"><i class="fa-solid fa-strikethrough"></i></button>
          <button class="ms-md-btn" data-md="heading" title="标题(多次点击切换#1~6级)"><i class="fa-solid fa-heading"></i></button>
          <button class="ms-md-btn" data-md="quote" title="引用"><i class="fa-solid fa-quote-left"></i></button>
          <button class="ms-md-btn" data-md="list" title="列表"><i class="fa-solid fa-list"></i></button>
          <button class="ms-md-btn" data-md="task" title="任务列表"><i class="fa-solid fa-square-check"></i></button>
          <button class="ms-md-btn" data-md="code" title="代码"><i class="fa-solid fa-code"></i></button>
          <span class="ms-md-sep"></span>
          <button class="ms-md-btn" data-md="link" title="链接"><i class="fa-solid fa-link"></i></button>
          <button class="ms-md-btn" data-md="image" title="图片"><i class="fa-solid fa-image"></i></button>
          <button class="ms-md-btn" data-md="hr" title="分割线"><i class="fa-solid fa-minus"></i></button>
          <button class="ms-md-btn" data-md="table" title="表格"><i class="fa-solid fa-table"></i></button>
          <span class="ms-md-sep"></span>
          <button class="ms-md-btn" data-md="quick-phrases" title="快捷短语"><i class="fa-solid fa-bolt"></i></button>
          <span class="ms-md-sep"></span>
          <button class="ms-md-btn" data-md="undo" title="撤销"><i class="fa-solid fa-rotate-left"></i></button>
          <button class="ms-md-btn" data-md="redo" title="重做"><i class="fa-solid fa-rotate-right"></i></button>
          <button class="ms-md-btn" data-md="selectall" title="全选"><i class="fa-solid fa-object-group"></i></button>
          <button class="ms-md-btn" data-md="find" title="查找"><i class="fa-solid fa-magnifying-glass"></i></button>
          <span class="ms-md-sep"></span>
          <button class="ms-md-btn" data-md="shift" title="Shift选择(移动端)"><i class="fa-solid fa-up-down-left-right"></i></button>
          <span class="ms-md-sep"></span>
          <button class="ms-md-btn" data-md="preview-toggle" title="预览" aria-label="Markdown 预览" aria-pressed="false"><i class="fa-solid fa-eye"></i></button>
          <span class="ms-md-sep"></span>
          ${draftMode ? '<button type="button" class="ms-md-btn" data-md="draft-split" title="在光标处拆成两条" aria-label="在光标处拆成两条"><i class="fa-solid fa-scissors"></i></button>'
            : '<button class="ms-md-btn" data-md="focus" title="专注编辑"><i class="fa-solid fa-expand"></i></button>'}</div>
        <div class="ms-find-bar" id="ms-find-bar" style="display:none;">
          <input type="text" id="ms-find-input" class="ms-find-input" placeholder="查找...">
          <span class="ms-find-count" id="ms-find-count"></span>
          <button class="ms-md-btn" id="ms-find-prev" title="上一个 (Shift+Enter)"><i class="fa-solid fa-angle-up"></i></button>
          <button class="ms-md-btn" id="ms-find-next" title="下一个 (Enter)"><i class="fa-solid fa-angle-down"></i></button>
          <button class="ms-md-btn" id="ms-find-close" title="关闭"><i class="fa-solid fa-xmark"></i></button>
          <div style="display:flex;gap:4px;align-items:center;width:100%;"><input type="text" id="ms-replace-input" class="ms-find-input" placeholder="替换为..."><button class="ms-md-btn" id="ms-replace-one" title="替换当前"><i class="fa-solid fa-right-left"></i></button><button class="ms-md-btn" id="ms-replace-all" title="全部替换"><i class="fa-solid fa-arrows-rotate"></i></button></div>
        </div>
        <textarea id="ms-edit-content" placeholder="输入提示词内容...">${esc(content)}</textarea>
        <button class="ms-edit-scroll-top" id="ms-edit-scroll-top" title="回到顶部"><i class="fa-solid fa-angle-up"></i></button>
        <button class="ms-edit-scroll-bottom" id="ms-edit-scroll-bottom" title="回到底部"><i class="fa-solid fa-angle-down"></i></button>
      </div>
      </div>
      <div class="ms-edit-status">
        <div class="ms-edit-preview-actions" hidden>
          <button type="button" class="ms-tbtn" id="ms-preview-return-edit">返回编辑</button>
          <button type="button" class="ms-tbtn" id="ms-preview-scroll-top">顶部</button>
          <button type="button" class="ms-tbtn" id="ms-preview-scroll-bottom">底部</button>
        </div>
        <div class="ms-char-count" id="ms-char-count">${stats.chars} 字 · ${stats.lines} 行</div>
      </div>
      <div class="ms-form-btns"><button class="ms-btn" id="ms-edit-cancel">取消</button><button class="ms-btn primary" id="ms-edit-save">${draftMode ? "保存草稿" : "保存"}</button></div>
    </div>`);
  $p.find("#ms-footer").hide();
  bindAllEvents();
  // Common controls rebind on #ms-body; edit handlers live with this form instead.
  const $editForm = $p.find("#ms-body > .ms-form-edit");
  const markdownPreview = setupEditMarkdownPreview($editForm[0], $p[0], renderEditMarkdown);
  const getTa = () => $p.find("#ms-edit-content")[0];
  // Assign as a value so HTML parsing cannot drop a leading newline.
  if (draftMode) $p.find("#ms-edit-content").val(content);
  const initialDraft = draftMode ? readEditForm() : null;
  const draftTextarea = draftMode ? getTa() : null;
  const isDraftEditorCurrent = () => currentView() === v && v.editing && getTa() === draftTextarea;
  function leaveDraftEditor() {
    closeGroupPicker();
    closeSeriesPicker();
    $p.find("#ms-char-search-popup").remove();
    $p.off("pointerdown.ms-char-search-close pointerdown.ms-qp-close");
  }
  function cancelDraftEdit() {
    if (!isDraftEditorCurrent()) return;
    const finish = () => {
      if (!isDraftEditorCurrent()) return;
      leaveDraftEditor();
      draftMode.onCancel();
    };
    if (JSON.stringify(readEditForm()) === JSON.stringify(initialDraft)) finish();
    else msConfirm("这条导入草稿的改动尚未保存，确定要返回预览吗？", {
      title: "未保存的改动", type: "warning", okText: "放弃改动",
    }).then((ok) => { if (ok) finish(); });
  }
  if (draftMode) $p.find("#ms-edit-draft-back").on("click", cancelDraftEdit);
  let um = null;
  if (draftMode || !v._savedEditState) um = createUndoManager(getTa);
  $editForm.find(".ms-edit-fields").on("scroll.ms-edit-fields", function () {
    closeGroupPicker();
    closeSeriesPicker();
  });
  $editForm.on("click.ms", "#ms-draft-restore", function () {
    if (draftMode) return;
    var draft = v._pendingDraft;
    if (!draft) return;
    $p.find("#ms-edit-title").val(draft.title || "");
    $p.find("#ms-edit-content").val(draft.content || "");
    $p.find("#ms-edit-group").val(draft.groupId || "");
    $p.find("#ms-edit-author").val(draft.author || "");
    $p.find("#ms-edit-series").val(draft.series || "");
    editSubGroupId = draft.subGroupId || null;
    _lastEditGid = draft.groupId || "";
    editTags = draft.tags ? [...draft.tags] : [];
    editCharacter = draft.character || "";
    editCharFolderId = getCharFolder(editCharacter, draft.charFolderId)?.id || null;
    $p.find("#ms-edit-tags").html(buildTagsUI());
    refreshCharacterFields();
    var rs = countStats(draft.content || "");
    $p.find("#ms-char-count").text(rs.chars + " 字 · " + rs.lines + " 行");
    markDirty();
    $p.find("#ms-draft-banner").slideUp(200, function () {
      $(this).remove();
    });
    delete v._pendingDraft;
    clearDraft();
    toast("success", "草稿已恢复");
  });
  $editForm.on("click.ms", "#ms-draft-discard", function () {
    if (draftMode) return;
    $p.find("#ms-draft-banner").slideUp(200, function () {
      $(this).remove();
    });
    delete v._pendingDraft;
    clearDraft();
  });

  $editForm.on(
    "click.ms",
    "#ms-edit-tags .ms-tag-toggle",
    function (e) {
      if ($(e.target).closest(".ms-edit-tag-expand").length) return;
      const tid = $(this).data("tag-id"),
        idx = editTags.indexOf(tid);
      if (idx >= 0) editTags.splice(idx, 1);
      else editTags.push(tid);
      $p.find("#ms-edit-tags").html(buildTagsUI());
      markDirty();
    },
  );
  $editForm.on(
    "click.ms",
    "#ms-edit-tags-tabs .ms-edit-tag-tab",
    function (e) {
      e.stopPropagation();
      e.preventDefault();
      _editTagTab = $(this).data("tag-tab");
      $p.find("#ms-edit-tags").html(buildTagsUI());
    },
  );
  $editForm.on(
    "click.ms",
    "#ms-edit-tags [data-toggle-edit-mapping]",
    function (e) {
      e.stopPropagation();
      e.preventDefault();
      var mid = $(this).attr("data-toggle-edit-mapping");
      if (_editTagExpandedMappings.has(mid))
        _editTagExpandedMappings.delete(mid);
      else _editTagExpandedMappings.add(mid);
      $p.find("#ms-edit-tags").html(buildTagsUI());
    },
  );
  refreshCharacterFields();
  $editForm.on("change.ms", "#ms-edit-char-folder", function () {
    editCharFolderId = getCharFolder(editCharacter, this.value)?.id || null;
    closeSeriesPicker();
    refreshSeriesTrigger();
    markDirty();
  });
  $editForm.on("click.ms", "#ms-edit-char-folder-create", async function () {
    const key = editCharacter;
    if (draftMode || !isLocalCharKey(key)) return;
    const name = await promptCharFolderName(key);
    if (!name || currentView() !== v || editCharacter !== key || !this.isConnected) return;
    const folder = createCharFolder(key, name.trim());
    if (!folder) return;
    saveData();
    editCharFolderId = folder.id;
    refreshCharacterFields();
    markDirty();
    toast("success", "已新建角色文件夹并选中");
  });
  $editForm.on("click.ms", "#ms-char-unbind", function () {
    changeEditCharacter("");
  });
  $editForm.on("click.ms", "#ms-char-bind-current", function () {
    var curKey = getCurrentCharKeySafe();
    if (!curKey) {
      toast("warning", "当前未打开角色卡");
      return;
    }
    changeEditCharacter(curKey);
  });
  $editForm.on("click.ms", ".ms-char-bind-recent", function () {
    var k = $(this).attr("data-rk");
    if (!k) return;
    changeEditCharacter(k);
    toast("success", "已绑定: " + getCharDisplayName(k));
  });
  $editForm.on("click.ms", "#ms-char-bind-search", function () {
    if ($p.find("#ms-char-search-popup").length) {
      $p.find("#ms-char-search-popup").remove();
      $p.off("pointerdown.ms-char-search-close");
      return;
    }
    var currentGid = $p.find("#ms-edit-group").val() || "";
    var currentG = resolveGroup(currentGid);
    var ipGroupKeys = [];
    var ipGroupName = "";
    if (currentG && isIPGroup(currentG)) {
      ipGroupKeys = getIPGroupCharKeys(currentG);
      ipGroupName = currentG.name;
    }
    var allKeys = [];
    try {
      if (typeof SillyTavern !== "undefined" && SillyTavern.characters) {
        allKeys = SillyTavern.characters
          .map(function (c) {
            return c.avatar;
          })
          .filter(Boolean);
      }
    } catch (e) {}
    if (allKeys.length === 0) {
      var historyKeys = Object.keys(getAllCharactersWithStages());
      if (historyKeys.length === 0) {
        toast("warning", "没有可绑定的角色");
        return;
      }
      allKeys = historyKeys;
    }
    $p.find("#ms-char-search-popup").remove();
    var popH =
      '<div id="ms-char-search-popup" style="position:absolute;z-index:5005;background:var(--ms-popup-bg,var(--SmartThemeBlurTintColor,#2a2a3a));border:1px solid var(--SmartThemeBorderColor,#444);border-radius:8px;box-shadow:0 4px 16px rgba(0,0,0,0.4);width:280px;max-width:90vw;padding:8px;display:flex;flex-direction:column;gap:6px;backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px);">';
    popH +=
      '<input type="text" id="ms-char-search-input" placeholder="输入角色名搜索..." style="padding:6px 10px;background:var(--SmartThemeBlurTintColor,#222);border:1px solid var(--SmartThemeBorderColor,#444);border-radius:6px;color:var(--ms-themed-input-color,var(--SmartThemeBodyColor,#ccc));font-size:12px;outline:none;">';
    popH +=
      '<div id="ms-char-search-list" style="max-height:280px;overflow-y:auto;display:flex;flex-direction:column;gap:2px;"></div>';
    popH += "</div>";
    var btnRect = this.getBoundingClientRect();
    var panelRect = $p[0].getBoundingClientRect();
    $p.append(popH);
    var $pop = $p.find("#ms-char-search-popup");
    var topPos = btnRect.bottom - panelRect.top + 4;
    var leftPos = btnRect.left - panelRect.left;
    var maxLeft = panelRect.width - 290;
    if (leftPos > maxLeft) leftPos = maxLeft;
    if (leftPos < 8) leftPos = 8;
    $pop.css({ top: topPos + "px", left: leftPos + "px" });

    function renderCharList(kw) {
      var lkw = (kw || "").trim().toLowerCase();
      var matched = allKeys.filter(function (k) {
        if (!lkw) return true;
        return getCharDisplayName(k).toLowerCase().indexOf(lkw) >= 0;
      });
      var $list = $pop.find("#ms-char-search-list");
      var validIpKeys = !lkw
        ? ipGroupKeys.filter(function (k) {
            return allKeys.indexOf(k) >= 0;
          })
        : [];
      if (matched.length === 0 && validIpKeys.length === 0) {
        $list.html(
          '<div style="padding:12px;text-align:center;color:var(--SmartThemeQuoteColor,#666);font-size:12px;">没有匹配的角色</div>',
        );
        return;
      }
      function renderItem(k, isFromIP) {
        var dn = getCharDisplayName(k);
        var ap = getCharAvatarPathSafe(k);
        var avH = ap
          ? '<img src="' +
            esc(ap) +
            '" loading="lazy" decoding="async" style="width:24px;height:24px;border-radius:4px;object-fit:cover;flex-shrink:0;" onerror="this.style.display=\'none\';this.onerror=null;">'
          : '<i class="fa-solid fa-user" style="width:24px;height:24px;display:flex;align-items:center;justify-content:center;color:#b48cc8;flex-shrink:0;"></i>';
        var isCur = editCharacter === k;
        var bgStyle = isCur
          ? "background:rgba(var(--ms-accent-rgb),0.15);"
          : isFromIP
            ? "background:rgba(var(--ms-accent-rgb),0.05);"
            : "";
        return (
          '<div class="ms-char-search-item" data-key="' +
          escAttr(k) +
          '" style="display:flex;align-items:center;gap:8px;padding:6px 8px;border-radius:5px;cursor:pointer;transition:background 0.12s;' +
          bgStyle +
          '">' +
          avH +
          '<span style="flex:1;font-size:12px;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">' +
          esc(dn) +
          "</span>" +
          (isCur
            ? '<i class="fa-solid fa-check" style="color:var(--ms-accent);font-size:11px;"></i>'
            : "") +
          "</div>"
        );
      }
      var listH = "";
      var renderedKeys = new Set();
      if (validIpKeys.length > 0) {
        listH +=
          '<div style="font-size:10px;color:var(--ms-accent);padding:6px 8px 4px;font-weight:600;display:flex;align-items:center;gap:4px;"><i class="fa-solid fa-layer-group" style="font-size:9px;"></i>本分组成员（' +
          esc(ipGroupName) +
          "）</div>";
        validIpKeys.forEach(function (k) {
          listH += renderItem(k, true);
          renderedKeys.add(k);
        });
        listH +=
          '<div style="font-size:10px;color:var(--SmartThemeQuoteColor,#666);padding:8px 8px 4px;font-weight:600;border-top:1px solid rgba(255,255,255,0.04);margin-top:4px;display:flex;align-items:center;gap:4px;"><i class="fa-solid fa-list" style="font-size:9px;"></i>全部角色</div>';
      }
      var shownCount = 0;
      for (var i = 0; i < matched.length && shownCount < 50; i++) {
        if (renderedKeys.has(matched[i])) continue;
        listH += renderItem(matched[i], false);
        shownCount++;
      }
      var totalRemaining = matched.length - renderedKeys.size;
      if (totalRemaining > 50) {
        listH +=
          '<div style="padding:6px;text-align:center;font-size:10px;color:var(--SmartThemeQuoteColor,#666);">仅显示前 50 个，请继续输入缩小范围</div>';
      }
      $list.html(listH);
    }
    renderCharList("");
    $pop.find("#ms-char-search-input").focus();
    $pop.on("input", "#ms-char-search-input", function () {
      renderCharList($(this).val());
    });
    $pop.on("mouseenter", ".ms-char-search-item", function () {
      $(this).css("background", "rgba(255,255,255,0.08)");
    });
    $pop.on("mouseleave", ".ms-char-search-item", function () {
      var k = $(this).attr("data-key");
      $(this).css(
        "background",
        editCharacter === k ? "rgba(var(--ms-accent-rgb),0.15)" : "",
      );
    });
    $pop.on("click", ".ms-char-search-item", function () {
      var k = $(this).attr("data-key");
      changeEditCharacter(k);
      toast("success", "已绑定: " + getCharDisplayName(k));
      closeCharSearchPopup();
    });
    function closeCharSearchPopup() {
      $p.find("#ms-char-search-popup").remove();
      $p.off("pointerdown.ms-char-search-close");
    }
    setTimeout(function () {
      if (draftMode && (!isDraftEditorCurrent() || !$pop[0]?.isConnected)) return;
      $p.on("pointerdown.ms-char-search-close", function (ev) {
        if (
          $(ev.target).closest("#ms-char-search-popup, #ms-char-bind-search")
            .length
        )
          return;
        closeCharSearchPopup();
      });
    }, 50);
  });

  $editForm.on("click.ms", "#ms-quick-add-tag", function () {
    if (draftMode) return;
    msPrompt("", {
      title: "新建标签",
      placeholder: "请输入新标签名称",
      validate: function (v) {
        if (!v || !v.trim()) return "名称不能为空";
        return null;
      },
    }).then(function (n) {
      if (!n || !n.trim()) return;
      const t = createTag(n.trim());
      editTags.push(t.id);
      $p.find("#ms-edit-tags").html(buildTagsUI());
      markDirty();
    });
  });
  function scheduleDraftSave() {
    if (_editDraftTimer) clearTimeout(_editDraftTimer);
    pendingEditDraft = function () {
      clearTimeout(_editDraftTimer);
      _editDraftTimer = null;
      pendingEditDraft = null;
      if (!$editForm[0]?.parentNode) return;
      saveDraft({
        promptId: v.promptId || null,
        charKey: getCurrentCharKeySafe() || null,
        ...readEditForm(),
        savedAt: Date.now(),
      });
    };
    _editDraftTimer = setTimeout(pendingEditDraft, 2000);
  }
  $editForm.on("input.ms", "#ms-edit-content", function () {
    um.scheduleCapture();
    const s = countStats(this.value);
    $p.find("#ms-char-count").text(s.chars + " 字 · " + s.lines + " 行");
    markDirty();
  });
  $editForm.on("input.ms", "#ms-edit-title", function () {
    var _v = ($(this).val() || "").trim();
    $p.find("#ms-edit-current-title").text(
      _v || (isNew ? "新建小剧场" : "未命名"),
    );
    markDirty();
  });
  $editForm.on("input.ms", "#ms-edit-author", function () {
    markDirty();
  });
  $editForm.on("click.ms", "#ms-edit-group-trigger", function (e) {
    e.stopPropagation();
    if ($p.find("#ms-gp-popup").length) closeGroupPicker();
    else openGroupPicker();
  });
  $editForm.on(
    "keydown.ms",
    "#ms-edit-group-trigger",
    function (e) {
      if (e.key === "Enter" || e.key === " " || e.key === "Spacebar") {
        e.preventDefault();
        if (!$p.find("#ms-gp-popup").length) openGroupPicker();
      }
    },
  );
  $editForm.on("click.ms", "#ms-edit-series-trigger", function (e) {
    e.stopPropagation();
    if ($p.find("#ms-sp-popup").length) closeSeriesPicker();
    else openSeriesPicker();
  });
  $editForm.on(
    "keydown.ms",
    "#ms-edit-series-trigger",
    function (e) {
      if (e.key === "Enter" || e.key === " " || e.key === "Spacebar") {
        e.preventDefault();
        if (!$p.find("#ms-sp-popup").length) openSeriesPicker();
      }
    },
  );
  $editForm.on("change.ms", "#ms-edit-group", function () {
    var _newGid = $(this).val() || "";
    if (_newGid !== _lastEditGid) {
      editSubGroupId = null;
      _lastEditGid = _newGid;
    }
    refreshGroupTrigger();
    closeSeriesPicker();
    refreshSeriesTrigger();
  });
  $editForm.on("change.ms", "#ms-edit-group", function () {
    if (isNew && !$p.find("#ms-edit-author").val().trim()) {
      const selGid = $(this).val();
      const selG = selGid ? getGroup(selGid) : null;
      if (selG && selG.defaultAuthor)
        $p.find("#ms-edit-author").val(selG.defaultAuthor);
      else if (data.settings.defaultAuthor)
        $p.find("#ms-edit-author").val(data.settings.defaultAuthor);
    }
    $p.find("#ms-edit-tags").html(buildTagsUI());
    markDirty();
  });
  let draftShiftAnchor = null;
  function getShiftAnchor() {
    return draftMode ? draftShiftAnchor : shiftKeyActive ? shiftAnchor : null;
  }
  function setShiftAnchor(anchor) {
    if (draftMode) draftShiftAnchor = anchor;
    else {
      shiftKeyActive = anchor !== null;
      shiftAnchor = anchor ?? -1;
    }
  }
  $editForm.on("click.ms", "#ms-edit-content", function () {
    const anchor = getShiftAnchor();
    if (anchor !== null) {
      const cur = this.selectionStart;
      if (anchor >= 0 && anchor !== cur)
        this.setSelectionRange(Math.min(anchor, cur), Math.max(anchor, cur));
      setShiftAnchor(null);
      $p.find("[data-md='shift']").removeClass("active");
    }
  });
  function keepEditContentFocus(e) {
    const ta = getTa();
    // Block pointer focus on these buttons without cancelling clicks or touch scrolling.
    if (ta && ta.ownerDocument.activeElement === ta && e.button === 0) e.preventDefault();
  }
  $editForm.on("pointerdown.ms", "[data-md=quick-phrases]", keepEditContentFocus);
  // Keep selection/keyboard dismissal from moving Save between pointer-down and click.
  $editForm.on("pointerdown.ms mousedown.ms", "#ms-edit-save", keepEditContentFocus);
  $editForm.on("mousedown.ms", ".ms-md-btn", function (e) {
    const md = $(this).data("md");
    if (md !== "shift") {
      e.preventDefault();
      e.stopPropagation();
    }
  });
  $editForm.on("click.ms", ".ms-md-btn", function (e) {
    e.preventDefault();
    const ta = getTa();
    if (!ta) return;
    const md = $(this).data("md");
    if (md === "draft-split") {
      if (draftMode && isDraftEditorCurrent() && !$p.find("#ms-edit-preview-pane").length) {
        void draftMode.onSplit({ textarea: ta, readEditForm, initialDraft, isDraftEditorCurrent, leaveDraftEditor });
      }
      return;
    }
    if (md === "undo") {
      um.undo();
      const s = countStats(ta.value);
      $p.find("#ms-char-count").text(s.chars + " 字 · " + s.lines + " 行");
      markDirty();
      return;
    }
    if (md === "redo") {
      um.redo();
      const s = countStats(ta.value);
      $p.find("#ms-char-count").text(s.chars + " 字 · " + s.lines + " 行");
      markDirty();
      return;
    }
    if (md === "selectall") {
      ta.focus();
      ta.selectionStart = 0;
      ta.selectionEnd = ta.value.length;
      return;
    }
    if (md === "shift") {
      if (getShiftAnchor() === null) {
        setShiftAnchor(ta.selectionStart);
        $(this).addClass("active");
        toast("info", "Shift激活，点击文本另一位置");
      } else {
        setShiftAnchor(null);
        $(this).removeClass("active");
      }
      return;
    }
    if (md === "find") {
      const $bar = $p.find("#ms-find-bar");
      if ($bar.is(":visible")) {
        $bar.hide();
        $(this).removeClass("active");
        getTa()?.focus();
      } else {
        $bar.show();
        $(this).addClass("active");
        $bar.find("#ms-find-input").val("").focus();
        $p.find("#ms-find-count").text("").removeClass("no-match");
      }
      return;
    }
    if (md === "preview-toggle") {
      markdownPreview.toggle();
      return;
    }
    if (md === "focus") {
      if (draftMode) return;
      const $panel = $("#" + PANEL_ID);
      const el = $panel[0];
      if ($panel.hasClass("ms-focus-mode")) {
        exitFocusMode();
        if (setupKeyboardAdapt.refresh)
          setupKeyboardAdapt.refresh();
      } else {
        if (el.getAttribute("data-ms-kb") === "2") clearPanelSoftKeyboardClamp(el);
        $panel.data("ms-focus-saved-pos", {
          left: el.style.getPropertyValue("left"),
          top: el.style.getPropertyValue("top"),
          transform: el.style.getPropertyValue("transform"),
          panelPos: data.settings.panelPos
            ? { ...data.settings.panelPos }
            : null,
        });
        el.style.removeProperty("left");
        el.style.removeProperty("top");
        el.style.removeProperty("transform");
        el.style.removeProperty("width");
        el.style.removeProperty("max-width");
        el.style.removeProperty("height");
        el.style.removeProperty("max-height");
        el.style.removeProperty("zoom");
        $panel.addClass("ms-focus-mode");
        $(this).addClass("active");
        $(this).find("i").attr("class", "fa-solid fa-compress");
        $(this).attr("title", "退出专注");
        if (setupKeyboardAdapt.refresh)
          setupKeyboardAdapt.refresh();
      }
      return;
    }
    if (md === "quick-phrases") {
      var $popup = $p.find("#ms-qp-popup");
      if ($popup.length) {
        $popup.remove();
        $(this).removeClass("active");
        ta.focus();
        return;
      }
      $(this).addClass("active");
      var popupHtml = '<div id="ms-qp-popup" class="ms-qp-popup"><div class="ms-qp-chip-list">';
      popupHtml += renderQuickPhraseChips(data.quickPhrases) + "</div>";
      if (!draftMode) popupHtml +=
        '<a class="ms-qp-popup-manage" id="ms-qp-goto-manage"><i class="fa-solid fa-gear" style="margin-right:3px;"></i>管理</a>';
      popupHtml += "</div>";
      $p.find(".ms-md-toolbar").after(popupHtml);
      const $chipsPopup = $p.find("#ms-qp-popup");
      $chipsPopup.on("pointerdown mousedown", ".ms-qp-chip", keepEditContentFocus);
      $chipsPopup.on("click", ".ms-qp-chip", function (ev) {
        ev.preventDefault();
        ev.stopPropagation();
        var qpId = $(this).data("qpid");
        var qp = data.quickPhrases.find(function (q) {
          return q.id === qpId;
        });
        if (qp && ta) {
          ta.focus({ preventScroll: true });
          insertAtCursor(ta, qp.content);
          um.capture();
          var s3 = countStats(ta.value);
          $p.find("#ms-char-count").text(
            s3.chars + " 字 · " + s3.lines + " 行",
          );
          markDirty();
        }
      });
      var closeQpPopup = function () {
        var $pop = $p.find("#ms-qp-popup");
        if ($pop.length) {
          $pop.remove();
          $p.find("[data-md='quick-phrases']").removeClass("active");
        }
        $p.off("pointerdown.ms-qp-close");
      };
      setTimeout(function () {
        if (draftMode && (!isDraftEditorCurrent() || !$p.find("#ms-qp-popup").length)) return;
        $p.on("pointerdown.ms-qp-close", function (ev) {
          if (
            $(ev.target).closest(
              "#ms-qp-popup, [data-md='quick-phrases'], .ms-form-edit, .ms-md-toolbar, .ms-find-bar",
            ).length
          )
            return;
          closeQpPopup();
        });
      }, 50);
      $p.find("#ms-qp-goto-manage").on("click", function (ev) {
        if (draftMode) return;
        ev.preventDefault();
        ev.stopPropagation();
        $p.find("#ms-qp-popup").remove();
        $p.find("[data-md='quick-phrases']").removeClass("active");
        v._savedEditState = {
          ...readEditForm(),
          cursorPos: ta.selectionStart,
          focusMode: $p.hasClass("ms-focus-mode"),
          findBarOpen: $p.find("#ms-find-bar").is(":visible"),
          findQuery: $p.find("#ms-find-input").val() || "",
          undoState: um ? um.getState() : null,
        };
        navigateTo({
          name: "quick-phrases",
          returnToEdit: v,
          editTaId: "ms-edit-content",
        });
      });
      return;
    }
    ta.focus();
    um.capture();
    if (md === "bold") wrapSelection(ta, "**", "**");
    else if (md === "italic") wrapSelection(ta, "*", "*");
    else if (md === "strike") wrapSelection(ta, "~~", "~~");
    else if (md === "heading") {
      var hs = ta.selectionStart,
        hv = ta.value;
      var hls = hv.lastIndexOf("\n", hs - 1) + 1;
      var hle = hv.indexOf("\n", hs);
      if (hle === -1) hle = hv.length;
      var hline = hv.substring(hls, hle);
      var hm = hline.match(/^(#{1,6})\s/);
      var _hst = ta.scrollTop;
      if (!hm) {
        ta.value = hv.substring(0, hls) + "# " + hv.substring(hls);
        ta.selectionStart = ta.selectionEnd = hs + 2;
      } else if (hm[1].length < 6) {
        ta.value = hv.substring(0, hls) + "#" + hv.substring(hls);
        ta.selectionStart = ta.selectionEnd = hs + 1;
      } else {
        var hrl = hm[0].length;
        ta.value =
          hv.substring(0, hls) + hline.substring(hrl) + hv.substring(hle);
        ta.selectionStart = ta.selectionEnd = Math.max(hls, hs - hrl);
      }
      ta.scrollTop = _hst;
      ta.focus();
    } else if (md === "quote") prependLine(ta, "> ");
    else if (md === "list") prependLine(ta, "- ");
    else if (md === "task") prependLine(ta, "- [ ] ");
    else if (md === "code") wrapSelection(ta, "`", "`");
    else if (md === "link") {
      var ls = ta.selectionStart,
        le = ta.selectionEnd;
      var lsel = ta.value.substring(ls, le) || "链接文字";
      var lins = "[" + lsel + "](url)";
      var _lst = ta.scrollTop;
      ta.value = ta.value.substring(0, ls) + lins + ta.value.substring(le);
      ta.selectionStart = ls + lsel.length + 3;
      ta.selectionEnd = ls + lsel.length + 6;
      ta.scrollTop = _lst;
      ta.focus();
    } else if (md === "image") {
      var is = ta.selectionStart,
        ie = ta.selectionEnd;
      var isel = ta.value.substring(is, ie) || "图片描述";
      var iins = "![" + isel + "](url)";
      var _ist = ta.scrollTop;
      ta.value = ta.value.substring(0, is) + iins + ta.value.substring(ie);
      ta.selectionStart = is + isel.length + 4;
      ta.selectionEnd = is + isel.length + 7;
      ta.scrollTop = _ist;
      ta.focus();
    } else if (md === "hr") {
      insertAtCursor(ta, "\n---\n");
    } else if (md === "table") {
      insertAtCursor(
        ta,
        "\n| 列1 | 列2 | 列3 |\n|------|------|------|\n| 内容 | 内容 | 内容 |\n",
      );
    }
    um.capture();
    const s2 = countStats(ta.value);
    var $pvPane = $p.find("#ms-edit-preview-pane");
    if ($pvPane.length) {
      $pvPane.html(renderEditMarkdown(ta.value));
      markdownPreview.refresh();
    }
    $p.find("#ms-char-count").text(s2.chars + " 字 · " + s2.lines + " 行");
    markDirty();
  });
  $editForm.on(
    "keydown.ms",
    "#ms-edit-title, #ms-edit-author",
    function (e) {
      if ((e.ctrlKey || e.metaKey) && e.key === "s") {
        e.preventDefault();
        $p.find("#ms-edit-save").trigger("click");
      }
    },
  );
  $editForm.on("keydown.ms", "#ms-edit-content", function (e) {
    if ((e.ctrlKey || e.metaKey) && e.key === "z" && !e.shiftKey) {
      e.preventDefault();
      um.undo();
      markDirty();
    } else if (
      (e.ctrlKey || e.metaKey) &&
      (e.key === "y" || (e.key === "z" && e.shiftKey))
    ) {
      e.preventDefault();
      um.redo();
      markDirty();
    } else if ((e.ctrlKey || e.metaKey) && e.key === "s") {
      e.preventDefault();
      $p.find("#ms-edit-save").trigger("click");
    } else if (e.key === "Tab") {
      e.preventDefault();
      insertAtCursor(this, "  ");
      um.capture();
      markDirty();
    } else if ((e.ctrlKey || e.metaKey) && e.key === "f") {
      e.preventDefault();
      const $bar = $p.find("#ms-find-bar");
      $bar.show();
      $p.find("[data-md='find']").addClass("active");
      const ta = getTa();
      if (ta && ta.selectionStart !== ta.selectionEnd) {
        $bar
          .find("#ms-find-input")
          .val(ta.value.substring(ta.selectionStart, ta.selectionEnd));
        findMatchIdx = 0;
        updateFindDisplay();
      }
      $bar.find("#ms-find-input").focus().select();
    }
  });
  let findMatchIdx = 0;

  function scrollTaToPos(ta, pos) {
    if (!ta) return;
    var text = ta.value.substring(0, pos);
    var lineCount = text.split("\n").length;
    var style = window.getComputedStyle(ta);
    var lineHeight = parseFloat(style.lineHeight);
    if (isNaN(lineHeight)) {
      lineHeight = parseFloat(style.fontSize) * 1.6;
    }
    var targetTop = (lineCount - 1) * lineHeight;
    var visibleTop = ta.scrollTop;
    var visibleBottom = ta.scrollTop + ta.clientHeight;
    if (
      targetTop < visibleTop + lineHeight ||
      targetTop > visibleBottom - lineHeight * 2
    ) {
      ta.scrollTop = Math.max(0, targetTop - ta.clientHeight / 3);
    }
  }

  function getFindPositions(query) {
    const ta = getTa();
    if (!ta || !query) return [];
    const text = ta.value.toLowerCase();
    const q = query.toLowerCase();
    const positions = [];
    let pos = 0;
    while ((pos = text.indexOf(q, pos)) !== -1) {
      positions.push(pos);
      pos += 1;
    }
    return positions;
  }
  function updateFindDisplay() {
    const query = $p.find("#ms-find-input").val();
    const positions = getFindPositions(query);
    const $cnt = $p.find("#ms-find-count");
    if (!query) {
      $cnt.text("").removeClass("no-match");
      findMatchIdx = 0;
    } else if (positions.length === 0) {
      $cnt.text("0/0").addClass("no-match");
      findMatchIdx = 0;
    } else {
      if (findMatchIdx >= positions.length) findMatchIdx = 0;
      $cnt
        .text(findMatchIdx + 1 + "/" + positions.length)
        .removeClass("no-match");
    }
  }
  function jumpToMatch(dir) {
    const query = $p.find("#ms-find-input").val();
    const positions = getFindPositions(query);
    if (positions.length === 0) return;
    if (dir === "next") findMatchIdx++;
    else if (dir === "prev") findMatchIdx--;
    findMatchIdx =
      ((findMatchIdx % positions.length) + positions.length) % positions.length;
    const ta = getTa();
    if (ta) {
      ta.focus();
      ta.setSelectionRange(
        positions[findMatchIdx],
        positions[findMatchIdx] + query.length,
      );
      scrollTaToPos(ta, positions[findMatchIdx]);
    }
    $p.find("#ms-find-count")
      .text(findMatchIdx + 1 + "/" + positions.length)
      .removeClass("no-match");
  }
  $editForm.on("compositionstart.ms", "#ms-find-input", function () {
    this._composing = true;
  });
  $editForm.on("compositionend.ms", "#ms-find-input", function () {
    this._composing = false;
    findMatchIdx = 0;
    updateFindDisplay();
  });
  $editForm.on("input.ms", "#ms-find-input", function () {
    if (this._composing) return;
    findMatchIdx = 0;
    updateFindDisplay();
  });
  $editForm.on("keydown.ms", "#ms-find-input", function (e) {
    if ((e.ctrlKey || e.metaKey) && e.key === "s") {
      e.preventDefault();
      $p.find("#ms-edit-save").trigger("click");
      return;
    }
    if (e.key === "Enter") {
      e.preventDefault();
      jumpToMatch(e.shiftKey ? "prev" : "next");
    }
    if (e.key === "Escape") {
      $p.find("#ms-find-bar").hide();
      $p.find("[data-md='find']").removeClass("active");
      getTa()?.focus();
    }
  });
  $editForm.on(
    "mousedown.ms",
    "#ms-find-prev, #ms-find-next, #ms-replace-one, #ms-replace-all",
    function (e) {
      e.preventDefault();
    },
  );
  $editForm.on("click.ms", "#ms-find-prev", function () {
    jumpToMatch("prev");
  });
  $editForm.on("click.ms", "#ms-find-next", function () {
    jumpToMatch("next");
  });
  $editForm.on("click.ms", "#ms-find-close", function () {
    $p.find("#ms-find-bar").hide();
    $p.find("[data-md='find']").removeClass("active");
    getTa()?.focus();
  });
  $editForm.on("click.ms", "#ms-replace-one", function () {
    var query = $p.find("#ms-find-input").val();
    var replaceText = $p.find("#ms-replace-input").val() || "";
    var positions = getFindPositions(query);
    if (positions.length === 0 || !query) return;
    if (findMatchIdx >= positions.length) findMatchIdx = 0;
    var ta = getTa();
    if (!ta) return;
    var pos = positions[findMatchIdx];
    var _rst = ta.scrollTop;
    ta.value =
      ta.value.substring(0, pos) +
      replaceText +
      ta.value.substring(pos + query.length);
    ta.scrollTop = _rst;
    um.capture();
    var s = countStats(ta.value);
    $p.find("#ms-char-count").text(s.chars + " 字 · " + s.lines + " 行");
    markDirty();
    var newPositions = getFindPositions(query);
    if (newPositions.length > 0) {
      if (findMatchIdx >= newPositions.length) findMatchIdx = 0;
      ta.focus();
      ta.setSelectionRange(
        newPositions[findMatchIdx],
        newPositions[findMatchIdx] + query.length,
      );
      scrollTaToPos(ta, newPositions[findMatchIdx]);
    }
    updateFindDisplay();
  });
  $editForm.on("click.ms", "#ms-replace-all", function () {
    var query = $p.find("#ms-find-input").val();
    var replaceText = $p.find("#ms-replace-input").val() || "";
    if (!query) return;
    var ta = getTa();
    if (!ta) return;
    var before = ta.value;
    var escaped = query.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    var _rast = ta.scrollTop;
    ta.value = ta.value.replace(new RegExp(escaped, "gi"), function () {
      return replaceText;
    });
    ta.scrollTop = _rast;
    if (ta.value !== before) {
      um.capture();
      var s = countStats(ta.value);
      $p.find("#ms-char-count").text(s.chars + " 字 · " + s.lines + " 行");
      markDirty();
      var cnt = (before.match(new RegExp(escaped, "gi")) || []).length;
      toast("success", "已替换 " + cnt + " 处");
    } else {
      toast("info", "没有找到匹配内容");
    }
    findMatchIdx = 0;
    updateFindDisplay();
  });
  $editForm.on("keydown.ms", "#ms-replace-input", function (e) {
    if ((e.ctrlKey || e.metaKey) && e.key === "s") {
      e.preventDefault();
      $p.find("#ms-edit-save").trigger("click");
      return;
    }
    if (e.key === "Enter") {
      e.preventDefault();
      $p.find("#ms-replace-one").trigger("click");
    }
    if (e.key === "Escape") {
      $p.find("#ms-find-bar").hide();
      $p.find("[data-md='find']").removeClass("active");
      getTa()?.focus();
    }
  });
  $p.find("#ms-edit-content").on("scroll.ms-edit-st input.ms-edit-st", function () {
    var $btnTop = $p.find("#ms-edit-scroll-top");
    var $btnBottom = $p.find("#ms-edit-scroll-bottom");
    if (!this.hidden && this.scrollTop > 150) $btnTop.addClass("visible");
    else $btnTop.removeClass("visible");
    var distToBottom = this.scrollHeight - this.scrollTop - this.clientHeight;
    if (!this.hidden && distToBottom > 150) $btnBottom.addClass("visible");
    else $btnBottom.removeClass("visible");
  });
  $editForm.on(
    "pointerdown.ms mousedown.ms",
    "#ms-edit-scroll-top, #ms-edit-scroll-bottom",
    keepEditContentFocus,
  );
  $p.find("#ms-edit-scroll-top").on("click.ms", function (e) {
    e.preventDefault();
    e.stopPropagation();
    $p.find("#ms-edit-content").animate({ scrollTop: 0 }, 200);
  });
  $p.find("#ms-edit-scroll-bottom").on("click.ms", function (e) {
    e.preventDefault();
    e.stopPropagation();
    var $ta = $p.find("#ms-edit-content");
    $ta.animate({ scrollTop: $ta[0].scrollHeight }, 200);
  });
  $editForm.on("click.ms", "#ms-edit-cancel", function () {
    if (draftMode) return cancelDraftEdit();
    clearDraft();
    navigateBack();
  });
  $editForm.on("click.ms", "#ms-edit-save", () => {
    if (draftMode) {
      if (!isDraftEditorCurrent()) return;
      leaveDraftEditor();
      draftMode.onSave(readEditForm(), initialDraft);
      return;
    }
    const t = $p.find("#ms-edit-title").val().trim(),
      c = $p.find("#ms-edit-content").val().trim(),
      g2 = $p.find("#ms-edit-group").val() || null,
      a = $p.find("#ms-edit-author").val().trim(),
      sr = $p.find("#ms-edit-series").val().trim();
    if (!t && !c) {
      toast("warning", "标题和内容不能都为空");
      return;
    }
    editDirty = false;
    clearDraft();
    var _saveSgid = editSubGroupId;
    if (_saveSgid && !getSubGroup(g2, _saveSgid)) _saveSgid = null;
    const charFolderId = getCharFolder(editCharacter, editCharFolderId)?.id || null;
    if (v.promptId) {
      const existingP = getPrompt(v.promptId);
      if (
        existingP &&
        (existingP.title !== (t || "未命名") || existingP.content !== c)
      ) {
        pushHistory(existingP);
      }
      updatePrompt(v.promptId, {
        title: t || "未命名",
        content: c,
        groupId: g2,
        subGroupId: _saveSgid,
        author: a,
        series: sr,
        tags: editTags,
        character: editCharacter,
        charFolderId,
      });
    } else {
      var newPr = createPrompt({
        title: t || "未命名",
        content: c,
        groupId: g2,
        subGroupId: _saveSgid,
        author: a,
        series: sr,
        tags: editTags,
        character: editCharacter,
        charFolderId,
      });
      v.promptId = newPr.id;
    }
    if (editCharacter) recordRecentBoundChar(editCharacter);
    navigateBack();
  });
  if (!draftMode && v._savedEditState) {
    var ss = v._savedEditState;
    $p.find("#ms-edit-title").val(ss.title);
    $p.find("#ms-edit-content").val(ss.content);
    $p.find("#ms-edit-group").val(ss.groupId);
    $p.find("#ms-edit-author").val(ss.author);
    $p.find("#ms-edit-series").val(ss.series || "");
    if (ss.subGroupId !== undefined) editSubGroupId = ss.subGroupId;
    _lastEditGid = ss.groupId || "";
    editTags = ss.tags ? [...ss.tags] : [];
    if (ss.character !== undefined) editCharacter = ss.character;
    editCharFolderId = getCharFolder(editCharacter, ss.charFolderId)?.id || null;
    $p.find("#ms-edit-tags").html(buildTagsUI());
    refreshCharacterFields();
    var rs = countStats(ss.content);
    $p.find("#ms-char-count").text(rs.chars + " 字 · " + rs.lines + " 行");
    um = createUndoManager(getTa);
    if (ss.undoState) um.setState(ss.undoState);
    if (v._pendingInsert) {
      var ta2 = getTa();
      if (ta2) {
        var pos = ss.cursorPos !== undefined ? ss.cursorPos : ta2.value.length;
        ta2.selectionStart = ta2.selectionEnd = pos;
        insertAtCursor(ta2, v._pendingInsert);
        um.capture();
        var rs2 = countStats(ta2.value);
        $p.find("#ms-char-count").text(
          rs2.chars + " 字 · " + rs2.lines + " 行",
        );
      }
      delete v._pendingInsert;
    }
    delete v._savedEditState;
    markDirty();
    if (ss.findBarOpen) {
      $p.find("#ms-find-bar").show();
      $p.find("[data-md='find']").addClass("active");
      if (ss.findQuery) $p.find("#ms-find-input").val(ss.findQuery);
    }
    if (ss.focusMode) {
      var el2 = $p[0];
      if (el2.getAttribute("data-ms-kb") === "2") clearPanelSoftKeyboardClamp(el2);
      $p.data("ms-focus-saved-pos", {
        left: el2.style.getPropertyValue("left"),
        top: el2.style.getPropertyValue("top"),
        transform: el2.style.getPropertyValue("transform"),
        panelPos: data.settings.panelPos ? { ...data.settings.panelPos } : null,
      });
      el2.style.removeProperty("left");
      el2.style.removeProperty("top");
      el2.style.removeProperty("transform");
      // 从子页面返回时清除旧的键盘尺寸并立即重新贴合专注模式。
      el2.style.removeProperty("width");
      el2.style.removeProperty("max-width");
      el2.style.removeProperty("height");
      el2.style.removeProperty("max-height");
      el2.style.removeProperty("zoom");
      $p.addClass("ms-focus-mode");
      if (setupKeyboardAdapt.refresh)
        setupKeyboardAdapt.refresh();
      var $focusBtn = $p.find("[data-md='focus']");
      $focusBtn.addClass("active").attr("title", "退出专注");
      $focusBtn.find("i").attr("class", "fa-solid fa-compress");
    }
  }
  // Measure after the form and any restored content have finished laying out.
  requestAnimationFrame(function () {
    if ($editForm[0].isConnected) $editForm.find("#ms-edit-content").trigger("scroll.ms-edit-st");
  });
}
