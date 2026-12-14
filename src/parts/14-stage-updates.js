// 酒馆助手只提供整组写回。先在所有作用域中确认唯一 ID，提交前重新定位。
function isStageOriginalImport(content) {
  return typeof content === "string" && (
    /^import\s*\(\s*(['"\x60])https:\/\/cdn\.jsdelivr\.net\/gh\/Sanjs333\/stage\/stage\.js\1\s*\)\s*;?$/.test(content.trim()) ||
    /^import\s*\(\s*(['"])https:\/\/sanjs333\.github\.io\/stage\/stage\.js\?t=\1\s*\+\s*Date\.now\(\)\s*\)\s*;?$/.test(content.trim())
  );
}

function findStageImport() {
  if (isStageLocal() || typeof getScriptId !== "function" || typeof getScriptTrees !== "function" ||
      typeof updateScriptTreesWith !== "function") return null;
  try {
    const id = getScriptId();
    if (typeof id !== "string" || !id.trim()) return null;
    const matches = [];
    for (const type of ["global", "preset", "character"]) {
      const trees = getScriptTrees({ type });
      for (const script of stageScripts(trees)) {
        if (script.id === id) matches.push({ type, id, content: script.content });
      }
    }
    return matches.length === 1 && isStageOriginalImport(matches[0].content) ? matches[0] : null;
  } catch { return null; }
}

function stageScripts(trees) {
  return trees.flatMap(tree => tree.type === "folder" ? tree.scripts : [tree]);
}

function isStageLocal() {
  return typeof SCRIPT_BUILD_ID === "string" && globalThis.__miniStageLocalBuild === SCRIPT_BUILD_ID;
}

async function saveBeforeStageRestart() {
  if (!await flushSave() || hasPendingStageStorage()) throw Error("还有改动未保存，请先保存或导出备份");
}

async function migrateStageImport(target) {
  if (!target || !isStageOriginalImport(target.content)) throw Error("无法确认原版加载代码");
  const packages = miniStagePackages();
  const current = packages.state().current;
  if (current && current.serial >= STAGE_RELEASE.serial) {
    await packages.local(current);
  } else {
    await packages.install(await packages.download(null, STAGE_RELEASE.serial));
  }
  const backup = "mini-stage-import-" + (await packages.digest(target.id)).slice(0, 16) + ".json";
  await packages.saveFile(backup, target);
  await saveBeforeStageRestart();
  const latest = findStageImport();
  const changed = "脚本已变化，已停止替换，请重新打开小剧场";
  if (_msShuttingDown || !latest || latest.id !== target.id || latest.type !== target.type || latest.content !== target.content) {
    throw Error(changed);
  }
  const updated = updateScriptTreesWith(trees => {
    const matches = stageScripts(trees).filter(item => item.id === target.id);
    if (matches.length !== 1 || matches[0].type !== "script" || matches[0].content !== target.content) throw Error(changed);
    matches[0].content = STAGE_SCRIPT_IMPORT;
    return trees;
  }, { type: target.type });
  if (!stageScripts(updated).some(item => item.id === target.id && item.content === STAGE_SCRIPT_IMPORT)) {
    throw Error("酒馆助手未确认保存，请检查加载代码");
  }
}

let stageDialogBusy = false;
async function offerStageMigration() {
  if (stageDialogBusy) return;
  const target = findStageImport();
  if (!target) return toast("info", "无法确认原版脚本，请复制启动器手动替换。", 5000);
  stageDialogBusy = true;
  try {
    const upgrade = await showModal({
      title: "新增本地存储脚本",
      body: '<div class="ms-modal-message">新版支持脚本保存到酒馆，避免对外网的依赖。</div>',
      buttons: [
        { text: "暂不升级", value: false },
        { text: "一键升级", value: true, cls: "primary", primary: true },
      ],
    });
    data.settings.stageLoaderOffered = true;
    saveData();
    if (!upgrade) return;
    toast("info", "正在准备本地版本，请稍候…", 4000);
    await migrateStageImport(target);
    toast("success", "已换成本地启动器，刷新网页生效。", 5000);
  } catch (e) {
    if (!_msShuttingDown) toast("error", "升级未完成，请在「关于与更新」重试。" + e.message, 8000);
  } finally { stageDialogBusy = false; }
}

let stageUpdateTask = null;
let stageManualUpdateBusy = false;
let stagePendingRelease = null;
let stagePromptedNotice = "";

async function prepareStageUpdate() {
  const packages = miniStagePackages();
  const online = await packages.latest();
  if (!isStageLocal()) return online;
  const current = packages.state().current;
  if (current?.serial > STAGE_RELEASE.serial && current.serial >= online.serial) {
    try {
      const saved = await packages.local(current);
      return stagePendingRelease = stageReleaseSummary(saved);
    } catch (error) {
      if (current.build !== online.build) throw error;
    }
  }
  if (online.serial <= STAGE_RELEASE.serial || compareStageScriptVersions(online.version, SCRIPT_VERSION) < 0) return online;
  const pkg = await packages.download(online);
  if (_msShuttingDown) throw Error("小剧场已关闭");
  await packages.install(pkg, SCRIPT_BUILD_ID);
  return stagePendingRelease = stageReleaseSummary(pkg);
}

function stageReleaseSummary({ serial, version, build, noticeId }) {
  return { serial, version, build, noticeId };
}

function checkStageUpdate() {
  if (!stageUpdateTask) stageUpdateTask = prepareStageUpdate().finally(() => { stageUpdateTask = null; });
  return stageUpdateTask;
}

async function reloadStageAfterSave() {
  await saveBeforeStageRestart();
  if (!_msShuttingDown) (stageStorageHost() || window).location.reload();
}

async function checkStageUpdateManually(setStatus) {
  if (stageManualUpdateBusy) return;
  stageManualUpdateBusy = true;
  try {
    const online = await checkStageUpdate();
    if (_msShuttingDown) return;
    if (isStageLocal() && stagePendingRelease?.build === online.build) {
      const message = "新版已下载，更新中…";
      setStatus(message);
      toast("info", message, 1500);
      await new Promise(resolve => setTimeout(resolve, 1000));
      if (_msShuttingDown) return;
      try {
        await reloadStageAfterSave();
      } catch (e) {
        setStatus("新版已下载，保存后请刷新网页");
        toast("warning", e.message, 6000);
      }
      return;
    }
    const newer = online.serial > STAGE_RELEASE.serial && compareStageScriptVersions(online.version, SCRIPT_VERSION) >= 0;
    const message = newer ? "发现新版，请升级到本地启动器或刷新旧入口"
      : online.build === SCRIPT_BUILD_ID ? "与本次查询到的版本一致" : "线路返回了较旧的版本，已保留当前版本";
    setStatus(message);
    toast("info", message, 4000);
  } finally { stageManualUpdateBusy = false; }
}

// 剧场收起时使用酒馆自己的对话框，旧版酒馆等面板打开再提示。
function stageUpdatePopup() {
  const panel = panelVisible && $("#" + PANEL_ID)[0];
  if (panel && getTopStageDialog(panel)) return null;
  if (panel && !panel.classList.contains("ms-collapsed")) return showModal;
  const { api, host } = miniStagePackages().runtime();
  if (!api.callGenericPopup || !api.POPUP_TYPE || !api.POPUP_RESULT || host.document?.querySelector("dialog[open]")) return null;
  return async opts => {
    const confirm = opts.buttons.length > 1;
    const result = await api.callGenericPopup("<h3>" + esc(opts.title) + "</h3>" + opts.body,
      confirm ? api.POPUP_TYPE.CONFIRM : api.POPUP_TYPE.TEXT, "", {
        ...opts.nativeOptions,
        okButton: opts.buttons.at(-1).text, cancelButton: confirm ? "取消" : false,
        defaultResult: confirm ? api.POPUP_RESULT.NEGATIVE : api.POPUP_RESULT.AFFIRMATIVE,
      });
    return result === api.POPUP_RESULT.AFFIRMATIVE;
  };
}

async function askStageRefresh(release) {
  if (stageDialogBusy || stageManualUpdateBusy) return;
  const popup = stageUpdatePopup();
  if (!popup) return;
  stageDialogBusy = true;
  stagePromptedNotice = release.noticeId;
  try {
    const reload = await popup({
      title: "小剧场新版已下载",
      body: '<div class="ms-modal-message">刷新页面后生效。取消后可以继续使用当前版本，下次打开酒馆时自动启用新版。</div>',
      buttons: [
        { text: "取消", value: false },
        { text: "刷新", cls: "primary", primary: true, value: true },
      ],
    });
    if (reload) await reloadStageAfterSave();
  } catch (e) { toast("warning", e.message, 6000); }
  finally { stageDialogBusy = false; }
}

function showStageChangelog(popup = showModal, automatic = false) {
  if (!STAGE_RELEASE.notice) return toast("info", "当前版本没有更新日志");
  return popup({
    title: automatic ? "小剧场已更新到 v" + SCRIPT_VERSION : "小剧场 v" + SCRIPT_VERSION + " 更新日志",
    iconType: automatic ? "success" : "info",
    nativeOptions: {
      leftAlign: true,
      allowVerticalScrolling: true,
      onOpen({ okButton }) {
        if (!okButton?.style) return;
        Object.assign(okButton.style, {
          boxSizing: "border-box", flex: "none", width: "auto", minWidth: "0",
          height: "auto", minHeight: "0", padding: "4px 12px", fontSize: "13px", lineHeight: "18px",
        });
      },
    },
    modalStyle: "min-width:0;max-width:94vw;width:600px;max-height:80vh;text-align:left;",
    body: '<div class="ms-preview-content ms-changelog" style="padding:0;text-align:left;">' + renderMd(STAGE_RELEASE.notice) + "</div>",
    buttons: [{ text: automatic ? "知道了" : "关闭", cls: "primary ms-changelog-btn", primary: true, value: true }],
  });
}

async function checkAndShowChangelog() {
  if (_msShuttingDown || stageDialogBusy || (!panelVisible && !isStageLocal())) return;
  const popup = stageUpdatePopup();
  if (!popup) return;
  const settings = data.settings;
  if (popup === showModal && !isStageLocal() && !settings.stageLoaderOffered && findStageImport()) return offerStageMigration();
  if (STAGE_RELEASE.noticeId && settings.lastStageNotice !== STAGE_RELEASE.noticeId) {
    stageDialogBusy = true;
    try {
      const shown = showStageChangelog(popup, true);
      settings.lastStageNotice = STAGE_RELEASE.noticeId;
      saveData();
      await shown;
    } finally { stageDialogBusy = false; }
  }
  const note = stagePendingRelease?.noticeId;
  if (note && note !== settings.lastStageNotice && note !== stagePromptedNotice) {
    await askStageRefresh(stagePendingRelease);
  }
}

function startStageUpdates(signal) {
  if (!isStageLocal()) return;
  let noticeTimer, updateTimer;
  signal?.addEventListener("abort", () => {
    clearTimeout(noticeTimer);
    clearTimeout(updateTimer);
  }, { once: true });
  if (STAGE_RELEASE.noticeId) {
    if (miniStagePackages().state().previous) noticeTimer = setTimeout(checkAndShowChangelog, 1500);
    else if (!data.settings.lastStageNotice) {
      data.settings.lastStageNotice = STAGE_RELEASE.noticeId;
      saveData();
    }
  }
  async function tick() {
    if (_msShuttingDown) return;
    try {
      await checkStageUpdate();
      if (stagePendingRelease?.noticeId) await checkAndShowChangelog();
    } catch (error) {
      if (!_msShuttingDown) console.info("[小剧场] 暂时无法更新，继续使用当前版本", error);
    }
    if (!_msShuttingDown) updateTimer = setTimeout(tick, 6 * 3600000);
  }
  updateTimer = setTimeout(tick, 5000);
}
