function buildExportPayload(
  exportPrompts,
  includeGroups,
  includeTags,
  includeHistory,
  includeCharacter,
  includeCharGroups,
) {
  const gidSet = new Set(exportPrompts.map((p) => p.groupId).filter(Boolean));
  const exportGroups = includeGroups
    ? data.groups.filter((g) => gidSet.has(g.id)).map((g) => {
        if (includeCharacter) return g;
        const copy = { ...g, charKeys: [], charDisplayOrder: [], iconCharKey: "" };
        if (copy.iconMode === "char") copy.iconMode = "group";
        return copy;
      })
    : [];
  const tagIds = new Set();
  exportPrompts.forEach((p) =>
    (p.tags || []).forEach((tid) => tagIds.add(tid)),
  );
  const exportTags = includeTags
    ? data.settings.definedTags.filter((t) => tagIds.has(t.id))
    : [];
  const finalPrompts = exportPrompts.map((p) => {
    const cp = { ...p };
    if (!includeGroups) cp.groupId = cp.subGroupId = null;
    if (!includeHistory) delete cp.history;
    cp.usageByCharacter = {};
    delete cp.charFolderId;
    delete cp.charFolderName;
    delete cp.charFolderPosition;
    if (!includeCharacter || !cp.character) {
      cp.character = "";
      delete cp.character_name;
      delete cp.charOrder;
    } else {
      cp.character_name = getCharDisplayName(cp.character);
      const folder = p.charFolderId && getCharFolder(cp.character, p.charFolderId);
      if (folder) {
        cp.charFolderName = folder.name;
        cp.charFolderPosition = getCharFolders(cp.character).findIndex((f) => f.id === folder.id);
      }
    }
    cp.pinned = false;
    cp.starred = false;
    cp.lastUsedAt = null;
    cp.usageCount = 0;
    delete cp._lastSubFingerprint;
    delete cp._lastSubMeta;
    return cp;
  });
  var exportCharGroups = [];
  if (includeCharGroups && includeCharacter) {
    var involvedKeys = new Set();
    exportPrompts.forEach(function (p) {
      if (p.character) involvedKeys.add(p.character);
    });
    getIPGroups().forEach(function (cg) {
      var matchedKeys = (cg.charKeys || []).filter(function (k) {
        return involvedKeys.has(k);
      });
      if (matchedKeys.length > 0) {
        exportCharGroups.push({
          id: cg.id,
          name: cg.name,
          color: cg.color,
          note: cg.note || "",
          defaultAuthor: cg.defaultAuthor || "",
          stagePrefix: cg.stagePrefix || "",
          multiStagePrefix: cg.multiStagePrefix || "",
          iconMode: cg.iconMode || "group",
          iconUrl: cg.iconUrl || "",
          iconCharKey: cg.iconCharKey || "",
          charKeys: matchedKeys,
          charDisplayOrder: Array.isArray(cg.charDisplayOrder)
            ? cg.charDisplayOrder.filter(function (k) {
                return matchedKeys.indexOf(k) >= 0;
              })
            : [],
          subGroupEnabled: cg.subGroupEnabled === true,
          subGroups: Array.isArray(cg.subGroups)
            ? JSON.parse(JSON.stringify(cg.subGroups))
            : [],
          multiPrefixEnabled: cg.multiPrefixEnabled === true,
          prefixTemplates: Array.isArray(cg.prefixTemplates)
            ? JSON.parse(JSON.stringify(cg.prefixTemplates))
            : [],
          prefixAssignments:
            cg.prefixAssignments && typeof cg.prefixAssignments === "object"
              ? Object.assign({}, cg.prefixAssignments)
              : {},
        });
      }
    });
  }
  var exportBdMessages = {};
  var exportBdDates = {};
  if (includeCharacter) {
    var involvedKeys = new Set();
    exportPrompts.forEach(function (p) {
      if (p.character) involvedKeys.add(p.character);
    });
    if (includeCharGroups) {
      exportCharGroups.forEach(function (cg) {
        (cg.charKeys || []).forEach(function (k) {
          involvedKeys.add(k);
        });
      });
    }
    involvedKeys.forEach(function (k) {
      if (data.settings.charBirthdayMessages) {
        var mm = data.settings.charBirthdayMessages[k];
        if (mm && mm.versions) {
          var hasAny = Object.keys(mm.versions).some(function (y) {
            var v = mm.versions[y];
            return v && (v.message || "").trim();
          });
          if (hasAny) exportBdMessages[k] = mm;
        } else if (mm && (mm.message || "").trim()) {
          exportBdMessages[k] = {
            versions: {
              default: {
                message: mm.message || "",
                authorName: mm.authorName || "",
                contentType: mm.contentType || "text",
                updatedAt: mm.updatedAt || 0,
                isOwn: mm.isOwn === true,
                year: "default",
              },
            },
          };
        }
      }
      if (data.settings.charBirthdays && data.settings.charBirthdays[k]) {
        exportBdDates[k] = data.settings.charBirthdays[k];
      }
    });
  }
  return {
    _miniStage: true,
    version: 3,
    exportedAt: new Date().toISOString(),
    groups: exportGroups,
    prompts: finalPrompts,
    tags: exportTags,
    charGroups: exportCharGroups,
    charBirthdayMessages: exportBdMessages,
    charBirthdays: exportBdDates,
  };
}

