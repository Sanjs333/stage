async function deleteLastPair() {
  const lastId = getLastMessageId();
  if (lastId < 0) {
    toast("warning", "没有消息可以删除");
    return;
  }
  const idsToDelete = [lastId];
  if (lastId - 1 >= 0) {
    idsToDelete.push(lastId - 1);
  }
  await deleteChatMessages(idsToDelete, { refresh: "none" });
  idsToDelete.forEach(function (id) {
    $('#chat .mes[mesid="' + id + '"]').remove();
  });
  $("#chat .mes").removeClass("last_mes");
  $("#chat .mes").last().addClass("last_mes");
  var newLastId = getLastMessageId();
  if (newLastId >= 0) {
    await refreshOneMessage(newLastId);
  }
}

async function hideLastPair() {
  const lastId = getLastMessageId();
  if (lastId < 0) {
    toast("warning", "没有消息可以隐藏");
    return;
  }
  const idsToHide = [lastId];
  if (lastId - 1 >= 0) {
    idsToHide.push(lastId - 1);
  }
  await setChatMessages(
    idsToHide.map(function (id) {
      return { message_id: id, is_hidden: true };
    }),
    { refresh: "affected" },
  );
  toast("success", "已隐藏 " + idsToHide.length + " 条消息");
}

const stageLifetime = new AbortController();
let stageSuspended = false;
let stageReady = false;
const stageBindings = [];

// 酒馆助手在每次 pagehide 都会注销事件和宏，包括浏览器往返缓存。
function listenStageEvent(event, listener) {
  eventOn(event, listener);
  if (typeof eventRemoveListener === "function") {
    stageBindings.push(() => eventRemoveListener(event, listener));
  }
}

function registerStageMacro(pattern, replace) {
  const registration = registerMacroLike(pattern, replace);
  if (registration?.unregister) {
    // 同一回调由本实例统一注销，避免每次后退都在助手的 jQuery 事件队列里留一份。
    $(window).off("pagehide", registration.unregister);
    stageBindings.push(registration.unregister);
  }
}

function addScriptButton() {
  try {
    if (
      typeof appendInexistentScriptButtons === "function" &&
      typeof getButtonEvent === "function" &&
      typeof eventOn === "function"
    ) {
      appendInexistentScriptButtons([
        { name: "小剧场", visible: true },
        { name: "删除本轮", visible: true },
        { name: "隐藏本轮", visible: true },
      ]);
      listenStageEvent(getButtonEvent("小剧场"), togglePanel);
      listenStageEvent(getButtonEvent("删除本轮"), deleteLastPair);
      listenStageEvent(getButtonEvent("隐藏本轮"), hideLastPair);
    }
  } catch (e) {}
}

async function init() {
  if (_msShuttingDown) return;
  const ctx = getCtx();
  if (!ctx) {
    setTimeout(init, 500);
    return;
  }
  try {
    await prepareStageStorage(ctx, loadData);
  } catch (e) {
    if (_msShuttingDown) return;
    disableStageStorageWrites();
    console.error("[小剧场] 存储初始化失败", e);
    toast("error", "小剧场未启动：" + e.message + "。原有数据未被清空，请处理后刷新重试。", 12000);
    return;
  }
  if (_msShuttingDown) return;
  markTodayBirthdaysUnlocked();
  ensurePanelStyles();
  addMenuButton();
  stageReady = true;
  if (!stageSuspended) bindStageEvents();
  watchStageHost();
  startStageUpdates(stageLifetime.signal);
  if (data.settings.panelWasVisible) {
    window.requestAnimationFrame(function () {
      if (panelVisible || !data.settings.panelWasVisible) return;
      if (data.settings.collapseMode === "ball") showFloatBall();
      else showPanel();
    });
  }
  const birthdayTimer = setTimeout(function () {
    try {
      cleanOldDismissedBirthdays();
      var todays = getTodayBirthdayChars();
      if (todays.length > 0 && !panelVisible) {
        showPanel();
      }
    } catch (e) {
      console.warn("[小剧场] 生日自动打开失败", e);
    }
  }, 3500);
  const guidesTimer = setTimeout(async function () {
    try {
      await updateBuiltinGuidesFromRemote();
    } catch (e) {
      console.warn("[小剧场] 拉取远程指南失败，下次启动重试", e);
    }
  }, 15000);
  stageLifetime.signal.addEventListener("abort", () => {
    clearTimeout(birthdayTimer);
    clearTimeout(guidesTimer);
  }, { once: true });
}

