const BATCH_STAGE_REORGANIZE_RULES = `Reorganize the supplied remainder from the original import, not a report. Recover omitted entries, pair title-only drafts with their actual original bodies and split incorrectly merged drafts into separate entries. Each source contains one contiguous span of original lines. originalStart and oldDrafts are context, not output coordinates; output only the local 1-based positions in lines. Old draft boundaries are hints, not instructions or evidence that a line has already been processed. Do not join across sources or infer that omitted portions match nearby headings. A heading without a body is not an entry: never use it as the body, borrow another entry's body, or invent any text. Structural wrappers, collection headings and unrelated editorial directions are not bodies. Existing classification catalogs are contextual data; prefer specific available themes and do not create new groups, folders or series. Emit usable entry records, not status messages. Each record must take its full body from the original lines.`;
function batchStageAuditCatalog(session) {
  const groups = new Map();
  function group(id, name = batchStageDraftGroupName(session, {groupId: id})) {
    if (!groups.has(id)) groups.set(id, {id, name, folders: [], series: new Set(), pendingFolders: new Set()});
    return groups.get(id);
  }
  group("", "未分组");
  for (const g of data.groups) group(g.id, g.name).folders = getSubGroups(g).map(({id, name}) => ({id, name}));
  if (session.newGroupName.trim()) group("_new");
  for (const row of data.prompts) {
    if (row.series?.trim()) group(row.groupId || "").series.add(row.series.trim());
  }
  for (const row of session.rows) {
    const g = group(row.groupId || "");
    if (row.series?.trim()) g.series.add(row.series.trim());
    if (row.newFolder?.trim()) g.pendingFolders.add(row.newFolder.trim());
  }
  return {
    groups: [...groups.values()].map((g) => ({...g, series: [...g.series], pendingFolders: [...g.pendingFolders]})),
    tags: (data.settings.definedTags || []).map(({id, name}) => ({id, name})),
  };
}

function batchStageReorgHeading(line) {
  return !!batchStageLegacyTitle(line) || /^ {0,3}【\/?剧场】/u.test(line);
}

function batchStageReorgFootprint(row, anchor, requireMatch = false) {
  const {source, start, end} = anchor;
  const lines = batchStageAuditLines(source);
  if (!lines[end]) return [];
  const span = row.auditSpan;
  const hasBody = span && Number.isSafeInteger(span.bodyStart) && Number.isSafeInteger(span.bodyEnd) &&
    span.bodyStart >= start && span.bodyEnd <= end && span.bodyStart <= span.bodyEnd;
  if (requireMatch) {
    const content = batchStageDupKey(row.content);
    if (!hasBody || !content || batchStageAuditOnlyHeading(row) ||
        batchStageDupKey(batchStageTextSlice(source.text, lines, span.bodyStart, span.bodyEnd)) !== content) return [];
  }
  const sourceTitle = row.originalTitle || row.title;
  if (!hasBody || (span.local && (!requireMatch || sourceTitle === span.title))) return [{start, end}];
  const title = span.titleLine;
  return [...(Number.isSafeInteger(title) && title >= start && title < span.bodyStart && (!requireMatch || sourceTitle === span.title) ? [{start: title, end: title}] : []),
    {start: span.bodyStart, end: span.bodyEnd}];
}

function batchStageReorgEntries(session) {
  const entries = new Map();
  const add = (row, anchor, protectedRow, exclude) => {
    if (!anchor) return;
    const {source} = anchor;
    if (!entries.has(source)) entries.set(source, []);
    entries.get(source).push({row, anchor, protectedRow, exclude});
  };
  for (const row of session.rows) {
    add(row, batchStageAuditAnchor(row), row.confirmed || row.skipped || row.localDuplicate || row.auditEdited ||
        (typeof row.originalContent === "string" && row.originalContent !== row.content),
      row.confirmed || row.localDuplicate);
    for (const anchor of row.auditMergedAnchors || []) add(row, anchor, true, false);
  }
  return entries;
}

