const STORAGE_KEY = "miniStage_data";
const PANEL_ID = "mini-stage-panel";
const STYLE_ID = "mini-stage-styles";
const SUBGROUP_NONE = "_nosub";
const SCRIPT_VERSION = "3.9.5";
/*! Paper Plane (Solid), Font Awesome Free 6.7.2, copyright 2024 Fonticons, Inc. (https://fontawesome.com).
 * CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/). Inline sizing and accessibility attributes added; path unchanged. */
const STAGE_SEND_ICON =
  '<svg class="ms-send-icon" viewBox="0 0 512 512" width="1em" height="1em" fill="currentColor" aria-hidden="true" focusable="false">' +
  '<path d="M498.1 5.6c10.1 7 15.4 19.1 13.5 31.2l-64 416c-1.5 9.7-7.4 18.2-16 23s-18.9 5.4-28 1.6L284 427.7l-68.5 74.1c-8.9 9.7-22.9 12.9-35.2 8.1S160 493.2 160 480l0-83.6c0-4 1.5-7.8 4.2-10.8L331.8 202.8c5.8-6.3 5.6-16-.4-22s-15.7-6.4-22-.7L106 360.8 17.7 316.6C7.1 311.3 .3 300.7 0 288.9s5.9-22.8 16.1-28.7l448-256c10.7-6.1 23.9-5.5 34 1.4z"/></svg>';
const GROUP_COLORS = [
  "#D6A2A2",
  "#DDAA90",
  "#D1C28D",
  "#A1BC9D",
  "#91B9B5",
  "#9FB1CD",
  "#B0ABCC",
  "#BFA3C4",
  "#CE9EA8",
  "#C49696",
  "#C7A287",
  "#C4B981",
  "#b5b06b",
  "#7ca881",
  "#6b9ea0",
  "#748eb5",
  "#9280ab",
  "#b57e97",
  "#8b5b8c",
];
const TAG_COLORS = GROUP_COLORS;
var GUIDE_VERSION = "3.8.3";
var GUIDE_REMOTE_URLS = {
  guide:
    "https://gist.githubusercontent.com/Sanjs333/c45460dc2bb5908ff53b5769088b122d/raw/guide.md",
  injectGuide:
    "https://gist.githubusercontent.com/Sanjs333/125678ce0a45cefa9ef9375de91b94f9/raw/inject_guide.md",
  charBindGuide:
    "https://gist.githubusercontent.com/Sanjs333/86d55e9d3204264a80f00a457ef66afe/raw/char_bind_guide.md",
  subscriptionGuide:
    "https://gist.githubusercontent.com/Sanjs333/988b497648a823685eaf5ad37d0ad4eb/raw/subscription_guide.md",
  preview:
    "https://gist.githubusercontent.com/Sanjs333/697860e53603f718b051b4f06e30171b/raw/preview.md",
};
var BUILTIN_GUIDE_CONTENT =
  "# 小剧场 使用说明\n\n正在从云端加载完整使用说明...\n\n如果长时间未加载，请检查网络，或前往「设置 → 关于与更新 → 重新生成使用说明」。";
var BUILTIN_INJECT_GUIDE_CONTENT =
  "# 小剧场 · 注入功能指南\n\n正在从云端加载完整注入指南...\n\n如果长时间未加载，请检查网络。";
var BUILTIN_CHAR_BIND_GUIDE_CONTENT =
  "# 小剧场 · 角色绑定与 IP 分组指南\n\n正在从云端加载完整指南...\n\n如果长时间未加载，请检查网络。";
var BUILTIN_PREVIEW_CONTENT = "# 预览格式示例\n\n正在从云端加载示例内容...";
var BUILTIN_SUBSCRIPTION_GUIDE_CONTENT =
  "# 小剧场 · 订阅功能指南\n\n正在从云端加载完整指南...\n\n如果长时间未加载，请检查网络。";

let data = {
  groups: [],
  prompts: [],
  settings: {
    collapsed: false,
    panelFullscreen: false,
    panelPos: null,
    sortMode: "created-desc",
    charFolders: [],
    defaultAuthor: "",
    definedTags: [],
  },
  quickPhrases: [],
  subscriptions: [],
};
let viewStack = [{ name: "list" }];
let searchQuery = "";
let filterState = {
  includeTags: [],
  excludeTags: [],
  tagSelectMode: "include",
  groupId: null,
  subGroupId: null,
  onlyCurrentChar: false,
  usageStatus: "all",
};
let panelVisible = false;
var _searchTimer = null;
let selectMode = false;
let selectedIds = new Set();
let shiftKeyActive = false;
let shiftAnchor = -1;
let rangeSelectMode = false;
let rangeSelectAnchor = null;
let rangeSelectAnchorPids = [];
let groupSelectMode = false,
  selectedGroupIds = new Set();
let tagSelectMode = false,
  selectedTagIds = new Set();
let editDirty = false;
let editSnapshot = "";
let groupEditDirty = false;
let flushGroupEdit = null;
let activeDropdownCleanup = null;
let longPressTimer = null;
let _editDraftTimer = null;
let pendingEditDraft = null;
let longPressTriggered = false;
let escKeyHandler = null;
let _injectIndicatorIdx = 0;
let _currentStagePrompts = [];
let _skipAllInjectForNextGeneration = false;
let _macroInjectBusy = false;
let _macroBusyWarned = false;
let _imgPreloaded = new Set();
let _inputAppendList = [];
let _msShuttingDown = false;
let _msActiveFetchControllers = new Set();

function setupPanelInputPrivacy(root) {
  if (!root) return;
  var singleLineSelector =
    'input:not([type]),input[type="text"],input[type="search"]';
  var searchInputSelector =
    'input[type="search"],input.ms-search,input.ms-modal-search,input.ms-gp-search,input[id*="-search"],#ms-find-input';
  var numericSelector = 'input[type="number"]';

  function hardenCommonAttrs(input) {
    if (!input.hasAttribute("autocomplete")) {
      input.setAttribute("autocomplete", "off");
    }
    input.setAttribute("autocapitalize", "none");
    input.setAttribute("autocorrect", "off");
    input.setAttribute("spellcheck", "false");
    if (!input.hasAttribute("data-ms-name-guard")) {
      input.setAttribute("data-ms-name-guard", "1");
      input.setAttribute(
        "name",
        "ms-f-" + Math.random().toString(36).slice(2, 10),
      );
    }
  }

  function protectInput(input) {
    if (!input || !input.matches) return;
    if (input.matches(numericSelector)) {
      hardenCommonAttrs(input);
      if (!input.hasAttribute("inputmode")) {
        input.setAttribute("inputmode", "numeric");
      }
      return;
    }
    if (!input.matches(singleLineSelector)) return;
    hardenCommonAttrs(input);
    if (input.matches(searchInputSelector)) {
      input.setAttribute("inputmode", "search");
      input.setAttribute("enterkeyhint", "search");
    } else if (!input.hasAttribute("enterkeyhint")) {
      input.setAttribute("enterkeyhint", "done");
    }
    if (input.getAttribute("type") !== "search") {
      var doc = input.ownerDocument;
      if (!doc || doc.activeElement !== input) {
        input.setAttribute("type", "search");
      }
    }
  }

  function protectTree(node) {
    if (!node || node.nodeType !== 1) return;
    protectInput(node);
    if (node.querySelectorAll) {
      node.querySelectorAll(singleLineSelector).forEach(protectInput);
    }
  }

  protectTree(root);
  root.addEventListener(
    "pointerdown",
    function (e) {
      protectInput(e.target);
    },
    true,
  );
  root.addEventListener(
    "focusin",
    function (e) {
      protectInput(e.target);
    },
    true,
  );
  if (typeof MutationObserver !== "undefined") {
    root._msInputPrivacyObserver = new MutationObserver(function (records) {
      records.forEach(function (record) {
        record.addedNodes.forEach(protectTree);
      });
    });
    root._msInputPrivacyObserver.observe(root, {
      childList: true,
      subtree: true,
    });
  }
}

function isShutdownFetchError(e) {
  var msg = e && e.message ? String(e.message) : "";
  return (
    _msShuttingDown ||
    (e && e.name === "AbortError") ||
    msg.indexOf("global scope is shutting down") >= 0
  );
}

function abortActiveFetches() {
  _msShuttingDown = true;
  _msActiveFetchControllers.forEach(function (ctrl) {
    try {
      ctrl.abort();
    } catch (e) {}
  });
  _msActiveFetchControllers.clear();
}

async function msFetch(url, options, timeoutMs) {
  var ctrl = new AbortController();
  var timer = null;
  var opts = Object.assign({}, options || {});
  var parentSignal = opts.signal;
  var onParentAbort = function () {
    ctrl.abort();
  };
  if (parentSignal) {
    if (parentSignal.aborted) ctrl.abort();
    else parentSignal.addEventListener("abort", onParentAbort, { once: true });
  }
  opts.signal = ctrl.signal;
  _msActiveFetchControllers.add(ctrl);
  if (timeoutMs && timeoutMs > 0) {
    timer = setTimeout(function () {
      ctrl.abort();
    }, timeoutMs);
  }
  try {
    return await fetch(url, opts);
  } finally {
    if (timer) clearTimeout(timer);
    if (parentSignal) {
      try {
        parentSignal.removeEventListener("abort", onParentAbort);
      } catch (e) {}
    }
    _msActiveFetchControllers.delete(ctrl);
  }
}

