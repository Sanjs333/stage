import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../..", import.meta.url));
const partsDir = fileURLToPath(new URL(".", import.meta.url));
const outFile = join(root, "stage.js");

const files = readdirSync(partsDir)
  .filter((name) => /^\d{2}-.+\.js$/.test(name))
  .sort((a, b) => a.localeCompare(b));

if (files.length === 0) {
  throw new Error("No source parts found in src/parts.");
}

const banner =
  "// Auto-generated from src/parts by src/parts/build-stage.mjs.\n" +
  "// Edit src/parts/*.js, then run: node src/parts/build-stage.mjs\n\n";

const preamble = banner + '(function () {\n  "use strict";\n';
const manifest = join(partsDir, "stage-release.json");
const previous = existsSync(manifest) ? JSON.parse(readFileSync(manifest, "utf8")) : null;
const read = file => readFileSync(join(partsDir, file), "utf8").replace(/^\uFEFF/, "").replace(/\r\n/g, "\n").trimEnd();
const loader = read("stage-loader.js");
const loaderEnd = loader.indexOf("\nasync function startMiniStage()");
if (loaderEnd < 0 || /<\/script/i.test(loader)) throw Error("Invalid Tavern Helper loader");
execFileSync(process.execPath, ["--check", join(partsDir, "stage-loader.js")], { stdio: "inherit" });
const notice = read("release-note.md").trim();
const sha = text => createHash("sha256").update(text).digest("hex");
const version = read(files[0]).match(/^const SCRIPT_VERSION = "([\d.]+)";/m)[1];
const body =
  `const STAGE_SCRIPT_IMPORT = ${JSON.stringify(loader)};\n` +
  loader.slice(0, loaderEnd) + "\n" +
  files.map(read).join("\n\n") +
  "\n})();\n";

// Rebuilding unchanged inputs keeps the same release number and fingerprint.
const input = sha(preamble + body + JSON.stringify(notice));
const serial = previous?.input === input ? previous.serial : Math.max(Date.now(), (previous?.serial || 0) + 1);
// v3.9.3 首次发布时把标题也计入了已读标识。仅为这份正文沿用旧标识。
const originalNoticeId = sha("**小剧场 v3.9.3 更新日志**\n\n" + notice);
const noticeId = originalNoticeId === "5e89c51f1d2b6fc3cbddc1883d4bca7ed5add9a88f99c6a959aca9c513a078f0"
  ? originalNoticeId
  : notice ? sha(notice) : "";
const release = { serial, version, notice, noticeId };
const payload = "\nconst STAGE_RELEASE = " + JSON.stringify(release) + ";\n" + body;
const buildId = sha(preamble + payload);
const content = preamble + `const SCRIPT_BUILD_ID = "${buildId}";\n` + payload;
writeFileSync(outFile, content, "utf8");
execFileSync(process.execPath, ["--check", outFile], { stdio: "inherit" });
writeFileSync(manifest, JSON.stringify({ serial, version, build: buildId, input }, null, 2) + "\n");

console.log(`Built stage.js from ${files.length} parts.`);