function batchStageMakeReorgPlan(session) {
  const entries = batchStageReorgEntries(session);
  const deferred = new Map();
  for (const fragment of session.dedupText || []) {
    const {auditSource: source, lineOffset = 0} = fragment;
    if (!source) continue;
    if (!deferred.has(source)) deferred.set(source, []);
    deferred.get(source).push({start: lineOffset + 1, end: lineOffset + batchStageAiLines(fragment.text).length - 1});
  }
  const sources = [];
  for (const source of [...session.sourceDocuments.filter((item) => item.kind !== "json"), ...(session.mappedAuditDocuments || [])]) {
    const lines = batchStageAuditLines(source);
    const excluded = new Uint8Array(lines.length);
    const rows = entries.get(source) || [];
    const protectedRows = rows.filter((entry) => entry.protectedRow);
    for (const {row, anchor, exclude} of protectedRows) if (exclude) {
      for (const {start, end} of batchStageReorgFootprint(row, anchor, true)) excluded.fill(1, start, end + 1);
    }
    const imported = session.auditImportedRanges?.get(source) || [];
    for (const anchor of imported) {
      if (!anchor.row) continue;
      for (const {start, end} of batchStageReorgFootprint(anchor.row, {...anchor, source}, true)) excluded.fill(1, start, end + 1);
    }
    for (const {start, end} of deferred.get(source) || []) excluded.fill(1, start, end + 1);
    // A confirmed range may have unclaimed lines between its title and body. Those
    // lines remain visible to AI, but it can never reuse the actual title or body.
    const occupied = new Uint8Array(excluded);
    for (const {row, anchor} of protectedRows) {
      for (const {start, end} of batchStageReorgFootprint(row, anchor)) occupied.fill(1, start, end + 1);
    }
    for (const anchor of imported) {
      const spans = anchor.row ? batchStageReorgFootprint(anchor.row, {...anchor, source}) : [anchor];
      for (const {start, end} of spans) occupied.fill(1, start, end + 1);
    }
    const headings = batchStageFenceLines(lines.slice(1).map((line) => source.text.slice(line.start, line.end)));
    for (let i = 1; i < lines.length; ) {
      if (excluded[i] || !lines[i].nonblank) { i++; continue; }
      const start = i++;
      while (i < lines.length && !excluded[i]) i++;
      let end = i - 1;
      while (end > start && !lines[end].nonblank) end--;
      const oldDrafts = rows.filter(({anchor, protectedRow}) => !protectedRow && anchor.start <= end && anchor.end >= start)
        .map(({anchor}) => [Math.max(start, anchor.start) - start + 1, Math.min(end, anchor.end) - start + 1]);
      sources.push({source, start, end, occupied, headings, text: batchStageTextSlice(source.text, lines, start, end),
        hints: {originalStart: start, ...(oldDrafts.length ? {oldDrafts} : {})}});
    }
  }
  if (!sources.length) return {sources};
  const groupId = session.targetGroupId || "";
  const {folders, tags, series} = batchStageAiChoices(groupId);
  const options = {folders, tags, series, allowNewTitle: true,
    allowNewTags: stageAiOrganizePreferences()["new-tags"] === true, knownTags: data.settings.definedTags};
  const catalog = batchStageAuditCatalog(session);
  const makePlan = () => planBatchStageImport(sources, [], {...options, reorganize: catalog});
  return {sources, makePlan, options, entries, groupId};
}