function bindStageEvents() {
  addScriptButton();
  try {
    if (typeof eventOn === "function" && typeof tavern_events !== "undefined") {
      if (tavern_events.MESSAGE_SENT) listenStageEvent(tavern_events.MESSAGE_SENT, recordStageSentMessage);
      listenStageEvent(tavern_events.CHAT_CHANGED, function () {
        _inputAppendList = [];
        _onGenerationCleanup?.();
        _avatarPathCache = {};
        _invalidateCharGroupCache();
        if (panelVisible) {
          var vname = currentView().name;
          if (isStagePromptEditor(currentView()) || vname === "quick-phrase-edit") {
            return;
          }
          renderView();
        }
      });
      var _invalidateAvatarOnCharChange = function (forceImageReload) {
        _avatarPathCache = {};
        if (forceImageReload === true) {
          _avatarVersion = Date.now();
          _imgPreloaded.clear();
        }
        _invalidateLocalCharKeySet();
        _invalidateCharNameCache();
        _invalidateCharGroupCache();
        if (panelVisible) {
          var vname = currentView().name;
          if (
            isStagePromptEditor(currentView()) ||
            vname === "quick-phrase-edit" ||
            vname === "history-diff"
          ) {
            return;
          }
          try {
            renderView();
          } catch (e) {}
        }
      };
      if (tavern_events.CHARACTER_EDITED) {
        var _charEditDebounce = null;
        listenStageEvent(tavern_events.CHARACTER_EDITED, function () {
          if (_charEditDebounce) clearTimeout(_charEditDebounce);
          _charEditDebounce = setTimeout(function () {
            _charEditDebounce = null;
            _invalidateAvatarOnCharChange(true);
          }, 500);
        });
      }
      if (tavern_events.CHARACTER_DELETED) {
        listenStageEvent(tavern_events.CHARACTER_DELETED, function (info) {
          try {
            var deletedAvatar = info && info.character && info.character.avatar;
            if (deletedAvatar) {
              var _isOwnBd =
                data.settings.ownBirthdays &&
                data.settings.ownBirthdays[deletedAvatar] === true;
              if (
                data.settings.charBirthdays &&
                data.settings.charBirthdays[deletedAvatar] &&
                !_isOwnBd
              ) {
                delete data.settings.charBirthdays[deletedAvatar];
              }
              if (
                data.settings.charBirthdayMessages &&
                data.settings.charBirthdayMessages[deletedAvatar]
              ) {
                var _bdMsg = data.settings.charBirthdayMessages[deletedAvatar];
                if (_bdMsg && _bdMsg.versions) {
                  Object.keys(_bdMsg.versions).forEach(function (y) {
                    var _v = _bdMsg.versions[y];
                    if (_v && _v.isOwn !== true) {
                      delete _bdMsg.versions[y];
                    }
                  });
                  if (Object.keys(_bdMsg.versions).length === 0) {
                    delete data.settings.charBirthdayMessages[deletedAvatar];
                  }
                } else {
                  delete data.settings.charBirthdayMessages[deletedAvatar];
                }
              }
              if (
                data.settings.dismissedBirthdays &&
                data.settings.dismissedBirthdays[deletedAvatar]
              ) {
                delete data.settings.dismissedBirthdays[deletedAvatar];
              }
              if (
                data.settings.unlockedBirthdays &&
                data.settings.unlockedBirthdays[deletedAvatar]
              ) {
                delete data.settings.unlockedBirthdays[deletedAvatar];
              }
              if (Array.isArray(data.settings.recentBoundChars)) {
                data.settings.recentBoundChars =
                  data.settings.recentBoundChars.filter(function (k) {
                    return k !== deletedAvatar;
                  });
              }
              saveData();
            }
          } catch (e) {}
          _invalidateAvatarOnCharChange();
        });
      }
      if (tavern_events.CHARACTER_DUPLICATED) {
        listenStageEvent(
          tavern_events.CHARACTER_DUPLICATED,
          _invalidateAvatarOnCharChange,
        );
      }
      if (tavern_events.CHARACTER_RENAMED) {
        listenStageEvent(
          tavern_events.CHARACTER_RENAMED,
          function (old_avatar, new_avatar) {
            if (!old_avatar || !new_avatar || old_avatar === new_avatar) {
              _invalidateAvatarOnCharChange();
              return;
            }

            var changed = false;
            getCharFolders(old_avatar).forEach((folder) => {
              folder.character = new_avatar;
              changed = true;
            });
            for (const view of typeof viewStack === "undefined" ? [] : viewStack) {
              if (view.charKey === old_avatar) view.charKey = new_avatar;
              if (view.defaultCharacter === old_avatar) view.defaultCharacter = new_avatar;
            }

            data.prompts.forEach(function (p) {
              if (p.character === old_avatar) {
                p.character = new_avatar;
                changed = true;
              }
              if (moveStageCharacterUsage(p, old_avatar, new_avatar)) changed = true;
            });

            data.groups.forEach(function (g) {
              if (Array.isArray(g.charKeys)) {
                var i = g.charKeys.indexOf(old_avatar);
                if (i >= 0) {
                  if (g.charKeys.indexOf(new_avatar) < 0) {
                    g.charKeys[i] = new_avatar;
                  } else {
                    g.charKeys.splice(i, 1);
                  }
                  changed = true;
                }
              }

              if (Array.isArray(g.charDisplayOrder)) {
                var oi = g.charDisplayOrder.indexOf(old_avatar);
                if (oi >= 0) {
                  if (g.charDisplayOrder.indexOf(new_avatar) < 0) {
                    g.charDisplayOrder[oi] = new_avatar;
                  } else {
                    g.charDisplayOrder.splice(oi, 1);
                  }
                  changed = true;
                }
              }

              if (g.iconCharKey === old_avatar) {
                g.iconCharKey = new_avatar;
                changed = true;
              }
            });

            if (
              data.settings.charBirthdayMessages &&
              data.settings.charBirthdayMessages[old_avatar]
            ) {
              data.settings.charBirthdayMessages[new_avatar] =
                data.settings.charBirthdayMessages[old_avatar];
              delete data.settings.charBirthdayMessages[old_avatar];
              changed = true;
            }
            if (
              data.settings.charBirthdays &&
              data.settings.charBirthdays[old_avatar]
            ) {
              data.settings.charBirthdays[new_avatar] =
                data.settings.charBirthdays[old_avatar];
              delete data.settings.charBirthdays[old_avatar];
              changed = true;
            }
            if (
              data.settings.unlockedBirthdays &&
              data.settings.unlockedBirthdays[old_avatar]
            ) {
              data.settings.unlockedBirthdays[new_avatar] =
                data.settings.unlockedBirthdays[old_avatar];
              delete data.settings.unlockedBirthdays[old_avatar];
              changed = true;
            }
            if (
              data.settings.dismissedBirthdays &&
              data.settings.dismissedBirthdays[old_avatar]
            ) {
              data.settings.dismissedBirthdays[new_avatar] =
                data.settings.dismissedBirthdays[old_avatar];
              delete data.settings.dismissedBirthdays[old_avatar];
              changed = true;
            }

            if (Array.isArray(data.settings.recentBoundChars)) {
              data.settings.recentBoundChars =
                data.settings.recentBoundChars.map(function (k) {
                  return k === old_avatar ? new_avatar : k;
                });
              changed = true;
            }

            if (changed) {
              saveData();
            }

            _invalidateCharGroupCache();
            _invalidateAvatarOnCharChange();
          },
        );
      }
      if (tavern_events.CHARACTER_PAGE_LOADED) {
        listenStageEvent(
          tavern_events.CHARACTER_PAGE_LOADED,
          _invalidateAvatarOnCharChange,
        );
      }

      listenStageEvent(
        tavern_events.GENERATION_AFTER_COMMANDS,
        async function (type, option, dry_run) {
          if (dry_run) return;
          _stageInjectionUsage = null;
          _currentStagePrompts = [];

          var draftSkipsInjection = skipInjectionForStageDraft(type, option);
          if (_skipAllInjectForNextGeneration || draftSkipsInjection) {
            _clearInjectLock();
            return;
          }

          if (!data.settings.stageInjectEnabled) return;
          var stagePrompts = [];
          var sids = data.settings.stageSelectedIds || [];

          if (sids.length > 0) {
            sids.forEach(function (sid) {
              var sp = getPrompt(sid);
              if (sp) stagePrompts.push(sp);
            });
          }

          if (stagePrompts.length === 0) {
            var _pinnedSeq = resolvePinnedSequence();
            if (_pinnedSeq.length > 0) {
              _pinnedSeq.forEach(function (_pp) {
                stagePrompts.push(_pp);
              });
            }
          }
          if (
            stagePrompts.length === 0 &&
            data.settings.randomInject &&
            data.settings.randomInject.enabled
          ) {
            if (data.settings.randomInject.multiEnabled) {
              var rcount = parseInt(data.settings.randomInject.multiCount) || 2;
              var rps = getRandomStagePrompts(rcount);
              if (rps.length > 0) {
                rps.forEach(function (rp) {
                  stagePrompts.push(rp);
                });
              }
            } else {
              var rp = getRandomStagePrompt();
              if (rp) stagePrompts.push(rp);
            }
          }
          if (stagePrompts.length === 0) return;

          if (data.settings.stageInjectMode === "macro") {
            if (_macroInjectBusy) {
              if (!_macroBusyWarned) {
                _macroBusyWarned = true;
                toast(
                  "warning",
                  "检测到并发生成，本次已跳过小剧场宏注入，避免串台",
                );
              }
              return;
            }
            _macroInjectBusy = true;
            _macroBusyWarned = false;
            if (window._msMacroBusyTimer)
              clearTimeout(window._msMacroBusyTimer);
            window._msMacroBusyTimer = setTimeout(function () {
              window._msMacroBusyTimer = null;
              if (_macroInjectBusy) {
                _macroInjectBusy = false;
                _macroBusyWarned = false;
                console.warn("[小剧场] 宏注入锁超时自动解除");
              }
            }, 30000);
          }

          try {
            _currentStagePrompts = stagePrompts;
            _stageInjectionUsage = {
              ids: stagePrompts.map((p) => p.id),
              charKey: getCurrentCharKeySafe(),
              signal: option?.signal,
              texts: new Set(),
              recorded: false,
            };
            if (data.settings.stageInjectMode === "depth") {
              var allContent = substitudeMacros(
                buildStageContent(stagePrompts),
              );
              injectPrompts(
                [
                  {
                    id: "mini-stage-inject",
                    position: "in_chat",
                    depth: data.settings.stageInjectDepth || 0,
                    role: data.settings.stageInjectRole || "system",
                    content: allContent,
                  },
                ],
                { once: true },
              );
              rememberStageInjectionText(allContent);
              _macroInjectBusy = false;
            }
          } catch (err) {
            _stageInjectionUsage = null;
            _currentStagePrompts = [];
            _macroInjectBusy = false;
            console.error("[小剧场] 注入失败", err);
          }
        },
      );

      if (tavern_events.GENERATE_AFTER_DATA) {
        listenStageEvent(tavern_events.GENERATE_AFTER_DATA, recordStageInjectionRequest);
      }
      var _onGenerationCleanup = function () {
        _stageInjectionUsage = null;
        _currentStagePrompts = [];
        _skipAllInjectForNextGeneration = false;
        _macroInjectBusy = false;
        _macroBusyWarned = false;
        if (window._msMacroBusyTimer) {
          clearTimeout(window._msMacroBusyTimer);
          window._msMacroBusyTimer = null;
        }
        if (window._msInjectLockTimer) {
          clearTimeout(window._msInjectLockTimer);
          window._msInjectLockTimer = null;
        }
        updateInjectIndicator();
      };
      var _onGenerationEnded = function (message_id) {
        var usedIds = _stageInjectionUsage?.recorded ? new Set(_stageInjectionUsage.ids) : null;
        _onGenerationCleanup();
        if (
          data.settings.clearStageAfterGeneration !== true ||
          !usedIds
        ) {
          return;
        }
        var hasContent = false;
        try {
          var lastId = getLastMessageId();
          if (lastId >= 0) {
            var msgs = getChatMessages(lastId);
            if (
              msgs &&
              msgs[0] &&
              msgs[0].role === "assistant" &&
              typeof msgs[0].message === "string" &&
              msgs[0].message.trim().length > 0
            ) {
              hasContent = true;
            }
          }
        } catch (e) {}
        if (
          hasContent &&
          Array.isArray(data.settings.stageSelectedIds) &&
          data.settings.stageSelectedIds.length > 0
        ) {
          var remainingIds = data.settings.stageSelectedIds.filter((id) => !usedIds.has(id));
          if (remainingIds.length === data.settings.stageSelectedIds.length) return;
          data.settings.stageSelectedIds = remainingIds;
          saveData();
          if (panelVisible) {
            try {
              if (currentView().name === "preview") renderView();
              else if (!isStagePromptEditor(currentView())) refreshKeepingState();
            } catch (e) {}
          }
          updateInjectIndicator();
        }
      };
      listenStageEvent(tavern_events.GENERATION_ENDED, _onGenerationEnded);
      listenStageEvent(tavern_events.GENERATION_STOPPED, _onGenerationCleanup);
    }
  } catch (e) {}
  try {
    if (typeof registerMacroLike === "function") {
      registerStageMacro(/\{\{stage\}\}/gi, function (context, substring) {
        if (!data.settings.stageInjectEnabled) return "";
        if (_currentStagePrompts.length === 0) return "";
        if (data.settings.stageInjectMode !== "macro") return "";
        if (_currentStagePrompts.length === 1) {
          return rememberStageInjectionText(substitudeMacros(_currentStagePrompts[0].content || ""));
        }
        return rememberStageInjectionText(substitudeMacros(buildStageContent(_currentStagePrompts)));
      });
      registerStageMacro(
        /\{\{stage_prompt\}\}/gi,
        function (context, substring) {
          if (!data.settings.stageInjectEnabled) return "";
          if (_currentStagePrompts.length === 0) return "";
          if (data.settings.stageInjectMode !== "macro") return "";
          return rememberStageInjectionText(substitudeMacros(buildStageContent(_currentStagePrompts)));
        },
      );
      registerStageMacro(/\{\{stage_title\}\}/gi, function (context, substring) {
        if (!data.settings.stageInjectEnabled) return "";
        if (_currentStagePrompts.length === 0) return "";
        return _currentStagePrompts
          .map(function (p) {
            return p.title || "";
          })
          .join(", ");
      });
    }
  } catch (e) {}
  stageBindings.push(() => clearTimeout(_charEditDebounce));
}

