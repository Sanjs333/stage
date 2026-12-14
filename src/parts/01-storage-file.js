// 酒馆用户文件是唯一主档；settings.json 只保留一次迁移标记。
const STAGE_FILE_NAME = "mini-stage-data.json";
const STAGE_FILE_PATH = "/user/files/" + STAGE_FILE_NAME;
const STAGE_FILE_MARKER = "miniStage_fileStorage";
let _stageRevision = null;
let _stageLegacyDigest = null;
let _stageLegacyVerified = false;
let _stageSaveTimer = null;
let _stageSaveTask = null;
let _stageDirty = 0;
let _stageSaved = 0;
let _stageWriteAttempt = null;
let _stageSaveFailures = 0;
let _stageLastWrite = 0;
let _stageWriteConflict = false;
let _stageResetting = false;
let _stageResetAttempt = null;
let _stageResetDone = false;

function stageTavernApis(st) {
  if (!st) return [];
  try {
    const ctx = st.getContext?.();
    if (ctx && ctx !== st) return [ctx, st];
  } catch (e) {}
  return [st];
}

function stageHasSettings(api) {
  return stageIsObject(api.extensionSettings) && typeof api.saveSettingsDebounced === "function";
}

function stageStorageRuntime() {
  const current = typeof window !== "undefined" ? window : null;
  let fallback = { host: current, apis: [] };
  let runtime = null;
  for (let frame = current, depth = 0; frame; depth++) {
    try {
      if (!frame.document) break;
      if (typeof frame.fetch === "function") {
        const candidate = { host: frame, apis: stageTavernApis(frame.SillyTavern) };
        if (depth <= 1) fallback = candidate;
        // 外层酒馆宿主的 fetch 才能稳定命中 TT 的用户文件路由。
        if (candidate.apis.some(stageHasSettings)) runtime = candidate;
      }
      const parent = frame.parent;
      if (parent === frame) break;
      frame = parent;
    } catch (e) {
      break;
    }
  }
  return runtime || fallback;
}

function* stageStorageApis(runtime) {
  yield* runtime.apis;
  if (typeof SillyTavern !== "undefined" && !runtime.apis.includes(SillyTavern)) {
    yield* stageTavernApis(SillyTavern);
  }
}

function getCtx() {
  for (const api of stageStorageApis(stageStorageRuntime())) {
    if (stageHasSettings(api)) {
      return { s: api.extensionSettings, save: api.saveSettingsDebounced.bind(api) };
    }
  }
  return null;
}

function stageStorageHost() {
  return stageStorageRuntime().host;
}

function withStageFileLock(fn) {
  const host = stageStorageHost();
  const locks = host?.navigator.locks || (typeof navigator !== "undefined" && navigator.locks);
  // 同源浏览器标签页互斥。旧浏览器/非安全上下文仍使用写入前版本检查。
  return locks ? locks.request("mini-stage:user-file", fn) : fn();
}

async function stageFileRequest(path, options, handleResponse) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 20000);
  try {
    const runtime = stageStorageRuntime();
    const host = runtime.host;
    const requestOptions = {
      ...options,
      ...(options.method === "POST" ? { headers: stageWriteHeaders(runtime) } : {}),
      credentials: "same-origin",
      cache: "no-store",
      redirect: "error",
      signal: controller.signal,
    };
    const response = await (host ? host.fetch(path, requestOptions) : fetch(path, requestOptions));
    return await handleResponse(response);
  } catch (e) {
    if (controller.signal.aborted) throw new Error("访问酒馆存储超时");
    throw e;
  } finally {
    clearTimeout(timer);
  }
}

function stageIsObject(value) {
  return !!value && typeof value === "object" && !Array.isArray(value);
}

function stageEmptyPayload() {
  return { groups: [], prompts: [], quickPhrases: [], subscriptions: [], settings: {} };
}

function isStagePayload(value) {
  return stageIsObject(value) && stageIsObject(value.settings) &&
    ["groups", "prompts", "quickPhrases", "subscriptions"].every(
      (key) => Array.isArray(value[key]) && value[key].every(stageIsObject),
    );
}

async function readStageRecord() {
  return stageFileRequest(STAGE_FILE_PATH, {}, async (response) => {
    if (response.status === 404) return null;
    if (!response.ok) throw new Error("读取剧场数据失败（HTTP " + response.status + "）");
    let record;
    try {
      record = JSON.parse(await response.text());
    } catch (e) {
      throw new Error("剧场数据文件不是有效 JSON，未覆盖原文件");
    }
    if (!stageIsObject(record) || record.format !== "mini-stage" || record.version !== 1 ||
        typeof record.revision !== "string" || !record.revision ||
        (record.legacyDigest !== null && typeof record.legacyDigest !== "string") ||
        (record.legacyVerified !== undefined && record.legacyVerified !== true) ||
        !isStagePayload(record.data)) {
      throw new Error("剧场数据文件损坏或版本不受支持，未覆盖原文件");
    }
    return record;
  });
}

