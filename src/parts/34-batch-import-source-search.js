const BATCH_STAGE_SOURCE_HIT_LIMIT = 400;
const BATCH_STAGE_SOURCE_PAGE_SIZE = 8;

function batchStageFindSourceHits(sources, query) {
  const hits = [];
  const keyword = query.trim();
  if (!keyword) return {hits, limited: false};
  const matcher = new RegExp(keyword.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "giu");
  for (const source of sources) {
    const {text} = source;
    matcher.lastIndex = 0;
    // Walk line breaks only until each successive hit, without allocating a copy of the file.
    const breaks = /\r\n|[\r\n]/g;
    let nextBreak = breaks.exec(text);
    let line = 1;
    let lineStart = 0;
    for (let match; (match = matcher.exec(text));) {
      if (hits.length === BATCH_STAGE_SOURCE_HIT_LIMIT) return {hits, limited: true};
      const start = match.index;
      const end = matcher.lastIndex;
      while (nextBreak && nextBreak.index < start) {
        line++;
        lineStart = breaks.lastIndex;
        nextBreak = breaks.exec(text);
      }
      const from = Math.max(lineStart, start - 55);
      const lineEnd = nextBreak?.index ?? text.length;
      const to = Math.min(lineEnd, end + 90);
      hits.push({source, line, start, end,
        before: (from > lineStart ? "…" : "") + text.slice(from, start),
        match: match[0], after: text.slice(end, to) + (to < lineEnd ? "…" : "")});
    }
  }
  return {hits, limited: false};
}

function showBatchStageSourceSearch(session) {
  const sources = session.sourceDocuments;
  if (!sources?.length) return;
  return showModal({
    title: "搜索源文件", icon: "fa-file-lines", modalStyle: "width:min(640px,100%);",
    body: `<div class="ms-bi-audit ms-bi-source-search">
      <p class="ms-modal-message">搜索本批已读取的原文，包括尚未整理或未被识别的内容。搜索仅在本地进行。</p>
      <form class="ms-bi-source-search-form">
        ${sources.length > 1 ? `<div class="ms-field"><label for="ms-bi-source-scope">搜索范围</label><select id="ms-bi-source-scope"><option value="all">全部源文件（${sources.length}）</option>${sources.map((source, i) => `<option value="${i}">${esc(source.name)}</option>`).join("")}</select></div>` :
          `<div class="ms-import-opt-desc ms-bi-source-name">${esc(sources[0].name)}</div>`}
        <div class="ms-bi-source-search-input"><input type="search" class="ms-search" id="ms-bi-source-keyword" maxlength="160" aria-label="源文件关键词" placeholder="输入原文关键词"><button type="submit" class="ms-tbtn primary"><i class="fa-solid fa-magnifying-glass" aria-hidden="true"></i> 搜索</button></div>
      </form>
      <div class="ms-import-opt-desc" data-source-count role="status">输入关键词后搜索。</div>
      <div class="ms-bi-audit-list" data-source-results></div>
      <nav class="ms-bi-review-pager" data-source-pager aria-label="源文件搜索分页" hidden><button type="button" class="ms-hbtn" data-source-page="-1" aria-label="上一页"><i class="fa-solid fa-angle-left" aria-hidden="true"></i></button><span class="ms-import-opt-desc" role="status"></span><button type="button" class="ms-hbtn" data-source-page="1" aria-label="下一页"><i class="fa-solid fa-angle-right" aria-hidden="true"></i></button></nav>
    </div>`,
    buttons: [{text: "关闭", value: null}],
    onShow($modal, _close, fitLayout) {
      const $input = $modal.find("#ms-bi-source-keyword").val((session.previewQuery || "").slice(0, 160));
      const $scope = $modal.find("#ms-bi-source-scope");
      const $results = $modal.find("[data-source-results]");
      const $pager = $modal.find("[data-source-pager]");
      let page = 0;
      let result = {hits: [], limited: false};
      function render() {
        const offset = page * BATCH_STAGE_SOURCE_PAGE_SIZE;
        const pages = Math.ceil(result.hits.length / BATCH_STAGE_SOURCE_PAGE_SIZE);
        $results.html(result.hits.slice(offset, offset + BATCH_STAGE_SOURCE_PAGE_SIZE).map(({source, line, before, match, after}, i) =>
          `<details class="ms-details ms-bi-source-hit" data-source-hit="${offset + i}"><summary class="ms-summary"><span class="ms-bi-source-name">${esc(source.name)} · 第 ${line} 行</span><span class="ms-bi-source-snippet">${esc(before)}<mark>${esc(match)}</mark>${esc(after)}</span></summary><pre class="ms-ai-response-text" aria-label="命中位置附近的原文" tabindex="0"></pre></details>`).join(""));
        $pager.prop("hidden", pages < 2).find('[role="status"]').text(`${page + 1} / ${pages} 页`);
        $pager.find('[data-source-page="-1"]').prop("disabled", page === 0);
        $pager.find('[data-source-page="1"]').prop("disabled", page + 1 >= pages);
        fitLayout?.();
      }
      function search() {
        const value = $input.val().trim();
        const scope = $scope.val();
        const selected = scope && scope !== "all" ? [sources[Number(scope)]].filter(Boolean) : sources;
        result = batchStageFindSourceHits(selected, value);
        page = 0;
        $modal.find("[data-source-count]").text(!value ? "请输入搜索关键词。" : !result.hits.length ? "源文件中没有匹配的内容。" : result.limited ?
          `仅显示前 ${result.hits.length} 处匹配，可缩小范围或使用更具体的关键词。` : `${result.hits.length} 处匹配`);
        render();
      }
      $modal.find("form").on("submit", (event) => { event.preventDefault(); search(); });
      $scope.on("change", () => { if ($input.val().trim()) search(); });
      $pager.on("click", "[data-source-page]", function () {
        page += Number(this.dataset.sourcePage);
        render();
        if (this.disabled) $pager.find("[data-source-page]:enabled")[0]?.focus({preventScroll: true});
      });
      // Load the wider context only when the result is opened.
      $results.on("click", "summary", function () {
        const details = this.parentElement;
        const {source, start, end} = result.hits[Number(details.dataset.sourceHit)];
        const from = Math.max(0, start - 450);
        const to = Math.min(source.text.length, end + 550);
        $(details).find("pre").text((from ? "…\n" : "") + source.text.slice(from, to) + (to < source.text.length ? "\n…" : ""));
      });
      $input[0].focus({preventScroll: true});
      if ($input.val().trim()) search();
    },
  });
}