function preloadPanelImages() {
  try {
    if (_imgPreloaded.size > 200) {
      var keys = Array.from(_imgPreloaded);
      for (var pi = 0; pi < 100; pi++) _imgPreloaded.delete(keys[pi]);
    }
    var keysToPreload = new Set();
    data.groups.forEach(function (g) {
      if (g.iconUrl && !_imgPreloaded.has(g.iconUrl)) {
        _imgPreloaded.add(g.iconUrl);
        var img = new Image();
        img.src = g.iconUrl;
      }
      if (g.iconMode === "char" && g.iconCharKey) {
        keysToPreload.add(g.iconCharKey);
      }
      if (
        (!g.iconMode || g.iconMode === "group") &&
        Array.isArray(g.charKeys)
      ) {
        g.charKeys.slice(0, 4).forEach(function (k) {
          keysToPreload.add(k);
        });
      }
    });
    var curKey = getCurrentCharKeySafe();
    if (curKey) keysToPreload.add(curKey);
    var pathsToLoad = [];
    keysToPreload.forEach(function (k) {
      if (!k || !isLocalCharKey(k)) return;
      var path = getCharAvatarPathSafe(k);
      if (path && !_imgPreloaded.has(path)) {
        _imgPreloaded.add(path);
        pathsToLoad.push(path);
      }
    });
    var idx = 0;
    function loadNextBatch() {
      if (idx >= pathsToLoad.length) return;
      var batch = pathsToLoad.slice(idx, idx + 3);
      idx += 3;
      batch.forEach(function (p) {
        var img = new Image();
        img.src = p;
      });
      if (idx < pathsToLoad.length) {
        setTimeout(loadNextBatch, 200);
      }
    }
    if (window.requestIdleCallback) {
      requestIdleCallback(loadNextBatch);
    } else {
      setTimeout(loadNextBatch, 100);
    }
  } catch (e) {}
}

function esc(s) {
  if (!s) return "";
  const d = document.createElement("div");
  d.appendChild(document.createTextNode(s));
  return d.innerHTML;
}
function escAttr(s) {
  if (!s) return "";
  return String(s)
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}
function escAlreadyEscapedAttr(s) {
  if (!s) return "";
  return String(s).replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}
function stripZeroWidth(html) {
  return String(html === undefined || html === null ? "" : html).replace(
    /[\u200B\uFEFF]/g,
    "",
  );
}
function sanitizeMdUrl(url, isImage) {
  var raw = String(url || "")
    .trim()
    .replace(/&amp;/g, "&");
  var compact = raw.replace(/[\u0000-\u001f\u007f\s]+/g, "").toLowerCase();
  if (!compact) return "";
  if (/^(javascript|vbscript):/.test(compact)) return "";
  if (/^data:/i.test(compact)) {
    if (
      isImage &&
      /^data:image\/(?:png|gif|jpe?g|webp|bmp);base64,/i.test(compact)
    ) {
      return raw;
    }
    return "";
  }
  return raw;
}
function chk(id, a, label) {
  return (
    '<label class="ms-check-item"><input type="checkbox" id="' +
    id +
    '"' +
    (a ? " " + a : "") +
    "> " +
    label +
    "</label>"
  );
}
function truncate(s, n) {
  return !s ? "" : s.length > n ? s.substring(0, n) + "..." : s;
}
function getContextSnippet(text, query, maxLen) {
  if (!text || !query) return truncate(text, maxLen);
  var lowerText = text.toLowerCase();
  var lowerQuery = query.toLowerCase();
  var idx = lowerText.indexOf(lowerQuery);
  if (idx < 0) return truncate(text, maxLen);
  var padding = Math.floor((maxLen - query.length) / 2);
  var start = Math.max(0, idx - padding);
  var end = Math.min(text.length, start + maxLen);
  if (end - start < maxLen) start = Math.max(0, end - maxLen);
  var snippet = text.substring(start, end);
  var prefix = start > 0 ? "..." : "";
  var suffix = end < text.length ? "..." : "";
  return prefix + snippet + suffix;
}
function recordRecentBoundChar(charKey) {
  if (!charKey) return;
  if (!Array.isArray(data.settings.recentBoundChars))
    data.settings.recentBoundChars = [];
  var arr = data.settings.recentBoundChars;
  var idx = arr.indexOf(charKey);
  if (idx >= 0) arr.splice(idx, 1);
  arr.unshift(charKey);
  if (arr.length > 3) arr.length = 3;
  saveData();
}
function uid() {
  return Date.now().toString(36) + Math.random().toString(36).substring(2, 8);
}
function toast(type, msg, duration) {
  if (typeof toastr !== "undefined" && toastr[type]) {
    var defaultDuration = {
      success: 800,
      info: 1000,
      warning: 1200,
      error: 1000,
    };
    var finalDuration =
      duration !== undefined ? duration : defaultDuration[type] || 3000;
    toastr[type](msg, "小剧场", { timeOut: finalDuration });
  } else console.log("[小剧场]", type, msg);
}

// An absolutely positioned overlay doesn't add to the panel's natural height.
function resetStageOverlayFit(panel) {
  panel.style.removeProperty("--ms-overlay-panel-height");
  panel.style.removeProperty("--ms-overlay-panel-max-height");
  panel.style.removeProperty("--ms-overlay-panel-shift");
}

function fitStageFloatingOverlay(panel, outerHeight, isModal = false) {
  // A group picker can remain mounted below a modal; only the top layer sizes the panel.
  if (!isModal && panel.querySelector(":scope > .ms-fit-panel")) return;
  resetStageOverlayFit(panel);
  if (
    panel.matches(
      ".ms-panel-fullscreen,.ms-collapsed,.ms-focus-mode,.ms-fs-editor-mode,.ms-bd-editor-mode,.ms-modal-expand-mode",
    ) ||
    !panel.offsetHeight
  )
    return;
  const band = msGetVisibleBand(panel);
  if (!band.height) return;
  const style = getComputedStyle(panel);
  const zoom = parseFloat(style.zoom) || 1;
  const gutter = Math.min(6, Math.floor(band.height / 10));
  const limit = Math.floor((band.height - 2 * gutter) / zoom);
  const desired = Math.min(Math.ceil(outerHeight), limit);
  const baseHeight = panel.offsetHeight;
  const box =
    style.boxSizing === "border-box"
      ? 0
      : baseHeight -
        panel.clientHeight +
        parseFloat(style.paddingTop) +
        parseFloat(style.paddingBottom);
  if (isModal && (desired > baseHeight || baseHeight > limit)) {
    // Temporarily allow a modal to use more than the normal panel height setting.
    panel.style.setProperty(
      "--ms-overlay-panel-max-height",
      Math.max(0, limit - box) + "px",
    );
  }
  if (desired > baseHeight) {
    panel.style.setProperty(
      "--ms-overlay-panel-height",
      Math.max(0, desired - box) + "px",
    );
  }
  const rect = panel.getBoundingClientRect();
  const top = Math.max(
    band.top + gutter,
    Math.min(rect.top, band.top + band.height - gutter - rect.height),
  );
  if (Math.abs(top - rect.top) > 0.5)
    panel.style.setProperty(
      "--ms-overlay-panel-shift",
      (top - rect.top) / zoom + "px",
    );
}

function watchStageOverlayLayout(panel, overlay, layout, content) {
  const win = panel.ownerDocument.defaultView;
  const viewports = msViewportChain(win);
  const toggleViewportListeners = (method) => {
    for (const { win: viewportWin } of viewports) {
      viewportWin[method]("resize", schedule);
      viewportWin.visualViewport?.[method]("resize", schedule);
      viewportWin.visualViewport?.[method]("scroll", schedule);
      if (viewportWin !== win) viewportWin[method]("scroll", schedule);
    }
  };
  let raf = 0;
  let width, height, zoom;
  function update() {
    if (overlay.parentElement !== panel || !panel.isConnected) return;
    layout();
    width = panel.clientWidth;
    height = panel.clientHeight;
    zoom = getComputedStyle(panel).zoom;
  }
  function schedule() {
    if (!raf)
      raf = win.requestAnimationFrame(() => {
        raf = 0;
        update();
      });
  }
  const resize = new ResizeObserver(() => {
    if (
      panel.clientWidth !== width ||
      panel.clientHeight !== height ||
      getComputedStyle(panel).zoom !== zoom
    )
      schedule();
  });
  function disconnect() {
    stageLifetime.signal.removeEventListener("abort", disconnect);
    resize.disconnect();
    changes.disconnect();
    win.cancelAnimationFrame(raf);
    toggleViewportListeners("removeEventListener");
    content?.removeEventListener("load", schedule, true);
  }
  const changes = new MutationObserver(() => {
    if (overlay.parentElement === panel && (panel.isConnected || stageSuspended)) {
      schedule();
      return;
    }
    disconnect();
    if (
      !panel.querySelector(
        ":scope > .ms-fit-panel, :scope > .ms-bi-group-popup",
      )
    )
      resetStageOverlayFit(panel);
  });
  update();
  resize.observe(panel);
  changes.observe(panel, {
    childList: true,
    attributes: true,
    attributeFilter: ["class", "data-ms-kb"],
  });
  if (panel.parentNode) changes.observe(panel.parentNode, { childList: true });
  if (content) {
    changes.observe(content, {
      subtree: true,
      childList: true,
      characterData: true,
      attributes: true,
      attributeFilter: ["class", "style", "hidden", "open"],
    });
    content.addEventListener("load", schedule, true);
  }
  toggleViewportListeners("addEventListener");
  stageLifetime.signal.addEventListener("abort", disconnect, { once: true });
  return update;
}

function getTopStageDialog(panel) {
  // Both overlays share a stacking level; the last opened layer owns the keyboard.
  const layers = panel.querySelectorAll(
    ":scope > .ms-modal-overlay, :scope > .ms-fs-editor-overlay",
  );
  const top = layers[layers.length - 1];
  return top?.matches(".ms-modal-overlay")
    ? top.firstElementChild
    : top || null;
}

