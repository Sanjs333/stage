  function batchStageLegacyTitle(line) {
    const match = /^ {0,3}【小剧场[ \t]*ver[.．][ \t]*(.+?)】((?:[ \t]*(?:（[^）\r\n]+）|\([^\r\n)]+\)))*)[ \t]*(?:\\)?[ \t]*$/i.exec(line);
    return match ? (match[1] + match[2]).trim() : "";
  }

  function batchStageCleanTitle(value) {
    const title = String(value ?? "").trim();
    const name = batchStageLegacyTitle(title) || title;
    const withoutBreak = name.replace(/([】」])[ \t]*\\$/, "$1");
    const plain = unwrapStageName(withoutBreak);
    return plain !== withoutBreak ? plain : name;
  }

  /**
   * Local, line-based import detection: marked > metadata > legacy title > separated > free.
   * startLine/endLine are 1-based, inclusive source lines, including syntax
   * consumed by the row (an accepted --- belongs to the preceding row).
   * Line endings become LF, an initial BOM is ignored, and content keeps its
   * whitespace and Markdown. Joining source lines does not add a final LF.
   * Explicit markers can retain review-only fragments. Implicit formats must
   * validate the whole source; otherwise leave it untouched for manual/AI import.
   */
  function parseBatchStageText(text) {
    const free = { format: "free", rows: [] };
    if (typeof text !== "string" || !text.trim()) return free;
    const lines = text.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n").split("\n");
    if (lines[lines.length - 1] === "") lines.pop();
    const fenceLines = batchStageFenceLines(lines);
    const markers = [];
    const headers = [];
    const rules = [];
    for (let i = 0; i < lines.length; i++) {
      if (fenceLines[i]) continue;
      const open = /^ {0,3}【剧场】(.*)$/s.exec(lines[i]);
      if (open) markers.push({ index: i, title: open[1].trim() });
      else if (/^ {0,3}【\/剧场】[ \t]*$/.test(lines[i])) markers.push({ index: i });
      if (/^ {0,3}###[ \t]+\S/.test(lines[i])) {
        const header = batchStageMetadataHeader(lines, i);
        if (header) headers.push(header);
      }
      if (/^ {0,3}---[ \t]*$/.test(lines[i])) rules.push(i);
    }

    if (markers.length) return { format: "marked", rows: batchStageMarkedRows(lines, markers) };
    const first = lines.findIndex((line) => line.trim());
    if (headers.length) {
      // Do not reinterpret an incomplete metadata source as the separator format.
      if (headers[0].index !== first) return free;
      const rows = batchStageMetadataRows(lines, headers);
      return rows.length ? { format: "metadata", rows } : free;
    }
    const legacyTitle = first >= 0 && !fenceLines[first] ? batchStageLegacyTitle(lines[first]) : "";
    if (legacyTitle) {
      // A standalone banner identifies one stage, not an arbitrary multi-stage delimiter.
      if (lines.some((line, i) => i > first && !fenceLines[i] && batchStageLegacyTitle(line))) return free;
      const row = batchStageRow(lines, first, lines.length, legacyTitle, first + 1);
      if (!row.content.trim()) row.review = "missing-content";
      return { format: "legacy-title", rows: [row] };
    }
    const rows = batchStageSeparatedRows(lines, fenceLines, rules);
    return rows.length ? { format: "separated", rows } : free;
  }

  // Protect top-level fences and fences opened directly after a list marker.
  // Four-space/tab-indented code cannot match the import syntax itself.
  function batchStageFenceLines(lines) {
    const kinds = new Uint8Array(lines.length); // 0: ordinary, 1: fence, 2: fenced content
    const fence = /^ {0,3}(`{3,}|~{3,})(.*)$/s;
    let delimiter = "";
    let indent = "";
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      if (indent && line.trim() && !line.startsWith(indent)) {
        // Outdenting ends a fence in a list item, even without a closer.
        delimiter = "";
        indent = "";
      }
      let match = fence.exec(line.slice(indent.length));
      if (delimiter) {
        if (match && match[1][0] === delimiter[0] && match[1].length >= delimiter.length && /^[ \t]*$/.test(match[2])) {
          kinds[i] = 1;
          delimiter = "";
          indent = "";
        } else {
          kinds[i] = 2;
        }
        continue;
      }
      const list = match ? null : /^( {0,3}(?:[-+*]|\d{1,9}[.)]) {1,4})(?=`{3}|~{3})/.exec(line);
      if (list) match = fence.exec(line.slice(list[1].length));
      if (match && (match[1][0] === "~" || !match[2].includes("`"))) {
        kinds[i] = 1;
        delimiter = match[1];
        if (list) indent = " ".repeat(list[1].length);
      }
    }
    return kinds;
  }

  function batchStageRow(lines, start, end, title, bodyStart = start, bodyEnd = end) {
    return { title: batchStageCleanTitle(title), content: lines.slice(bodyStart, bodyEnd).join("\n"), startLine: start + 1, endLine: end, bodyStartLine: bodyStart + 1, bodyEndLine: bodyEnd };
  }

  function batchStagePushReview(rows, lines, start, end, review) {
    if (start >= end) return;
    const row = batchStageRow(lines, start, end, "");
    if (row.content.trim()) rows.push({ ...row, review });
  }

  function batchStageMarkedRows(lines, markers) {
    const rows = [];
    let start = 0;
    let open = null;
    for (const marker of markers) {
      const i = marker.index;
      if (marker.title !== undefined) {
        batchStagePushReview(rows, lines, start, i, open ? "unclosed-marker" : "unparsed-fragment");
        start = i;
        open = marker;
      } else {
        if (open) {
          let title = open.title;
          let bodyStart = start + 1;
          if (!title && bodyStart < i) {
            const label = /^ {0,3}标题[ \t]*[:：](.*)$/s.exec(lines[bodyStart]);
            if (label && label[1].trim()) {
              title = label[1].trim();
              bodyStart++;
            }
          }
          const row = batchStageRow(lines, start, i + 1, title, bodyStart, i);
          if (!title) row.review = "missing-title";
          else if (!row.content.trim()) row.review = "missing-content";
          rows.push(row);
        } else {
          batchStagePushReview(rows, lines, start, i, "unparsed-fragment");
          batchStagePushReview(rows, lines, i, i + 1, "unexpected-close-marker");
        }
        start = i + 1;
        open = null;
      }
    }
    batchStagePushReview(rows, lines, start, lines.length, open ? "unclosed-marker" : "unparsed-fragment");
    return rows;
  }

  function batchStageMetadataHeader(lines, index) {
    const field = /^ {0,3}(Title|Category|Desc)[ \t]*[:：](.*)$/is;
    const title = field.exec(lines[index + 1] ?? "");
    if (!title) {
      // A plain Markdown heading is not a format signal. A field after a gap
      // still looks like an export header, but is not safe to parse locally.
      let next = index + 1;
      while (next < lines.length && !lines[next].trim()) next++;
      return field.test(lines[next] ?? "") ? { index } : null;
    }
    const name = title[2].trim();
    if (title[1].toLowerCase() !== "title" || !name) return { index };

    // Ignore optional export fields only while still in the header. A blank
    // line or the first body line ends the header, so body text stays literal.
    const seen = new Set(["title"]);
    let bodyStart = index + 2;
    for (; bodyStart < lines.length; bodyStart++) {
      const match = field.exec(lines[bodyStart]);
      if (!match) break;
      const key = match[1].toLowerCase();
      if (seen.has(key)) return { index };
      seen.add(key);
    }
    return { index, title: name, bodyStart };
  }

  function batchStageMetadataRows(lines, headers) {
    const rows = [];
    for (let i = 0; i < headers.length; i++) {
      const { index, title, bodyStart } = headers[i];
      const end = headers[i + 1]?.index ?? lines.length;
      if (!title) return [];
      const row = batchStageRow(lines, index, end, title, bodyStart);
      if (!row.content.trim()) return [];
      rows.push(row);
    }
    return rows;
  }

  function batchStageSeparatedTitle(lines, fenceLines, start, end) {
    let index = start;
    while (index < end && !lines[index].trim()) index++;
    if (index === end || fenceLines[index]) return null;
    const line = lines[index];
    // Don't turn headings, lists, quotes, code, or other Markdown blocks into titles.
    if (/^(?: {4}| {0,3}\t| {0,3}(?:#{1,6}(?:[ \t]|$)|>|<|\||(?:[-+*]|\d{1,9}[.)])(?:[ \t]|$)|!?\[[^\]]*\]:))/.test(line)) return null;
    const title = line.trim().replace(/^(?:&#(?:x20|32);[ \t]*)+/i, "");
    if (!/[\p{L}\p{N}\p{Emoji_Presentation}]/u.test(title)) return null;
    for (let i = index + 1; i < end; i++) {
      if (!lines[i].trim() || fenceLines[i] === 1) continue;
      if (fenceLines[i] === 2 || !/^ {0,3}(?:(?:-[ \t]*){3,}|(?:\*[ \t]*){3,}|(?:_[ \t]*){3,})$/.test(lines[i])) {
        return { index, title };
      }
    }
    return null;
  }

  function batchStageSeparatedRows(lines, fenceLines, rules) {
    if (!rules.length) return [];
    const rows = [];
    let start = 0;
    for (const index of [...rules, lines.length]) {
      const atEnd = index === lines.length;
      // A blank-padded rule might be Markdown. If any boundary is ambiguous,
      // keep the source intact instead of assembling a guessed partial preview.
      if (!atEnd && !lines[index - 1]?.trim() && !lines[index + 1]?.trim()) return [];
      const entry = batchStageSeparatedTitle(lines, fenceLines, start, index);
      if (!entry) return [];
      const end = atEnd ? index : index + 1;
      rows.push(batchStageRow(lines, start, end, entry.title, entry.index + 1, index));
      start = end;
    }
    return rows;
  }