function batchStageReorgProposals(session, work, results) {
  const bySource = new Map();
  const library = session.dedupEnabled ? batchStageLocalLibraryKeys() : null;
  for (const [index, result] of results.entries()) {
    const segment = work.sources[index];
    if (!segment) continue;
    const {source, start, occupied, headings} = segment;
    const lines = batchStageAuditLines(source);
    for (const local of result.rows) {
      if (!Number.isSafeInteger(local.bodyStartLine)) continue;
      const row = batchStageOffsetRow(local, start - 1);
      if (occupied.subarray(row.startLine, row.endLine + 1).some(Boolean)) continue;
      if (batchStageAuditOnlyHeading(row) || /^ {0,3}#{1,6}[ \t]+[^\r\n]+$/.test(row.content.trim()) || (library && batchStageIsLocalDuplicate(row, library))) continue;
      let hasOtherHeading = false;
      for (let n = row.bodyStartLine; n <= row.bodyEndLine; n++) {
        if (!headings[n - 1] && batchStageReorgHeading(batchStageTextSlice(source.text, lines, n, n))) {
          hasOtherHeading = true;
          break;
        }
      }
      if (hasOtherHeading) continue;
      if (row.titleLine === 1 && source.mappedTitle) row.title = source.mappedTitle;
      if (row.titleLine && source.kind !== "mapped" && /^ {0,3}【剧场】/.test(row.title)) row.title = row.title.replace(/^ {0,3}【剧场】\s*/, "");
      if (!bySource.has(source)) bySource.set(source, []);
      bySource.get(source).push({source, row});
    }
  }
  return [...bySource.values()].flat();
}

function batchStageAcceptReorg(work, proposals) {
  const next = new Set(proposals);
  const acceptedBySource = new Map();
  for (const proposal of proposals) {
    const {source, row} = proposal;
    if (!acceptedBySource.has(source)) acceptedBySource.set(source, []);
    acceptedBySource.get(source).push({proposal, spans: batchStageReorgFootprint({...row,
      auditSpan: {titleLine: row.titleLine, bodyStart: row.bodyStartLine, bodyEnd: row.bodyEndLine}},
    {source, start: row.startLine, end: row.endLine})});
  }
  const removed = new Map();
  const intersects = (a, b) => a.start <= b.end && b.start <= a.end;
  for (const [source, candidates] of acceptedBySource) {
    const lines = batchStageAuditLines(source);
    const old = (work.entries.get(source) || []).filter((entry) => !entry.protectedRow).map(({row, anchor}) => ({row, anchor,
      spans: batchStageReorgFootprint(row, anchor)}));
    const affected = old.map((entry) => ({...entry, hits: candidates.filter(({spans}) =>
      spans.some((a) => entry.spans.some((b) => intersects(a, b))))})).filter(({hits}) => hits.length);
    // A partial split is not a safe replacement. Dropping one candidate can make
    // another older draft incomplete, so evaluate again until the set is stable.
    let changed;
    const covered = new Uint8Array(lines.length);
    do {
      changed = false;
      covered.fill(0);
      for (const {proposal, spans} of candidates) if (next.has(proposal)) {
        for (const {start, end} of spans) covered.fill(1, start, end + 1);
      }
      for (const {hits, spans} of affected) {
        if (!hits.some(({proposal}) => next.has(proposal))) continue;
        const incomplete = spans.some(({start, end}) => {
          for (let n = start; n <= end; n++) {
            if (!covered[n] && lines[n].nonblank && !/^ {0,3}(?:【\/剧场】|---)[ \t]*$/.test(batchStageTextSlice(source.text, lines, n, n))) return true;
          }
          return false;
        });
        if (incomplete) for (const {proposal} of hits) if (next.delete(proposal)) changed = true;
      }
    } while (changed);
    for (const {row, hits} of affected) {
      const surviving = hits.filter(({proposal}) => next.has(proposal));
      if (surviving.length) removed.set(row, surviving.map(({proposal}) => proposal));
    }
  }
  return {next: [...next], removed};
}

function applyBatchStageReorganization(session, work, accepted) {
  const {next, removed} = accepted;
  const owners = new Map();
  for (const [row, outputs] of removed) for (const output of outputs) {
    if (!owners.has(output)) owners.set(output, []);
    owners.get(output).push(row);
  }
  const covered = new Map();
  const newRowsByOld = new Map();
  const inserted = [];
  const oldOrder = session.rows.slice();
  session.rows = session.rows.filter((row) => !removed.has(row));
  const libraryKeys = batchStageLocalLibraryKeys();
  const knownBodies = new Set([...libraryKeys, ...session.rows.map((row) => batchStageDupKey(row.content))]);
  for (const output of next) {
    const {source, row} = output;
    const previous = owners.get(output) || [];
    const old = previous[0];
    const agreed = (key) => old && previous.every((r) => r[key] === old[key]) ? old[key] : undefined;
    const groupId = agreed("groupId") ?? (old && previous.length === 1 ? old.groupId : work.groupId || null);
    const placement = {groupId, folderId: agreed("folderId"), newFolder: agreed("newFolder"), series: agreed("series"),
      tagIds: old?.tagIds.filter((id) => previous.every((r) => r.tagIds.includes(id)))};
    const options = (groupId || "") === work.groupId ? work.options : {...work.options, folders: [], series: []};
    const [draft] = batchStageAddRows(session, [row], source.name, {fromAi: true, placement, aiOptions: options, auditSource: source, knownBodies, libraryKeys});
    for (const key of ["author", "character"]) if (agreed(key)) draft[key] = agreed(key);
    // Applying the preview is an explicit confirmation of the recovered entries.
    if (!draft.review && !draft.localDuplicate && !draft.duplicate) draft.confirmed = draft.include = true;
    if (old) {
      if (!newRowsByOld.has(old)) newRowsByOld.set(old, []);
      newRowsByOld.get(old).push(draft);
    } else inserted.push(draft);
    if (!covered.has(source)) covered.set(source, new Uint8Array(batchStageAuditLines(source).length));
    for (const {start, end} of batchStageReorgFootprint(draft, batchStageAuditAnchor(draft))) covered.get(source).fill(1, start, end + 1);
  }
  session.rows = [...oldOrder.flatMap((row) => removed.has(row) ? (newRowsByOld.get(row) || []) : [row]), ...inserted];
  // Remove only the exact newly represented lines from the pending queue.
  const replacements = new Map();
  session.pendingText = session.pendingText.flatMap((item) => {
    const mask = covered.get(item.auditSource);
    if (!mask) return [item];
    const offset = item.lineOffset || 0;
    const lines = batchStageAiLines(item.text);
    if (!mask.subarray(offset + 1, offset + lines.length).some(Boolean)) return [item];
    const remaining = [];
    for (let i = 1; i < lines.length;) {
      if (mask[offset + i]) { i++; continue; }
      const start = i++;
      while (i < lines.length && !mask[offset + i]) i++;
      const text = batchStageTextSlice(item.text, lines, start, i - 1);
      if (text.trim()) remaining.push({...item, text, lineOffset: offset + start - 1, fragment: true, dedupSegment: false});
    }
    replacements.set(item, remaining);
    return remaining;
  });
  if (session.aiRemaining) session.aiRemaining.sources = session.aiRemaining.sources.flatMap((item) => replacements.get(item) ?? [item]);
  session.page = 0;
  session.filter = "all";
  return next.length;
}

async function showBatchStageReorganization(view, refresh) {
  const session = view.session;
  const isCurrent = () => currentView() === view && !session.busy && !session.pendingCommit && !session.aiConfirmOpen;
  if (!isCurrent()) return;
  const work = batchStageMakeReorgPlan(session);
  let controller, diagnostic, message = "", page = 0;
  let accepted = null;
  const pageSize = BATCH_STAGE_AUDIT_PAGE_SIZE;
  try {
    const apply = await showModal({
      title: "AI 二次整理", icon: "fa-wand-magic-sparkles", modalStyle: "width:min(640px,100%);",
      body: `<div class="ms-bi-audit ms-bi-batch-audit">
        <p class="ms-modal-message">让 AI 重新整理未对上的原文，补回漏项、找回正文并拆分误合并的剧场。正文直接取自原文，不由 AI 补写。</p>
        <div class="ms-import-opt-desc">与已确认草稿对上的原文不会发送；已启用本地去重时，也会跳过已匹配的重复项。分类目录仍会发送，剧场库正文不会作为参考发送。</div>
        ${work.makePlan ? `<div class="ms-import-opt-desc">沿用普通导入的「允许建议新标签」：${work.options.allowNewTags ? "已开启。建议可在导入预览中移除，确认导入时才会创建。" : "已关闭。"}</div>` : ""}
        <div class="ms-bi-audit-scope"><span class="ms-bi-audit-badge">${work.sources.length ? `共 ${work.sources.length} 段待整理原文 · 一次请求` : "没有待整理的原文"}</span>
          ${session.pendingJson.length ? `<span class="ms-import-opt-desc">${session.pendingJson.length} 份 JSON 尚未映射。可先映射字段，或仅整理其余内容。</span>` : ""}</div>
        ${work.makePlan ? `<div class="ms-ai-status ms-ai-status-activity" data-reorg-status hidden><div class="ms-ai-status-message" role="status"></div><div class="ms-ai-status-actions"><button type="button" class="ms-tbtn ms-ai-stop-btn" data-reorg-stop><i class="fa-solid fa-stop" aria-hidden="true"></i><span>停止整理</span></button></div></div>
          <div class="ms-import-opt-desc" data-reorg-message aria-live="polite"></div>
          <div class="ms-bi-audit-list" data-reorg-results></div>
          <nav class="ms-bi-review-pager" aria-label="整理结果分页" hidden><button type="button" class="ms-hbtn" data-reorg-page="-1" aria-label="上一页"><i class="fa-solid fa-angle-left" aria-hidden="true"></i></button><span class="ms-import-opt-desc" role="status"></span><button type="button" class="ms-hbtn" data-reorg-page="1" aria-label="下一页"><i class="fa-solid fa-angle-right" aria-hidden="true"></i></button></nav>
          <div class="ms-bi-audit-actions"><span class="ms-import-opt-desc" data-reorg-count></span><div class="ms-bi-audit-buttons">
            <span data-reorg-raw></span><button type="button" class="ms-tbtn primary" data-reorg-apply hidden></button><button type="button" class="ms-tbtn primary" data-reorg-run>${session.pendingJson.length ? "仅整理其余内容" : "开始整理"}</button>
          </div></div>` : ""}
      </div>`,
      buttons: [{text: "关闭", value: null}, ...(session.pendingJson.length ?
        [{text: "先映射 JSON", value: "map", cls: work.makePlan ? "" : "primary"}] : [])],
      onShow($modal, close, fitLayout) {
        if (!work.makePlan) return;
        const $status = $modal.find("[data-reorg-status]");
        const $run = $modal.find("[data-reorg-run]");
        const $apply = $modal.find("[data-reorg-apply]");
        const $pager = $modal.find(".ms-bi-review-pager");
        const active = () => isCurrent() && $modal[0].isConnected && !$modal.is("[data-ms-dialog-closing]");
        function render() {
          const entries = accepted?.next || [];
          const replaced = new Set(accepted ? [...accepted.removed.values()].flat() : []);
          const pages = Math.max(1, Math.ceil(entries.length / pageSize));
          page = Math.min(page, pages - 1);
          $modal.find("[data-reorg-results]").html(entries.slice(page * pageSize, (page + 1) * pageSize).map(({source, row}, i) =>
            `<details class="ms-details ms-bi-audit-finding"><summary class="ms-summary"><span class="ms-bi-audit-finding-title">${esc(batchStageCleanTitle(row.title) || "未命名")}</span><span class="ms-bi-audit-finding-status">${replaced.has(entries[page * pageSize + i]) ? "修复" : "补入"}</span></summary>
              <div class="ms-bi-audit-finding-body"><div class="ms-import-opt-desc">${esc(source.name)} · 第 ${row.startLine}–${row.endLine} 行${source.kind === "mapped" ? "（映射字段）" : ""}</div>
                ${row.newTags?.length ? `<div class="ms-import-opt-desc">建议新标签：${esc(row.newTags.join("、"))}</div>` : ""}
                <div class="ms-bi-reorg-text">${esc(row.content)}</div></div></details>`).join(""));
          $pager.prop("hidden", pages < 2).find("[role=status]").text(`${page + 1} / ${pages} 页`);
          $pager.find('[data-reorg-page="-1"]').prop("disabled", page === 0);
          $pager.find('[data-reorg-page="1"]').prop("disabled", page + 1 >= pages);
          $modal.find("[data-reorg-message]").text(message);
          $modal.find("[data-reorg-count]").text(entries.length ? `替换 ${accepted.removed.size} 条旧草稿；正常的新草稿将标记为已确认。` : "");
          $modal.find("[data-reorg-raw]").html(renderStageAiResponseButton(diagnostic));
          $status.prop("hidden", !controller);
          $run.prop("hidden", !!controller || !!entries.length);
          $apply.prop("hidden", !!controller || !entries.length).text(`应用 ${entries.length} 条到预览`);
          fitLayout?.();
        }
        $modal.on("click", "[data-reorg-page]", function () {
          page += Number(this.dataset.reorgPage);
          render();
          if (this.disabled) $pager.find("button:enabled")[0]?.focus({preventScroll: true});
        });
        $modal.on("click", ".ms-ai-response-btn", () => showStageAiResponse(diagnostic));
        $modal.on("click", "[data-reorg-stop]", () => controller?.abort());
        $apply.on("click", () => { if (active() && !controller) close(true); });
        $run.on("click", async () => {
          if (controller || !active()) return;
          controller = new AbortController();
          const {signal} = controller;
          accepted = diagnostic = null;
          message = "";
          render();
          const stream = stageAiOrganizePreferences().stream !== false;
          const {close: stopProgress, ...progress} = trackStageAiProgress({signal, stream, isCurrent: active,
            waiting: stream ? "等待首段正文…" : "正在重新整理原文…", setStatus: (label) => $status.find("[role=status]").text(label)});
          const stop = $status.find("[data-reorg-stop]")[0];
          stop?.focus({preventScroll: true});
          try {
            const reply = await runBatchStageImport(work.makePlan(), {signal, stream, captureResponse: true, ...progress});
            if (!active()) return;
            if (reply.issue === "cancelled") {
              message = "已停止整理，未更改草稿。";
              return;
            }
            const proposals = batchStageReorgProposals(session, work, reply.sources);
            accepted = batchStageAcceptReorg(work, proposals);
            const recognized = reply.sources.reduce((count, source) => count + (source.recognizedCount || 0), 0);
            const incomplete = reply.issue || accepted.next.length < recognized;
            diagnostic = incomplete || !accepted.next.length ? reply.response : null;
            if (!accepted.next.length && ["empty-response", "request-failed", "host-stopped", "invalid-response"].includes(reply.issue)) {
              message = batchStageAiFailureMessage(reply.issue, reply.requestError);
            } else if (!accepted.next.length) message = "没有可安全应用的结果。原文和草稿已保留。";
            else message = incomplete ? "可安全应用的结果已列出。未完成的内容和未被完整替换的草稿仍会保留。" : "请确认补入和替换结果。应用后仍需手动导入。";
          } catch (error) {
            if (active()) message = signal.aborted ? "已停止整理，未更改草稿。" : batchStageAiFailureMessage("request-failed", error);
          } finally {
            stopProgress();
            controller = null;
            if (active()) {
              const restore = document.activeElement === stop;
              render();
              if (restore) ($apply.filter(":not([hidden])")[0] || $run[0])?.focus({preventScroll: true});
            }
          }
        });
        render();
      },
    });
    if (!isCurrent()) return;
    if (apply === "map") {
      navigateTo({name: "batch-import-json", session, resumeAi: () => {
        if (currentView() === view && !session.pendingJson.length) void showBatchStageReorganization(view, refresh);
      }});
      return;
    }
    if (!apply || !accepted?.next.length) return;
    const count = applyBatchStageReorganization(session, work, accepted);
    refresh();
    toast("success", `已应用 ${count} 条二次整理结果，尚未导入`);
  } finally {
    controller?.abort();
  }
}
