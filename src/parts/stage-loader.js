function miniStagePackages() {
  const roots = ["https://sanjs333.github.io/stage/", "https://cdn.jsdelivr.net/gh/Sanjs333/stage@main/"];
  const key = "miniStage_installed";
  const file = slot => "mini-stage-app-" + slot + ".json";
  const hex = bytes => Array.from(bytes, b => b.toString(16).padStart(2, "0")).join("");

  async function digest(text) {
    const bytes = new TextEncoder().encode(text);
    if (globalThis.crypto?.subtle) return hex(new Uint8Array(await crypto.subtle.digest("SHA-256", bytes)));
    const state = new Uint32Array(8), k = new Uint32Array(64);
    for (let p = 2, i = 0; i < 64; p++) {
      let prime = true;
      for (let j = 2; j * j <= p; j++) if (p % j === 0) prime = false;
      if (!prime) continue;
      if (i < 8) state[i] = Math.sqrt(p) * 0x100000000;
      k[i++] = Math.cbrt(p) * 0x100000000;
    }
    const padded = new Uint8Array(Math.ceil((bytes.length + 9) / 64) * 64);
    padded.set(bytes);
    padded[bytes.length] = 128;
    const view = new DataView(padded.buffer);
    view.setUint32(padded.length - 4, bytes.length * 8);
    const w = new Uint32Array(64);
    const rot = (x, n) => (x >>> n) | (x << (32 - n));
    for (let offset = 0; offset < padded.length; offset += 64) {
      for (let i = 0; i < 16; i++) w[i] = view.getUint32(offset + i * 4);
      for (let i = 16; i < 64; i++) {
        const x = w[i - 15], y = w[i - 2];
        w[i] = w[i - 16] + (rot(x, 7) ^ rot(x, 18) ^ (x >>> 3)) + w[i - 7] + (rot(y, 17) ^ rot(y, 19) ^ (y >>> 10));
      }
      let [a,b,c,d,e,f,g,h] = state;
      for (let i = 0; i < 64; i++) {
        const t = h + (rot(e, 6) ^ rot(e, 11) ^ rot(e, 25)) + ((e & f) ^ (~e & g)) + k[i] + w[i];
        const u = (rot(a, 2) ^ rot(a, 13) ^ rot(a, 22)) + ((a & b) ^ (a & c) ^ (b & c));
        h = g; g = f; f = e; e = (d + t) | 0; d = c; c = b; b = a; a = (t + u) | 0;
      }
      [a,b,c,d,e,f,g,h].forEach((v,i) => state[i] += v);
    }
    return Array.from(state, x => x.toString(16).padStart(8, "0")).join("");
  }

  function runtime() {
    for (const host of [window.parent, window]) {
      const st = host.SillyTavern || globalThis.SillyTavern;
      for (const api of [st?.getContext?.(), st]) {
        if (api?.extensionSettings && api.getRequestHeaders && api.saveSettingsDebounced) {
          return { host, api, settings: api.extensionSettings };
        }
      }
    }
    throw Error("尚未连接酒馆，请稍后刷新");
  }
  async function request(url, body) {
    const { host, api } = runtime();
    const remote = url.startsWith("https://");
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), remote ? 12000 : 20000);
    try {
      const response = await host.fetch(url, {
        signal: controller.signal, cache: "no-store", credentials: remote ? "omit" : "same-origin",
        redirect: "error", referrerPolicy: "no-referrer",
        ...(body && { method: "POST", headers: api.getRequestHeaders(), body: JSON.stringify(body) }),
      });
      if (!response.ok) throw Error("HTTP " + response.status);
      return await response.text();
    } finally { clearTimeout(timer); }
  }
  async function saveFile(name, value) {
    const json = JSON.stringify(value);
    const bytes = new TextEncoder().encode(json);
    const chunks = [];
    for (let i = 0; i < bytes.length; i += 8192) chunks.push(String.fromCharCode(...bytes.subarray(i, i + 8192)));
    await request("/api/files/upload", { name, data: btoa(chunks.join("")) });
    if (await request("/user/files/" + name) !== json) throw Error("酒馆文件写入校验失败");
  }

  function valid(info) {
    return Number.isSafeInteger(info?.serial) && info.serial > 0 && /^\d+(?:\.\d+)*$/.test(info.version) && /^[a-f0-9]{64}$/.test(info.build);
  }
  async function verify(source, expected) {
    const line = /^const SCRIPT_BUILD_ID = "([a-f0-9]{64})";\n/m;
    const build = source.match(line)?.[1];
    const release = JSON.parse(source.match(/^const STAGE_RELEASE = (.+);$/m)?.[1] || "null");
    const info = { ...release, build };
    if (!valid(info) || (expected && (build !== expected.build || info.serial !== expected.serial || info.version !== expected.version)) ||
        !source.startsWith("// Auto-generated from src/parts") || !source.endsWith("\n})();\n") ||
        await digest(source.replace(line, "")) !== build) throw Error("小剧场构建校验失败");
    return { ...info, source };
  }
  async function fromSites(read) {
    for (const root of roots) {
      try { return await read(root); }
      catch { continue; }
    }
    throw Error("两条线路都未取得可用版本，请稍后重试");
  }
  function latest() {
    return fromSites(async root => {
      const info = JSON.parse(await request(root + "src/parts/stage-release.json?t=" + Date.now()));
      if (!valid(info)) throw Error("版本清单无效");
      return info;
    });
  }
  function download(expected, minimum = 0) {
    return fromSites(async root => {
      const source = await request(root + "stage.js?t=" + Date.now());
      const pkg = await verify(source.replace(/\r\n/g, "\n"), expected);
      if (pkg.serial < minimum) throw Error("线路上的脚本版本过旧");
      return pkg;
    });
  }
  function state() { return runtime().settings[key] || {}; }
  async function persist(api) {
    const event = (api.eventTypes || api.event_types)?.SETTINGS_UPDATED;
    const events = api.eventSource;
    if (!event || !events?.on || !events?.removeListener) return api.saveSettingsDebounced();
    let timer, done;
    const saved = new Promise((resolve, reject) => {
      done = resolve;
      timer = setTimeout(() => reject(Error("酒馆未确认保存设置，请稍后重试")), 20000);
      events.on(event, done);
    });
    try {
      api.saveSettingsDebounced();
      await saved;
    } finally {
      clearTimeout(timer);
      events.removeListener(event, done);
    }
  }
  async function local(info) {
    if (!valid(info) || ![0, 1].includes(info.slot)) throw Error("无本地副本");
    const record = JSON.parse(await request("/user/files/" + file(info.slot)));
    return verify(record.source, info);
  }
  async function install(pkg, runningBuild) {
    const { host, api, settings } = runtime();
    const commit = async () => {
      const { current, previous } = state();
      if (current && (current.serial > pkg.serial || (current.serial === pkg.serial && current.build !== pkg.build))) {
        throw Error("已保存更新的版本，未覆盖");
      }
      const keep = previous && previous.build === runningBuild ? previous : current;
      const slot = keep?.slot === 0 ? 1 : 0;
      await saveFile(file(slot), { source: pkg.source });
      if (state().current?.build !== current?.build) throw Error("另一个页面正在更新，请刷新");
      const { serial, build, version } = pkg;
      const before = settings[key];
      settings[key] = { current: { serial, build, version, slot }, previous: keep };
      try { await persist(api); }
      catch (error) {
        if (settings[key]?.current?.build === build) settings[key] = before;
        throw error;
      }
      return pkg;
    };
    return host.navigator?.locks ? host.navigator.locks.request("mini-stage:install", commit) : commit();
  }
  return { runtime, saveFile, state, local, latest, download, install, digest };
}

