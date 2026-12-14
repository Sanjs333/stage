function setPanelCollapsed($p, collapsed) {
  $p.toggleClass("ms-collapsed", collapsed);
  data.settings.collapsed = collapsed;
  $p.find("#ms-btn-collapse i").attr(
    "class",
    collapsed ? "fa-solid fa-window-maximize" : "fa-solid fa-window-minimize",
  );
}

function toggleCollapse() {
  const $p = $("#" + PANEL_ID);
  exitPanelFullscreen($p, false);
  if (data.settings.collapseMode === "ball") {
    setPanelCollapsed($p, false);
    exitFocusMode();
    clearPanelSoftKeyboardClamp($p[0]);
    $p.removeClass("ms-visible");
    panelVisible = false;
    data.settings.panelWasVisible = true;
    saveData();
    removeEscHandler();
    showFloatBall();
    return;
  }
  setPanelCollapsed($p, !$p.hasClass("ms-collapsed"));
  if (!$p.hasClass("ms-collapsed") && data.settings.panelFullscreen) {
    enterPanelFullscreen($p);
  }
  saveData();
}

const panelFloatingPositionProps = ["left", "top", "transform"];
const panelFullscreenBounds = ["left", "top", "width", "height"];

function restorePanelFloatingPosition($p) {
  const saved = $p.data("ms-panel-fullscreen-pos");
  if (!saved) return;
  const style = $p[0].style;
  panelFloatingPositionProps.forEach(function (prop) {
    const entry = saved[prop];
    if (entry.value) style.setProperty(prop, entry.value, entry.priority);
    else style.removeProperty(prop);
  });
  $p.removeData("ms-panel-fullscreen-pos");
  // 横竖屏切换或自定义宽度变大时，恢复的位置可能把操作按钮留在屏幕外。
  const actions = $p.find(".ms-window-actions")[0];
  if (!actions || !(saved.left.value || saved.top.value)) return;
  const rect = actions.getBoundingClientRect();
  const w = actions.ownerDocument.defaultView || window;
  if (
    rect.width > 0 &&
    (rect.left < -1 || rect.top < -1 || rect.right > w.innerWidth + 1 || rect.bottom > w.innerHeight + 1)
  ) {
    clearPanelPosition($p);
  }
}

function updatePanelFullscreenButton($p, enabled) {
  $p.find("#ms-btn-fullscreen")
    .attr("title", enabled ? "退出面板全屏" : "面板全屏")
    .attr("aria-pressed", String(enabled))
    .find("i")
    .attr("class", enabled ? "fa-solid fa-compress" : "fa-solid fa-expand");
}

function updatePanelFullscreenBounds(el, band) {
  if (band.width <= 0 || band.height <= 0) return;
  panelFullscreenBounds.forEach(function (prop) {
    const key = "--ms-fullscreen-" + prop;
    const value = band[prop] + "px";
    if (el.style.getPropertyValue(key) !== value) el.style.setProperty(key, value);
  });
}

function togglePanelFullscreen() {
  const $p = $("#" + PANEL_ID);
  if (
    !$p.hasClass("ms-visible") ||
    $p.is(".ms-bd-editor-mode,.ms-fs-editor-mode,.ms-modal-expand-mode")
  ) return;
  if ($p.hasClass("ms-panel-fullscreen")) {
    exitPanelFullscreen($p);
    return;
  }
  enterPanelFullscreen($p);
  data.settings.panelFullscreen = true;
  saveData();
}

function enterPanelFullscreen($p) {
  if ($p.hasClass("ms-panel-fullscreen")) return;
  exitFocusMode();
  const el = $p[0];
  clearPanelSoftKeyboardClamp(el);
  const saved = {};
  panelFloatingPositionProps.forEach(function (prop) {
    saved[prop] = {
      value: el.style.getPropertyValue(prop),
      priority: el.style.getPropertyPriority(prop),
    };
    el.style.removeProperty(prop);
  });
  $p.data("ms-panel-fullscreen-pos", saved);
  if ($p.hasClass("ms-collapsed")) {
    setPanelCollapsed($p, false);
  }
  $p.addClass("ms-panel-fullscreen");
  updatePanelFullscreenButton($p, true);
  applyUICustomization();
  updatePanelFullscreenBounds(el, msGetVisibleBand(el));
  if (setupKeyboardAdapt.refresh) setupKeyboardAdapt.refresh();
}