function stageWriteHeaders(runtime) {
  for (const api of stageStorageApis(runtime)) {
    if (typeof api.getRequestHeaders === "function") return api.getRequestHeaders();
  }
  throw new Error("当前酒馆没有可用的用户文件接口");
}

async function confirmStageFileMissing() {
  // GET 的 404 也可能是代理或旧版的路由问题，创建前再向文件 API 确认。
  await stageFileRequest("/api/files/verify", {
    method: "POST",
    body: JSON.stringify({ urls: [STAGE_FILE_PATH] }),
  }, async (response) => {
    if (!response.ok) throw new Error("无法确认剧场文件是否存在（HTTP " + response.status + "）");
    const result = await response.json();
    if (result?.[STAGE_FILE_PATH] !== false) {
      throw new Error("无法确认剧场文件不存在，已停止写入");
    }
  });
}

function stageBase64(text) {
  const bytes = new TextEncoder().encode(text);
  const chunks = [];
  for (let i = 0; i < bytes.length; i += 8192) {
    chunks.push(String.fromCharCode(...bytes.subarray(i, i + 8192)));
  }
  return btoa(chunks.join(""));
}

async function uploadStageRecord(json) {
  const body = JSON.stringify({ name: STAGE_FILE_NAME, data: stageBase64(json) });
  await stageFileRequest("/api/files/upload", {
    method: "POST",
    body,
  }, async (response) => {
    if (!response.ok) throw new Error("写入剧场数据失败（HTTP " + response.status + "）");
    const result = await response.json();
    if (result?.path !== STAGE_FILE_PATH && result?.path !== STAGE_FILE_PATH.slice(1)) {
      throw new Error("酒馆未确认剧场数据文件的保存位置");
    }
  });
}

function makeStageRecord(payload, legacyDigest, legacyVerified = false) {
  const token = Array.from(crypto.getRandomValues(new Uint8Array(16)),
    (byte) => byte.toString(16).padStart(2, "0")).join("");
  return {
    format: "mini-stage", version: 1, revision: token, legacyDigest,
    ...(legacyVerified ? { legacyVerified: true } : {}), data: payload,
  };
}

async function commitAndVerifyStageRecord(json) {
  let writeError = null;
  try {
    await uploadStageRecord(json);
  } catch (e) {
    // 请求可能已写入但响应丢失；读回相同快照才视为成功。
    writeError = e;
  }
  const confirmed = await readStageRecord();
  if (!confirmed || JSON.stringify(confirmed) !== json) {
    throw writeError || new Error("无法确认剧场数据已完整写入");
  }
  return confirmed;
}

function stageLegacyDigest(value) {
  // 只用于识别是否还是已搬走的那份旧档；变化时保守地保留旧档。
  const text = JSON.stringify(value);
  if (text === undefined) return null;
  let a = 0x811c9dc5;
  let b = 0x9e3779b9;
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i);
    a = Math.imul(a ^ code, 0x1000193);
    b = Math.imul(b ^ code, 0x85ebca6b);
  }
  return text.length + ":" + (a >>> 0).toString(16) + ":" + (b >>> 0).toString(16);
}

function updateStageSettingsMarker(ctx, record, legacyVerified) {
  if (!ctx) return;
  try {
    const hasLegacy = Object.hasOwn(ctx.s, STORAGE_KEY);
    const legacy = ctx.s[STORAGE_KEY];
    const marker = ctx.s[STAGE_FILE_MARKER];
    const removeLegacy = hasLegacy && legacyVerified && record.legacyDigest !== null &&
      stageLegacyDigest(legacy) === record.legacyDigest;
    if (hasLegacy && !removeLegacy) {
      toast("warning", "发现与新文件不同的旧剧场数据，已保留在 settings.json；当前以新文件为准。", 8000);
    }
    if (removeLegacy) delete ctx.s[STORAGE_KEY];
    ctx.s[STAGE_FILE_MARKER] = 1;
    if (removeLegacy || marker !== 1) {
      try {
        ctx.save(); // 酒馆统一保存设置；失败不影响已验证的新主档，下次启动可再清理。
      } catch (e) {
        if (removeLegacy) ctx.s[STORAGE_KEY] = legacy;
        if (marker === undefined) delete ctx.s[STAGE_FILE_MARKER];
        else ctx.s[STAGE_FILE_MARKER] = marker;
        throw e;
      }
    }
  } catch (e) {
    console.warn("[小剧场] 新数据已保存，但未能清理旧设置", e);
  }
}