function canFocusStageControl(el) {
  return (
    el instanceof HTMLElement &&
    el.isConnected &&
    !el.matches(":disabled") &&
    !el.closest("[inert]") &&
    el.getClientRects().length > 0 &&
    getComputedStyle(el).visibility === "visible"
  );
}

function keepStageDialogTab(e, dialog) {
  const items = Array.from(
    dialog.querySelectorAll(
      "button, input:not([type=hidden]), select, textarea, a[href], summary, [tabindex], [contenteditable=true]",
    ),
  ).filter((el) => el.tabIndex >= 0 && canFocusStageControl(el));
  const index = items.indexOf(document.activeElement);
  if (index < 0 || (e.shiftKey ? index === 0 : index === items.length - 1)) {
    e.preventDefault();
    const next = items[e.shiftKey ? items.length - 1 : 0];
    if (next) next.focus();
    else dialog.focus({ preventScroll: true });
  }
  e.stopImmediatePropagation();
}

function restoreStageDialogFocus(panel, previous) {
  const top = getTopStageDialog(panel);
  if ((!top || top.contains(previous)) && canFocusStageControl(previous)) {
    previous.focus({ preventScroll: true });
  } else if (top) {
    top.focus({ preventScroll: true });
  }
}

function showModal(opts) {
  return new Promise(function (resolve) {
    var $p = $("#" + PANEL_ID);
    if (!$p.length) {
      resolve(opts.cancelValue !== undefined ? opts.cancelValue : null);
      return;
    }
    const panel = $p[0];
    const previousFocus = document.activeElement;
    var fitPanel = !$p.hasClass("ms-collapsed");
    function expandPanelForModal() {
      if (
        $p.hasClass("ms-panel-fullscreen") ||
        $p.hasClass("ms-modal-expand-mode") ||
        $p.hasClass("ms-bd-editor-mode") ||
        $p.hasClass("ms-focus-mode") ||
        $p.hasClass("ms-fs-editor-mode")
      )
        return;
      if ($p[0].getAttribute("data-ms-kb") === "2")
        clearPanelSoftKeyboardClamp($p[0]);
      $p.data("ms-modal-saved-pos", {
        left: $p[0].style.getPropertyValue("left"),
        top: $p[0].style.getPropertyValue("top"),
        transform: $p[0].style.getPropertyValue("transform"),
      });
      $p[0].style.removeProperty("left");
      $p[0].style.removeProperty("top");
      $p[0].style.removeProperty("transform");
      $p[0].style.removeProperty("width");
      $p[0].style.removeProperty("max-width");
      $p[0].style.removeProperty("height");
      $p[0].style.removeProperty("max-height");
      $p[0].style.removeProperty("zoom");
      $p.addClass("ms-modal-expand-mode");
      if (setupKeyboardAdapt.refresh) {
        setTimeout(setupKeyboardAdapt.refresh, 50);
      }
    }
    if ($p.hasClass("ms-collapsed")) {
      expandPanelForModal();
    }
    var iconMap = {
      info: "fa-circle-info",
      warning: "fa-triangle-exclamation",
      danger: "fa-circle-exclamation",
      success: "fa-circle-check",
      question: "fa-circle-question",
    };
    var iconType = opts.iconType || "info";
    var iconClass = opts.icon || iconMap[iconType];
    var headerHtml = "";
    if (opts.title || iconClass) {
      headerHtml = '<div class="ms-modal-header">';
      if (iconClass)
        headerHtml +=
          '<div class="ms-modal-icon ' +
          iconType +
          '"><i class="fa-solid ' +
          iconClass +
          '"></i></div>';
      if (opts.title)
        headerHtml +=
          '<div class="ms-modal-title">' + esc(opts.title) + "</div>";
      headerHtml += "</div>";
    }
    var bodyHtml =
      '<div class="ms-modal-body">' +
      (typeof opts.body === "function" ? "" : opts.body || "") +
      "</div>";
    var buttons = opts.buttons || [];
    var footerHtml = buttons.length ? '<div class="ms-modal-footer">' : "";
    buttons.forEach(function (btn, i) {
      footerHtml +=
        '<button type="button" class="ms-modal-btn ' +
        (btn.cls || "") +
        '" data-modal-btn="' +
        i +
        '">' +
        esc(btn.text) +
        "</button>";
    });
    if (buttons.length) footerHtml += "</div>";
    var html =
      '<div class="ms-modal-overlay' +
      (fitPanel ? " ms-fit-panel" : "") +
      '"><div class="ms-modal" role="dialog" aria-modal="true" tabindex="-1" aria-label="' +
      escAttr(opts.title || "对话框") +
      '" style="' +
      (opts.modalStyle || "") +
      '">' +
      headerHtml +
      bodyHtml +
      footerHtml +
      "</div></div>";
    $p.append(html);
    var $overlay = $p.find(".ms-modal-overlay").last();
    const overlay = $overlay[0];
    const dialog = overlay.querySelector(".ms-modal");
    const isTop = () => getTopStageDialog(panel) === dialog;
    dialog.focus({ preventScroll: true });
    if (typeof opts.body === "function") {
      $overlay.find(".ms-modal-body").html(opts.body($overlay));
    }
    let fitModalLayout;
    if (fitPanel) {
      const body = dialog.querySelector(".ms-modal-body");
      fitModalLayout = watchStageOverlayLayout(
        panel,
        overlay,
        () => {
          if (!isTop()) return;
          const scrollTop = body.scrollTop;
          overlay.classList.add("ms-measuring");
          const height =
            dialog.offsetHeight + 24 + panel.offsetHeight - panel.clientHeight;
          overlay.classList.remove("ms-measuring");
          fitStageFloatingOverlay(panel, height, true);
          if (scrollTop) body.scrollTop = scrollTop;
        },
        dialog,
      );
    }
    var closed = false;
    setTimeout(function () {
      if (!closed) $overlay.addClass("visible");
    }, 20);
    function close(result) {
      if (closed) return;
      closed = true;
      $overlay.removeClass("visible").attr("data-ms-dialog-closing", "");
      setTimeout(function () {
        const wasTop = isTop();
        document.removeEventListener("keydown", keyHandler, true);
        $overlay.remove();
        const savedPosForModal = $p.data("ms-modal-saved-pos");
        if (savedPosForModal && !$p.find(".ms-modal-overlay").length) {
          $p.removeData("ms-modal-saved-pos");
          $p.removeClass("ms-modal-expand-mode");
          for (const prop of ["left", "top", "transform"]) {
            if (savedPosForModal[prop])
              panel.style.setProperty(
                prop,
                savedPosForModal[prop],
                "important",
              );
          }
          applyUICustomization();
          if (setupKeyboardAdapt.refresh) {
            setTimeout(setupKeyboardAdapt.refresh, 50);
          }
        }
        if (wasTop) restoreStageDialogFocus(panel, previousFocus);
        resolve(result);
      }, 180);
    }
    $overlay.on("click", function (e) {
      if (
        !closed &&
        isTop() &&
        e.target === this &&
        opts.closeOnOverlay !== false
      ) {
        close(opts.cancelValue !== undefined ? opts.cancelValue : null);
      }
    });
    $overlay.on("click", "[data-modal-btn]", function (e) {
      e.stopPropagation();
      if (closed || !isTop()) return;
      var idx = parseInt($(this).data("modal-btn"));
      var btn = buttons[idx];
      if (!btn) {
        close(null);
        return;
      }
      if (typeof btn.action === "function") {
        var r = btn.action($overlay);
        if (r === false) return;
        if (r && typeof r.then === "function") {
          r.then(function (v) {
            if (v === false) return;
            close(v === undefined ? btn.value : v);
          });
          return;
        }
        if (r !== undefined && r !== true) {
          close(r);
          return;
        }
      }
      close(btn.value !== undefined ? btn.value : true);
    });
    var keyHandler = function (e) {
      if (
        !overlay.isConnected ||
        !panel.classList.contains("ms-visible") ||
        !isTop() ||
        e.isComposing ||
        e.keyCode === 229
      )
        return;
      if (e.key === "Tab" && !closed) {
        keepStageDialogTab(e, dialog);
      } else if (
        e.key === "Escape" ||
        (closed && (e.key === "Enter" || e.key === "Tab"))
      ) {
        e.preventDefault();
        e.stopImmediatePropagation();
        if (
          e.key === "Escape" &&
          !closed &&
          !e.repeat &&
          !opts.onEscape?.($overlay)
        )
          close(opts.cancelValue !== undefined ? opts.cancelValue : null);
      } else if (e.key === "Enter") {
        if (e.repeat) {
          e.preventDefault();
          e.stopImmediatePropagation();
        } else if (!dialog.contains(e.target)) {
          e.preventDefault();
          e.stopImmediatePropagation();
          dialog.focus({ preventScroll: true });
        } else if (
          opts.enterSubmitSelector &&
          e.target.matches(opts.enterSubmitSelector) &&
          !e.altKey &&
          !e.ctrlKey &&
          !e.metaKey &&
          !e.shiftKey
        ) {
          e.preventDefault();
          e.stopImmediatePropagation();
          const primaryIdx = buttons.findIndex((b) => b.primary);
          const primary = dialog.querySelector(
            `[data-modal-btn="${primaryIdx}"]`,
          );
          if (canFocusStageControl(primary)) primary.click();
        }
      }
    };
    document.addEventListener("keydown", keyHandler, { capture: true, signal: stageLifetime.signal });
    if (typeof opts.onShow === "function") {
      setTimeout(function () {
        if (closed || !overlay.isConnected) return;
        const active = document.activeElement;
        opts.onShow($overlay, close, fitModalLayout);
        if (!isTop() && dialog.contains(document.activeElement))
          restoreStageDialogFocus(panel, active);
      }, 30);
    }
  });
}