// Closing/minimizing temporarily leaves fullscreen without changing the saved preference.
function exitPanelFullscreen($p, remember = true) {
  if (!$p.hasClass("ms-panel-fullscreen")) return;
  if (remember) {
    data.settings.panelFullscreen = false;
    saveData();
  }
  exitFocusMode();
  $p.removeClass("ms-panel-fullscreen");
  panelFullscreenBounds.forEach(function (prop) {
    $p[0].style.removeProperty("--ms-fullscreen-" + prop);
  });
  updatePanelFullscreenButton($p, false);
  // 若另一个全屏编辑浮层尚未关闭，等恢复普通布局再还原悬浮位置。
  applyUICustomization();
  if (setupKeyboardAdapt.refresh) setupKeyboardAdapt.refresh();
}

function clearPanelPosition($p) {
  panelFloatingPositionProps.forEach(function (prop) {
    $p[0].style.removeProperty(prop);
  });
  data.settings.panelPos = null;
  saveData();
}

function resetPanelPosition() {
  const $p = $("#" + PANEL_ID);
  if (!$p.length) return;
  clearPanelPosition($p);
  toast("info", "面板已回到默认位置", 500);
}
var _ballRestoring = false;
// 只管理本次运行创建的节点。旧启动器下助手可能在进入往返缓存时移除它们。
const stageRoots = new Map();
function trackStageRoot(node) {
  stageRoots.set(node, node.parentNode);
}

function restoreStageRoots() {
  for (const [node, parent] of stageRoots) {
    if (!node.isConnected && parent.isConnected && !parent.ownerDocument.getElementById(node.id)) {
      parent.appendChild(node);
    }
  }
  setupKeyboardAdapt.refresh?.();
}

function removeStageRoots() {
  for (const node of stageRoots.keys()) {
    node._msInputPrivacyObserver?.disconnect();
    $(node).remove();
  }
  stageRoots.clear();
}

function ensurePanelStyles() {
  const doc = $("body")[0]?.ownerDocument || document;
  if (doc.getElementById(STYLE_ID)) return;
  const style = doc.createElement("style");
  style.id = STYLE_ID;
  style.textContent = getCSS();
  doc.head.appendChild(style);
  trackStageRoot(style);
}
function ensureFloatBall() {
  ensurePanelStyles();
  var $b = $("#ms-float-ball");
  if ($b.length) return $b;
  $("body").append(
    '<div id="ms-float-ball" title="小剧场"><i class="fa-solid fa-masks-theater"></i><span class="ms-ball-badge"></span></div>',
  );
  $b = $("#ms-float-ball");
  trackStageRoot($b[0]);
  if (data.settings.ballPos) {
    $b[0].style.setProperty("top", data.settings.ballPos.top, "important");
    $b[0].style.setProperty("left", data.settings.ballPos.left, "important");
    $b[0].style.setProperty("right", "auto", "important");
    $b[0].style.setProperty("bottom", "auto", "important");
  }
  makeBallDraggable($b);
  [
    "click",
    "mousedown",
    "mouseup",
    "pointerdown",
    "pointerup",
    "touchstart",
    "touchend",
  ].forEach(function (evt) {
    $b[0].addEventListener(evt, function (e) {
      e.stopPropagation();
    });
  });
  return $b;
}

function clampBallPos($b) {
  if (!$b || !$b.length) return;
  var el = $b[0];
  var w = (el.ownerDocument && el.ownerDocument.defaultView) || window;
  var rect = el.getBoundingClientRect();
  if (rect.width === 0) return;
  var nl = Math.max(4, Math.min(rect.left, w.innerWidth - rect.width - 4));
  var nt = Math.max(4, Math.min(rect.top, w.innerHeight - rect.height - 4));
  if (nl !== rect.left || nt !== rect.top) {
    el.style.setProperty("left", nl + "px", "important");
    el.style.setProperty("top", nt + "px", "important");
    el.style.setProperty("right", "auto", "important");
    el.style.setProperty("bottom", "auto", "important");
    data.settings.ballPos = { top: nt + "px", left: nl + "px" };
    saveData();
  }
}

function syncBallBadge() {
  var $b = $("#ms-float-ball");
  if (!$b.length) return;
  var $badge = $b.find(".ms-ball-badge");
  var cnt = 0;
  var mode = "";
  if (data.settings.stageInjectEnabled) {
    var sids = (data.settings.stageSelectedIds || []).filter(function (sid) {
      return getPrompt(sid);
    });
    if (sids.length > 0) {
      cnt = sids.length;
      mode = "manual";
    } else {
      cnt = getPinnedInjectCount();
      if (cnt > 0) mode = "pinned";
      if (
        cnt === 0 &&
        data.settings.randomInject &&
        data.settings.randomInject.enabled
      ) {
        cnt = data.settings.randomInject.multiEnabled
          ? parseInt(data.settings.randomInject.multiCount) || 1
          : 1;
        mode = "random";
      }
    }
  }
  $b.removeClass("ms-ball-manual ms-ball-pinned ms-ball-random");
  if (cnt > 0) {
    $badge.text(cnt > 9 ? "9+" : String(cnt)).addClass("visible");
    $b.addClass("ms-ball-" + mode);
  } else {
    $badge.text("").removeClass("visible");
  }
}

