  function renderQuickPhraseChips(phrases, { useTitles = false } = {}) {
    if (!phrases.length) {
      return `<span class="ms-qp-popup-empty">${useTitles ? "还没有提示词，点管理新建" : "还没有快捷短语～"}</span>`;
    }
    return phrases.map((phrase) => {
      const label = useTitles || phrase.content.length > 100 ? phrase.title : phrase.content;
      const info = useTitles ? `${phrase.title}：${truncate(phrase.content, 100)}` : truncate(phrase.content, 100);
      return `<button type="button" class="ms-qp-chip" data-qpid="${escAttr(phrase.id)}" title="${escAttr(info)}">${esc(truncate(label, 24))}</button>`;
    }).join("");
  }

﻿  function renderQuickPhrases(v) {
    const $p = $("#" + PANEL_ID);
    $p.find("#ms-title").text("快捷短语");
    $p.find("#ms-toolbar").html(
      buildToolbar({
        back: true,
        search: false,
        add: true,
        addId: "ms-qp-add",
      }),
    );
    let html = "";
    if (data.quickPhrases.length === 0)
      html = `<div class="ms-empty"><i class="fa-solid fa-bolt"></i>还没有快捷短语</div>`;
    else
      data.quickPhrases.forEach((qp) => {
        html += `<div class="ms-qp-item"><div class="ms-qp-header"><i class="fa-solid fa-angle-right ms-qp-arrow"></i><span class="ms-qp-title">${esc(qp.title)}</span><div style="display:flex;gap:2px;"><button class="ms-card-qbtn" data-qp-action="edit" data-qpid="${qp.id}"><i class="fa-solid fa-pen"></i></button><button class="ms-card-qbtn" data-qp-action="delete" data-qpid="${qp.id}"><i class="fa-solid fa-trash"></i></button></div></div><div class="ms-qp-body"><div>${esc(truncate(qp.content, 200))}</div>${v.returnToEdit && v.editTaId ? `<button class="ms-qp-insert" data-qpid="${qp.id}"><i class="fa-solid fa-arrow-turn-down"></i> 插入到编辑器</button>` : ""}</div></div>`;
      });
    $p.find("#ms-body").html(html);
    $p.find("#ms-footer")
      .html(`<span>${data.quickPhrases.length} 条短语</span>`)
      .show();
    bindAllEvents();
    $p.find("#ms-body").on("click.ms", ".ms-qp-header", function (e) {
      if ($(e.target).closest(".ms-card-qbtn").length) return;
      $(this).closest(".ms-qp-item").find(".ms-qp-body").toggleClass("open");
      $(this).find(".ms-qp-arrow").toggleClass("open");
    });
    $p.find("#ms-body").on("click.ms", "[data-qp-action='edit']", function (e) {
      e.stopPropagation();
      navigateTo({
        name: "quick-phrase-edit",
        phraseId: $(this).data("qpid"),
        returnToEdit: v.returnToEdit,
        editTaId: v.editTaId,
      });
    });
    $p.find("#ms-body").on(
      "click.ms",
      "[data-qp-action='delete']",
      function (e) {
        e.stopPropagation();
        var qpid = $(this).data("qpid");
        msConfirm("确定删除该快捷短语吗？", {
          title: "删除快捷短语",
          dangerous: true,
          okText: "删除",
        }).then(function (ok) {
          if (!ok) return;
          data.quickPhrases = data.quickPhrases.filter((q) => q.id !== qpid);
          saveData();
          renderQuickPhrases(v);
        });
      },
    );
    $p.find("#ms-body").on("click.ms", ".ms-qp-insert", function (e) {
      e.stopPropagation();
      const qp = data.quickPhrases.find((q) => q.id === $(this).data("qpid"));
      if (!qp) return;
      if (v.returnToEdit) {
        v.returnToEdit._pendingInsert = qp.content;
      }
      navigateBack();
    });
    $p.find("#ms-toolbar").on("click.ms", "#ms-qp-add", () =>
      navigateTo({
        name: "quick-phrase-edit",
        phraseId: null,
        returnToEdit: v.returnToEdit,
        editTaId: v.editTaId,
      }),
    );
  }

  function renderQuickPhraseEdit(v) {
    var qp = v.phraseId
        ? data.quickPhrases.find((q) => q.id === v.phraseId)
        : null,
      isNew = !qp;
    var $p = setupPage(
      isNew ? "新建短语" : "编辑短语",
      (isNew ? "新建" : "编辑") + "快捷短语",
    );
    $p.find("#ms-body").html(
      `<div class="ms-form"><div class="ms-field"><label>标题</label><input type="text" id="ms-qpe-title" value="${esc(qp ? qp.title : "")}"></div><div class="ms-field"><label>内容 <i class="fa-solid fa-up-right-and-down-left-from-center ms-fs-edit-btn" data-fs-target="#ms-qpe-content" data-fs-title="编辑快捷短语内容" title="全屏编辑" style="cursor:pointer;color:var(--ms-accent);opacity:0.7;font-size:11px;margin-left:4px;padding:2px 4px;border-radius:3px;"></i></label><textarea id="ms-qpe-content" style="min-height:140px;">${esc(qp ? qp.content : "")}</textarea></div><div class="ms-form-btns"><button class="ms-btn" id="ms-qpe-cancel">取消</button><button class="ms-btn primary" id="ms-qpe-save">保存</button></div></div>`,
    );
    $p.find("#ms-footer").hide();
    bindAllEvents();
    $p.find("#ms-body").on("click.ms", "#ms-qpe-cancel", navigateBack);
    $p.find("#ms-body").on("click.ms", "#ms-qpe-save", () => {
      const t = $p.find("#ms-qpe-title").val().trim(),
        c = $p.find("#ms-qpe-content").val().trim();
      if (!t && !c) {
        toast("warning", "不能都为空");
        return;
      }
      if (v.phraseId) {
        const i = data.quickPhrases.findIndex((q) => q.id === v.phraseId);
        if (i >= 0) {
          data.quickPhrases[i].title = t || "未命名";
          data.quickPhrases[i].content = c;
        }
      } else
        data.quickPhrases.push({ id: uid(), title: t || "未命名", content: c });
      saveData();
      toast("success", isNew ? "已创建" : "已保存");
      navigateBack();
    });
  }

  const STAGE_AI_PROMPT_LABELS = { preferences: "整理偏好", notes: "正文改写要求" };

  function openBatchAiPromptPresets(kind, currentText) {
    const field = STAGE_AI_PROMPT_LABELS[kind];
    const modalStyle = "width:min(480px,92%);min-width:0;";
    const presets = () => getBatchAiPromptPresets(kind);
    const empty = '<div class="ms-empty"><i class="fa-solid fa-bookmark" aria-hidden="true"></i>还没有提示词预设</div>';
    const previewContent = (content) => truncate(content, 360);
    const renderPreset = (preset) => {
      const previewId = `ms-batch-preset-preview-${uid()}`;
      return `<div class="ms-qp-item" data-batch-preset-id="${escAttr(preset.id)}">
        <div class="ms-qp-header">
          <button type="button" class="ms-tbtn" data-batch-preset-action="preview" aria-expanded="false" aria-controls="${previewId}" title="${escAttr(preset.title)}">
            <i class="fa-solid fa-angle-right ms-qp-arrow" aria-hidden="true"></i><span class="ms-qp-title">${esc(preset.title)}</span>
          </button>
          <button type="button" class="ms-card-qbtn" data-batch-preset-action="edit" aria-label="编辑预设" title="编辑预设"><i class="fa-solid fa-pen" aria-hidden="true"></i></button>
          <button type="button" class="ms-card-qbtn" data-batch-preset-action="delete" aria-label="删除预设" title="删除预设"><i class="fa-solid fa-trash" aria-hidden="true"></i></button>
        </div>
        <div class="ms-qp-body" id="${previewId}">${esc(previewContent(preset.content))}</div>
      </div>`;
    };

    async function editPreset($overlay, preset, $row, initialContent = "") {
      const editorId = `ms-batch-preset-edit-${uid()}`;
      const titleId = `${editorId}-title`;
      const contentId = `${editorId}-content`;
      const expandLabel = `放大${field}预设内容`;
      const id = preset?.id;
      const values = await showModal({
        title: `${preset ? "编辑" : "新建"}${field}预设`,
        icon: preset ? "fa-pen" : "fa-plus",
        modalStyle,
        closeOnOverlay: false,
        body: `<div class="ms-field">
          <label for="${titleId}">标题</label>
          <input type="text" id="${titleId}" value="${escAttr(preset?.title)}" placeholder="给预设起个名字">
        </div>
        <div class="ms-field ms-bi-ai-notes">
          <div class="ms-bi-ai-notes-head">
            <label for="${contentId}">内容</label>
            <button type="button" class="ms-md-btn ms-fs-edit-btn" data-fs-target="#${contentId}" data-fs-title="编辑${field}预设内容" aria-label="${expandLabel}" title="${expandLabel}" aria-haspopup="dialog"><i class="fa-solid fa-up-right-and-down-left-from-center" aria-hidden="true"></i></button>
          </div>
          <textarea id="${contentId}" class="ms-modal-textarea" rows="6">${"\n" + esc(preset?.content ?? initialContent)}</textarea>
        </div>`,
        buttons: [
          { text: "取消", value: null },
          {
            text: "保存", cls: "primary", primary: true,
            action($editor) {
              const title = $editor.find(`#${titleId}`).val().trim();
              const content = $editor.find(`#${contentId}`).val();
              if (!content.trim()) {
                toast("warning", "预设内容不能为空");
                $editor.find(`#${contentId}`).focus();
                return false;
              }
              return { title: title || "未命名", content };
            },
          },
        ],
        enterSubmitSelector: `#${titleId}`,
        onShow($editor) {
          $editor.find(`#${titleId}`)[0].focus({ preventScroll: true });
        },
      });
      if (!values) return;

      if (preset) {
        const current = presets().find((item) => item.id === id);
        if (!current) return;
        Object.assign(current, values);
        $row.find(".ms-qp-title").text(values.title);
        $row.find('[data-batch-preset-action="preview"]').attr("title", values.title);
        $row.find(".ms-qp-body").text(previewContent(values.content));
      } else {
        const created = { id: uid(), ...values };
        presets().push(created);
        const $list = $overlay.find("[data-batch-preset-list]");
        $list.children(".ms-empty").remove();
        $list.append(renderPreset(created));
      }
      saveData();
      toast("success", preset ? "已保存预设" : "已创建预设");
    }

    const updateCount = ($overlay) => $overlay.find("[data-batch-preset-count]").text(`${presets().length} 条提示词`);
    return showModal({
      title: `${field}预设`,
      icon: "fa-bolt",
      modalStyle,
      body: `<div class="ms-toolbar ms-ai-preset-toolbar">
          <span class="ms-import-opt-desc" data-batch-preset-count>${presets().length} 条提示词</span>
          ${currentText.trim() ? '<button type="button" class="ms-tbtn" data-batch-preset-add="current">保存当前文本</button>' : ""}
          <button type="button" class="ms-tbtn" data-batch-preset-add="new"><i class="fa-solid fa-plus" aria-hidden="true"></i> 新建预设</button>
        </div>
        <div class="ms-modal-list ms-ai-preset-list" data-batch-preset-list>${presets().map(renderPreset).join("") || empty}</div>`,
      buttons: [{ text: "关闭", value: null }],
      onShow($overlay) {
        $overlay.on("click", "[data-batch-preset-add]", async function () {
          await editPreset($overlay, null, null, this.dataset.batchPresetAdd === "current" ? currentText : "");
          updateCount($overlay);
        });
        $overlay.on("click", "[data-batch-preset-action]", async function () {
          const action = this.dataset.batchPresetAction;
          const $row = $(this).closest("[data-batch-preset-id]");
          if (action === "preview") {
            const expanded = this.getAttribute("aria-expanded") !== "true";
            this.setAttribute("aria-expanded", String(expanded));
            $row.find(".ms-qp-body, .ms-qp-arrow").toggleClass("open", expanded);
            return;
          }

          const preset = presets().find((item) => String(item.id) === $row[0].dataset.batchPresetId);
          if (!preset) return;
          if (action === "edit") {
            await editPreset($overlay, preset, $row);
          } else if (action === "delete") {
            const ok = await msConfirm(`确定删除「${preset.title}」预设吗？`, {
              title: "删除预设", dangerous: true, okText: "删除",
            });
            if (!ok) return;
            const list = presets();
            const index = list.findIndex((item) => item.id === preset.id);
            if (index < 0) return;
            list.splice(index, 1);
            saveData();
            const $neighbor = $row.next(".ms-qp-item").length ? $row.next() : $row.prev();
            const $list = $row.parent();
            $row.remove();
            if (!list.length) $list.html(empty);
            updateCount($overlay);
            const nextFocus = $neighbor.find('[data-batch-preset-action="preview"]')[0] ||
              $overlay.find('[data-batch-preset-add="new"]')[0];
            nextFocus?.focus({ preventScroll: true });
            toast("success", "已删除预设");
          }
        });
      },
    });
  }