async function prepareStageStorage(ctx, load) {
  return withStageFileLock(async () => {
    let record = await readStageRecord();
    if (!record) {
      if (Object.hasOwn(ctx.s, STAGE_FILE_MARKER)) {
        throw new Error("已迁移的剧场数据文件找不到了，请从备份恢复 " + STAGE_FILE_NAME);
      }
      await confirmStageFileMissing();
      const hasLegacy = Object.hasOwn(ctx.s, STORAGE_KEY);
      const legacy = ctx.s[STORAGE_KEY];
      const empty = stageEmptyPayload();
      if (hasLegacy && (!stageIsObject(legacy) || !Object.keys(empty).some((key) => Object.hasOwn(legacy, key)))) {
        throw new Error("settings.json 中的旧剧场数据格式异常，已保留原数据");
      }
      const payload = hasLegacy ? { ...empty, ...legacy } : empty;
      if (!isStagePayload(payload)) throw new Error("旧剧场数据格式异常，已保留原数据");
      record = makeStageRecord(payload, hasLegacy ? stageLegacyDigest(legacy) : null);
      record = await commitAndVerifyStageRecord(JSON.stringify(record));
    }
    _stageRevision = record.revision;
    _stageLegacyDigest = record.legacyDigest;
    // 首次搬迁如果在回读前中断，重启后仍需验证完整快照，不能只信文件上的来源摘要。
    const old = ctx.s[STORAGE_KEY];
    _stageLegacyVerified = record.legacyVerified === true || (
      _stageLegacyDigest !== null && stageIsObject(old) && stageLegacyDigest(old) === _stageLegacyDigest &&
      JSON.stringify({ ...stageEmptyPayload(), ...old }) === JSON.stringify(record.data)
    );
    load?.(record.data);
    updateStageSettingsMarker(ctx, record, _stageLegacyVerified);
    return record.data;
  });
}

function assertStageFileRevision(record) {
  if (record?.revision === _stageRevision) return;
  _stageWriteConflict = true;
  throw new Error(record
    ? "另一标签页或设备已保存新版本"
    : "当前剧场数据文件找不到了");
}

function queueStageSave(delay) {
  if (!_stageRevision || _stageWriteConflict || _stageResetting || _stageResetAttempt ||
      _stageResetDone || _stageSaveTask || _stageSaveTimer !== null || _stageDirty === _stageSaved) return;
  _stageSaveTimer = setTimeout(() => {
    _stageSaveTimer = null;
    void flushSave();
  }, delay);
}

function cancelStageSaveTimer() {
  if (_stageSaveTimer !== null) clearTimeout(_stageSaveTimer);
  _stageSaveTimer = null;
}

function disableStageStorageWrites() {
  _stageRevision = null;
  cancelStageSaveTimer();
}

function hasPendingStageStorage() {
  return !_stageResetDone && (_stageDirty !== _stageSaved || _stageResetting || !!_stageResetAttempt);
}

function saveData() {
  _groupIdx = null;
  _promptIdx = null;
  _tagIdx = null;
  _subGroupIdx = null;
  _visIdsCache = null;
  if (!_stageRevision || _stageResetDone) return;
  _stageDirty++;
  queueStageSave(Date.now() - _stageLastWrite < 2000 ? 800 : 300);
}

function acceptStageWrite(record, sequence) {
  _stageRevision = record.revision;
  _stageSaved = sequence;
  _stageLastWrite = Date.now();
  _stageWriteAttempt = null;
}

