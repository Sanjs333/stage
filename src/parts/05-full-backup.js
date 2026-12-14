const STAGE_BACKUP_FORMAT = "mini-stage-backup";

function makeStageBackup(payload, legacy) {
  if (!isStagePayload(payload)) throw new Error("当前剧场数据格式异常，无法导出完整备份");
  // 与主档使用相同的 JSON 序列化规则，旧档即使不完整也单独保留。
  const record = JSON.parse(JSON.stringify({
    format: STAGE_BACKUP_FORMAT,
    version: 1,
    createdAt: new Date().toISOString(),
    scriptVersion: SCRIPT_VERSION,
    data: payload,
    legacy,
  }));
  record.checksum = stageLegacyDigest(record);
  return record;
}

function parseStageBackup(value) {
  if (!stageIsObject(value) || value.format !== STAGE_BACKUP_FORMAT) {
    throw new Error("这不是小剧场完整备份");
  }
  if (value.version !== 1) throw new Error("不支持此完整备份版本");
  if (typeof value.createdAt !== "string" || !Number.isFinite(Date.parse(value.createdAt)) ||
      new Date(value.createdAt).toISOString() !== value.createdAt ||
      typeof value.scriptVersion !== "string" || !value.scriptVersion.trim() ||
      !isStagePayload(value.data) || typeof value.checksum !== "string") {
    throw new Error("完整备份数据格式异常");
  }
  const { checksum, ...content } = value;
  if (checksum !== stageLegacyDigest(content)) {
    throw new Error("完整备份校验失败，文件可能已损坏或被修改");
  }
  return value;
}

function exportStageBackup() {
  try {
    // 直接备份页面快照，保存失败或有跨页冲突时也能抢救本页改动。
    const ctx = getCtx();
    const legacy = ctx && Object.hasOwn(ctx.s, STORAGE_KEY) ? ctx.s[STORAGE_KEY] : undefined;
    const backup = makeStageBackup(data, legacy);
    const timestamp = backup.createdAt.slice(0, 19).replace(/:/g, "-") + "Z";
    downloadJSON(backup, "小剧场_完整备份_" + timestamp + ".json");
    if (!ctx) {
      toast("warning", "已导出本页数据，但无法读取酒馆设置，未检查旧档。请先不要清空数据。", 8000);
    } else {
      const extra = Object.hasOwn(backup, "legacy") ? "，已单独收录旧档" : "";
      toast("success", "已发起完整备份下载" + extra + "。请妥善保管文件。", 4500);
    }
  } catch (error) {
    toast("error", "导出完整备份失败，" + esc(error.message), 6000);
  }
}

async function confirmStageBackupRestore(value) {
  if (_msStorageResetLocked || _msShuttingDown) return;
  _msStorageResetLocked = true;
  const panel = document.getElementById(PANEL_ID);
  try {
    const backup = parseStageBackup(value);
    const snapshot = backup.data;
    const legacyNote = Object.hasOwn(backup, "legacy")
      ? "\n文件附带的旧档仅供留存，不会合并或写回酒馆设置。" : "";
    const confirmed = await msConfirm(
      formatDate(backup.createdAt) + " 的备份，含 " + snapshot.prompts.length + " 条剧场、" +
        snapshot.groups.length + " 个分组、" + snapshot.quickPhrases.length + " 条快捷短语和 " +
        snapshot.subscriptions.length + " 个订阅。" + legacyNote +
        "\n\n将覆盖当前账号的全部小剧场数据和设置，完成后刷新网页。此操作无法撤销。" +
        "\n请先备份当前数据，关闭其他酒馆页面，只恢复自己信任的文件。",
      { title: "恢复完整备份", dangerous: true, okText: "覆盖并恢复" },
    );
    if (!confirmed || _msShuttingDown) return;
    if (panel) panel.inert = true;
    toast("info", "正在恢复完整备份，请勿关闭页面。", 4000);
    await restoreStageBackup(backup);
    if (_msShuttingDown) return;
    if (_stageDirty !== _stageSaved) {
      toast("warning", "已恢复备份。恢复期间本页有额外改动未写入，请先导出本页数据再刷新。", 12000);
      return;
    }
    try {
      (stageStorageHost() || window).location.reload();
    } catch {
      toast("success", "备份已恢复，请手动刷新网页。", 8000);
    }
  } catch (error) {
    toast("error", "无法恢复完整备份，" + esc(error.message), 8000);
  } finally {
    if (panel) panel.inert = false;
    _msStorageResetLocked = _stageResetDone;
  }
}