function msConfirm(message, options) {
  options = options || {};
  var iconType = options.type || (options.dangerous ? "warning" : "question");
  return showModal({
    title: options.title || "确认",
    iconType: iconType,
    body: '<div class="ms-modal-message">' + esc(message) + "</div>",
    buttons: [
      { text: options.cancelText || "取消", value: false },
      {
        text: options.okText || "确定",
        cls: options.dangerous ? "danger" : "primary",
        primary: true,
        value: true,
      },
    ],
    cancelValue: false,
  });
}

function msPrompt(message, options) {
  options = options || {};
  var inputId = "ms-modal-input-" + Math.random().toString(36).slice(2);
  var inputHtml = options.multiline
    ? '<textarea class="ms-modal-textarea" id="' +
      inputId +
      '" placeholder="' +
      esc(options.placeholder || "") +
      '">' +
      esc(options.defaultValue || "") +
      "</textarea>"
    : '<input class="ms-modal-input" id="' +
      inputId +
      '" type="text" placeholder="' +
      esc(options.placeholder || "") +
      '" value="' +
      esc(options.defaultValue || "") +
      '">';
  return showModal({
    title: options.title || "请输入",
    iconType: "info",
    icon: options.icon || "fa-pen",
    body:
      (message
        ? '<div class="ms-modal-message">' + esc(message) + "</div>"
        : "") + inputHtml,
    buttons: [
      { text: options.cancelText || "取消", value: null },
      {
        text: options.okText || "确定",
        cls: "primary",
        primary: true,
        action: function ($overlay) {
          var val = $overlay.find("#" + inputId).val();
          if (options.validate) {
            var err = options.validate(val);
            if (err) {
              toast("warning", err);
              return false;
            }
          }
          return val;
        },
      },
    ],
    cancelValue: null,
    enterSubmitSelector: options.multiline ? null : "#" + inputId,
    onShow: function ($overlay) {
      var $input = $overlay.find("#" + inputId);
      $input.focus();
      if (!options.multiline && $input[0]) $input[0].select();
    },
  });
}

function showFullscreenEditor(opts) {
  var $p = $("#" + PANEL_ID);
  var $sourceTa = $p.find(opts.targetSelector);
  if (!$sourceTa.length) {
    toast("error", "找不到要全屏编辑的内容");
    return;
  }
  if ($p.find(".ms-fs-editor-overlay").length) return;
  const previousFocus = document.activeElement;
  var originalValue = $sourceTa.val() || "";
  var taId = "ms-fs-textarea-" + Math.random().toString(36).slice(2);
  var el = $p[0];
  if (el.getAttribute("data-ms-kb") === "2") clearPanelSoftKeyboardClamp(el);
  $p.data("ms-fs-saved-pos", {
    left: el.style.getPropertyValue("left"),
    top: el.style.getPropertyValue("top"),
    transform: el.style.getPropertyValue("transform"),
    width: el.style.getPropertyValue("width"),
    maxWidth: el.style.getPropertyValue("max-width"),
    height: el.style.getPropertyValue("height"),
    maxHeight: el.style.getPropertyValue("max-height"),
    zoom: el.style.getPropertyValue("zoom"),
    panelPos: data.settings.panelPos
      ? Object.assign({}, data.settings.panelPos)
      : null,
    wasCollapsed: $p.hasClass("ms-collapsed"),
  });
  el.style.removeProperty("left");
  el.style.removeProperty("top");
  el.style.removeProperty("transform");
  el.style.removeProperty("width");
  el.style.removeProperty("max-width");
  el.style.removeProperty("height");
  el.style.removeProperty("max-height");
  el.style.removeProperty("zoom");
  $p.removeClass("ms-collapsed");
  $p.addClass("ms-fs-editor-mode");
  var stats = countStats(originalValue);
  var overlayHtml =
    '<div class="ms-fs-editor-overlay" role="dialog" aria-modal="true" tabindex="-1" aria-label="' +
    escAttr(opts.title || "全屏编辑") +
    '">' +
    '<div class="ms-fs-header-bar">' +
    '<i class="fa-solid fa-up-right-and-down-left-from-center" style="color:var(--ms-accent);font-size:13px;"></i>' +
    '<span class="ms-fs-title-text">' +
    esc(opts.title || "全屏编辑") +
    "</span>" +
    '<button class="ms-tbtn" id="ms-fs-cancel">取消</button>' +
    '<button class="ms-tbtn" id="ms-fs-save" style="color:var(--ms-accent);border-color:var(--ms-accent);"><i class="fa-solid fa-floppy-disk" style="margin-right:3px;"></i>保存</button>' +
    "</div>" +
    '<div class="ms-fs-content-wrap">' +
    '<textarea class="ms-fs-textarea" id="' +
    taId +
    '"></textarea>' +
    "</div>" +
    '<div class="ms-fs-footer-bar">' +
    '<div class="ms-char-count">' +
    stats.chars +
    " 字 · " +
    stats.lines +
    " 行</div>" +
    "</div>" +
    "</div>";
  $p.append(overlayHtml);
  var $overlay = $p.find(".ms-fs-editor-overlay");
  $overlay.toggleClass(
    "ms-fs-ai-prompt",
    $sourceTa.closest(".ms-bi-ai-notes").length > 0,
  );
  const overlay = $overlay[0];
  var $ta = $overlay.find("#" + taId).val(originalValue);
  var ta = $ta[0];
  ta.focus({ preventScroll: true });
  ta.setSelectionRange(originalValue.length, originalValue.length);
  function updateCount() {
    var s = countStats(ta.value);
    $overlay.find(".ms-char-count").text(s.chars + " 字 · " + s.lines + " 行");
  }
  function closeOverlay() {
    document.removeEventListener("keydown", handleEditorKey, true);
    var saved = $p.data("ms-fs-saved-pos");
    $overlay.remove();
    $p.removeClass("ms-fs-editor-mode");
    $p[0].removeAttribute("data-ms-kb");
    $p[0].style.removeProperty("border-radius");
    if (saved) {
      var elem = $p[0];
      var keys = [
        ["left", "left"],
        ["top", "top"],
        ["transform", "transform"],
        ["width", "width"],
        ["maxWidth", "max-width"],
        ["height", "height"],
        ["maxHeight", "max-height"],
        ["zoom", "zoom"],
      ];
      keys.forEach(function (pair) {
        var jsKey = pair[0],
          cssKey = pair[1];
        if (saved[jsKey])
          elem.style.setProperty(cssKey, saved[jsKey], "important");
        else elem.style.removeProperty(cssKey);
      });
      data.settings.panelPos = saved.panelPos || null;
      if (saved.wasCollapsed) $p.addClass("ms-collapsed");
    }
    $p.removeData("ms-fs-saved-pos");
    applyUICustomization();
    if (setupKeyboardAdapt.refresh) setupKeyboardAdapt.refresh();
    restoreStageDialogFocus(el, previousFocus);
  }
  $overlay.on("click", "#ms-fs-cancel", function () {
    closeOverlay();
  });
  $overlay.on("click", "#ms-fs-save", function () {
    $sourceTa.val(ta.value).trigger("input").trigger("change");
    closeOverlay();
  });
  $ta.on("input", updateCount);
  function handleEditorKey(e) {
    if (
      !overlay.isConnected ||
      !el.classList.contains("ms-visible") ||
      getTopStageDialog(el) !== overlay ||
      e.isComposing ||
      e.keyCode === 229
    )
      return;
    if (e.key === "Tab") {
      keepStageDialogTab(e, overlay);
    } else if (e.key === "Escape") {
      e.preventDefault();
      e.stopImmediatePropagation();
      if (!e.repeat) closeOverlay();
    } else if (
      (e.ctrlKey || e.metaKey) &&
      e.key === "s" &&
      overlay.contains(e.target)
    ) {
      e.preventDefault();
      e.stopImmediatePropagation();
      $overlay.find("#ms-fs-save").trigger("click");
    }
  }
  document.addEventListener("keydown", handleEditorKey, { capture: true, signal: stageLifetime.signal });
  if (setupKeyboardAdapt.refresh) setupKeyboardAdapt.refresh();
}

