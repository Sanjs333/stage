// The raw third-party JSON stays local. Paths are arrays of exact own-property names,
// never expressions, dot-split strings, or paths across a prototype.
const batchStageJsonBlockedKeys = new Set(["__proto__", "prototype", "constructor"]);
const batchStageJsonLabels = {
  title: "标题", content: "正文", category: "分类", tags: "标签",
};
const batchStageJsonAliases = {
  title: ["title", "name", "label", "标题", "名称", "剧场名称"],
  content: ["content", "body", "text", "prompt", "markdown", "script", "正文", "内容", "剧场内容"],
  category: ["category", "folder", "group", "分类", "文件夹", "分组"],
  tags: ["tags", "tag", "labels", "标签"],
};

function batchStageJsonIsRecord(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function batchStageJsonOwn(value, key) {
  if (value === null || typeof value !== "object" || typeof key !== "string" || batchStageJsonBlockedKeys.has(key)) return undefined;
  const property = Object.getOwnPropertyDescriptor(value, key);
  return property && Object.hasOwn(property, "value") ? property.value : undefined;
}

function batchStageJsonAt(root, path) {
  return path.reduce(batchStageJsonOwn, root);
}

function batchStageJsonParse(text) {
  try {
    const data = JSON.parse(text.replace(/^\uFEFF/, ""));
    return { kind: batchStageJsonOwn(data, "_miniStage") === true ? "backup" : "json", data };
  } catch {
    return { kind: "invalid" };
  }
}

function batchStageJsonNormalize(key) {
  return key.toLowerCase().replace(/[\s_-]+/g, "");
}

// Include mixed containers: a primitive, missing value or malformed record must
// remain visible in the selected collection. Ranking only picks a starting point.
function batchStageJsonCandidates(root) {
  const candidates = [];
  const queue = [{ value: root, path: [] }];
  const seen = new Set();
  const maxObjects = 256;
  let limited = false;
  for (let i = 0; i < queue.length; i++) {
    const { value, path } = queue[i];
    if (seen.has(value) || (!Array.isArray(value) && !batchStageJsonIsRecord(value))) continue;
    seen.add(value);
    const isArray = Array.isArray(value);
    const keys = Object.keys(value);
    let inspected = 0;
    let score = isArray ? 2 : 0;
    for (const key of keys) {
      const record = batchStageJsonOwn(value, key);
      if (batchStageJsonIsRecord(record)) {
        inspected++;
        const textKeys = Object.keys(record).filter((field) => typeof batchStageJsonOwn(record, field) === "string").map(batchStageJsonNormalize);
        const title = textKeys.some((field) => batchStageJsonAliases.title.includes(field));
        const content = textKeys.some((field) => batchStageJsonAliases.content.includes(field));
        score = Math.max(score, (isArray ? 2 : 0) + 4 + (textKeys.length ? 4 : 0) + (title ? 4 : 0) + (content ? 8 : 0));
        if ((title && content) || inspected === 12) break;
      }
    }
    if ((isArray && value.length) || inspected) {
      candidates.push({ path, kind: isArray ? "array" : "dictionary", count: isArray ? value.length : keys.length, score });
    }
    if (isArray) continue;
    for (const key of keys) {
      const child = batchStageJsonOwn(value, key);
      if (!Array.isArray(child) && !batchStageJsonIsRecord(child)) continue;
      if (queue.length >= maxObjects || path.length >= 12) {
        limited = true;
        break;
      }
      queue.push({ value: child, path: [...path, key] });
    }
  }
  candidates.sort((a, b) => b.score - a.score || a.path.length - b.path.length);
  return { candidates, limited };
}

function batchStageJsonEntries(root, candidate) {
  const value = batchStageJsonAt(root, candidate.path);
  if (candidate.kind === "array" && Array.isArray(value)) {
    return Array.from({ length: value.length }, (_, index) => ({
      label: `第 ${index + 1} 条`, value: batchStageJsonOwn(value, String(index)),
    }));
  }
  if (candidate.kind === "dictionary" && batchStageJsonIsRecord(value)) {
    return Object.keys(value).map((key) => ({
      label: `键 ${JSON.stringify(key)}`, value: batchStageJsonOwn(value, key), blocked: batchStageJsonBlockedKeys.has(key),
    }));
  }
  return [];
}

function batchStageJsonFields(entries) {
  const fields = new Map();
  let limited = false;
  for (const { value } of entries) {
    if (!batchStageJsonIsRecord(value)) continue;
    for (const key of Object.keys(value)) {
      if (batchStageJsonBlockedKeys.has(key)) continue;
      if (!fields.has(key)) {
        if (fields.size >= 256) {
          limited = true;
          continue;
        }
        fields.set(key, { key, hasText: false, hasTags: false });
      }
      const field = fields.get(key);
      const raw = batchStageJsonOwn(value, key);
      if (typeof raw === "string" && raw.trim()) field.hasText = true;
      if (Array.isArray(raw)) field.hasTags = true;
    }
  }
  return { fields: [...fields.values()], limited };
}

function batchStageJsonGuess(fields) {
  const mapping = {};
  const used = new Set();
  for (const [target, aliases] of Object.entries(batchStageJsonAliases)) {
    for (const alias of aliases) {
      const field = fields.find(({ key, hasText, hasTags }) => !used.has(key) &&
        (hasText || (target === "tags" && hasTags)) && batchStageJsonNormalize(key) === alias);
      if (!field) continue;
      mapping[target] = field.key;
      used.add(field.key);
      break;
    }
  }
  return mapping;
}

function batchStageJsonType(value) {
  if (value === null) return "空值";
  if (Array.isArray(value)) return "数组";
  if (typeof value === "object") return "对象";
  if (typeof value === "string") return "文本";
  if (typeof value === "number") return "数字";
  if (typeof value === "boolean") return "布尔值";
  return "缺失";
}

function batchStageJsonRaw(value) {
  try {
    return JSON.stringify(value) ?? "";
  } catch {
    return ""; // e.g. extremely deep JSON: retain the row and point to its source.
  }
}

function batchStageJsonMapRow(entry, mapping) {
  const row = { title: "", content: "" };
  const problems = [];
  let titleProblems = 0;
  const value = entry.value;
  function preserveRaw() {
    row.content = typeof value === "string" ? value : batchStageJsonRaw(value);
    problems.push(row.content ? "正文暂保留该条原值" : "请在原文件中核对该条记录");
  }
  if (entry.blocked) {
    problems.push("此键名保留，未读取记录");
  } else if (!batchStageJsonIsRecord(value)) {
    problems.push(`记录不是对象（${batchStageJsonType(value)}）`);
    preserveRaw();
  } else {
    for (const [target, label] of Object.entries(batchStageJsonLabels)) {
      const flag = (problem) => {
        problems.push(problem);
        if (target === "title") titleProblems++;
      };
      const key = batchStageJsonOwn(mapping, target);
      const required = target === "title" || target === "content";
      if (typeof key !== "string") {
        if (required) flag(`${label}未映射`);
        if (target === "content") preserveRaw();
        continue;
      }
      const raw = batchStageJsonOwn(value, key);
      if (!required && raw == null) continue;
      const field = `${label}字段 ${JSON.stringify(key)}`;
      if (target === "tags" && (typeof raw === "string" || Array.isArray(raw))) {
        const tags = typeof raw === "string" ? raw.split(/[,，、;；\r\n]+/) : raw;
        let invalid = 0;
        const names = new Set();
        for (let i = 0; i < tags.length; i++) {
          const tag = batchStageJsonOwn(tags, String(i));
          if (typeof tag !== "string") invalid++;
          else if (tag.trim()) names.add(tag.trim());
        }
        if (names.size) row.tags = [...names];
        if (invalid) flag(`${field}有 ${invalid} 个非文本标签`);
      } else if (typeof raw === "string") {
        if (required || raw.trim()) row[target] = target === "title" || target === "category" ? raw.trim() : raw;
        if (required && !raw.trim()) flag(`${field}为空`);
      } else {
        flag(raw === undefined ? `缺少${field}` : `${field}应为${target === "tags" ? "文本或文本数组" : "文本"}（实际为${batchStageJsonType(raw)}）`);
        if (target === "content") preserveRaw();
      }
    }
  }
  if (problems.length) row.review = `${entry.label}：${problems.join("；")}`;
  if (titleProblems > 0 && problems.length === titleProblems && row.content.trim()) row.needsTitle = true;
  return row;
}

function batchStageJsonMapRows(entries, mapping) {
  return entries.map((entry) => batchStageJsonMapRow(entry, mapping));
}

function batchStageJsonPathLabel(path) {
  return "$" + path.map((key) => `[${JSON.stringify(key)}]`).join("");
}

// UI-only clipping: the rows sent to the review list keep their complete text.
function batchStageJsonClip(text, limit = 2400) {
  return text.length > limit ? text.slice(0, limit) + "…（预览截断）" : text;
}

function batchStageJsonDocument(v, source) {
  const cache = v.jsonDocuments ??= new WeakMap();
  if (!cache.has(source)) {
    const parsed = batchStageJsonParse(source.text);
    cache.set(source, {parsed, discovery: parsed.kind === "json" ? batchStageJsonCandidates(parsed.data) : null});
  }
  return cache.get(source);
}

function batchStageJsonReuse(v, source, candidate, mapping) {
  const {parsed, discovery} = batchStageJsonDocument(v, source);
  const match = discovery?.candidates.find(({path, kind}) => kind === candidate.kind && path.length === candidate.path.length &&
    path.every((key, i) => key === candidate.path[i]));
  if (!match) return null;
  const entries = batchStageJsonEntries(parsed.data, match);
  // Every selected field must exist with a usable value somewhere in the peer
  // file. Individual incomplete records are still added for manual review.
  const unresolved = new Map(Object.entries(mapping));
  for (const {value} of entries) {
    if (!batchStageJsonIsRecord(value)) continue;
    for (const [target, key] of unresolved) {
      const raw = batchStageJsonOwn(value, key);
      if ((typeof raw === "string" && raw.trim()) || (target === "tags" && Array.isArray(raw))) unresolved.delete(target);
    }
    if (!unresolved.size) return entries;
  }
  return null;
}

function batchStageJsonNext(v) {
  return v.session.pendingJson.find((source) => batchStageJsonDocument(v, source).discovery?.candidates.length);
}

function renderBatchStageJsonMap(v) {
  const { session } = v;
  const source = session.pendingJson.includes(v.source) ? v.source : (batchStageJsonNext(v) || session.pendingJson[0]);
  if (!source) return navigateBack();
  v.source = source;
  const $p = setupPage("JSON 字段映射");
  const $body = $p.find("#ms-body");
  const $footer = $p.find("#ms-footer");
  $p.find("#ms-go-back").attr({title: "返回导入预览", "aria-label": "返回导入预览"});
  const {parsed, discovery} = batchStageJsonDocument(v, source);
  const queued = [...session.pendingJson];
  const heading = (queued.length > 1 ? `<div class="ms-field"><label for="ms-batch-json-source">待映射文件</label>
    <select id="ms-batch-json-source">${queued.map((item, i) => `<option value="${i}"${item === source ? " selected" : ""}>${esc(item.name)}</option>`).join("")}</select></div>` :
    `<div class="ms-import-opt-title">${esc(source.name)}</div>`) + (v.jsonMapped ? `<div class="ms-set-desc" role="status">${esc(v.jsonMapped)}</div>` : "");
  const back = '<button type="button" class="ms-tbtn" id="ms-batch-json-back">返回导入预览</button>';
  function bindBase() {
    bindAllEvents();
    $footer.on("click.ms", "#ms-batch-json-back", navigateBack);
    $body.on("change.ms", "#ms-batch-json-source", function () {
      const next = queued[Number(this.value)];
      if (!next || next === source || !session.pendingJson.includes(next)) return;
      v.source = next;
      renderBatchStageJsonMap(v);
      $body.scrollTop(0).find("#ms-batch-json-source")[0]?.focus({preventScroll: true});
    });
  }
  if (!discovery?.candidates.length) {
    const message = parsed.kind === "backup"
      ? "这是小剧场原生备份，请从「导入 → 导入备份」导入，以保留原有的分组、标签等信息。此文件没有被修改。"
      : parsed.kind === "invalid"
        ? "无法解析 JSON，请检查文件是否完整、格式是否有效。"
        : "没有找到可映射的记录列表。支持对象数组或以 ID 为键的记录对象。";
    $body.html(`<div class="ms-bi-form ms-bi-json-map"><div class="ms-form">${heading}<div class="ms-imp-preview-list">${message}</div></div></div>`);
    $footer.html(`<div class="ms-form-btns ms-bi-footer-actions">${back}</div>`).show();
    bindBase();
    return;
  }

  const candidateOptions = discovery.candidates.map((candidate, i) =>
    `<option value="${i}">${esc(batchStageJsonClip(batchStageJsonPathLabel(candidate.path), 140))} · ${candidate.kind === "array" ? "数组" : "对象"} · ${candidate.count} 条</option>`).join("");
  $body.html(`<div class="ms-bi-form ms-bi-json-map"><div class="ms-form">${heading}
    <div class="ms-set-desc">同一记录位置、字段匹配的文件可以共用映射。应用后先加入预览，不会请求 AI。</div>
    <div class="ms-field"><label for="ms-batch-json-list">记录位置</label><select id="ms-batch-json-list">${candidateOptions}</select>
      ${discovery.limited ? '<div class="ms-set-desc">只列出部分记录位置；如果找不到所需位置，可把记录列表另存为独立 JSON 文件。</div>' : ""}</div>
    <div id="ms-batch-json-fields" class="ms-form-row"></div>
    <div id="ms-batch-json-scope"></div>
    <div class="ms-field"><label for="ms-batch-json-sample">映射样例</label><select id="ms-batch-json-sample"></select></div>
    <div id="ms-batch-json-preview" aria-live="polite"></div>
  </div></div>`);
  $footer.html(`<div class="ms-form-btns ms-bi-footer-actions">${back}<button type="button" class="ms-tbtn primary" id="ms-batch-json-apply">应用映射</button></div>`).show();
  bindBase();

  let candidate;
  let entries = [];
  let fields = [];
  let mapping = {};
  let matched = [];
  function refreshScope() {
    const $scope = $body.find("#ms-batch-json-scope");
    const currentOnly = $body.find("#ms-batch-json-range").val() === "current";
    matched = candidate && typeof mapping.content === "string" && mapping.content !== mapping.title
      ? queued.flatMap((item) => {
        const rows = item === source ? entries : batchStageJsonReuse(v, item, candidate, mapping);
        return rows?.length ? [{source: item, entries: rows}] : [];
      }) : [];
    $scope.html(matched.length > 1 ? `<div class="ms-field"><label for="ms-batch-json-range">应用范围</label>
      <select id="ms-batch-json-range"><option value="matched">当前及匹配的文件（${matched.length} 份）</option>
      <option value="current"${currentOnly ? " selected" : ""}>仅当前文件</option></select></div>
      <details class="ms-details"><summary class="ms-summary">查看匹配的文件</summary>
        <ul class="ms-imp-preview-list">${matched.map(({source: item, entries: rows}) => `<li>${esc(item.name)} · ${rows.length} 条</li>`).join("")}</ul></details>` : "");
  }
  function refreshSample() {
    const entry = entries[Number($body.find("#ms-batch-json-sample").val())];
    const canApply = !!entries.length && typeof mapping.content === "string" && mapping.content !== mapping.title;
    $footer.find("#ms-batch-json-apply").prop("disabled", !canApply);
    if (!entry) return;
    const row = batchStageJsonMapRow(entry, mapping);
    const raw = batchStageJsonRaw(entry.value);
    const sampleHint = !fields.length ? "这里没有可供选择的字段，请选择其他记录位置。"
      : typeof mapping.content !== "string" ? "请选择正文对应的字段。"
      : mapping.content === mapping.title ? "标题和正文不能使用同一个字段。" : "";
    const metadata = [row.category && ["分类", row.category], row.tags?.length && ["标签", row.tags.join("、")]].filter(Boolean);
    $body.find("#ms-batch-json-preview").html(`
      ${sampleHint ? `<div class="ms-set-desc">${sampleHint}</div>` : ""}
      <div>
        <div class="ms-imp-preview-title">${esc(batchStageJsonClip(row.title, 160)) || "未命名"}</div>
        ${metadata.map(([label, text]) => `<div class="ms-imp-preview-list">${label}：${esc(batchStageJsonClip(text, 240))}</div>`).join("")}
        ${row.review ? `<div class="ms-set-desc">待确认：${esc(batchStageJsonClip(row.review, 480))}</div>` : ""}
        <div class="ms-preview-content ms-bi-source-excerpt"><pre class="ms-codeblock"><code>${esc(batchStageJsonClip(row.content)) || "（无正文）"}</code></pre></div>
        ${raw ? `<details class="ms-details"><summary class="ms-summary">查看原始记录</summary><div class="ms-preview-content ms-bi-source-excerpt"><pre class="ms-codeblock"><code>${esc(batchStageJsonClip(raw))}</code></pre></div></details>` : ""}
      </div>
      <div class="ms-set-desc">样例最多显示前 6 条。映射会应用到所选位置的全部 ${entries.length} 条，异常记录会标为待确认。</div>`);
  }
  function selectCandidate(index) {
    candidate = discovery.candidates[index];
    if (!candidate) return;
    entries = batchStageJsonEntries(parsed.data, candidate);
    const result = batchStageJsonFields(entries);
    fields = result.fields;
    mapping = batchStageJsonGuess(fields);
    const fieldLabels = fields.map(({ key }) => esc(batchStageJsonClip(JSON.stringify(key), 100)));
    $body.find("#ms-batch-json-fields").html(Object.entries(batchStageJsonLabels).map(([key, label]) => `
      <div class="ms-field" style="flex:1 1 120px;min-width:0"><label for="ms-batch-json-${key}">${label}${key === "content" ? "（必选）" : ""}</label>
        <select id="ms-batch-json-${key}" data-json-field="${key}">
          <option value="">${key === "content" ? "请选择正文字段" : key === "title" ? "不映射（待补标题）" : "不映射"}</option>
          ${fields.map((field, i) => `<option value="${i}"${field.key === mapping[key] ? " selected" : ""}>${fieldLabels[i]}</option>`).join("")}
        </select></div>`).join("") + (result.limited ? '<div class="ms-set-desc">字段较多，仅显示前 256 个。已选映射仍适用于全部记录。</div>' : ""));
    $body.find("#ms-batch-json-sample").html(entries.slice(0, 6).map((entry, i) =>
      `<option value="${i}">${esc(batchStageJsonClip(entry.label, 140))}</option>`).join(""));
    refreshScope();
    refreshSample();
  }

  $body.on("change.ms", "#ms-batch-json-list", function () { selectCandidate(Number(this.value)); })
    .on("change.ms", "#ms-batch-json-sample", refreshSample)
    .on("change.ms", "[data-json-field]", function () {
      const key = this.dataset.jsonField;
      if (!Object.hasOwn(batchStageJsonLabels, key)) return;
      if (this.value === "" || !fields[Number(this.value)]) delete mapping[key];
      else mapping[key] = fields[Number(this.value)].key;
      refreshScope();
      refreshSample();
    });
  $footer.on("click.ms", "#ms-batch-json-apply", () => {
    if (!entries.length || typeof mapping.content !== "string" || mapping.content === mapping.title) return;
    if (v.source !== source || !session.pendingJson.includes(source) || session.busy || session.pendingCommit) return;
    const targets = $body.find("#ms-batch-json-range").val() === "current" ? [{source, entries}] : matched;
    const applied = new Set();
    let count = 0;
    for (const {source: item, entries: rows} of targets) {
      if (!session.pendingJson.includes(item)) continue;
      batchStageAddRows(session, batchStageJsonMapRows(rows, mapping), item.name, {locallyParsed: true, mappedJson: true});
      applied.add(item);
      count += rows.length;
    }
    if (!applied.size) return;
    session.pendingJson = session.pendingJson.filter((item) => !applied.has(item));
    v.jsonMapped = `已映射 ${applied.size} 份 JSON（${count} 条）`;
    const next = batchStageJsonNext(v);
    if (next) {
      v.source = next;
      renderBatchStageJsonMap(v);
      $body.scrollTop(0).find("#ms-batch-json-source, #ms-batch-json-list")[0]?.focus({preventScroll: true});
    } else {
      const pending = session.pendingJson.length;
      session.aiFailureResponse = null;
      session.progress = `${v.jsonMapped}。${pending ? `另有 ${pending} 份 JSON 未能映射，仍留在预览中。` : "可和其他文件一起整理。"}`;
      navigateBack();
      if (!pending) v.resumeAi?.();
    }
  });
  selectCandidate(0);
}