function watchStageHost() {
  const { signal } = stageLifetime;
  let themeDebounce;
  try {
    window._msThemeObs?.disconnect();
    const themeObs = new MutationObserver(function () {
      if (!panelVisible) return;
      clearTimeout(themeDebounce);
      themeDebounce = setTimeout(function () {
        if (panelVisible) syncStageTheme();
      }, 300);
    });
    for (const host of new Set([getThemeVarWin(), window.parent, window])) {
      try {
        const { documentElement, body } = host.document;
        for (const el of [documentElement, body]) {
          if (el) themeObs.observe(el, { attributes: true, attributeFilter: ["style", "class"] });
        }
      } catch (e) {}
    }
    window._msThemeObs = themeObs;
  } catch (e) {}
  try {
    var _msLastTheme = getCurrentThemeName();
    if (window._msThemePoll) clearInterval(window._msThemePoll);
    window._msThemePoll = setInterval(function () {
      if (!panelVisible) return;
      var cur = getCurrentThemeName();
      if (cur !== _msLastTheme) {
        _msLastTheme = cur;
        syncStageTheme();
      }
    }, 1000);
  } catch (e) {}
  window.addEventListener("resize", function () {
    const $p = $("#" + PANEL_ID);
    if (!$p.length || !panelVisible || $p.is(".ms-panel-fullscreen,.ms-focus-mode,.ms-bd-editor-mode,.ms-modal-expand-mode,.ms-fs-editor-mode,[data-ms-kb]")) return;
    const el = $p[0];
    const w =
      ($p[0].ownerDocument && $p[0].ownerDocument.defaultView) || window;
    const rect = el.getBoundingClientRect();
    if (rect.top > w.innerHeight - 50)
      el.style.setProperty(
        "top",
        Math.max(0, w.innerHeight - 80) + "px",
        "important",
      );
    if (rect.left > w.innerWidth - 60)
      el.style.setProperty(
        "left",
        Math.max(0, w.innerWidth - 100) + "px",
        "important",
      );
  }, { signal });
  const storageHost = stageStorageHost() || window;
  function saveWhenHidden() {
    if (storageHost.document.visibilityState === "hidden") saveStageBeforeHide();
  }
  function warnUnsaved(event) {
    if (!hasPendingStageStorage()) return;
    void flushSave();
    event.preventDefault();
    event.returnValue = "";
  }
  storageHost.document.addEventListener("visibilitychange", saveWhenHidden, { signal });
  storageHost.addEventListener("beforeunload", warnUnsaved, { signal });
  signal.addEventListener("abort", () => {
    clearTimeout(themeDebounce);
    clearInterval(window._msThemePoll);
    window._msThemeObs?.disconnect();
    window._msThemeObs = null;
  }, { once: true });
}

