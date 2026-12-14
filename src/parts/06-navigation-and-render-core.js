function currentView() {
  return viewStack[viewStack.length - 1];
}

function isStagePromptEditor(view) {
  return view.name === "edit" || (view.name === "batch-import-detail" && view.editing);
}

function navigateTo(view, reset) {
  const from = currentView();
  if (
    from.name === "library-organize" &&
    guardStageLibraryOrganizeBack(from) === true
  ) return;
  if (
    from.name === "edit" &&
    editDirty &&
    view.name !== "quick-phrases"
  ) {
    msConfirm("编辑内容尚未保存，确定要离开吗？", {
      title: "未保存的改动",
      type: "warning",
      okText: "离开",
    }).then(function (ok) {
      if (!ok) return;
      editDirty = false;
      clearDraft();
      navigateTo(view, reset);
    });
    return;
  }
  if (currentView().name === "group-edit" && groupEditDirty) {
    if (typeof flushGroupEdit === "function") flushGroupEdit();
    if (!groupEditDirty) return navigateTo(view, reset);
    msConfirm("分组设置尚未保存，确定要离开吗？", {
      title: "未保存的改动",
      type: "warning",
      okText: "离开",
    }).then(function (ok) {
      if (!ok) return;
      groupEditDirty = false;
      navigateTo(view, reset);
    });
    return;
  }
  if (
    currentView().name === "group-edit" &&
    typeof flushGroupEdit === "function"
  )
    flushGroupEdit();
  editDirty = false;
  closeActiveDropdown();
  if (typeof _searchTimer !== "undefined" && _searchTimer) {
    clearTimeout(_searchTimer);
    _searchTimer = null;
  }
  $("#" + PANEL_ID).off("keydown.ms-preview-nav");
  exitFocusMode();
  groupSelectMode = false;
  selectedGroupIds.clear();
  tagSelectMode = false;
  selectedTagIds.clear();
  if (!reset) {
    currentView()._savedSearch = searchQuery;
    currentView()._savedFilter = JSON.parse(JSON.stringify(filterState));
    var $scrollBody = $("#" + PANEL_ID + " #ms-body");
    if ($scrollBody.length) {
      currentView()._savedScrollTop = $scrollBody.scrollTop();
      currentView()._savedPagedCount =
        _pagedCtx?.rendered ?? $scrollBody.children(".ms-card, .ms-series-group").length;
    }
    var _openSeries = [];
    $("#" + PANEL_ID + " .ms-series-body.open").each(function () {
      _openSeries.push(this.id);
    });
    currentView()._expandedSeries = _openSeries;
    currentView()._filterPanelOpen = $(
      "#" + PANEL_ID + " #ms-filter-panel",
    ).hasClass("open");
  }
  if (view.name === "preview" && !view._siblingIds) {
    view._siblingIds = getVisiblePromptIds();
  }
  if (reset) {
    viewStack = [view];
    exitSelectMode();
  } else viewStack.push(view);
  searchQuery = "";
  filterState = {
    includeTags: [],
    excludeTags: [],
    tagSelectMode: "include",
    groupId: null,
    subGroupId: null,
    onlyCurrentChar: false,
    usageStatus: "all",
  };
  shiftKeyActive = false;
  shiftAnchor = -1;
  renderView();
}