function showInsertDialog(opts) {
  var scopeItems = opts.scopeItems || [];
  var otherItems = scopeItems.filter(function (it) {
    return !it.isSelected;
  });
  var selCnt = scopeItems.length - otherItems.length;
  var maxPos = otherItems.length + 1;
  var inputId = "ms-insert-pos-" + Math.random().toString(36).slice(2);
  var previewId = "ms-insert-preview-" + Math.random().toString(36).slice(2);
  var expandedSet = new Set();
  function buildPreview(pos) {
    function buildAvatarOrIcon(charKey, iconClass, sizePx) {
      sizePx = sizePx || 16;
      if (charKey) {
        var ap = getCharAvatarPathSafe(charKey);
        return ap
          ? '<img src="' +
              esc(ap) +
              '" style="width:' +
              sizePx +
              "px;height:" +
              sizePx +
              'px;border-radius:3px;object-fit:cover;flex-shrink:0;" onerror="this.style.display=\'none\';this.onerror=null;">'
          : '<i class="fa-solid fa-user" style="color:#b48cc8;font-size:' +
              (sizePx - 5) +
              "px;flex-shrink:0;width:" +
              sizePx +
              'px;text-align:center;"></i>';
      }
      if (iconClass) {
        return (
          '<i class="fa-solid ' +
          iconClass +
          '" style="color:var(--ms-accent);opacity:0.7;font-size:11px;flex-shrink:0;"></i>'
        );
      }
      return "";
    }
    function buildTagsRow(tags, smaller) {
      if (!Array.isArray(tags) || tags.length === 0) return "";
      var th = "";
      sortTagIds(tags)
        .slice(0, 4)
        .forEach(function (tid) {
          var t = getTag(tid);
          if (t)
            th +=
              '<span class="ms-tag-chip ms-tag-chip-sm" style="background:' +
              t.color +
              ";margin-right:3px;font-size:" +
              (smaller ? "8px" : "9px") +
              ';">' +
              esc(t.name) +
              "</span>";
        });
      return th
        ? '<div style="margin-top:3px;line-height:1.4;">' + th + "</div>"
        : "";
    }
    var html = "";
    for (var i = 0; i <= otherItems.length; i++) {
      if (i === pos) {
        html +=
          '<div class="ms-insert-marker" style="padding:6px 10px;margin:3px 0;background:rgba(var(--ms-accent-rgb),0.20);border:2px solid var(--ms-accent);border-radius:6px;font-size:12px;color:var(--ms-accent);font-weight:600;display:flex;align-items:center;gap:6px;"><i class="fa-solid fa-arrow-right-to-bracket"></i><span>插入此处：' +
          selCnt +
          " 条已选内容</span></div>";
      }
      if (i < otherItems.length) {
        var item = otherItems[i];
        var isSeries =
          item.type === "series" &&
          Array.isArray(item.children) &&
          item.children.length > 0;
        var iconHtml = buildAvatarOrIcon(item.charKey, item.iconClass, 30); // 主项头像大小，可调
        var descH = item.desc
          ? '<div style="font-size:10px;color:var(--SmartThemeQuoteColor,#777);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;line-height:1.4;margin-top:1px;">' +
            esc(item.desc) +
            "</div>"
          : "";
        var tagsH = buildTagsRow(item.tags);
        var expandH = isSeries
          ? '<i class="fa-solid fa-angle-' +
            (expandedSet.has(i) ? "down" : "right") +
            '" data-toggle-i="' +
            i +
            '" style="font-size:10px;color:var(--SmartThemeQuoteColor,#888);flex-shrink:0;width:12px;text-align:center;cursor:pointer;padding:2px;"></i>'
          : "";
        html +=
          '<div class="ms-insert-item" data-i="' +
          i +
          '" title="点击：插入到此条目下面" style="padding:4px 5px;margin:2px 0;background:rgba(255,255,255,0.03);border:1px solid var(--SmartThemeBorderColor,#444);border-radius:5px;font-size:12px;color:var(--SmartThemeBodyColor,#ccc);display:flex;align-items:center;gap:4px;overflow:hidden;cursor:pointer;transition:background 0.12s,border-color 0.12s;">' +
          '<span style="color:var(--SmartThemeQuoteColor,#666);font-size:10px;flex-shrink:0;width:18px;text-align:center;">' +
          (i + 1) +
          ".</span>" +
          expandH +
          iconHtml +
          '<div style="flex:1;min-width:0;overflow:hidden;margin-left:8px;">' + // margin-left 控制头像和文字之间的间距，可调
          '<div style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">' +
          esc(item.name) +
          "</div>" +
          descH +
          tagsH +
          "</div>" +
          "</div>";
        if (isSeries && expandedSet.has(i)) {
          item.children.forEach(function (child) {
            var childIcon = buildAvatarOrIcon(child.charKey, null, 22); // 系列子项头像大小，可调
            var childDescH = child.desc
              ? '<div style="font-size:9px;color:var(--SmartThemeQuoteColor,#777);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;line-height:1.3;margin-top:1px;">' +
                esc(child.desc) +
                "</div>"
              : "";
            var childTagsH = buildTagsRow(child.tags, true);
            html +=
              '<div style="padding:6px 8px;margin:1px 0 1px 16px;background:rgba(var(--ms-accent-rgb),0.04);border-left:2px solid rgba(var(--ms-accent-rgb),0.3);border-radius:0 4px 4px 0;font-size:11px;color:var(--SmartThemeBodyColor,#ccc);display:flex;align-items:center;gap:7px;cursor:default;">' +
              childIcon +
              '<div style="flex:1;min-width:0;overflow:hidden;margin-left:5px;">' + // margin-left 控制子项头像和文字之间的间距，可调
              '<div style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">' +
              esc(child.name) +
              "</div>" +
              childDescH +
              childTagsH +
              "</div>" +
              "</div>";
          });
        }
      }
    }
    return html;
  }

  return showModal({
    title: opts.title || "插入到指定位置",
    iconType: "info",
    icon: "fa-arrow-right-to-bracket",
    modalStyle: "min-width:340px;max-width:92vw;width:440px;",
    body: function () {
      return (
        '<div style="margin-bottom:8px;font-size:12px;color:var(--SmartThemeBodyColor,#ccc);">把选中的 <strong>' +
        selCnt +
        "</strong> 项插入到第几位？（1-" +
        maxPos +
        "）</div>" +
        '<input class="ms-modal-input" id="' +
        inputId +
        '" type="number" min="1" max="' +
        maxPos +
        '" value="1" style="margin-top:0;">' +
        '<div style="margin-top:10px;font-size:11px;color:var(--SmartThemeQuoteColor,#888);"><i class="fa-solid fa-eye" style="margin-right:3px;"></i>预览：</div>' +
        '<div id="' +
        previewId +
        '" style="max-height:300px;overflow-y:auto;padding:6px;border:1px solid var(--SmartThemeBorderColor,#444);border-radius:6px;background:rgba(0,0,0,0.15);margin-top:4px;">' +
        buildPreview(0) +
        "</div>"
      );
    },
    buttons: [
      { text: "取消", value: null },
      {
        text: "确定插入",
        cls: "primary",
        primary: true,
        action: function ($overlay) {
          var v = $overlay.find("#" + inputId).val();
          var n = parseInt(v);
          if (isNaN(n) || n < 1 || n > maxPos) {
            toast("warning", "请输入 1 到 " + maxPos + " 之间的数字");
            return false;
          }
          if (typeof opts.onConfirm === "function") {
            opts.onConfirm(n - 1);
          }
          return true;
        },
      },
    ],
    cancelValue: null,
    onShow: function ($overlay) {
      var $input = $overlay.find("#" + inputId);
      var $preview = $overlay.find("#" + previewId);
      $input.focus();
      if ($input[0]) $input[0].select();
      function update() {
        var v = parseInt($input.val());
        if (isNaN(v) || v < 1) v = 1;
        if (v > maxPos) v = maxPos;
        $preview.html(buildPreview(v - 1));
        var $marker = $preview.find(".ms-insert-marker");
        if ($marker.length) {
          var markerEl = $marker[0];
          var paneEl = $preview[0];
          var paneRect = paneEl.getBoundingClientRect();
          var markerRect = markerEl.getBoundingClientRect();
          var markerInPane = markerRect.top - paneRect.top + paneEl.scrollTop;
          var targetScroll =
            markerInPane - (paneEl.clientHeight - markerRect.height) / 2;
          var maxScroll = paneEl.scrollHeight - paneEl.clientHeight;
          paneEl.scrollTop = Math.max(0, Math.min(targetScroll, maxScroll));
        }
      }
      $input.on("input.msi", update);
      $preview.on("click.msi-toggle", "[data-toggle-i]", function (e) {
        e.stopPropagation();
        var idx = parseInt($(this).attr("data-toggle-i"));
        if (isNaN(idx)) return;
        if (expandedSet.has(idx)) expandedSet.delete(idx);
        else expandedSet.add(idx);
        update();
      });
      setTimeout(update, 50);
      $preview.on("click.msi", ".ms-insert-item", function () {
        var clickedIdx = parseInt($(this).attr("data-i"));
        if (isNaN(clickedIdx)) return;
        var newVal = clickedIdx + 2;
        if (newVal > maxPos) newVal = maxPos;
        $input.val(newVal);
        update();
      });
    },
  });
}