function saveStageBeforeHide() {
  pendingEditDraft?.();
  if (_draftSaveTimer) {
    clearTimeout(_draftSaveTimer);
    _draftSaveTimer = null;
    saveData();
  }
  void flushSave();
}

window.addEventListener("pagehide", (event) => {
  if (_msShuttingDown) return;
  stageSuspended = event.persisted;
  for (const unbind of stageBindings.splice(0)) {
    try { unbind(); } catch (e) { console.warn("[小剧场] 解除事件绑定失败", e); }
  }
  if (stageReady) {
    try { saveStageBeforeHide(); } catch (e) { console.error("[小剧场] 离开时保存失败", e); }
  }
  if (stageSuspended) return;

  abortActiveFetches();
  stageLifetime.abort();
  panelVisible = false;
  clearTimeout(window._msMacroBusyTimer);
  clearTimeout(window._msInjectLockTimer);
  clearTimeout(longPressTimer);
  clearTimeout(_searchTimer);
  removeEscHandler();
  for (const cleanup of [activeDropdownCleanup, bindReorderDrag._cleanup, closeTransferStation, removeStageRoots]) {
    try { cleanup?.(); } catch (e) { console.warn("[小剧场] 清理界面失败", e); }
  }
}, { signal: stageLifetime.signal });

window.addEventListener("pageshow", (event) => {
  if (!event.persisted || !stageSuspended) return;
  stageSuspended = false;
  if (!stageReady) return;
  restoreStageRoots();
  bindStageEvents();
}, { signal: stageLifetime.signal });

if (typeof $ !== "undefined" && getCtx()) $(init);
else {
  let att = 0;
  const w = setInterval(() => {
    att++;
    if (typeof $ !== "undefined" && getCtx()) {
      clearInterval(w);
      $(init);
    } else if (att > 40) clearInterval(w);
  }, 500);
  stageLifetime.signal.addEventListener("abort", () => clearInterval(w), { once: true });
}