function navigateBack() {
  const view = currentView();
  if (
    view.name === "library-organize" &&
    guardStageLibraryOrganizeBack(view) === true
  ) return;
  if (view.name === "batch-import" || view.name === "batch-import-review") {
    const s = view.session;
    if (s.busy) {
      toast("info", s.abort ? "请先停止当前操作" : "请等当前操作完成");
      return;
    }
    if (view.name === "batch-import-review" && !view._discardApproved &&
        (s.rows.some(batchStageIsPreviewRow) || s.pendingText.length || s.pendingJson.length)) {
      if (view._askingDiscard) return;
      view._askingDiscard = true;
      msConfirm(s.pendingCommit ? "本批数据已提交给存储，当前尚未确认保存。离开会放弃未提交条目的预览。" : "返回来源页会放弃这次预览和其中未写入的修改。", {
        title: "离开导入预览？", type: "warning", okText: "返回来源",
      }).then((ok) => {
        view._askingDiscard = false;
        if (!ok || currentView() !== view) return;
        view._discardApproved = true;
        navigateBack();
      });
      return;
    }
  }
  if (currentView().name === "edit" && editDirty) {
    msConfirm("编辑内容尚未保存，确定要离开吗？", {
      title: "未保存的改动",
      type: "warning",
      okText: "离开",
    }).then(function (ok) {
      if (!ok) return;
      editDirty = false;
      clearDraft();
      navigateBack();
    });
    return;
  }
  if (currentView().name === "group-edit" && groupEditDirty) {
    if (typeof flushGroupEdit === "function") flushGroupEdit();
    if (!groupEditDirty) return navigateBack();
    msConfirm("分组设置尚未保存，确定要离开吗？", {
      title: "未保存的改动",
      type: "warning",
      okText: "离开",
    }).then(function (ok) {
      if (!ok) return;
      groupEditDirty = false;
      navigateBack();
    });
    return;
  }
  if (
    currentView().name === "group-edit" &&
    typeof flushGroupEdit === "function"
  )
    flushGroupEdit();
  editDirty = false;
  closeActiveDropdown();
  $("#" + PANEL_ID).off("keydown.ms-preview-nav");
  exitFocusMode();
  groupSelectMode = false;
  selectedGroupIds.clear();
  tagSelectMode = false;
  selectedTagIds.clear();
  if (viewStack.length > 1) {
    var leavingView = viewStack.pop();
    if (leavingView.name === "preview" && leavingView.promptId) {
      viewStack[viewStack.length - 1]._lastViewedId = leavingView.promptId;
    }
    if (leavingView.name === "edit" && leavingView.promptId) {
      viewStack[viewStack.length - 1]._lastViewedId = leavingView.promptId;
    }
  }
  var restoredView = currentView();
  while (
    viewStack.length > 1 &&
    restoredView.name === "group" &&
    restoredView.groupId !== "_ungrouped" &&
    !getGroup(restoredView.groupId)
  ) {
    viewStack.pop();
    restoredView = currentView();
  }
  searchQuery = restoredView._savedSearch || "";
  filterState = restoredView._savedFilter || {
    includeTags: [],
    excludeTags: [],
    tagSelectMode: "include",
    groupId: null,
    subGroupId: null,
    onlyCurrentChar: false,
    usageStatus: "all",
  };
  if (!filterState.usageStatus) filterState.usageStatus = "all";
  shiftKeyActive = false;
  shiftAnchor = -1;
  renderView();
}

function openStagePromptLocation(promptId, kind) {
  const prompt = getPrompt(promptId);
  if (!prompt) return;
  const group = prompt.groupId ? getGroup(prompt.groupId) : null;
  if (kind === "character" || kind === "char-folder" || isStageCharacterOnly(prompt) ||
      (kind === "series" && isLocalCharKey(prompt.character) && viewStack.at(-2)?.name === "character")) {
    const charFolderId = getCharFolder(prompt.character, prompt.charFolderId)?.id || null;
    navigateTo({
      name: "character", charKey: prompt.character, charFolderId,
      _promptLocation: { promptId, kind },
    });
    return;
  }
  const folderId = isSubGroupEnabled(group)
    ? getSubGroup(group.id, prompt.subGroupId)?.id || SUBGROUP_NONE
    : null;
  const subGroupId = kind === "group" ? null : folderId;
  // Match the folder's normal route from a character-partitioned group.
  const charScope = folderId && getPromptsInGroup(group.id).some((p) => p.character && isLocalCharKey(p.character))
    ? prompt.character || "_general"
    : null;
  navigateTo({
    name: subGroupId ? "subgroup" : "group",
    groupId: group?.id || "_ungrouped",
    ...(subGroupId ? { subGroupId, charScope } : {}),
    _promptLocation: { promptId, kind, folderId, charScope },
  });
}

function countStats(text) {
  if (!text) return { chars: 0, lines: 0 };
  return { chars: text.length, lines: text.split("\n").length };
}
