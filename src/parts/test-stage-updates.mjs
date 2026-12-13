import assert from "node:assert/strict";
import { createHash, webcrypto } from "node:crypto";
import { readFileSync } from "node:fs";
import test from "node:test";
import vm from "node:vm";
import { EventEmitter } from "node:events";

const read = name => readFileSync(new URL(name, import.meta.url), "utf8").replace(/\r\n/g, "\n");
const bundle = read("../../stage.js");
const loader = read("stage-loader.js").trim();
const manifest = JSON.parse(read("stage-release.json"));
const current = JSON.parse(bundle.match(/^const STAGE_RELEASE = (.+);$/m)[1]);
const original = "import('https://cdn.jsdelivr.net/gh/Sanjs333/stage/stage.js');";
const compare = read("14-view-settings.js").split("async function copyStageScriptImport")[0];
const sha = s => createHash("sha256").update(s).digest("hex");
function release(change, notice = "") {
  const info = { ...current, serial: current.serial + change, notice, noticeId: notice ? sha(notice) : "" };
  const body = bundle.replace(/^const SCRIPT_BUILD_ID = .+;\n/m, "").replace(/^const STAGE_RELEASE = .+;$/m, "const STAGE_RELEASE = " + JSON.stringify(info) + ";");
  info.build = sha(body);
  return { info, source: body.replace('  "use strict";\n', '  "use strict";\nconst SCRIPT_BUILD_ID = "' + info.build + '";\n') };
}

function fixture() {
  const files = new Map(), dialogs = [], visits = [];
  const api = {
    extensionSettings: {}, getRequestHeaders: () => ({}), eventSource: new EventEmitter(),
    eventTypes: { SETTINGS_UPDATED: "saved" }, saveSettingsDebounced() { this.eventSource.emit("saved"); },
  };
  const trees = { global: [{ type: "folder", scripts: [
    { type: "script", id: "1", name: "自定义名称", content: original, button: { enabled: true } },
    { type: "script", id: "2", name: "小剧场", content: original },
  ] }], preset: [], character: [] };
  const ctx = vm.createContext({
    console: { info() {}, warn() {} }, crypto: webcrypto, TextEncoder, AbortController, btoa, clearTimeout, setTimeout,
    STAGE_RELEASE: current, SCRIPT_VERSION: current.version, SCRIPT_BUILD_ID: manifest.build, STAGE_SCRIPT_IMPORT: loader,
    data: { settings: { lastStageNotice: current.noticeId } }, _msShuttingDown: false, panelVisible: true, PANEL_ID: "panel",
    $: () => [{classList: {contains: () => false}}], getTopStageDialog: () => null,
    getScriptId: () => "1", getScriptTrees: ({ type }) => structuredClone(trees[type]),
    updateScriptTreesWith(fn, {type}) { return trees[type] = fn(structuredClone(trees[type])); },
    showModal: async opts => { dialogs.push(opts); return ctx.accept; }, toast() {}, saveData() {},
    renderMd: String, esc: String, flushSave: async () => true, hasPendingStageStorage: () => false,
    stageStorageHost: () => ({ location: { reload() { ctx.reloaded = true; } } }),
    remote: { info: manifest, source: bundle },
  });
  const host = { SillyTavern: { getContext: () => api }, fetch: async (url, opts) => {
    visits.push(url);
    if (url.startsWith("https:")) {
      assert.equal(opts.credentials, "omit");
      if (ctx.offline || (ctx.blockPages && url.includes("github.io"))) throw Error("offline");
      return new Response(url.includes(".json?") ? JSON.stringify(ctx.remote.info) : ctx.remote.source);
    }
    if (opts.method === "POST") {
      const { name, data } = JSON.parse(opts.body);
      files.set("/user/files/" + name, ctx.badWrite ? "bad" : Buffer.from(data, "base64").toString());
      return new Response("{}");
    }
    return files.has(url) ? new Response(files.get(url)) : new Response(null, {status: 404});
  }};
  ctx.window = {parent: host};
  const main = loader.split("\nstartMiniStage().catch")[0].replace("await import(url)", "globalThis.started = await url.text()");
  Object.assign(ctx, { Blob, URL: {createObjectURL: value => value, revokeObjectURL() {}} });
  vm.runInContext([main, compare, read("14-stage-updates.js")].join("\n"), ctx);
  const packages = ctx.miniStagePackages();
  return { ctx, packages, files, dialogs, visits, trees, api };
}

