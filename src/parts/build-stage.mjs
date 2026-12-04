import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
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
const body =
  files
    .map((file) =>
      readFileSync(join(partsDir, file), "utf8").replace(/^\uFEFF/, "").replace(/\r\n/g, "\n").trimEnd(),
    )
    .join("\n\n") +
  "\n})();\n";

// Hash the exact release payload before adding the fingerprint, not the build time or Git state.
const buildId = createHash("sha256").update(preamble + "\n" + body).digest("hex");
const content = preamble + `const SCRIPT_BUILD_ID = "${buildId}";\n\n` + body;
writeFileSync(outFile, content, "utf8");
execFileSync(process.execPath, ["--check", outFile], { stdio: "inherit" });

console.log(`Built stage.js from ${files.length} parts.`);
