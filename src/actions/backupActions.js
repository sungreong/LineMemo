import { portableSettings } from "../data/portableSettings.js";
import { analyzeBackupImport, applyBackupImport } from "../data/backupMerge.js";
import { mergeTabularImport } from "../data/tabularImport.js";
import { createPortableBackup, decryptPortableBackup, parseBackupJson } from "../data/portableBackup.js";
import { normalizeData } from "../domain.js";
import { decodeImportedData, resetDataFilePath, revealBackupFile, saveBackupJsonFile, saveData, setDataFilePath } from "../storage.js";
import { syncActiveTabs } from "../state/tabs.js";

export function createBackupActions({ state, notify, render, flush, clearRevealedSecrets }) {
  function applyStorageStatus(status) {
    state.storagePath = status;
    state.dataPath = status.path;
  }

  function closeBackupTransfer() {
    state.backupExportDraft = null;
    state.backupImportDraft = null;
    state.activePanel = "settings";
    state.settingsTab = "data";
    render();
  }

  function prepareImport(data, details) {
    state.backupImportDraft = {
      stage: "compare",
      fileName: details.fileName,
      encrypted: Boolean(details.encrypted),
      importedSettings: details.importedSettings || null,
      analysis: analyzeBackupImport(state.data, data)
    };
    state.activePanel = "backup-import";
    render();
  }

  async function handleImport(file) {
    if (!file) return;
    try {
      const text = await file.text();
      if (state.lock.locked) return;
      const isJson = /\.json$/i.test(file.name || "") || /^\s*\{/.test(text);
      if (!isJson) {
        const existingIds = new Set(state.data.cards.map((card) => card.id));
        const tabular = mergeTabularImport(state.data, text);
        prepareImport({
          ...tabular.data,
          cards: tabular.data.cards.filter((card) => !existingIds.has(card.id))
        }, { fileName: file.name, encrypted: false });
        return;
      }

      const parsed = parseBackupJson(text);
      if (parsed.encrypted) {
        state.backupImportDraft = {
          stage: "password",
          fileName: file.name,
          encrypted: true,
          envelope: parsed.envelope,
          error: ""
        };
        state.activePanel = "backup-import";
        render();
        return;
      }

      const decoded = await decodeImportedData(parsed.data);
      if (state.lock.locked) return;
      prepareImport(decoded, {
        fileName: file.name,
        encrypted: false,
        importedSettings: parsed.data.settings && typeof parsed.data.settings === "object" ? decoded.settings : null
      });
    } catch (error) {
      notify(`가져오기 실패: ${error?.message || String(error)}`);
    }
  }

  function handleExport() {
    const selectedCardIds = [...new Set([...state.selected].map((key) => String(key).split(":")[0]))];
    state.backupExportDraft = {
      scope: selectedCardIds.length ? "selected" : "all",
      selectedCardIds
    };
    state.activePanel = "backup-export";
    render();
  }

  async function submitBackupExport(form) {
    const fields = new FormData(form);
    const password = String(fields.get("backupPassword") || "");
    const confirmation = String(fields.get("backupPasswordConfirm") || "");
    if (password !== confirmation) throw new Error("백업 비밀번호 확인이 일치하지 않습니다.");

    const selected = fields.get("backupScope") === "selected";
    const cardIds = fields.getAll("backupCardId").map(String);
    if (selected && !cardIds.length) throw new Error("백업할 카드를 하나 이상 선택하세요.");

    const draft = state.backupExportDraft;
    const backup = await createPortableBackup(state.data, password, selected ? { cardIds } : {});
    if (state.lock.locked || draft !== state.backupExportDraft) return;
    const date = new Date().toISOString().slice(0, 10);
    const fileName = `linememo-${selected ? "selected" : "full"}-${date}.json`;
    const savedPath = await saveBackupJsonFile(backup, fileName);
    if (!savedPath || state.lock.locked || draft !== state.backupExportDraft) return;
    state.backupExportDraft = { stage: "saved", savedPath, cardCount: backup.scope.cardCount };
    render();
    notify(`암호화 백업 저장됨 · 카드 ${backup.scope.cardCount}개`);
  }

  async function openSavedBackupLocation() {
    const path = state.backupExportDraft?.savedPath;
    if (!path) return;
    try {
      await revealBackupFile(path);
    } catch (error) {
      notify(`파일 위치 열기 실패: ${error?.message || String(error)}`);
    }
  }

  async function unlockBackupImport(form) {
    const draft = state.backupImportDraft;
    const password = String(new FormData(form).get("backupPassword") || "");
    try {
      const restored = await decryptPortableBackup(draft.envelope, password);
      if (draft !== state.backupImportDraft || state.lock.locked) return;
      prepareImport(restored.data, {
        fileName: state.backupImportDraft.fileName,
        encrypted: true,
        importedSettings: restored.meta.hasSettings ? restored.data.settings : null
      });
    } catch (error) {
      if (draft !== state.backupImportDraft || state.lock.locked) return;
      draft.error = error.message;
      render();
    }
  }

  async function applyBackupImportPreview(form) {
    const draft = state.backupImportDraft;
    if (!draft?.analysis) return;
    if (!(await flush()) || draft !== state.backupImportDraft || state.lock.locked) return;
    const fields = new FormData(form);
    const choices = Object.fromEntries(draft.analysis.conflicts.map((conflict) => [
      conflict.id,
      String(fields.get(`conflict:${conflict.id}`) || "current")
    ]));
    let nextData = applyBackupImport(state.data, draft.analysis, choices);
    if (draft.importedSettings && fields.get("importSettings") === "on") {
      nextData = normalizeData({ ...nextData, settings: { ...state.data.settings, ...portableSettings(draft.importedSettings) } });
    }
    state.data = await saveData(nextData);
    clearRevealedSecrets();
    syncActiveTabs(state, state.data.settings.lastTabId || "inbox", { single: true });
    state.selected.clear();
    const appliedConflicts = Object.values(choices).filter((choice) => choice !== "current").length;
    const added = draft.analysis.newCards.length + Object.values(choices).filter((choice) => choice === "both").length;
    closeBackupTransfer();
    notify(`가져오기 완료 · 새 카드 ${added}개 · 충돌 반영 ${appliedConflicts}개`);
  }

  function selectBackupCards(mode) {
    document.querySelectorAll("[name='backupCardId']").forEach((control) => {
      control.checked = mode === "all";
    });
  }

  function chooseAllImportConflicts(choice) {
    document.querySelectorAll(`[name^='conflict:'][value='${choice}']`).forEach((control) => {
      control.checked = true;
    });
  }

  async function handleDataPathChange() {
    const current = state.storagePath?.path || state.dataPath;
    const nextPath = prompt("새 저장 위치를 입력하세요. 폴더 또는 .json 파일 전체 경로를 사용할 수 있습니다.", current);
    if (nextPath === null) return;
    try {
      if (!await flush()) return;
      applyStorageStatus(await setDataFilePath(nextPath, state.data));
      notify("저장 위치 변경됨");
      render();
    } catch (error) {
      notify(`위치 변경 실패: ${error?.message || String(error)}`);
    }
  }

  async function handleDataPathReset() {
    if (!confirm("현재 데이터를 기본 저장 위치로 저장하고 기본 위치를 다시 사용할까요?")) return;
    try {
      if (!await flush()) return;
      applyStorageStatus(await resetDataFilePath(state.data));
      notify("기본 저장 위치로 변경됨");
      render();
    } catch (error) {
      notify(`기본 위치 변경 실패: ${error?.message || String(error)}`);
    }
  }

  return {
    handleImport,
    handleExport,
    submitBackupExport,
    unlockBackupImport,
    applyBackupImportPreview,
    closeBackupTransfer,
    selectBackupCards,
    chooseAllImportConflicts,
    openSavedBackupLocation,
    handleDataPathChange,
    handleDataPathReset
  };
}