test("安装走备用线路，断网后从酒馆启动，HTTP 环境也能校验", async () => {
  const {ctx, visits, packages} = fixture();
  ctx.crypto = undefined;
  ctx.blockPages = true;
  await ctx.startMiniStage();
  assert.equal(ctx.started, bundle);
  assert.equal(packages.state().current.build, manifest.build);
  assert.match(visits[0], /github\.io/);
  assert.match(visits[1], /jsdelivr/);
  visits.length = 0;
  ctx.offline = true;
  ctx.started = null;
  await ctx.startMiniStage();
  assert.equal(ctx.started, bundle);
  assert.equal(visits.length, 1);
  assert.match(visits[0], /^\/user\/files\//);
});

test("只迁移同 ID 的原版脚本，保留同名脚本、按钮和原文备份", async () => {
  const {ctx, trees, files} = fixture();
  const expected = structuredClone(trees);
  expected.global[0].scripts[0].content = loader;
  ctx.accept = true;
  await ctx.offerStageMigration();
  assert.deepEqual(trees, expected);
  assert.equal(ctx.findStageImport(), null);
  const backup = [...files].find(([path]) => path.includes("-import-"));
  assert.equal(JSON.parse(backup[1]).content, original);
});

test("缺失接口、重复 ID、自定义代码和下载中途改动均不会替换", async () => {
  const {ctx,trees} = fixture();
  const item = trees.global[0].scripts[0];
  item.content = "import('https://sanjs333.github.io/stage/stage.js?t=' + Date.now());";
  const target = ctx.findStageImport();
  assert.equal(target.id, "1");
  trees.preset.push({...item});
  assert.equal(ctx.findStageImport(), null);
  trees.preset.length = 0;
  const migrating = ctx.migrateStageImport(target);
  item.content += "\n// 我自己的代码";
  assert.equal(ctx.findStageImport(), null);
  await assert.rejects(migrating, /脚本已变化/);
  assert.match(item.content, /自己的代码/);
  item.content = original;
  ctx.getScriptId = undefined;
  assert.equal(ctx.findStageImport(), null);
});

test("拒绝升级后不再自动询问，网络或写入失败保留旧入口", async () => {
  const {ctx,dialogs,trees,visits} = fixture();
  ctx.accept = false;
  await ctx.checkAndShowChangelog();
  await ctx.checkAndShowChangelog();
  assert.equal(dialogs.length, 1);
  assert.equal(visits.length, 0);
  ctx.offline = true;
  await assert.rejects(ctx.migrateStageImport(ctx.findStageImport()));
  ctx.offline = false;
  ctx.badWrite = true;
  await assert.rejects(ctx.migrateStageImport(ctx.findStageImport()));
  assert.equal(trees.global[0].scripts[0].content, original);
});

test("同版本新构建静默下载，拒绝旧清单及与清单不符的下载，本地损坏退回旧版", async () => {
  const {ctx,packages,files,dialogs} = fixture();
  await ctx.startMiniStage();
  ctx.remote = release(1);
  await ctx.checkStageUpdate();
  await ctx.checkAndShowChangelog();
  const next = packages.state().current;
  assert.equal(next.build, ctx.remote.info.build);
  assert.equal(dialogs.length, 0);
  ctx.remote = release(-1);
  await ctx.checkStageUpdate();
  assert.deepEqual(packages.state().current, next);
  ctx.remote = {info: release(2).info, source: bundle};
  await assert.rejects(ctx.checkStageUpdate());
  assert.deepEqual(packages.state().current, next);
  files.set("/user/files/mini-stage-app-" + next.slot + ".json", JSON.stringify({source: bundle}));
  ctx.offline = true;
  await ctx.startMiniStage();
  assert.equal(ctx.started, bundle);
});

test("手动检查更新下载成功后自动刷新，存档失败时停留当前页", async () => {
  const first = fixture();
  await first.ctx.startMiniStage();
  first.ctx.remote = release(1, "手动更新日志");
  const status = [];
  await first.ctx.checkStageUpdateManually(message => status.push(message));
  assert.equal(first.ctx.reloaded, true);
  assert.deepEqual(status, ["新版已下载，更新中…"]);
  assert.equal(first.dialogs.length, 0);

  const second = fixture();
  await second.ctx.startMiniStage();
  second.ctx.remote = release(1, "手动更新日志");
  second.ctx.flushSave = async () => false;
  const failedStatus = [];
  await second.ctx.checkStageUpdateManually(message => failedStatus.push(message));
  assert.ok(!second.ctx.reloaded);
  assert.deepEqual(failedStatus, ["新版已下载，更新中…", "新版已下载，保存后请刷新网页"]);
});

test("有通知才提示刷新，取消不重复提醒，实际切换后通知只展示一次", async () => {
  const {ctx,dialogs,visits} = fixture();
  await ctx.startMiniStage();
  ctx.remote = release(1, "新版内容");
  await ctx.checkStageUpdate();
  ctx.accept = false;
  await ctx.checkAndShowChangelog();
  await ctx.checkAndShowChangelog();
  assert.equal(dialogs.length, 1);
  assert.match(dialogs[0].title, /已下载/);
  const before = visits.length;
  await ctx.showStageChangelog();
  assert.equal(visits.length, before);
  assert.ok(!dialogs.some(d => d.body.includes("新版内容")));
  ctx.accept = true;
  ctx.flushSave = async () => false;
  await ctx.askStageRefresh(ctx.remote.info);
  assert.ok(!ctx.reloaded);
  ctx.flushSave = async () => true;
  await ctx.askStageRefresh(ctx.remote.info);
  assert.equal(ctx.reloaded, true);
  ctx.offline = true;
  await ctx.startMiniStage();
  assert.equal(ctx.started, ctx.remote.source);
  ctx.STAGE_RELEASE = ctx.remote.info;
  ctx.SCRIPT_BUILD_ID = ctx.remote.info.build;
  visits.length = 0;
  await ctx.checkAndShowChangelog();
  await ctx.checkAndShowChangelog();
  assert.equal(dialogs.filter(d => d.body.includes("新版内容")).length, 1);
  const notice = dialogs.at(-1);
  await ctx.showStageChangelog();
  assert.match(dialogs.at(-1).title, /更新日志/);
  assert.equal(dialogs.at(-1).body, notice.body);
  assert.equal(visits.length, 0);
});

test("旧版关闭过自动更新也会后台下载同版本小修，有新日志时等保存完成再提示刷新", async () => {
  const {ctx, api, packages, dialogs} = fixture();
  await ctx.startMiniStage();
  ctx.remote = release(1);
  ctx.panelVisible = false;
  const timers = [];
  ctx.setTimeout = (fn, ms) => { timers.push({fn, ms}); };
  api.POPUP_TYPE = {CONFIRM: 2, TEXT: 1};
  api.POPUP_RESULT = {AFFIRMATIVE: 1, NEGATIVE: 0};
  api.callGenericPopup = (html, type, _, opts) => { dialogs.push({html, type, opts}); return 0; };
  ctx.data.settings.stageAutoUpdate = false;
  ctx.startStageUpdates();
  await timers.find(t => t.ms === 5000).fn();
  assert.equal(packages.state().current.build, ctx.remote.info.build);
  assert.equal(dialogs.length, 0);
  assert.ok(!ctx.reloaded);
  ctx.remote = release(2, "有新功能");
  let waiting;
  const pendingSave = new Promise(resolve => { waiting = resolve; });
  api.saveSettingsDebounced = waiting;
  const updating = timers.find(t => t.ms === 21600000).fn();
  await pendingSave;
  assert.equal(dialogs.length, 0);
  api.eventSource.emit("saved");
  await updating;
  assert.equal(dialogs.length, 1);
  assert.equal(dialogs[0].opts.cancelButton, "取消");
  assert.equal(dialogs[0].opts.okButton, "刷新");
  assert.ok(!ctx.reloaded);
});