function simpleHash(str) {
  let h = 0;
  for (let i = 0; i < str.length; i++) {
    h = ((h << 5) - h + str.charCodeAt(i)) | 0;
  }
  return h.toString(36);
}
function contentFingerprint(p) {
  return fastDualHash((p.title || "") + "||" + (p.content || ""));
}
function fastDualHash(str) {
  var h1 = 0,
    h2 = 0;
  var len = str.length;
  for (var i = 0; i < len; i++) {
    h1 = ((h1 << 5) - h1 + str.charCodeAt(i)) | 0;
  }
  for (var j = len - 1; j >= 0; j--) {
    h2 = ((h2 << 5) - h2 + str.charCodeAt(j)) | 0;
  }
  return h1.toString(36) + "_" + h2.toString(36) + "_" + len;
}
function computeLineDiff(oldText, newText) {
  var oldLines = (oldText || "").split("\n");
  var newLines = (newText || "").split("\n");
  var m = oldLines.length,
    n = newLines.length;
  if (m + n > 3000) {
    var result = [];
    var maxLen = Math.max(m, n);
    for (var i = 0; i < maxLen; i++) {
      if (i >= m) result.push({ type: "add", text: newLines[i] });
      else if (i >= n) result.push({ type: "del", text: oldLines[i] });
      else if (oldLines[i] === newLines[i])
        result.push({ type: "same", text: oldLines[i] });
      else {
        result.push({ type: "del", text: oldLines[i] });
        result.push({ type: "add", text: newLines[i] });
      }
    }
    return result;
  }
  var dp = [];
  for (var i2 = 0; i2 <= m; i2++) {
    dp[i2] = new Array(n + 1).fill(0);
  }
  for (var i3 = 1; i3 <= m; i3++) {
    for (var j = 1; j <= n; j++) {
      if (oldLines[i3 - 1] === newLines[j - 1])
        dp[i3][j] = dp[i3 - 1][j - 1] + 1;
      else dp[i3][j] = Math.max(dp[i3 - 1][j], dp[i3][j - 1]);
    }
  }
  var result2 = [];
  var ii = m,
    jj = n;
  while (ii > 0 || jj > 0) {
    if (ii > 0 && jj > 0 && oldLines[ii - 1] === newLines[jj - 1]) {
      result2.unshift({ type: "same", text: oldLines[ii - 1] });
      ii--;
      jj--;
    } else if (jj > 0 && (ii === 0 || dp[ii][jj - 1] >= dp[ii - 1][jj])) {
      result2.unshift({ type: "add", text: newLines[jj - 1] });
      jj--;
    } else {
      result2.unshift({ type: "del", text: oldLines[ii - 1] });
      ii--;
    }
  }
  return result2;
}
function formatTimestamp() {
  const d = new Date();
  return (
    String(d.getFullYear()).slice(2) +
    String(d.getMonth() + 1).padStart(2, "0") +
    String(d.getDate()).padStart(2, "0")
  );
}
function sanitizeFilename(s) {
  return (s || "untitled").replace(/[\\/:*?"<>|]/g, "_").substring(0, 60);
}
function formatDate(ts) {
  if (!ts) return "";
  const d = new Date(ts);
  if (isNaN(d.getTime())) return "";
  return (
    d.getFullYear() +
    "/" +
    String(d.getMonth() + 1).padStart(2, "0") +
    "/" +
    String(d.getDate()).padStart(2, "0") +
    " " +
    String(d.getHours()).padStart(2, "0") +
    ":" +
    String(d.getMinutes()).padStart(2, "0")
  );
}

function copyToClipboard(text) {
  try {
    if (typeof builtin !== "undefined" && builtin.copyText) {
      builtin.copyText(text);
      return Promise.resolve();
    }
  } catch (e) {}
  if (navigator.clipboard && navigator.clipboard.writeText)
    return navigator.clipboard.writeText(text);
  return new Promise((resolve, reject) => {
    try {
      const prevActive = document.activeElement;
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.style.cssText = "position:fixed;left:-9999px;top:-9999px;opacity:0;";
      document.body.appendChild(ta);
      ta.select();
      ta.setSelectionRange(0, text.length);
      var ok = false;
      try {
        ok = document.execCommand("copy");
      } catch (ex) {
        ok = false;
      }
      document.body.removeChild(ta);
      if (prevActive && prevActive.focus) prevActive.focus();
      if (ok) resolve();
      else reject(new Error("execCommand copy failed"));
    } catch (e) {
      reject(e);
    }
  });
}

function getParentWindowSafe() {
  try {
    if (window.parent && window.parent !== window) return window.parent;
  } catch (e) {}
  return null;
}

function getThemeScopeStyle(win) {
  return win.getComputedStyle(
    win.document.body || win.document.documentElement,
  );
}

function getThemeVarWin() {
  var candidates = [];
  try {
    var $pp = $("#" + PANEL_ID);
    if ($pp.length && $pp[0].ownerDocument) {
      var ownerWin = $pp[0].ownerDocument.defaultView;
      if (ownerWin) candidates.push(ownerWin);
    }
  } catch (e) {}
  try {
    if (window.top) candidates.push(window.top);
  } catch (e) {}
  try {
    var pw = getParentWindowSafe();
    if (pw && candidates.indexOf(pw) < 0) {
      candidates.push(pw);
    }
  } catch (e) {}
  candidates.push(window);
  for (var i = 0; i < candidates.length; i++) {
    try {
      var w = candidates[i];
      var cs = getThemeScopeStyle(w);
      var probe =
        cs.getPropertyValue("--SmartThemeBodyColor").trim() ||
        cs.getPropertyValue("--SmartThemeBlurTintColor").trim() ||
        cs.getPropertyValue("--SmartThemeEmColor").trim();
      if (probe) return w;
    } catch (e) {}
  }
  return window;
}

function parseColorToRGBA(colorStr) {
  if (!colorStr) return null;
  var s = String(colorStr).trim();
  var direct = s.match(
    /rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*(?:,\s*([\d.]+))?\s*\)/i,
  );
  if (direct) {
    return {
      r: direct[1],
      g: direct[2],
      b: direct[3],
      a: direct[4] !== undefined ? parseFloat(direct[4]) : 1,
    };
  }
  try {
    var w = getThemeVarWin();
    var doc = w.document;
    var d = doc.createElement("div");
    d.style.color = s;
    d.style.display = "none";
    doc.body.appendChild(d);
    var parsed = w.getComputedStyle(d).color;
    doc.body.removeChild(d);
    var m = parsed.match(
      /rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*(?:,\s*([\d.]+))?\s*\)/i,
    );
    if (m) {
      return {
        r: m[1],
        g: m[2],
        b: m[3],
        a: m[4] !== undefined ? parseFloat(m[4]) : 1,
      };
    }
  } catch (e) {}
  return null;
}

function _msColorLuminance(colorStr) {
  var s = String(colorStr || "").trim();
  var r, g, b;
  var m = s.match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i);
  if (m) {
    var hex = m[1];
    if (hex.length === 3) {
      r = parseInt(hex[0] + hex[0], 16);
      g = parseInt(hex[1] + hex[1], 16);
      b = parseInt(hex[2] + hex[2], 16);
    } else {
      r = parseInt(hex.substring(0, 2), 16);
      g = parseInt(hex.substring(2, 4), 16);
      b = parseInt(hex.substring(4, 6), 16);
    }
  } else {
    var c = parseColorToRGBA(s);
    if (!c) return null;
    r = parseInt(c.r, 10);
    g = parseInt(c.g, 10);
    b = parseInt(c.b, 10);
  }
  if (isNaN(r) || isNaN(g) || isNaN(b)) return null;
  return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
}

function getThemeBindingInputStyle(binding) {
  if (!binding) return null;
  if (binding.bgMode !== "color" && binding.bgMode !== "image") return null;
  var lum = null;
  if (binding.bgMode === "color" && binding.bgColor) {
    var _op = binding.bgOpacity === undefined ? 1 : binding.bgOpacity;
    if (_op >= 0.6) lum = _msColorLuminance(binding.bgColor);
  }
  if (lum === null && binding.textColor) {
    var tl = _msColorLuminance(binding.textColor);
    if (tl !== null) lum = tl > 0.5 ? 0.12 : 0.88;
  }
  if (lum === null) return null;
  var isLight = lum > 0.5;
  return {
    bg: isLight ? "rgba(0,0,0,0.05)" : "rgba(255,255,255,0.07)",
    border:
      "1px solid " + (isLight ? "rgba(0,0,0,0.18)" : "rgba(255,255,255,0.16)"),
    color: isLight ? "#1a1a1a" : "#e8e8e8",
  };
}
function getThemeSelectDocs() {
  var docs = [];
  try {
    if (window.top && window.top.document) docs.push(window.top.document);
  } catch (e) {}
  try {
    var parentWin = getParentWindowSafe();
    if (parentWin && parentWin.document && docs.indexOf(parentWin.document) < 0)
      docs.push(parentWin.document);
  } catch (e) {}
  try {
    if (document && docs.indexOf(document) < 0) docs.push(document);
  } catch (e) {}
  return docs;
}

function getThemeSelectCandidates() {
  var selects = [];
  getThemeSelectDocs().forEach(function (doc) {
    try {
      var direct = doc.querySelector("#themes");
      if (direct && selects.indexOf(direct) < 0) selects.push(direct);
      var all = doc.querySelectorAll("select");
      for (var i = 0; i < all.length; i++) {
        var sel = all[i];
        var key = (
          (sel.id || "") +
          " " +
          (sel.name || "") +
          " " +
          (sel.className || "")
        ).toLowerCase();
        if (key.indexOf("theme") >= 0 && selects.indexOf(sel) < 0) {
          selects.push(sel);
        }
      }
    } catch (e) {}
  });
  return selects;
}

function getSillyTavernLikeObjects() {
  var list = [];
  function add(obj) {
    if (obj && list.indexOf(obj) < 0) list.push(obj);
  }
  try {
    if (typeof SillyTavern !== "undefined") add(SillyTavern);
  } catch (e) {}
  try {
    add(window.SillyTavern);
  } catch (e) {}
  try {
    var parentWin = getParentWindowSafe();
    if (parentWin) add(parentWin.SillyTavern);
  } catch (e) {}
  try {
    if (window.top) add(window.top.SillyTavern);
  } catch (e) {}
  return list;
}

function getPowerUserSettingsCandidates() {
  var list = [];
  function add(obj) {
    if (obj && typeof obj === "object" && list.indexOf(obj) < 0) list.push(obj);
  }
  getSillyTavernLikeObjects().forEach(function (st) {
    try {
      add(st.powerUserSettings);
    } catch (e) {}
    try {
      if (typeof st.getContext === "function") {
        var ctx = st.getContext();
        if (ctx) {
          add(ctx.powerUserSettings);
          add(ctx.powerUser);
        }
      }
    } catch (e) {}
  });
  try {
    add(window.power_user);
  } catch (e) {}
  try {
    var parentWin = getParentWindowSafe();
    if (parentWin) add(parentWin.power_user);
  } catch (e) {}
  try {
    if (window.top) add(window.top.power_user);
  } catch (e) {}
  return list;
}

function addThemeName(out, seen, value) {
  var name = "";
  if (typeof value === "string") {
    name = value;
  } else if (value && typeof value === "object") {
    name =
      value.name ||
      value.value ||
      value.label ||
      value.title ||
      value.theme ||
      "";
  }
  name = String(name || "").trim();
  if (!name || seen[name]) return;
  seen[name] = true;
  out.push(name);
}

function normalizeThemeName(value) {
  var names = [];
  addThemeName(names, {}, value);
  return names[0] || "";
}