function downloadJSON(obj, filename) {
  const json = JSON.stringify(obj, null, 2);
  const blob = new Blob([json], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  let targetDoc = document;
  try {
    if (
      window.parent &&
      window.parent.document &&
      window.parent.document.body
    ) {
      targetDoc = window.parent.document;
    }
  } catch (e) {}
  const a = targetDoc.createElement("a");
  a.href = url;
  a.download = filename;
  a.style.cssText =
    "position:fixed;left:-9999px;top:-9999px;opacity:0;pointer-events:none;";
  targetDoc.body.appendChild(a);
  a.click();
  setTimeout(() => {
    try {
      targetDoc.body.removeChild(a);
    } catch (e) {}
    URL.revokeObjectURL(url);
  }, 1000);
}

function doExportSingle(pr) {
  navigateTo({ name: "export-single-options", promptId: pr.id });
}

function doExportCharacter({ charKey, charFolderId }) {
  const folder = getCharFolder(charKey, charFolderId);
  if (!charKey || (charFolderId && !folder) || !getCharacterViewPrompts({ charKey, charFolderId }).length) {
    toast("warning", "当前范围没有剧场");
    return;
  }
  navigateTo({
    name: "export-group-options", charKey, charFolderId,
    groupName: getCharDisplayName(charKey) + (folder ? " / " + folder.name : ""),
  });
}

function doExportGroup(groupId) {
  const g = getGroup(groupId);
  const prompts = getPromptsInGroup(groupId);
  if (prompts.length === 0) {
    toast("warning", "该分组没有剧场");
    return;
  }
  navigateTo({
    name: "export-group-options",
    groupId,
    groupName: g ? g.name : "未知",
  });
}

function doImport(file) {
  const reader = new FileReader();
  reader.onload = function (e) {
    try {
      const imported = JSON.parse(e.target.result);
      if (imported && imported.format === "mini-stage-backup") {
        confirmStageBackupRestore(imported);
        return;
      }
      if (!imported.prompts && !imported.groups)
        throw new Error("无效的小剧场数据");
      navigateTo({
        name: "import-confirm",
        importedGroups: imported.groups || [],
        importedPrompts: imported.prompts || [],
        importedTags: imported.tags || [],
        importedCharGroups: imported.charGroups || [],
        importedBdMessages: imported.charBirthdayMessages || {},
        importedBdDates: imported.charBirthdays || {},
      });
    } catch (err) {
      toast("error", "文件解析失败: " + err.message);
    }
  };
  reader.readAsText(file);
}

function executeImport(
  mode,
  ig,
  ip,
  itags,
  useGroups,
  useTags,
  targetGroupId,
  icgs,
  useCharGroups,
  ibdmsgs,
  ibddates,
) {
  icgs = icgs || [];
  ibdmsgs = ibdmsgs || {};
  ibddates = ibddates || {};
  var _importNameMap = _buildLocalNameIndex();
  var importBdDateConflicts = [];
  var importBdMsgConflicts = [];
  var sgidMap = {};
  function _sgKey(gid, sgid) {
    return (gid || "") + "|" + (sgid || "");
  }
  ip.forEach(function (p) {
    normalizeStagePromptUsage(p);
    _rebindPromptChar(p, _importNameMap);
    // 角色文件夹 ID 仅在本地有效，先按重绑后的角色和名称匹配。
    delete p.charFolderId;
    if (!p.character || !Number.isFinite(p.charOrder)) delete p.charOrder;
  });
  const incomingFolders = ip.filter((p) => p.character && typeof p.charFolderName === "string" && p.charFolderName.trim());
  incomingFolders.sort((a, b) => (a.charFolderPosition || 0) - (b.charFolderPosition || 0));
  incomingFolders.forEach((p) => {
    const name = p.charFolderName.trim();
    const folder = getCharFolders(p.character).find((f) => f.name === name) || createCharFolder(p.character, name);
    if (folder) p.charFolderId = folder.id;
  });
  ip.forEach((p) => {
    delete p.charFolderName;
    delete p.charFolderPosition;
  });
  if (icgs && icgs.length > 0) {
    icgs.forEach(function (icg) {
      if (!Array.isArray(icg.charKeys)) return;
      icg.charKeys = icg.charKeys.map(function (k) {
        return _rebindLostKeyByName(k, _importNameMap);
      });
    });
  }
  function applyImportCharGroups(cleanFirst) {
    if (!useCharGroups || icgs.length === 0) return;
    if (cleanFirst) {
      data.groups.forEach(function (gg) {
        if (Array.isArray(gg.charKeys)) gg.charKeys = [];
      });
    }
    icgs.forEach(function (icg) {
      if (!icg.name) return;
      var importKeys = Array.isArray(icg.charKeys)
        ? icg.charKeys.filter(function (k, idx, arr) {
            return k && arr.indexOf(k) === idx;
          })
        : [];
      if (importKeys.length === 0) return;
      var existing = data.groups.find(function (gg) {
        return gg.name === icg.name;
      });
      if (existing) {
        if (!Array.isArray(existing.charKeys)) existing.charKeys = [];
        importKeys.forEach(function (k) {
          data.groups.forEach(function (other) {
            if (other === existing) return;
            if (!Array.isArray(other.charKeys)) return;
            var oi = other.charKeys.indexOf(k);
            if (oi >= 0) other.charKeys.splice(oi, 1);
          });
          if (existing.charKeys.indexOf(k) < 0) existing.charKeys.push(k);
        });
        var _cgSgMap = mergeSubGroupsByName(existing, icg);
        Object.keys(_cgSgMap).forEach(function (k) {
          sgidMap[_sgKey(icg.id, k)] = _cgSgMap[k];
        });
        if (!existing.stagePrefix && icg.stagePrefix)
          existing.stagePrefix = icg.stagePrefix;
        if (!existing.multiStagePrefix && icg.multiStagePrefix)
          existing.multiStagePrefix = icg.multiStagePrefix;
        if (mode !== "append") {
          if (icg.color !== undefined) existing.color = icg.color;
          if (icg.note !== undefined) existing.note = icg.note;
          if (icg.defaultAuthor !== undefined)
            existing.defaultAuthor = icg.defaultAuthor;
          if (icg.iconMode !== undefined) existing.iconMode = icg.iconMode;
          if (icg.iconUrl !== undefined) existing.iconUrl = icg.iconUrl;
          if (icg.iconCharKey !== undefined)
            existing.iconCharKey = icg.iconCharKey;
          if (Array.isArray(icg.charDisplayOrder)) {
            existing.charDisplayOrder = icg.charDisplayOrder.slice();
          }
          if (icg.multiPrefixEnabled !== undefined)
            existing.multiPrefixEnabled = icg.multiPrefixEnabled === true;
          if (Array.isArray(icg.prefixTemplates))
            existing.prefixTemplates = JSON.parse(
              JSON.stringify(icg.prefixTemplates),
            );
          if (
            icg.prefixAssignments &&
            typeof icg.prefixAssignments === "object"
          )
            existing.prefixAssignments = Object.assign(
              {},
              icg.prefixAssignments,
            );
        } else {
          if (
            Array.isArray(icg.charDisplayOrder) &&
            icg.charDisplayOrder.length > 0
          ) {
            if (!Array.isArray(existing.charDisplayOrder))
              existing.charDisplayOrder = [];
            icg.charDisplayOrder.forEach(function (k) {
              if (existing.charDisplayOrder.indexOf(k) < 0)
                existing.charDisplayOrder.push(k);
            });
          }
        }
      } else {
        var newG = _buildIPGroupFromImport(icg);
        importKeys.forEach(function (k) {
          data.groups.forEach(function (other) {
            if (!Array.isArray(other.charKeys)) return;
            var oi = other.charKeys.indexOf(k);
            if (oi >= 0) other.charKeys.splice(oi, 1);
          });
          if (newG.charKeys.indexOf(k) < 0) newG.charKeys.push(k);
        });
        data.groups.push(newG);
      }
    });
  }
  let importMsg = "导入完成";
  if (mode === "replace") {
    var _replaceKeys = new Set();
    ip.forEach(function (p) {
      if (p.character) _replaceKeys.add(p.character);
    });
    (icgs || []).forEach(function (icg) {
      (icg.charKeys || []).forEach(function (k) {
        _replaceKeys.add(k);
      });
    });
    Object.keys(ibdmsgs || {}).forEach(function (k) {
      _replaceKeys.add(k);
    });
    Object.keys(ibddates || {}).forEach(function (k) {
      _replaceKeys.add(k);
    });
    _replaceKeys.forEach(function (k) {
      if (data.settings.charBirthdays) delete data.settings.charBirthdays[k];
      if (data.settings.charBirthdayMessages)
        delete data.settings.charBirthdayMessages[k];
      if (data.settings.ownBirthdays) delete data.settings.ownBirthdays[k];
      if (data.settings.unlockedBirthdays)
        delete data.settings.unlockedBirthdays[k];
      if (data.settings.dismissedBirthdays)
        delete data.settings.dismissedBirthdays[k];
    });
    const replaceTagIdMap = {};
    if (useTags && itags.length) {
      // 同名标签保留本地 ID，避免断开剧场引用。
      itags.forEach(function (t) {
        var _localSame = data.settings.definedTags.find(function (lt) {
          return normalizeTagName(lt.name) === normalizeTagName(t.name);
        });
        if (_localSame) {
          // 按字段赋值而非 Object.assign：导入文件是用户提供的任意 JSON，
          // 整体合并会把未知字段一起带进本地标签数据里
          _localSame.name = t.name;
          if (t.color) _localSame.color = t.color;
          replaceTagIdMap[t.id] = _localSame.id;
        } else {
          var nt = Object.assign({}, t, { id: t.id || uid() });
          data.settings.definedTags.push(nt);
          replaceTagIdMap[t.id] = nt.id;
        }
      });
    }
    var replaceGidMap = {};
    var replacedLocalGids = new Set();
    if (useGroups && ig.length > 0) {
      ig.forEach(function (impG) {
        // sourceId 优先区分本地同名分组，仅用于导入匹配。
        var ex = impG.sourceId
          ? data.groups.find(function (g) {
              return g.id === impG.sourceId;
            })
          : null;
        if (!ex) {
          ex = data.groups.find(function (g) {
            return g.name === impG.name;
          });
        }
        var _impSubs = Array.isArray(impG.subGroups)
          ? JSON.parse(JSON.stringify(impG.subGroups))
          : [];
        if (ex) {
          replacedLocalGids.add(ex.id);
          Object.assign(ex, impG, { id: ex.id });
          delete ex.sourceId;
          ex.subGroups = _impSubs;
          ex.subGroupEnabled = _impSubs.length > 0;
          replaceGidMap[impG.id] = ex.id;
        } else {
          var newG = Object.assign({}, impG, { id: uid() });
          delete newG.sourceId;
          newG.subGroups = _impSubs;
          newG.subGroupEnabled = _impSubs.length > 0;
          data.groups.push(newG);
          replaceGidMap[impG.id] = newG.id;
        }
      });
    }
    if (useGroups && replacedLocalGids.size > 0) {
      data.prompts = data.prompts.filter(function (p) {
        return !replacedLocalGids.has(p.groupId);
      });
    } else if (!useGroups && targetGroupId) {
      data.prompts = data.prompts.filter(function (p) {
        return p.groupId !== targetGroupId;
      });
    }
    // 角色专属与未分组互不覆盖。导入单个角色文件夹也不清空角色的其它条目。
    const withoutGroup = ip.filter((p) => useGroups ? !replaceGidMap[p.groupId] : !targetGroupId);
    const replaceUngrouped = !useGroups && withoutGroup.some((p) => !p.character);
    const replacedCharacterIds = new Map();
    withoutGroup.forEach((p) => {
      if (!p.character) return;
      if (!replacedCharacterIds.has(p.character)) replacedCharacterIds.set(p.character, new Set());
      const ids = replacedCharacterIds.get(p.character);
      if (p.id) ids.add(p.id);
      if (p.sourceId) ids.add(p.sourceId);
    });
    data.prompts = data.prompts.filter((p) => {
      if (p.groupId && getGroup(p.groupId)) return true;
      if (replaceUngrouped && isStageUngrouped(p)) return false;
      const ids = replacedCharacterIds.get(p.character);
      return !ids || (!ids.has(p.id) && !ids.has(p.sourceId));
    });
    const localIds = new Set(data.prompts.map((p) => p.id));
    data.subscriptions.forEach(function (s) {
      if (
        s.targetGroupId &&
        !data.groups.find(function (g) {
          return g.id === s.targetGroupId;
        })
      ) {
        s.targetGroupId = null;
      }
    });
    ip.forEach(function (p) {
      var np = Object.assign({}, p, {
        id: p.id && !localIds.has(p.id) ? p.id : uid(),
        sourceId: p.sourceId || p.id || null,
        tags: useTags
          ? (p.tags || []).map(function (tid) {
              return replaceTagIdMap[tid] || tid;
            })
          : [],
        author: p.author || "",
        pinned: p.pinned || false,
        usageCount: p.usageCount || 0,
        history: p.history || [],
      });
      if (np.character && !isLocalCharKey(np.character)) {
        np.usageByCharacter = {};
      }
      np.fingerprint = contentFingerprint(np);
      if (useGroups) {
        np.groupId = replaceGidMap[p.groupId] || null;
        np.subGroupId = np.groupId ? p.subGroupId || null : null;
      } else {
        np.groupId = targetGroupId || null;
        np.subGroupId = null;
      }
      localIds.add(np.id);
      data.prompts.push(np);
    });
  } else if (mode === "merge") {
    const sourceIdIndex = {};
    data.prompts.forEach((p) => {
      if (p.sourceId && !sourceIdIndex[p.sourceId])
        sourceIdIndex[p.sourceId] = p;
    });
    data.prompts.forEach((p) => {
      if (!sourceIdIndex[p.id]) sourceIdIndex[p.id] = p;
    });
    const existFingerprints = new Set(
      data.prompts.map((p) => {
        if (!p.fingerprint) {
          p.fingerprint = contentFingerprint(p);
        }
        return p.fingerprint;
      }),
    );
    const gidMap = {};
    if (useGroups) {
      ig.forEach((g) => {
        // 优先用 sourceId 区分本地同名分组。
        let ex = g.sourceId
          ? data.groups.find((eg) => eg.id === g.sourceId)
          : null;
        if (!ex) ex = data.groups.find((eg) => eg.name === g.name);
        if (ex) {
          gidMap[g.id] = ex.id;
          var _m = mergeSubGroupsByName(ex, g);
          Object.keys(_m).forEach(function (k) {
            sgidMap[_sgKey(g.id, k)] = _m[k];
          });
        } else {
          const ng = { ...g, id: uid() };
          delete ng.sourceId;
          ng.subGroups = Array.isArray(g.subGroups)
            ? JSON.parse(JSON.stringify(g.subGroups))
            : [];
          ng.subGroupEnabled = ng.subGroups.length > 0;
          data.groups.push(ng);
          gidMap[g.id] = ng.id;
          ng.subGroups.forEach(function (sg) {
            sgidMap[_sgKey(g.id, sg.id)] = sg.id;
          });
        }
      });
    }
    const tagIdMap = {};
    if (useTags && itags.length) {
      itags.forEach((t) => {
        const ex = findTagByName(t.name);
        if (ex) tagIdMap[t.id] = ex.id;
        else {
          const nt = { ...t, id: uid() };
          data.settings.definedTags.push(nt);
          tagIdMap[t.id] = nt.id;
        }
      });
    }
    let addedCount = 0,
      updatedCount = 0,
      skippedCount = 0;
    ip.forEach((p) => {
      const importSourceId = p.sourceId || p.id;
      const fp = contentFingerprint(p);
      const existingBySource = sourceIdIndex[importSourceId];
      if (existingBySource) {
        if (existingBySource.character === p.character && p.character) {
          if (p.charFolderId) existingBySource.charFolderId = p.charFolderId;
          if (Number.isFinite(p.charOrder)) existingBySource.charOrder = p.charOrder;
        }
        const existingFp =
          existingBySource.fingerprint || contentFingerprint(existingBySource);
        if (fp === existingFp && (typeof p.description !== "string" || p.description === (existingBySource.description || ""))) {
          skippedCount++;
          return;
        }
        existingBySource.title = p.title || existingBySource.title;
        existingBySource.content =
          p.content !== undefined ? p.content : existingBySource.content;
        if (typeof p.description === "string") existingBySource.description = p.description;
        existingBySource.author = p.author || existingBySource.author;
        existingBySource.series =
          p.series !== undefined ? p.series : existingBySource.series;
        existingBySource.fingerprint = fp;
        existingBySource.updatedAt = Date.now();
        if (useGroups && p.groupId) {
          existingBySource.groupId = gidMap[p.groupId] || p.groupId;
          var _impGSg = (ig || []).find(function (x) {
            return x && x.id === p.groupId;
          });
          if (
            _impGSg &&
            Array.isArray(_impGSg.subGroups) &&
            _impGSg.subGroups.length > 0
          ) {
            var _mappedSg = sgidMap[_sgKey(p.groupId, p.subGroupId)];
            if (_mappedSg) existingBySource.subGroupId = _mappedSg;
          }
        }
        if (useTags && p.tags)
          existingBySource.tags = p.tags.map((tid) => tagIdMap[tid] || tid);
        updatedCount++;
        return;
      }
      if (existFingerprints.has(fp)) {
        skippedCount++;
        return;
      }
      const np = {
        ...p,
        id: uid(),
        sourceId: importSourceId,
        author: p.author || "",
        pinned: p.pinned || false,
        fingerprint: fp,
        usageCount: p.usageCount || 0,
        history: p.history || [],
      };
      if (np.character && !isLocalCharKey(np.character)) {
        np.usageByCharacter = {};
      }
      np.groupId = useGroups
        ? gidMap[p.groupId] || p.groupId || null
        : targetGroupId || null;
      np.subGroupId = useGroups
        ? sgidMap[_sgKey(p.groupId, p.subGroupId)] || null
        : null;
      np.tags = useTags
        ? (p.tags || []).map((tid) => tagIdMap[tid] || tid)
        : [];
      data.prompts.push(np);
      existFingerprints.add(fp);
      addedCount++;
    });
    const parts = [];
    if (addedCount > 0) parts.push("新增 " + addedCount + " 条");
    if (updatedCount > 0) parts.push("更新 " + updatedCount + " 条");
    if (skippedCount > 0) parts.push("跳过 " + skippedCount + " 条");
    importMsg = "导入完成：" + (parts.length > 0 ? parts.join("，") : "无变化");
  } else {
    const gidMap = {};
    if (useGroups) {
      ig.forEach((g) => {
        const ng = { ...g, id: uid() };
        delete ng.sourceId;
        ng.subGroups = Array.isArray(g.subGroups)
          ? JSON.parse(JSON.stringify(g.subGroups))
          : [];
        ng.subGroupEnabled = ng.subGroups.length > 0;
        data.groups.push(ng);
        gidMap[g.id] = ng.id;
      });
    }
    const tagIdMap = {};
    if (useTags && itags.length) {
      itags.forEach((t) => {
        const ex = findTagByName(t.name);
        if (ex) {
          tagIdMap[t.id] = ex.id;
          return;
        }
        const nt = { ...t, id: uid() };
        data.settings.definedTags.push(nt);
        tagIdMap[t.id] = nt.id;
      });
    }
    ip.forEach((p) => {
      const np = {
        ...p,
        id: uid(),
        author: p.author || "",
        pinned: p.pinned || false,
        usageCount: p.usageCount || 0,
        history: p.history || [],
      };
      if (np.character && !isLocalCharKey(np.character)) {
        np.usageByCharacter = {};
      }
      np.fingerprint = contentFingerprint(np);
      np.sourceId = p.sourceId || p.id || null;
      np.groupId = useGroups
        ? gidMap[p.groupId] || null
        : targetGroupId || null;
      np.subGroupId = useGroups && np.groupId ? p.subGroupId || null : null;
      np.tags = useTags
        ? (p.tags || []).map((tid) => tagIdMap[tid] || tid)
        : [];
      data.prompts.push(np);
    });
  }
  if (mode === "replace") applyImportCharGroups(true);
  else applyImportCharGroups(false);
  (function () {
    var _expIdToLocal = {};
    ip.forEach(function (p) {
      var sid = p.sourceId || p.id;
      var found = data.prompts.find(function (lp) {
        return (sid && lp.sourceId === sid) || lp.id === p.id;
      });
      if (found) _expIdToLocal[p.id] = found.id;
    });
    function _remapAssign(localGroup, srcAssign) {
      if (!localGroup || !srcAssign || typeof srcAssign !== "object") return;
      if (!localGroup.prefixAssignments) localGroup.prefixAssignments = {};
      Object.keys(srcAssign).forEach(function (oldPid) {
        if (
          localGroup.prefixAssignments[oldPid] !== undefined &&
          !_expIdToLocal[oldPid]
        ) {
          delete localGroup.prefixAssignments[oldPid];
        }
        var newPid = _expIdToLocal[oldPid];
        if (newPid) localGroup.prefixAssignments[newPid] = srcAssign[oldPid];
      });
    }
    (ig || []).forEach(function (impG) {
      if (!impG || !impG.prefixAssignments) return;
      var localG = data.groups.find(function (g) {
        return g.name === impG.name;
      });
      _remapAssign(localG, impG.prefixAssignments);
    });
    (icgs || []).forEach(function (icg) {
      if (!icg || !icg.prefixAssignments) return;
      var localG = data.groups.find(function (g) {
        return g.name === icg.name;
      });
      _remapAssign(localG, icg.prefixAssignments);
    });
  })();
  var bdMsgKeys = Object.keys(ibdmsgs);
  if (bdMsgKeys.length > 0) {
    if (!data.settings.charBirthdayMessages)
      data.settings.charBirthdayMessages = {};
    bdMsgKeys.forEach(function (k) {
      var rawImp = ibdmsgs[k];
      if (!rawImp) return;
      var impVersions;
      if (rawImp.versions) {
        impVersions = rawImp.versions;
      } else if (rawImp.message !== undefined) {
        impVersions = {
          default: {
            message: rawImp.message || "",
            authorName: rawImp.authorName || "",
            contentType: rawImp.contentType || "text",
            updatedAt: rawImp.updatedAt || 0,
            isOwn: false,
            year: "default",
          },
        };
      } else {
        return;
      }
      var newKey = _rebindLostKeyByName(k, _importNameMap);
      var existing = data.settings.charBirthdayMessages[newKey] || {
        versions: {},
      };
      if (!existing.versions) existing.versions = {};
      Object.keys(impVersions).forEach(function (year) {
        var ivRaw = impVersions[year];
        if (!ivRaw || !(ivRaw.message || "").trim()) return;
        var iv = Object.assign({}, ivRaw, { isOwn: false, year: year });
        var ev = existing.versions[year];
        if (mode === "replace" || mode === "append" || !ev) {
          existing.versions[year] = iv;
        } else if (mode === "merge") {
          if (ev.isOwn === true) {
            if ((ev.message || "") !== (iv.message || "")) {
              importBdMsgConflicts.push({
                charKey: newKey,
                year: year,
                localMsg: ev,
                incomingMsg: iv,
              });
            }
            return;
          }
          var impTs = iv.updatedAt || 0;
          var existTs = ev.updatedAt || 0;
          if (impTs === 0 || impTs >= existTs) {
            existing.versions[year] = iv;
          }
        }
      });
      if (Object.keys(existing.versions).length > 0) {
        data.settings.charBirthdayMessages[newKey] = existing;
      }
    });
  }
  var bdDateKeys = Object.keys(ibddates);
  if (bdDateKeys.length > 0) {
    if (!data.settings.charBirthdays) data.settings.charBirthdays = {};
    if (!data.settings.ownBirthdays) data.settings.ownBirthdays = {};
    bdDateKeys.forEach(function (k) {
      var d = ibddates[k];
      if (!d || !/^\d{2}-\d{2}$/.test(d)) return;
      var newKey = _rebindLostKeyByName(k, _importNameMap);
      if (mode === "merge" && data.settings.ownBirthdays[newKey] === true) {
        var _localBdDate2 = data.settings.charBirthdays[newKey];
        if (_localBdDate2 && _localBdDate2 !== d) {
          importBdDateConflicts.push({
            charKey: newKey,
            localDate: _localBdDate2,
            incomingDate: d,
          });
        }
        return;
      }
      if (
        mode === "replace" ||
        mode === "append" ||
        mode === "merge" ||
        !data.settings.charBirthdays[newKey]
      ) {
        data.settings.charBirthdays[newKey] = d;
        if (data.settings.ownBirthdays[newKey]) {
          delete data.settings.ownBirthdays[newKey];
        }
      }
    });
  }
  dedupePromptTags();
  cleanOrphanSubGroupIds();
  _invalidateCharGroupCache();
  saveData();
  toast("success", importMsg);
  navigateTo({ name: "list" }, true);
  if (importBdDateConflicts.length > 0 || importBdMsgConflicts.length > 0) {
    setTimeout(function () {
      showBirthdayConflictDialog(importBdDateConflicts, importBdMsgConflicts);
    }, 400);
  }
  setTimeout(function () {
    try {
      if (
        typeof SillyTavern === "undefined" ||
        !SillyTavern.characters ||
        SillyTavern.characters.length === 0
      ) {
        return;
      }
      var lostKeys = new Set();
      ip.forEach((p) => {
        if (p.character && !isLocalCharKey(p.character)) lostKeys.add(p.character);
      });
      if (icgs && icgs.length > 0) {
        icgs.forEach(function (icg) {
          (icg.charKeys || []).forEach(function (k) {
            if (k && !isLocalCharKey(k)) lostKeys.add(k);
          });
        });
      }
      if (lostKeys.size > 0) {
        msConfirm(
          "导入完成，但发现 " +
            lostKeys.size +
            " 个角色在本地找不到对应的卡（文件名不匹配）。\n\n" +
            "是否前往「失联角色」页面，把它们重绑到你本地的角色卡？\n" +
            "（不处理也可以，剧场内容不受影响，只是无法显示在「角色专属」分类下）",
          { title: "检测到失联角色", type: "warning", okText: "去处理" },
        ).then(function (ok) {
          if (ok) navigateTo({ name: "lost-chars" });
        });
      }
    } catch (e) {
      console.warn("[小剧场] 失联角色检测失败", e);
    }
  }, 600);
}

function exitSelectMode() {
  selectMode = false;
  selectedIds.clear();
  rangeSelectMode = false;
  rangeSelectAnchor = null;
  rangeSelectAnchorPids = [];
}

function exitFocusMode() {
  const $panel = $("#" + PANEL_ID);
  if (!$panel.hasClass("ms-focus-mode")) return;
  const el = $panel[0];
  $panel.removeClass("ms-focus-mode");
  el.removeAttribute("data-ms-kb");
  // 键盘标记已清除，需在这里显式移除键盘适配留下的内联尺寸。
  el.style.removeProperty("width");
  el.style.removeProperty("max-width");
  el.style.removeProperty("height");
  el.style.removeProperty("max-height");
  el.style.removeProperty("zoom");
  el.style.removeProperty("border-radius");
  applyUICustomization();
  const saved = $panel.data("ms-focus-saved-pos");
  if (saved) {
    if (saved.left) el.style.setProperty("left", saved.left, "important");
    else el.style.removeProperty("left");
    if (saved.top) el.style.setProperty("top", saved.top, "important");
    else el.style.removeProperty("top");
    if (saved.transform)
      el.style.setProperty("transform", saved.transform, "important");
    else el.style.removeProperty("transform");
    data.settings.panelPos = saved.panelPos || null;
    saveData();
  } else {
    el.style.removeProperty("left");
    el.style.removeProperty("top");
    el.style.removeProperty("transform");
  }
  $panel.removeData("ms-focus-saved-pos");
  $panel.find("[data-md='focus']")
    .removeClass("active")
    .attr("title", "专注编辑")
    .find("i")
    .attr("class", "fa-solid fa-expand");
}

function updateInjectIndicator() {
  syncBallBadge();
  var $p = $("#" + PANEL_ID);
  if (!$p.length) return;
  var $ind = $p.find("#ms-inject-indicator");
  if (!data.settings.stageInjectEnabled) {
    $ind.removeClass("visible").empty();
    return;
  }
  var sids = data.settings.stageSelectedIds || [];
  sids = sids.filter(function (sid) {
    return getPrompt(sid);
  });
  if (sids.length !== (data.settings.stageSelectedIds || []).length) {
    data.settings.stageSelectedIds = sids;
    saveData();
  }
  if (sids.length > 0) {
    var label =
      sids.length === 1
        ? esc(truncate(getPrompt(sids[0]).title, 16))
        : "已选 " + sids.length + " 条";
    $ind
      .html(
        '<i class="fa-solid fa-syringe"></i><span>' +
          label +
          '</span><i class="fa-solid fa-xmark ms-inject-clear-btn" title="清除所有注入选择" style="margin-left:6px;font-size:10px;opacity:0.6;cursor:pointer;padding:2px 4px;border-radius:3px;"></i>',
      )
      .addClass("visible");
  } else if (data.settings.randomInject && data.settings.randomInject.enabled) {
    var poolCount = data.prompts.filter(function (p) {
      return isInRandomPool(p);
    }).length;
    $ind
      .html(
        '<i class="fa-solid fa-dice"></i><span>随机 ' + poolCount + "条</span>",
      )
      .addClass("visible");
  } else {
    $ind.removeClass("visible").empty();
  }
}
function isInRandomPool(p) {
  var ri = data.settings.randomInject;
  if (!ri) return true;
  var effectiveGid =
    p.groupId && getGroup(p.groupId) ? p.groupId : isStageUngrouped(p) ? "_ungrouped" : "_character_only";
  if (ri.excludedGroupIds && ri.excludedGroupIds.indexOf(effectiveGid) >= 0)
    return false;
  if (ri.excludedSubGroups && ri.excludedSubGroups.length > 0) {
    var _pSgKey =
      p.subGroupId && getSubGroup(effectiveGid, p.subGroupId)
        ? p.subGroupId
        : SUBGROUP_NONE;
    var _sgExcluded = ri.excludedSubGroups.some(function (x) {
      return x && x.groupId === effectiveGid && x.subGroupId === _pSgKey;
    });
    if (_sgExcluded) return false;
  }
  if (p.character) {
    var charG = getCharGroupOfChar(p.character);
    if (
      charG &&
      ri.excludedGroupIds &&
      ri.excludedGroupIds.indexOf(charG.id) >= 0
    ) {
      return false;
    }
  }
  var sn = String(p.series || "").trim();
  if (
    sn &&
    ri.excludedSeries &&
    ri.excludedSeries.some(function (s) {
      return s.groupId === effectiveGid && s.seriesName === sn;
    })
  )
    return false;
  if (ri.excludedPromptIds && ri.excludedPromptIds.indexOf(p.id) >= 0)
    return false;
  return true;
}
function stripOuterTagIfMatchesShell(text, shellTagName) {
  if (!text || !shellTagName) return text;
  var trimmed = text.replace(/^\s+|\s+$/g, "");
  if (!trimmed) return text;
  var openMatch = trimmed.match(/^<([A-Za-z_][\w-]*)\b[^>]*>/);
  if (!openMatch) return text;
  if (openMatch[1].toLowerCase() !== shellTagName.toLowerCase()) return text;
  var tagName = openMatch[1];
  var closeRe = new RegExp("</\\s*" + tagName + "\\s*>$", "i");
  var closeMatch = trimmed.match(closeRe);
  if (!closeMatch) return text;
  var inner = trimmed.substring(
    openMatch[0].length,
    trimmed.length - closeMatch[0].length,
  );
  var openTagRe = new RegExp("<" + tagName + "\\b", "gi");
  var closeTagRe = new RegExp("</" + tagName + "\\b", "gi");
  var openCount = (inner.match(openTagRe) || []).length;
  var closeCount = (inner.match(closeTagRe) || []).length;
  if (openCount !== closeCount) return text;
  return inner.replace(/^\n+/, "").replace(/\n+$/, "");
}

function buildStageContent(stagePrompts) {
  if (stagePrompts.length === 0) return "";
  if (stagePrompts.length === 1) {
    var pr = stagePrompts[0];
    var g = pr.groupId ? getGroup(pr.groupId) : null;
    var prefix = "";
    if (
      g &&
      g.multiPrefixEnabled &&
      g.prefixAssignments &&
      g.prefixAssignments[pr.id] &&
      Array.isArray(g.prefixTemplates)
    ) {
      var _tpl = g.prefixTemplates.find(function (t) {
        return t.id === g.prefixAssignments[pr.id];
      });
      if (_tpl && _tpl.content && _tpl.content.trim()) prefix = _tpl.content;
    }
    if (!prefix) {
      if (g && g.stagePrefix) prefix = g.stagePrefix;
      else if (data.settings.defaultStagePrefix)
        prefix = data.settings.defaultStagePrefix;
    }
    var result = "";
    if (prefix) {
      if (/\{\{stages\}\}/i.test(prefix)) {
        result = prefix.replace(/\{\{stages\}\}/gi, function () {
          return pr.content;
        });
      } else if (/\{\{stage\}\}/i.test(prefix)) {
        result = prefix.replace(/\{\{stage\}\}/gi, function () {
          return pr.content;
        });
      } else {
        result = prefix + "\n" + pr.content;
      }
    } else {
      result = pr.content;
    }
    return result.replace(/\{\{stage_title\}\}/gi, function () {
      return pr.title || "";
    });
  }
  var wrapper = "";
  var _firstGid = stagePrompts[0].groupId || null;
  var _allSameGroup = stagePrompts.every(function (p) {
    return (p.groupId || null) === _firstGid;
  });
  if (_allSameGroup && _firstGid) {
    var _firstG = getGroup(_firstGid);
    if (
      _firstG &&
      _firstG.multiStagePrefix &&
      _firstG.multiStagePrefix.trim()
    ) {
      wrapper = _firstG.multiStagePrefix;
    }
  }
  if (!wrapper) {
    wrapper = data.settings.multiStagePrefix || "";
  }
  if (!wrapper || wrapper.indexOf("{{stage_tasks}}") < 0) {
    wrapper =
      "<stage>\n\u4ee5\u4e0b\u5171\u6709 {{stage_count}} \u4e2a\u72ec\u7acb\u5c0f\u5267\u573a\u4efb\u52a1\uff0c\u8bf7\u5728\u6b63\u6587\u6700\u540e\u6309\u987a\u5e8f\u9010\u4e00\u5b8c\u6210\uff0c\u6bcf\u6761\u5267\u573a\u5355\u72ec\u4f7f\u7528\u5bf9\u5e94\u683c\u5f0f\u5305\u88f9\u3002\n\n{{stage_tasks}}\n</stage>";
  }
  var shellTagName = (function () {
    var _tw = wrapper.replace(/^\s+/, "");
    var _tm = _tw.match(/^<([A-Za-z_][\w-]*)\b/);
    return _tm ? _tm[1].toLowerCase() : null;
  })();
  var groupedByPrefix = {};
  var prefixOrder = [];
  stagePrompts.forEach(function (pr) {
    var g = pr.groupId ? getGroup(pr.groupId) : null;
    var rawPrefix = "";
    if (
      g &&
      g.multiPrefixEnabled &&
      g.prefixAssignments &&
      g.prefixAssignments[pr.id] &&
      Array.isArray(g.prefixTemplates)
    ) {
      var _tpl = g.prefixTemplates.find(function (t) {
        return t.id === g.prefixAssignments[pr.id];
      });
      if (_tpl && _tpl.content && _tpl.content.trim()) rawPrefix = _tpl.content;
    }
    if (!rawPrefix) {
      if (g && g.stagePrefix) rawPrefix = g.stagePrefix;
      else if (data.settings.defaultStagePrefix)
        rawPrefix = data.settings.defaultStagePrefix;
    }
    var key = rawPrefix || "_no_prefix_";
    if (!groupedByPrefix[key]) {
      groupedByPrefix[key] = { rawPrefix: rawPrefix, prompts: [] };
      prefixOrder.push(key);
    }
    groupedByPrefix[key].prompts.push(pr);
  });
  var taskBlocks = [];
  var taskCounter = 0;
  prefixOrder.forEach(function (key) {
    var grp = groupedByPrefix[key];
    var rawPrefix = grp.rawPrefix;
    var innerPrefix = stripOuterTagIfMatchesShell(rawPrefix, shellTagName);
    var hasStagesMacro = /\{\{stages\}\}/i.test(innerPrefix);
    var hasStageMacro = /\{\{stage\}\}/i.test(innerPrefix);
    if (hasStagesMacro) {
      var subTasks = [];
      var allTitles = [];
      grp.prompts.forEach(function (pr) {
        taskCounter++;
        var _subHeader = "\u3010\u4efb\u52a1" + taskCounter;
        if (pr.title && pr.title.trim()) {
          _subHeader += " | " + pr.title.trim();
        }
        _subHeader += "\u3011";
        subTasks.push(_subHeader + "\n" + pr.content);
        allTitles.push(pr.title || "");
      });
      var stagesContent = subTasks.join("\n\n");
      var processedPrefix = innerPrefix
        .replace(/\{\{stage_title\}\}/gi, function () {
          return allTitles.join("\u3001");
        })
        .replace(/\{\{stages\}\}/gi, function () {
          return stagesContent;
        });
      taskBlocks.push(processedPrefix);
    } else if (!innerPrefix || hasStageMacro) {
      grp.prompts.forEach(function (pr) {
        taskCounter++;
        var taskContent = "";
        if (innerPrefix) {
          if (hasStageMacro) {
            taskContent = innerPrefix.replace(/\{\{stage\}\}/gi, function () {
              return pr.content;
            });
          } else {
            taskContent = innerPrefix + "\n" + pr.content;
          }
        } else {
          taskContent = pr.content;
        }
        taskContent = taskContent.replace(/\{\{stage_title\}\}/gi, function () {
          return pr.title || "";
        });
        var _taskHeader = "\u3010\u4efb\u52a1" + taskCounter;
        if (pr.title && pr.title.trim()) {
          _taskHeader += " | " + pr.title.trim();
        }
        _taskHeader += "\u3011";
        taskBlocks.push(_taskHeader + "\n" + taskContent);
      });
    } else {
      var subTasks = [];
      var allTitles = [];
      grp.prompts.forEach(function (pr) {
        taskCounter++;
        var _subHeader = "\u3010\u4efb\u52a1" + taskCounter;
        if (pr.title && pr.title.trim()) {
          _subHeader += " | " + pr.title.trim();
        }
        _subHeader += "\u3011";
        subTasks.push(_subHeader + "\n" + pr.content);
        allTitles.push(pr.title || "");
      });
      var processedPrefix = innerPrefix.replace(
        /\{\{stage_title\}\}/gi,
        function () {
          return allTitles.join("\u3001");
        },
      );
      taskBlocks.push(processedPrefix + "\n\n" + subTasks.join("\n\n"));
    }
  });
  var tasksStr = taskBlocks.join("\n\n---\n\n");
  var allTitles = stagePrompts
    .map(function (p) {
      return p.title || "";
    })
    .join("、");
  var result = wrapper
    .replace(/\{\{stage_count\}\}/gi, function () {
      return String(stagePrompts.length);
    })
    .replace(/\{\{stage_tasks\}\}/gi, function () {
      return tasksStr;
    })
    .replace(/\{\{stage_title\}\}/gi, function () {
      return allTitles;
    });
  return result;
}

function getRandomStagePrompt() {
  var pool = data.prompts.filter(function (p) {
    return isInRandomPool(p);
  });
  return _pickWeightedFromPool(pool);
}

function getRandomStagePrompts(count) {
  var pool = data.prompts.filter(function (p) {
    return isInRandomPool(p);
  });
  if (pool.length === 0) return [];
  count = Math.min(Math.max(1, count), pool.length);
  var available = pool.slice();
  var result = [];
  while (result.length < count && available.length > 0) {
    var picked = _pickWeightedFromPool(available);
    if (!picked) break;
    result.push(picked);
    available = available.filter(function (p) {
      return p.id !== picked.id;
    });
  }
  return result;
}
function _pickWeightedFromPool(pool) {
  if (!pool || pool.length === 0) return null;
  var now = Date.now();
  var totalW = 0;
  var weights = pool.map(function (p) {
    var w = 1;
    if (p.lastUsedAt) {
      var hoursAgo = (now - p.lastUsedAt) / 3600000;
      if (hoursAgo < 1) w = 0.1;
      else if (hoursAgo < 6) w = 0.3;
      else if (hoursAgo < 24) w = 0.6;
      else if (hoursAgo < 72) w = 0.85;
    }
    totalW += w;
    return w;
  });
  var r = Math.random() * totalW;
  var acc = 0;
  for (var i = 0; i < pool.length; i++) {
    acc += weights[i];
    if (r <= acc) return pool[i];
  }
  return pool[pool.length - 1];
}

function getPinnedInjectCount() {
  var pi = data.settings.pinnedInject;
  if (!pi || !pi.enabled || !Array.isArray(pi.sequence)) return 0;
  var randomEnabled = !!(
    data.settings.randomInject && data.settings.randomInject.enabled
  );
  var cnt = 0;
  pi.sequence.forEach(function (it) {
    if (!it) return;
    if (it.type === "pinned" && getPrompt(it.id)) cnt++;
    else if (it.type === "random" && randomEnabled) cnt++;
  });
  return cnt;
}

function resolvePinnedSequence() {
  var pi = data.settings.pinnedInject;
  if (!pi || !pi.enabled || !Array.isArray(pi.sequence)) return [];
  var randomEnabled = !!(
    data.settings.randomInject && data.settings.randomInject.enabled
  );
  var result = [];
  var used = {};
  for (var i = 0; i < pi.sequence.length; i++) {
    var item = pi.sequence[i];
    if (!item) continue;
    if (item.type === "pinned") {
      var p = getPrompt(item.id);
      if (p && !used[p.id]) {
        result.push(p);
        used[p.id] = true;
      }
    } else if (item.type === "random" && randomEnabled) {
      var pool = data.prompts.filter(function (q) {
        return isInRandomPool(q) && !used[q.id];
      });
      var picked = _pickWeightedFromPool(pool);
      if (picked) {
        result.push(picked);
        used[picked.id] = true;
      }
    }
  }
  return result;
}

function doRandomPick() {
  const view = currentView();
  const ids = view.name === "character" && !view.charFolderId && !hasStagePromptResultFilters()
    ? getCharacterViewPrompts(view).map((p) => p.id) : getVisiblePromptIds();
  var visibleIds = ids.filter(function (pid) {
    return !!getPrompt(pid);
  });
  var pool = visibleIds
    .map(function (pid) {
      return getPrompt(pid);
    })
    .filter(function (p) {
      return p && isInRandomPool(p);
    });
  if (!pool.length && view.name === "character") {
    toast("info", "当前角色范围内没有可抽取的剧场");
    return;
  }
  var fallbackToGlobalPool = false;
  if (pool.length === 0) {
    fallbackToGlobalPool = visibleIds.length > 0;
    pool = data.prompts.filter(function (p) {
      return isInRandomPool(p);
    });
  }
  if (pool.length === 0) {
    toast("warning", "随机池里没有可抽取的剧场");
    return;
  }
  var picked = pool[Math.floor(Math.random() * pool.length)];
  if (!picked) return;
  if (fallbackToGlobalPool) {
    toast("info", "当前范围都被排除了，已从全局随机池抽取");
  }
  navigateTo({
    name: "preview",
    promptId: picked.id,
    _siblingIds: pool.map(function (p) {
      return p.id;
    }),
  });
}

var _pagedCtx = null;

function _clearPagedCtx() {
  _pagedCtx = null;
}

function _buildPagedAnchor(rendered, total) {
  return (
    '<div id="ms-paged-anchor" style="padding:14px;text-align:center;font-size:11px;color:var(--SmartThemeQuoteColor,#888);background:rgba(var(--ms-accent-rgb),0.04);border-top:1px solid rgba(255,255,255,0.04);border-bottom:1px solid rgba(255,255,255,0.04);"><i class="fa-solid fa-arrow-down" style="margin-right:4px;color:var(--ms-accent);"></i>已显示 ' +
    rendered +
    " / " +
    total +
    " · 继续向下滚动加载</div>"
  );
}

function _applyPagedRender(blockHtmls, options) {
  options = options || {};
  var firstBatch = options.firstBatch || 80;
  var batchSize = options.batchSize || 50;
  if (!Array.isArray(blockHtmls) || blockHtmls.length <= firstBatch + 20) {
    return blockHtmls.join("");
  }
  const extra = Math.max(0, (options.throughIndex ?? -1) + 1 - firstBatch);
  const rendered = firstBatch + Math.ceil(extra / batchSize) * batchSize;
  if (rendered >= blockHtmls.length) return blockHtmls.join("");
  _pagedCtx = {
    blocks: blockHtmls,
    rendered,
    batchSize: batchSize,
    seriesBlocks: options.seriesBlocks,
    _lastLoad: 0,
  };
  return (
    blockHtmls.slice(0, rendered).join("") +
    _buildPagedAnchor(rendered, blockHtmls.length)
  );
}

function _loadMorePagedBlocks($body, throughCount) {
  if (!_pagedCtx) return;
  var ctx = _pagedCtx;
  var $anchor = $body.find("#ms-paged-anchor");
  if (!$anchor.length) {
    _pagedCtx = null;
    return;
  }
  var bodyEl = $body[0];
  if (!bodyEl) return;
  if (throughCount == null) {
    const distToBottom = bodyEl.scrollHeight - bodyEl.scrollTop - bodyEl.clientHeight;
    if (distToBottom > 400) return;
    const now = Date.now();
    if (ctx._lastLoad && now - ctx._lastLoad < 80) return;
    ctx._lastLoad = now;
  }
  const end = Math.min(throughCount ?? ctx.rendered + ctx.batchSize, ctx.blocks.length);
  if (end <= ctx.rendered) return;
  const addHtml = ctx.blocks.slice(ctx.rendered, end).join("");
  $anchor.before(addHtml);
  ctx.rendered = end;
  if (ctx.rendered >= ctx.blocks.length) {
    $anchor.remove();
    _pagedCtx = null;
  } else {
    $anchor.replaceWith(_buildPagedAnchor(ctx.rendered, ctx.blocks.length));
  }
  return true;
}

function buildTransferSnapshot() {
  var gCounts = {};
  var tCounts = {};
  var sMap = {};
  var sOrder = [];
  data.prompts.forEach(function (p) {
    var gid = p.groupId && getGroup(p.groupId) ? p.groupId : isStageUngrouped(p) ? "_ungrouped" : "";
    gCounts[gid] = (gCounts[gid] || 0) + 1;
    (p.tags || []).forEach(function (tid) {
      if (getTag(tid)) tCounts[tid] = (tCounts[tid] || 0) + 1;
    });
    var sn = String(p.series || "").trim();
    if (!gid || !sn) return;
    var skey = gid + "\u0000" + sn;
    if (!sMap[skey]) {
      sMap[skey] = { name: sn, groupId: gid, count: 0 };
      sOrder.push(skey);
    }
    sMap[skey].count++;
  });
  var stageIndex = null;
  try {
    stageIndex = _tsBuildStageDupIndex();
  } catch (e) {
    stageIndex = null;
  }
  return {
    _msSnapshot: true,
    snapshotVersion: 1,
    stageIndex: stageIndex,
    scriptVersion: SCRIPT_VERSION,
    exportedAt: new Date().toISOString(),
    groups: data.groups.map(function (g) {
      return {
        id: g.id,
        name: g.name,
        color: g.color || "",
        note: g.note || "",
        isIP: isIPGroup(g),
        promptCount: gCounts[g.id] || 0,
        subGroups: getSubGroups(g).map(function (sg) {
          return { id: sg.id, name: sg.name, color: sg.color || "" };
        }),
      };
    }),
    ungroupedCount: gCounts["_ungrouped"] || 0,
    series: sOrder
      .slice()
      .sort(function (a, b) {
        var x = sMap[a];
        var y = sMap[b];
        if (y.count !== x.count) return y.count - x.count;
        return x.name.localeCompare(y.name, "zh-CN");
      })
      .map(function (k) {
        return {
          name: sMap[k].name,
          groupId: sMap[k].groupId,
          count: sMap[k].count,
        };
      }),
    tagFilterExactMatch: data.settings.tagFilterExactMatch === true,
    tags: (data.settings.definedTags || []).map(function (t) {
      return {
        id: t.id,
        name: t.name,
        color: t.color || "",
        useCount: tCounts[t.id] || 0,
      };
    }),
    tagMappings: (data.settings.tagMappings || []).map(function (m) {
      return {
        id: m.id,
        name: m.name,
        tagIds: (m.tagIds || []).slice(),
        primaryTagId: m.primaryTagId || null,
      };
    }),
  };
}