async function startMiniStage() {
  // 停用时放弃仍在加载的副本。往返缓存恢复时继续使用同一个实例。
  let stopped = false;
  function onHide(event) {
    if (!event.persisted) stopped = true;
  }
  window.addEventListener("pagehide", onHide);
  try {
    await loadMiniStage(() => stopped);
  } catch (error) {
    if (!stopped) throw error;
  } finally {
    window.removeEventListener("pagehide", onHide);
  }
}

async function loadMiniStage(isStopped) {
  const packages = miniStagePackages();
  for (let i = 0; i < 40; i++) {
    if (isStopped()) return;
    try { packages.runtime(); break; }
    catch { await new Promise(resolve => setTimeout(resolve, 250)); }
  }
  const { current, previous } = packages.state();
  let app;
  for (const info of [current, previous]) {
    if (!info) continue;
    try { app = await packages.local(info); break; }
    catch { continue; }
  }
  if (isStopped()) return;
  if (!app) {
    const pkg = await packages.download(null, current?.serial);
    if (isStopped()) return;
    app = await packages.install(pkg);
  }
  if (isStopped()) return;
  globalThis.__miniStageLocalBuild = app.build;
  const url = URL.createObjectURL(new Blob([app.source], { type: "text/javascript" }));
  try { await import(url); }
  finally { URL.revokeObjectURL(url); }
}

startMiniStage().catch(() => {
  const message = "小剧场启动失败，请检查网络和酒馆文件权限后刷新重试。";
  if (globalThis.toastr?.error) toastr.error(message);
  else window.parent.alert(message);
});
