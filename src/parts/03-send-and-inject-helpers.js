  function sendToInput(id) {
    const p = getPrompt(id);
    if (!p) return;
    try {
      const $ta = $("#send_textarea");
      if (!$ta.length) {
        toast("error", "找不到输入框");
        return;
      }
      var ta = $ta[0];
      var oldVal = ta.value || "";
      var start = ta.selectionStart || 0;
      var end = ta.selectionEnd || 0;
      if (_inputAppendList.length > 0) {
        var lastItem = _inputAppendList[_inputAppendList.length - 1];
        if (oldVal.indexOf(lastItem.content) < 0) {
          _inputAppendList = [];
        }
      }
      const content = p.content.replace(/\r\n?/g, "\n");
      var insertText;
      var retroLabel = "";
      var retroOldContent = "";
      if (_inputAppendList.length === 0) {
        insertText = content;
      } else {
        var num = _inputAppendList.length + 1;
        var label = "【任务" + num + " | " + (p.title || "未命名") + "】\n";
        var beforeChars = oldVal.substring(Math.max(0, start - 2), start);
        var prefix;
        if (start === 0) {
          prefix = "";
        } else if (beforeChars.endsWith("\n\n")) {
          prefix = "";
        } else if (beforeChars.endsWith("\n")) {
          prefix = "\n";
        } else {
          prefix = "\n\n";
        }
        insertText = prefix + label + content;
        if (_inputAppendList.length === 1) {
          var firstItem = _inputAppendList[0];
          var firstLabel =
            "【任务1 | " + (firstItem.title || "未命名") + "】\n";
          if (firstItem.content && firstItem.content.indexOf(firstLabel) < 0) {
            retroLabel = firstLabel;
            retroOldContent = firstItem.content;
          }
        }
      }
      var workingVal = oldVal;
      var workingStart = start;
      var workingEnd = end;
      if (retroLabel && retroOldContent) {
        var firstIdx = workingVal.indexOf(retroOldContent);
        if (firstIdx >= 0) {
          workingVal =
            workingVal.substring(0, firstIdx) +
            retroLabel +
            workingVal.substring(firstIdx);
          var labelLen = retroLabel.length;
          if (workingStart >= firstIdx) workingStart += labelLen;
          if (workingEnd >= firstIdx) workingEnd += labelLen;
          _inputAppendList[0].content = retroLabel + retroOldContent;
        }
      }
      var newVal =
        workingVal.substring(0, workingStart) +
        insertText +
        workingVal.substring(workingEnd);
      $ta.val(newVal).trigger("input").trigger("focus");
      var newCursor = workingStart + insertText.length;
      ta.setSelectionRange(newCursor, newCursor);
      _inputAppendList.push({ id: p.id, title: p.title, content: insertText, promptText: p.content });
    } catch (e) {
      toast("error", "操作失败");
    }
  }

  function sendAndGenerate(id) {
    const p = getPrompt(id);
    if (!p) return;
    let directSend = null;
    try {
      const message = substitudeMacros(p.content);
      if (!stageUsageText(message)) return;
      if (typeof createChatMessages === "function") {
        directSend = { text: stageUsageText(message) };
        _stageDirectSends.add(directSend);
        const charKey = getCurrentCharKeySafe();
        createChatMessages([{ role: "user", message }])
          .then(() => {
            recordStagePromptUses([p.id], charKey);
            if (typeof triggerSlash === "function") {
              _setupInjectLock();
              triggerSlash("/trigger await=true").finally(_clearInjectLock).catch(() => {});
            }
            autoCollapsePanel();
          })
          .catch(() => {
            _clearInjectLock();
            toast("error", "发送失败");
          })
          .finally(() => _stageDirectSends.delete(directSend));
      } else {
        const $ta = $("#send_textarea");
        if (!$ta.length || !$("#send_but").length) {
          toast("error", "找不到输入框或发送按钮");
          return;
        }
        $ta.val(message).trigger("input");
        const draft = [{
          id: p.id, title: p.title, content: message, promptText: message, skipInjection: true,
        }];
        _inputAppendList = draft;
        setTimeout(() => {
          if (_inputAppendList !== draft || $ta.val() !== message) return;
          $("#send_but").trigger("click");
        }, 100);
        autoCollapsePanel();
      }
    } catch (e) {
      if (directSend) {
        _stageDirectSends.delete(directSend);
        _clearInjectLock();
      }
      toast("error", "发送失败");
    }
  }

  const _stageDirectSends = new Set();
  let _stageInjectionUsage = null;

  function stageUsageText(value) {
    return typeof value === "string" ? value.replace(/\s+/g, " ").trim() : "";
  }

  function recordStageSentMessage(messageId) {
    if (!_inputAppendList.length || typeof getChatMessages !== "function") return;
    let message;
    try {
      message = getChatMessages(messageId)?.[0];
    } catch (e) {
      return;
    }
    if (message?.role !== "user") return;
    const sent = stageUsageText(message.message);
    // Direct sends are recorded by their own successful createChatMessages call.
    for (const direct of _stageDirectSends) {
      if (direct.text === sent) return;
    }
    const matches = matchStageDraft(sent, true);
    // A different send (e.g. a slash command) may leave the textarea draft intact.
    if (matches.length || !matchStageDraft($("#send_textarea").val()).length) {
      _inputAppendList = [];
    }
    recordStagePromptUses(matches.map(({ id }) => id), getCurrentCharKeySafe());
  }

  function matchStageDraft(value, sent = false) {
    // The host expands character/persona names on send. Do not re-run arbitrary macros.
    const host = sent && typeof SillyTavern !== "undefined" ? SillyTavern : null;
    function draftText(text) {
      if (typeof text !== "string" || !host) return stageUsageText(text);
      return stageUsageText(text.replace(/\{\{(user|char)\}\}/gi, (macro, key) => {
        return (key.toLowerCase() === "user" ? host.name1 : host.name2) || macro;
      }));
    }
    const candidates = _inputAppendList.map((item) => ({
      item,
      text: draftText(item.promptText),
      labeled: draftText(item.content),
    })).filter(({ text }) => text).sort((a, b) => b.text.length - a.text.length);
    let unmatched = stageUsageText(value);
    const matches = [];
    // Prefer the task label when identical bodies belong to distinct entries.
    function match(candidate, text) {
      const pos = unmatched.indexOf(text);
      if (pos < 0) return false;
      matches.push(candidate.item);
      unmatched = unmatched.slice(0, pos) + "\0" + unmatched.slice(pos + text.length);
      return true;
    }
    const remaining = candidates.filter((c) => c.labeled === c.text || !match(c, c.labeled));
    remaining.forEach((c) => match(c, c.text));
    return matches;
  }

  function skipInjectionForStageDraft(type, options) {
    if (!_inputAppendList.length || options?.automatic_trigger || options?.depth ||
        ![undefined, "normal", "continue"].includes(type)) return false;
    // The host still has the draft when GENERATION_AFTER_COMMANDS fires.
    _inputAppendList = matchStageDraft($("#send_textarea").val());
    const selected = data.settings.stageSelectedIds || [];
    return _inputAppendList.some((item) => item.skipInjection || selected.includes(item.id));
  }

  function rememberStageInjectionText(content) {
    const text = stageUsageText(content);
    if (text && _stageInjectionUsage && !_stageInjectionUsage.recorded) {
      _stageInjectionUsage.texts.add(text);
    }
    return content;
  }

  function stageRequestText(value) {
    if (Array.isArray(value)) return value.flatMap(stageRequestText);
    if (typeof value === "string") return [stageUsageText(value)];
    if (value && typeof value === "object") return stageRequestText(value.content ?? value.text);
    return [];
  }

  function recordStageInjectionRequest(request, dryRun) {
    const usage = _stageInjectionUsage;
    if (dryRun || !usage || usage.recorded || usage.signal?.aborted || !usage.texts.size) return;
    const requestText = stageRequestText(request?.prompt ?? request?.input ?? request);
    if (![...usage.texts].some((text) => requestText.some((part) => part.includes(text)))) return;
    usage.recorded = true;
    recordStagePromptUses(usage.ids, usage.charKey);
  }

  var _renderMdCache = new Map();