function addThemeNamesFromCollection(out, seen, collection) {
  if (!collection) return;
  if (Array.isArray(collection)) {
    collection.forEach(function (item) {
      addThemeName(out, seen, item);
    });
  } else if (typeof collection === "object") {
    Object.keys(collection).forEach(function (key) {
      var item = collection[key];
      if (item && typeof item === "object") {
        var before = out.length;
        addThemeName(out, seen, item);
        if (out.length === before) addThemeName(out, seen, key);
      } else {
        addThemeName(out, seen, key);
      }
    });
  }
}

function getSelectedThemeNameFromDom() {
  var selects = getThemeSelectCandidates();
  for (var i = 0; i < selects.length; i++) {
    var sel = selects[i];
    try {
      var opt = sel.options && sel.options[sel.selectedIndex];
      var name = (opt && (opt.value || opt.textContent)) || sel.value || "";
      name = String(name || "").trim();
      if (name) return name;
    } catch (e) {}
  }
  return "";
}

function getCurrentThemeName() {
  var settings = getPowerUserSettingsCandidates();
  var fields = ["theme", "themeName", "currentTheme", "selectedTheme"];
  for (var i = 0; i < settings.length; i++) {
    var s = settings[i];
    for (var j = 0; j < fields.length; j++) {
      var name = "";
      try {
        name = normalizeThemeName(s[fields[j]]);
      } catch (e) {}
      if (name) return name;
    }
  }
  return getSelectedThemeNameFromDom();
}

function getAllThemeNames() {
  var names = [];
  var seen = {};
  getThemeSelectCandidates().forEach(function (sel) {
    try {
      var opts = sel.options || [];
      for (var i = 0; i < opts.length; i++) {
        addThemeName(names, seen, opts[i].value || opts[i].textContent);
      }
    } catch (e) {}
  });
  getPowerUserSettingsCandidates().forEach(function (s) {
    try {
      addThemeNamesFromCollection(names, seen, s.themes);
      addThemeNamesFromCollection(names, seen, s.themeList);
      addThemeNamesFromCollection(names, seen, s.themeNames);
      addThemeNamesFromCollection(names, seen, s.availableThemes);
    } catch (e) {}
  });
  getSillyTavernLikeObjects().forEach(function (st) {
    try {
      addThemeNamesFromCollection(names, seen, st.themes);
    } catch (e) {}
  });
  try {
    var parentWin = getParentWindowSafe();
    if (parentWin) addThemeNamesFromCollection(names, seen, parentWin.themes);
  } catch (e) {}
  addThemeName(names, seen, getCurrentThemeName());
  if (data.settings && data.settings.themeBindings) {
    Object.keys(data.settings.themeBindings).forEach(function (name) {
      addThemeName(names, seen, name);
    });
  }
  return names;
}