function showFloatBall() {
  if (_msShuttingDown || data.settings.collapseMode !== "ball") return;
  var $b = ensureFloatBall();
  $b.addClass("visible");
  clampBallPos($b);
  syncBallBadge();
}

function hideFloatBall() {
  $("#ms-float-ball").removeClass("visible");
}

function onFloatBallClick() {
  hideFloatBall();
  var hasPanel = $("#" + PANEL_ID).length > 0;
  if (hasPanel) _ballRestoring = true;
  try {
    showPanel();
  } finally {
    _ballRestoring = false;
  }
}

function makeBallDraggable($b) {
  var el = $b[0];
  if (!el) return;
  var w = (el.ownerDocument && el.ownerDocument.defaultView) || window;
  var dragging = false;
  var sx = 0;
  var sy = 0;
  var sl = 0;
  var st = 0;
  var didMove = false;
  el.addEventListener("pointerdown", function (e) {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    e.preventDefault();
    dragging = true;
    didMove = false;
    sx = e.clientX;
    sy = e.clientY;
    var rect = el.getBoundingClientRect();
    sl = rect.left;
    st = rect.top;
    el.style.setProperty("left", sl + "px", "important");
    el.style.setProperty("top", st + "px", "important");
    el.style.setProperty("right", "auto", "important");
    el.style.setProperty("bottom", "auto", "important");
    try {
      el.setPointerCapture(e.pointerId);
    } catch (ex) {}
  });
  el.addEventListener("pointermove", function (e) {
    if (!dragging) return;
    e.preventDefault();
    if (Math.abs(e.clientX - sx) > 3 || Math.abs(e.clientY - sy) > 3)
      didMove = true;
    if (!didMove) return;
    var rect = el.getBoundingClientRect();
    var nl = sl + (e.clientX - sx);
    var nt = st + (e.clientY - sy);
    nl = Math.max(4, Math.min(nl, w.innerWidth - rect.width - 4));
    nt = Math.max(4, Math.min(nt, w.innerHeight - rect.height - 4));
    el.style.setProperty("left", nl + "px", "important");
    el.style.setProperty("top", nt + "px", "important");
  });
  function endBallDrag() {
    if (!dragging) return;
    dragging = false;
    if (didMove) {
      data.settings.ballPos = {
        top: el.style.getPropertyValue("top"),
        left: el.style.getPropertyValue("left"),
      };
      saveData();
    } else {
      onFloatBallClick();
    }
  }
  el.addEventListener("pointerup", endBallDrag);
  el.addEventListener("pointercancel", endBallDrag);
  el.addEventListener("lostpointercapture", endBallDrag);
}