function flushSave() {
  cancelStageSaveTimer();
  if (_stageSaveTask) return _stageSaveTask;
  if (!hasPendingStageStorage()) return Promise.resolve(true);
  if (_stageResetting || _stageResetAttempt || _stageWriteConflict || !_stageRevision) {
    return Promise.resolve(false);
  }
  _stageSaveTask = Promise.resolve().then(() => withStageFileLock(async () => {
    const current = await readStageRecord();
    if (current && current.revision === _stageWriteAttempt?.revision) {
      acceptStageWrite(current, _stageWriteAttempt.sequence);
    }
    assertStageFileRevision(current);
    if (_stageDirty === _stageSaved || _stageResetting) return;
    const sequence = _stageDirty;
    const payload = {
      groups: data.groups,
      prompts: data.prompts,
      quickPhrases: data.quickPhrases,
      subscriptions: data.subscriptions,
      settings: data.settings,
    };
    if (!isStagePayload(payload)) throw new Error("当前剧场数据格式异常，未覆盖原文件");
    const record = makeStageRecord(payload, _stageLegacyDigest, _stageLegacyVerified);
    const json = JSON.stringify(record);
    _stageWriteAttempt = { revision: record.revision, sequence };
    await uploadStageRecord(json);
    acceptStageWrite(record, sequence);
  })).then(() => {
    _stageSaveFailures = 0;
    return true;
  }).catch((e) => {
    if (_stageSaveFailures++ === 0 || _stageWriteConflict) {
      console.error("[小剧场] 保存数据失败", e);
      if (_stageWriteConflict) {
        toast("error", "剧场文件已被其它页面更新或已丢失，本页已停止写入。请先导出未保存的改动，再刷新。", 12000);
      } else {
        toast("warning", "小剧场暂未保存，将自动重试。请先不要关闭页面。", 8000);
      }
    }
    return false;
  }).finally(() => {
    _stageSaveTask = null;
    queueStageSave(_stageSaveFailures ? Math.min(3000 * 2 ** (_stageSaveFailures - 1), 30000) : 800);
  });
  return _stageSaveTask;
}

async function restoreStageBackup(backup) {
  const { data: payload } = parseStageBackup(backup);
  if (!_stageRevision || _stageResetDone || _stageWriteConflict || _stageResetAttempt) {
    throw new Error("当前存档不可写，请先备份本页数据并刷新");
  }
  if (_stageResetting) throw new Error("正在处理剧场存档，请稍等");

  // 在等待锁之前固定已验证的内容。迁移记录属于目标账号，不使用备份中的旧档。
  const json = JSON.stringify(makeStageRecord(payload, _stageLegacyDigest, _stageLegacyVerified));
  if (!await flushSave() || hasPendingStageStorage() || _stageResetDone) {
    throw new Error("当前存档尚未稳定保存，请核对后重试");
  }
  _stageResetting = true;
  try {
    await withStageFileLock(async () => {
      assertStageFileRevision(await readStageRecord());
      if (_stageDirty !== _stageSaved || _msShuttingDown) {
        throw new Error("页面状态已变化，请重新确认恢复");
      }
      try {
        await commitAndVerifyStageRecord(json);
      } catch (error) {
        // 服务器可能已写入，禁止旧内存再次保存或接着执行清空操作。
        disableStageStorageWrites();
        console.error("[小剧场] 无法确认备份恢复结果", error);
        throw new Error("无法确认恢复结果，已暂停写入。请刷新页面核对存档");
      }
      // 由页面刷新载入完整快照，避免沿用原账号的旧设置或缓存。
      _stageResetDone = true;
    });
  } finally {
    _stageResetting = false;
    queueStageSave(300);
  }
}

async function resetStageStorage() {
  if (_stageResetDone) return;
  if (!_stageRevision) throw new Error("剧场存储尚未就绪");
  if (_stageResetting) throw new Error("正在处理剧场存档，请稍等");
  _stageResetting = true;
  cancelStageSaveTimer();
  try {
    if (_stageSaveTask) await _stageSaveTask;
    await withStageFileLock(async () => {
      const current = await readStageRecord();
      if (current && current.revision === _stageWriteAttempt?.revision) {
        acceptStageWrite(current, _stageWriteAttempt.sequence);
      }
      const ctx = getCtx();
      let confirmed;
      if (_stageResetAttempt && current?.revision === _stageResetAttempt.revision) {
        if (JSON.stringify(current) !== _stageResetAttempt.json) throw new Error("清空结果校验失败，请先备份再刷新");
        confirmed = current;
      } else {
        assertStageFileRevision(current);
        if (!_stageResetAttempt) {
          const digest = ctx && Object.hasOwn(ctx.s, STORAGE_KEY)
            ? stageLegacyDigest(ctx.s[STORAGE_KEY]) : _stageLegacyDigest;
          // 空快照而非删除文件，避免其它页面或旧设置把已清空的数据搬回来。
          const record = makeStageRecord(stageEmptyPayload(), digest, digest !== null);
          _stageResetAttempt = { revision: record.revision, json: JSON.stringify(record) };
        }
        confirmed = await commitAndVerifyStageRecord(_stageResetAttempt.json);
      }
      _stageResetDone = true;
      _stageResetAttempt = null;
      _stageWriteAttempt = null;
      updateStageSettingsMarker(ctx, confirmed, true);
    });
  } catch (e) {
    if (_stageResetAttempt) {
      console.error("[小剧场] 未能确认清空结果", e);
      throw new Error("未能确认是否已清空，已暂停写入。可以再次清空，或先备份当前页面的数据再刷新。");
    }
    throw e;
  } finally {
    _stageResetting = false;
    queueStageSave(300);
  }
}