function cssUrl(value) {
  return String(value || "")
    .replace(/\\/g, "\\\\")
    .replace(/"/g, '\\"');
}

function applyThemeBindingBg($p, binding) {
  if (binding.bgMode === "image" && binding.bgImage) {
    var bgImg = 'url("' + cssUrl(binding.bgImage) + '")';
    $p.css({
      "background-image": bgImg,
      "background-size": "cover",
      "background-position": "center",
      "background-repeat": "no-repeat",
      "background-attachment": "scroll",
    });
    $p[0].style.removeProperty("background-color");
    $p[0].style.setProperty("--ms-panel-bg-image", bgImg);
    $p[0].style.setProperty("--ms-panel-bg-size", "cover");
    $p[0].style.setProperty("--ms-panel-bg-position", "center");
    $p[0].style.setProperty("--ms-panel-bg-repeat", "no-repeat");
    $p[0].style.setProperty("--ms-panel-bg-attachment", "scroll");
    $p[0].style.setProperty(
      "--ms-popup-bg",
      "var(--SmartThemeBlurTintColor,#2a2a3a)",
    );
  } else if (binding.bgMode === "color") {
    var c = binding.bgColor || "#1a1a2e";
    var op = binding.bgOpacity === undefined ? 1 : binding.bgOpacity;
    var finalC = c;
    if (op < 1) {
      var _cp = parseColorToRGBA(c);
      if (_cp) {
        finalC = "rgba(" + _cp.r + "," + _cp.g + "," + _cp.b + "," + op + ")";
      }
    }
    $p.css({
      "background-image": "none",
      "background-size": "",
      "background-position": "",
      "background-repeat": "",
      "background-attachment": "",
    });
    $p[0].style.setProperty("background-color", finalC, "important");
    $p[0].style.setProperty("--ms-popup-bg", finalC);
    $p[0].style.setProperty("--ms-panel-bg-image", "none");
    $p[0].style.removeProperty("--ms-panel-bg-size");
    $p[0].style.removeProperty("--ms-panel-bg-position");
    $p[0].style.removeProperty("--ms-panel-bg-repeat");
    $p[0].style.removeProperty("--ms-panel-bg-attachment");
  }
}

function syncThemeBackground(inheritedBodyColor = "") {
  const $p = $("#" + PANEL_ID);
  if (!$p.length) return;
  var _tbName = getCurrentThemeName();
  var _tb =
    _tbName && data.settings.themeBindings
      ? data.settings.themeBindings[_tbName]
      : null;
  const bodyColor = _tb?.textColor || inheritedBodyColor;
  if (bodyColor) $p[0].style.setProperty("--SmartThemeBodyColor", bodyColor);
  else $p[0].style.removeProperty("--SmartThemeBodyColor");
  if (_tb && (_tb.bgMode === "image" || _tb.bgMode === "color")) {
    applyThemeBindingBg($p, _tb);
    return;
  }
  try {
    let parentDoc = null;
    let parentWin = null;
    try {
      var _bgWin = getThemeVarWin();
      if (_bgWin && _bgWin.document) {
        parentDoc = _bgWin.document;
        parentWin = _bgWin;
      }
    } catch (e) {}
    const doc = parentDoc || document;
    const win = parentWin || window;

    const samples = doc.querySelectorAll(".drawer-content");
    let bgImg = "",
      bgSize = "",
      bgPos = "",
      bgRepeat = "",
      bgAttach = "";
    for (const el of samples) {
      const cs = win.getComputedStyle(el);
      if (cs.backgroundImage && cs.backgroundImage !== "none") {
        bgImg = cs.backgroundImage;
        bgSize = cs.backgroundSize || "cover";
        bgPos = cs.backgroundPosition || "center";
        bgRepeat = cs.backgroundRepeat || "no-repeat";
        bgAttach = "scroll";
        break;
      }
    }
    if (bgImg) {
      $p.css({
        "background-image": bgImg,
        "background-size": bgSize,
        "background-position": bgPos,
        "background-repeat": bgRepeat,
        "background-attachment": bgAttach,
      });
      $p[0].style.setProperty("--ms-panel-bg-image", bgImg);
      $p[0].style.setProperty("--ms-panel-bg-size", bgSize || "cover");
      $p[0].style.setProperty("--ms-panel-bg-position", bgPos || "center");
      $p[0].style.setProperty("--ms-panel-bg-repeat", bgRepeat || "no-repeat");
      $p[0].style.setProperty("--ms-panel-bg-attachment", bgAttach || "fixed");
    } else {
      $p.css({
        "background-image": "none",
        "background-size": "",
        "background-position": "",
        "background-repeat": "",
        "background-attachment": "",
      });
      $p[0].style.setProperty("--ms-panel-bg-image", "none");
      $p[0].style.removeProperty("--ms-panel-bg-size");
      $p[0].style.removeProperty("--ms-panel-bg-position");
      $p[0].style.removeProperty("--ms-panel-bg-repeat");
      $p[0].style.removeProperty("--ms-panel-bg-attachment");
    }

    let rawColor = "";
    if (parentDoc) {
      const pcs = getThemeScopeStyle(win);
      rawColor = pcs.getPropertyValue("--SmartThemeBlurTintColor").trim();
    }
    var _bgParsed = parseColorToRGBA(rawColor);
    if (_bgParsed) {
      var r = _bgParsed.r,
        g = _bgParsed.g,
        b = _bgParsed.b,
        a = _bgParsed.a;
      var minAlpha = 0.75;
      var _bgLuma =
        (0.2126 * parseInt(r, 10) +
          0.7152 * parseInt(g, 10) +
          0.0722 * parseInt(b, 10)) /
        255;
      var _fgLuma = null;
      try {
        if (samples.length > 0) {
          _fgLuma = _msColorLuminance(win.getComputedStyle(samples[0]).color);
        }
      } catch (e) {}
      if (_fgLuma !== null && _bgLuma < 0.5 && _fgLuma < 0.5) {
        $p.css("background-color", "rgba(255,255,255,0.88)");
        $p[0].style.setProperty("--ms-popup-bg", "rgba(255,255,255,0.95)");
      } else if (a < minAlpha) {
        $p.css(
          "background-color",
          "rgba(" + r + "," + g + "," + b + "," + minAlpha + ")",
        );
        $p[0].style.setProperty(
          "--ms-popup-bg",
          "rgba(" + r + "," + g + "," + b + ",0.95)",
        );
      } else {
        $p[0].style.removeProperty("background-color");
        $p[0].style.setProperty(
          "--ms-popup-bg",
          "rgba(" + r + "," + g + "," + b + ",0.95)",
        );
      }
    } else {
      $p[0].style.removeProperty("background-color");
      $p[0].style.removeProperty("--ms-popup-bg");
    }
  } catch (e) {}
}

function syncStageTheme() {
  const panel = $("#" + PANEL_ID)[0];
  if (!panel) return;
  const themeWin = getThemeVarWin();
  // Theme variables inherit in the tavern document, but not across an iframe boundary.
  const names = [
    "BlurTint",
    "Border",
    "Em",
    "Fav",
    "Quote",
    "Shadow",
    "Underline",
  ];
  const theme =
    themeWin.document !== panel.ownerDocument
      ? getThemeScopeStyle(themeWin)
      : null;
  names.forEach(function (name) {
    const key = "--SmartTheme" + name + "Color";
    const value = theme?.getPropertyValue(key).trim();
    if (value) panel.style.setProperty(key, value);
    else panel.style.removeProperty(key);
  });
  updateAccentColor();
  syncThemeBackground(theme?.getPropertyValue("--SmartThemeBodyColor").trim());
  syncThemeColors();
}

function updateAccentColor() {
  const $p = $("#" + PANEL_ID);
  if (!$p.length) return;
  let raw = "";
  try {
    var tw = getThemeVarWin();
    const pcs = getThemeScopeStyle(tw);
    raw =
      pcs.getPropertyValue("--SmartThemeFavColor").trim() ||
      pcs.getPropertyValue("--SmartThemeEmColor").trim();
  } catch (e) {}
  if (!raw) {
    const cs = getThemeScopeStyle(window);
    raw =
      cs.getPropertyValue("--SmartThemeFavColor").trim() ||
      cs.getPropertyValue("--SmartThemeEmColor").trim() ||
      "#c9957a";
  }
  $p[0].style.setProperty("--ms-accent", raw);
  var _ac = parseColorToRGBA(raw);
  if (_ac) {
    $p[0].style.setProperty(
      "--ms-accent-rgb",
      _ac.r + "," + _ac.g + "," + _ac.b,
    );
  } else {
    $p[0].style.removeProperty("--ms-accent-rgb");
  }
}

function applyUICustomization() {
  var $p = $("#" + PANEL_ID);
  if (!$p.length) return;
  var el = $p[0];

  var isFullMode =
    $p.hasClass("ms-panel-fullscreen") ||
    $p.hasClass("ms-focus-mode") ||
    $p.hasClass("ms-bd-editor-mode") ||
    $p.hasClass("ms-modal-expand-mode") ||
    $p.hasClass("ms-fs-editor-mode");

  el.style.removeProperty("width");
  el.style.removeProperty("max-width");
  $p.toggleClass("ms-ui-custom-width", !!data.settings.uiCustomEnabled);

  if (isFullMode) {
    el.style.setProperty("zoom", "1", "important");
    el.style.removeProperty("height");
    el.style.removeProperty("max-height");
    return;
  }

  if (data.settings.uiCustomEnabled) {
    var zoomScale = String(data.settings.uiFontSize / 14);
    el.style.setProperty("zoom", zoomScale);
    el.style.setProperty("--ms-ui-zoom", zoomScale);
    el.style.setProperty(
      "--ms-ui-panel-width",
      data.settings.uiPanelWidth + "px",
    );
    el.style.setProperty(
      "max-height",
      "var(--ms-overlay-panel-max-height, " +
        data.settings.uiPanelHeight +
        "vh)",
      "important",
    );
  } else {
    el.style.removeProperty("zoom");
    el.style.removeProperty("--ms-ui-zoom");
    el.style.removeProperty("--ms-ui-panel-width");
    el.style.removeProperty("max-height");
  }
  restorePanelFloatingPosition($p);
}

function getThemeInputCandidates(doc) {
  var selectors = [
    ".drawer-content .text_pole:not(select, input[type=hidden])",
    ".drawer-content textarea:not(#send_textarea)",
    ".drawer-content input:not([type='hidden' i], [type='file' i], [type='image' i], [type='checkbox' i], [type='radio' i], [type='range' i])",
    ".text_pole:not(select, input[type=hidden])",
    "textarea:not(#send_textarea)",
    "input:not([type='hidden' i], [type='file' i], [type='image' i], [type='checkbox' i], [type='radio' i], [type='range' i])",
    "#send_textarea",
    ".drawer-content input[type='number']",
    "input[type='number']",
    ".drawer-content select",
    "select",
  ];
  for (var i = 0; i < selectors.length; i++) {
    try {
      var nodes = doc.querySelectorAll(selectors[i]);
      for (var j = 0; j < nodes.length; j++) {
        var el = nodes[j];
        if (!el) continue;
        try {
          if (el.closest && el.closest("#" + PANEL_ID)) continue;
        } catch (e) {}
        return el;
      }
    } catch (e) {}
  }
  return null;
}

function readControlStyle(win, el) {
  if (!win || !el) return null;
  var cs = win.getComputedStyle(el);
  if (!cs) return null;
  var bg = cs.backgroundColor || "";
  if (bg === "rgba(0, 0, 0, 0)" || bg === "transparent") bg = "";
  var borderStyle = cs.borderTopStyle || "solid";
  var border = [
    cs.borderTopWidth || "1px",
    borderStyle === "none" ? "solid" : borderStyle,
    cs.borderTopColor || "var(--SmartThemeBorderColor,#444)",
  ].join(" ");
  var radius = [
    cs.borderTopLeftRadius,
    cs.borderTopRightRadius,
    cs.borderBottomRightRadius,
    cs.borderBottomLeftRadius,
  ]
    .filter(Boolean)
    .join(" ");
  var bgImage = cs.backgroundImage || "";
  if (bgImage === "none") bgImage = "";
  if (el.tagName === "SELECT") bgImage = "";
  return {
    background: bg || "",
    bgImage: bgImage,
    bgSize: cs.backgroundSize || "",
    bgRepeat: cs.backgroundRepeat || "",
    bgPosition: cs.backgroundPosition || "",
    border: border,
    radius: radius || cs.borderRadius || "",
    shadow: cs.boxShadow || "none",
    color: cs.color || "",
  };
}

function clearThemeInputStyleVars($p) {
  [
    "--ms-themed-input-bg",
    "--ms-themed-input-image",
    "--ms-themed-input-bg-size",
    "--ms-themed-input-bg-repeat",
    "--ms-themed-input-bg-position",
    "--ms-themed-input-border",
    "--ms-themed-input-radius",
    "--ms-themed-input-shadow",
  ].forEach(function (name) {
    $p[0].style.removeProperty(name);
  });
}

function syncThemeColors() {
  const $p = $("#" + PANEL_ID);
  if (!$p.length) return;
  var _tbcName = getCurrentThemeName();
  var _tbc =
    _tbcName && data.settings.themeBindings
      ? data.settings.themeBindings[_tbcName]
      : null;
  var hasBoundText = !!(_tbc && _tbc.textColor);
  clearThemeInputStyleVars($p);
  if (_tbc && _tbc.textColor) {
    $p[0].style.setProperty("--ms-themed-input-color", _tbc.textColor);
  } else {
    $p[0].style.removeProperty("--ms-themed-input-color");
  }
  try {
    let parentDoc = null;
    let parentWin = null;
    try {
      var _colWin = getThemeVarWin();
      if (_colWin && _colWin.document) {
        parentDoc = _colWin.document;
        parentWin = _colWin;
      }
    } catch (e) {}
    const doc = parentDoc || document;
    const win = parentWin || window;
    var sample = getThemeInputCandidates(doc);
    var style = readControlStyle(win, sample);
    if (style) {
      if (style.background)
        $p[0].style.setProperty("--ms-themed-input-bg", style.background);
      if (style.bgImage) {
        $p[0].style.setProperty("--ms-themed-input-image", style.bgImage);
        $p[0].style.setProperty("--ms-themed-input-bg-size", style.bgSize);
        $p[0].style.setProperty("--ms-themed-input-bg-repeat", style.bgRepeat);
        $p[0].style.setProperty(
          "--ms-themed-input-bg-position",
          style.bgPosition,
        );
      }
      if (style.border)
        $p[0].style.setProperty("--ms-themed-input-border", style.border);
      if (style.radius)
        $p[0].style.setProperty("--ms-themed-input-radius", style.radius);
      $p[0].style.setProperty(
        "--ms-themed-input-shadow",
        style.shadow || "none",
      );
      if (!hasBoundText && style.color) {
        $p[0].style.setProperty("--ms-themed-input-color", style.color);
      }
    }
  } catch (e) {
    clearThemeInputStyleVars($p);
  }
  var _tbcInput = getThemeBindingInputStyle(_tbc);
  if (_tbcInput) {
    $p[0].style.setProperty("--ms-themed-input-bg", _tbcInput.bg);
    $p[0].style.removeProperty("--ms-themed-input-image");
    $p[0].style.removeProperty("--ms-themed-input-bg-size");
    $p[0].style.removeProperty("--ms-themed-input-bg-repeat");
    $p[0].style.removeProperty("--ms-themed-input-bg-position");
    $p[0].style.setProperty("--ms-themed-input-border", _tbcInput.border);
    $p[0].style.setProperty("--ms-themed-input-shadow", "none");
    if (!hasBoundText && _tbcInput.color) {
      $p[0].style.setProperty("--ms-themed-input-color", _tbcInput.color);
    }
  }
}

function closeActiveDropdown() {
  const $p = $("#" + PANEL_ID);
  if ($p.length) {
    $p.find("#ms-dropdown").hide();
    $p.css("overflow", "");
  }
  if (activeDropdownCleanup) {
    activeDropdownCleanup();
    activeDropdownCleanup = null;
  }
}

function setupOutsideClickClose($p) {
  const handler = function (e) {
    const $dd = $p.find("#ms-dropdown");
    if (!$dd.is(":visible")) return;
    if (
      $(e.target).closest(
        "#ms-dropdown, #ms-btn-sort, [data-batch='move'], [data-batch='tag'], [data-batch='series'], [data-batch='character'], [data-batch='author']",
      ).length
    )
      return;
    closeActiveDropdown();
  };
  setTimeout(() => {
    $p.on("pointerdown.ms-outside", handler);
  }, 50);
  activeDropdownCleanup = function () {
    $p.off("pointerdown.ms-outside", handler);
  };
}