function showPanel() {
  if (_msShuttingDown) return;
  hideFloatBall();
  ensurePanelStyles();
  let $p = $("#" + PANEL_ID);
  if ($p.length === 0) {
    $("body").append(getPanelHTML());
    $p = $("#" + PANEL_ID);
    trackStageRoot($p[0]);
    if (data.settings.collapsed) {
      $p.addClass("ms-collapsed");
      $p.find("#ms-btn-collapse i").attr(
        "class",
        "fa-solid fa-window-maximize",
      );
    }
    if (data.settings.panelPos) {
      $p[0].style.setProperty("top", data.settings.panelPos.top, "important");
      $p[0].style.setProperty("left", data.settings.panelPos.left, "important");
      $p[0].style.setProperty("transform", "none", "important");
    } else {
      $p[0].style.removeProperty("left");
      $p[0].style.removeProperty("top");
      $p[0].style.removeProperty("transform");
    }
    makeDraggable();
    setupKeyboardAdapt($p[0]);
    setupPanelInputPrivacy($p[0]);
    applyUICustomization();
    $p.off("click.ms-inject-clear-btn").on(
      "click.ms-inject-clear-btn",
      ".ms-inject-clear-btn",
      function (e) {
        e.stopPropagation();
        var sids = data.settings.stageSelectedIds || [];
        if (sids.length === 0) return;
        data.settings.stageSelectedIds = [];
        saveData();
        updateInjectIndicator();
        if (panelVisible) {
          try {
            if (currentView().name === "preview") renderView();
            else refreshKeepingState();
          } catch (e) {}
        }
      },
    );
    $p.off("click.ms-fs-edit").on(
      "click.ms-fs-edit",
      ".ms-fs-edit-btn",
      function (e) {
        e.stopPropagation();
        var target = $(this).data("fs-target");
        var title = $(this).data("fs-title") || "全屏编辑";
        if (!target) return;
        showFullscreenEditor({ targetSelector: target, title: title });
      },
    );
    $p.off("click.ms-inject-ind").on(
      "click.ms-inject-ind",
      "#ms-inject-indicator",
      function () {
        var sids = (data.settings.stageSelectedIds || []).filter(
          function (sid) {
            return getPrompt(sid);
          },
        );
        if (sids.length === 0) return;
        if (_injectIndicatorIdx >= sids.length) _injectIndicatorIdx = 0;
        var sid = sids[_injectIndicatorIdx];
        _injectIndicatorIdx = (_injectIndicatorIdx + 1) % sids.length;
        if ($p.hasClass("ms-collapsed")) {
          $p.removeClass("ms-collapsed");
          data.settings.collapsed = false;
          $p.find("#ms-btn-collapse i").attr(
            "class",
            "fa-solid fa-window-minimize",
          );
          saveData();
          if (data.settings.panelFullscreen) enterPanelFullscreen($p);
        }
        while (
          viewStack.length > 1 &&
          viewStack[viewStack.length - 1].name === "preview"
        ) {
          viewStack.pop();
        }
        navigateTo({ name: "preview", promptId: sid });
      },
    );
    [
      "click",
      "mousedown",
      "mouseup",
      "pointerdown",
      "pointerup",
      "touchstart",
      "touchend",
    ].forEach(function (evt) {
      $p[0].addEventListener(evt, function (e) {
        e.stopPropagation();
      });
    });
  }
  if (escKeyHandler) {
    try {
      document.removeEventListener("keydown", escKeyHandler, true);
    } catch (e) {}
    escKeyHandler = null;
  }
  escKeyHandler = function (e) {
    if (e.key === "Escape" && !e.isComposing && e.keyCode !== 229) {
      var $pp = $("#" + PANEL_ID);
      if (!$pp.hasClass("ms-visible")) return;
      if ($pp.find(".ms-modal-overlay").length) return;
      e.stopImmediatePropagation();
      e.stopPropagation();
      e.preventDefault();
      if (e.repeat) return;
      // 先关闭全屏编辑器，避免按 Esc 切换其背后的页面。
      var $fsOverlay = $pp.find(".ms-fs-editor-overlay");
      if ($fsOverlay.length) {
        var $fsCancel = $fsOverlay.find("#ms-fs-cancel");
        if ($fsCancel.length) $fsCancel.trigger("click");
        else $fsOverlay.remove();
        return;
      }
      var $msPopup = $pp.find(
        "#ms-gp-popup, #ms-sp-popup, #ms-char-search-popup",
      );
      if ($msPopup.length) {
        $msPopup.remove();
        $pp.off(
          "pointerdown.ms-gp keydown.ms-gp pointerdown.ms-sp keydown.ms-sp pointerdown.ms-char-search-close",
        );
        $pp.find("#ms-body").off("scroll.ms-gp scroll.ms-sp");
        const $trigger = $pp.find('.ms-gp-trigger[aria-expanded="true"]');
        $pp.find(".ms-gp-trigger").removeClass("open");
        $trigger.attr("aria-expanded", "false")[0]?.focus({ preventScroll: true });
        return;
      }
      var $findBar = $pp.find("#ms-find-bar");
      if ($findBar.is(":visible")) {
        $findBar.hide();
        $pp.find("[data-md='find']").removeClass("active");
        var ta = $pp.find("#ms-edit-content")[0];
        if (ta) ta.focus();
        return;
      }
      var $qpPopup = $pp.find("#ms-qp-popup");
      if ($qpPopup.length) {
        $qpPopup.remove();
        $pp.find("[data-md='quick-phrases']").removeClass("active");
        var ta2 = $pp.find("#ms-edit-content")[0];
        if (ta2) ta2.focus();
        return;
      }
      if ($pp.find("#ms-dropdown").is(":visible")) {
        closeActiveDropdown();
        return;
      }
      if ($pp.hasClass("ms-panel-fullscreen")) {
        if ($pp.hasClass("ms-focus-mode")) exitFocusMode();
        else exitPanelFullscreen($pp);
        return;
      }
      if (viewStack.length > 1) {
        navigateBack();
        return;
      }
      hidePanel();
    }
  };
  document.addEventListener("keydown", escKeyHandler, true);
  syncStageTheme();

  if (!$p.data("ms-drop-bound")) {
    $p.data("ms-drop-bound", true);
    let dragCounter = 0;
    $p.on("dragenter", function (e) {
      e.preventDefault();
      e.stopPropagation();
      dragCounter++;
      $p.addClass("ms-drag-hover");
    });
    $p.on("dragleave", function (e) {
      e.preventDefault();
      e.stopPropagation();
      dragCounter--;
      var rect = $p[0].getBoundingClientRect();
      var x = e.originalEvent.clientX,
        y = e.originalEvent.clientY;
      if (
        dragCounter <= 0 ||
        x < rect.left ||
        x >= rect.right ||
        y < rect.top ||
        y >= rect.bottom
      ) {
        dragCounter = 0;
        $p.removeClass("ms-drag-hover");
      }
    });
    $p.on("dragover", function (e) {
      e.preventDefault();
      e.stopPropagation();
    });
    $p.on("drop", function (e) {
      e.preventDefault();
      e.stopPropagation();
      dragCounter = 0;
      $p.removeClass("ms-drag-hover");
      const files =
        e.originalEvent.dataTransfer && e.originalEvent.dataTransfer.files;
      if (files && files.length > 0) {
        const view = currentView();
        if (view.name === "batch-import" && !view.session.busy) {
          const wasFileMode = view.session.mode === "file";
          if (addBatchStageFiles(view.session, files)) {
            if (wasFileMode) refreshBatchStageFileSelection($p.find("#ms-body"), view.session);
            else renderBatchStageInput(view);
          }
        } else if (view.name === "library-organize") {
          toast("info", "请先完成当前整理，再导入文件");
        } else if (view.name.startsWith("batch-import")) {
          toast("warning", "请先处理当前导入预览，再添加文件");
        } else if (files.length === 1 && /\.json$/i.test(files[0].name)) {
          // Keep the backup route for native backups and accept other JSON through field mapping.
          void routeSingleStageJsonDrop(files[0], view);
        } else if (Array.from(files).some((file) => /\.(txt|md|docx|json|zip)$/i.test(file.name))) {
          openBatchStageImport(files);
        } else {
          toast("warning", "请拖入 TXT、MD、ZIP、DOCX 或 JSON 文件");
        }
      }
    });
  }
  const opening = !$p.hasClass("ms-visible");
  if (opening) $p[0].style.visibility = "hidden";
  $p.addClass("ms-visible");
  panelVisible = true;
  if (opening && data.settings.panelFullscreen && !$p.hasClass("ms-collapsed")) {
    enterPanelFullscreen($p);
  }
  const panelRect = $p[0].getBoundingClientRect();
  const pTop = panelRect.top,
    pLeft = panelRect.left;
  const checkWin =
    ($p[0].ownerDocument && $p[0].ownerDocument.defaultView) || window;
  if (
    !$p.hasClass("ms-panel-fullscreen") &&
    (pTop < -10 ||
      pTop > checkWin.innerHeight - 50 ||
      pLeft < -200 ||
      pLeft > checkWin.innerWidth - 60 ||
      (pTop < 5 && pLeft < 5))
  ) {
    $p[0].style.removeProperty("left");
    $p[0].style.removeProperty("top");
    $p[0].style.removeProperty("transform");
    data.settings.panelPos = null;
    saveData();
  }
  if (!_ballRestoring && currentView().name !== "library-organize" && !currentView().name.startsWith("batch-import")) {
    viewStack = [{ name: "list" }];
    searchQuery = "";
    filterState = {
      includeTags: [],
      excludeTags: [],
      tagSelectMode: "include",
      groupId: null,
      subGroupId: null,
      onlyCurrentChar: false,
    };
  }
  var curGroupCount = data.groups.length;
  if (
    !showPanel._preloaded ||
    Math.abs(curGroupCount - (showPanel._lastPreloadCount || 0)) >
      Math.max(5, curGroupCount * 0.1)
  ) {
    showPanel._preloaded = true;
    showPanel._lastPreloadCount = curGroupCount;
    setTimeout(preloadPanelImages, 500);
  }
  try {
    if (_ballRestoring) updateInjectIndicator();
    else renderView();
  } catch (error) {
    if (opening) {
      $p.removeClass("ms-visible");
      panelVisible = false;
      removeEscHandler();
    }
    throw error;
  }
  if (opening) $p[0].style.removeProperty("visibility");
  if (setupKeyboardAdapt.refresh) setupKeyboardAdapt.refresh();
  data.settings.panelWasVisible = true;
  saveData();
  autoCheckSubscriptions();
  showBirthdayBannerIfAny();
  setTimeout(checkAndShowChangelog, 800);
}
