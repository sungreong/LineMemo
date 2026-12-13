import { syncDraftField } from "../state/drafts.js";
import { bindNewCardCaptureStatus } from "../ui/captureFormPreview.js";
import { bindQuickPastePreview } from "../ui/quickPastePreview.js";
import { bindManagerControls } from "./managerControls.js";
import { bindSetAssignmentControls } from "../ui/setAssignmentControl.js";

export function bindFormPanelEvents({
  state,
  render,
  quickPaste,
  saveEditor,
  syncEditorDraft,
  quickAddLineFromForm,
  updateLineMoveTarget,
  updateLineMoveQuery,
  updateSelectionMoveMode,
  updateSelectionMoveTarget,
  updateSelectionMoveQuery,
  updateSelectionMoveTab,
  updateSelectionMoveTitle,
  updateSetAssignmentDraft,
  updateEditorLine,
  updateSetting,
  startCellEdit,
  saveCellEdit,
  cancelCellEdit,
  updateLineEditDraft,
  saveLineEdit,
  cancelLineEdit,
  renderTagPreview,
  handleImport,
  submitBackupExport = async () => {},
  unlockBackupImport = async () => {},
  applyBackupImportPreview = async () => {},
  toggleSelected,
  updateListSortMode,
  updateDuplicateAnalysis = () => {}
}) {
  document.querySelector("#quick-form")?.addEventListener("submit", (event) => {
    event.preventDefault();
    quickPaste(event.currentTarget);
  });

  document.querySelector("#card-form")?.addEventListener("submit", (event) => {
    event.preventDefault();
    saveEditor(event.currentTarget);
  });
  document.querySelector("#card-form")?.addEventListener("input", syncEditorDraft);
  document.querySelector("#card-form")?.addEventListener("change", (event) => { syncEditorDraft(); if (event.target.name === "quickSplitMode") render(); });

  document.querySelectorAll("[data-draft]").forEach((control) => {
    const eventName = control.type === "checkbox" || control.tagName === "SELECT" ? "change" : "input";
    control.addEventListener(eventName, (event) => {
      syncDraftField(event.currentTarget, state);
      if (event.currentTarget.dataset.draftRender === "true") render();
    });
  });
  bindQuickPastePreview();
  bindNewCardCaptureStatus();

  const quickTargetQuery = document.querySelector("[data-quick-target-query]");
  if (quickTargetQuery) {
    let composing = false;
    const updateQuickTargetQuery = () => {
      state.quickTargetQuery = quickTargetQuery.value;
      render();
      queueMicrotask(() => {
        const next = document.querySelector("[data-quick-target-query]");
        next?.focus();
        next?.setSelectionRange?.(next.value.length, next.value.length);
      });
    };
    quickTargetQuery.addEventListener("compositionstart", () => { composing = true; });
    quickTargetQuery.addEventListener("compositionend", () => { composing = false; updateQuickTargetQuery(); });
    quickTargetQuery.addEventListener("input", () => {
      state.quickTargetQuery = quickTargetQuery.value;
      if (!composing) updateQuickTargetQuery();
    });
  }

  const quickSetQuery = document.querySelector("[data-quick-set-query]");
  if (quickSetQuery) {
    let composing = false;
    const updateQuickSetQuery = () => {
      state.quickSetQuery = quickSetQuery.value;
      render();
      queueMicrotask(() => {
        const next = document.querySelector("[data-quick-set-query]");
        next?.focus();
        next?.setSelectionRange?.(next.value.length, next.value.length);
      });
    };
    quickSetQuery.addEventListener("compositionstart", () => { composing = true; });
    quickSetQuery.addEventListener("compositionend", () => { composing = false; updateQuickSetQuery(); });
    quickSetQuery.addEventListener("input", () => {
      state.quickSetQuery = quickSetQuery.value;
      if (!composing) updateQuickSetQuery();
    });
  }

  const cardIndexQuery = document.querySelector("[data-card-index-query]");
  if (cardIndexQuery) {
    let composing = false;
    const updateCardIndex = () => {
      state.cardIndexFilters.query = cardIndexQuery.value;
      render();
      queueMicrotask(() => {
        const next = document.querySelector("[data-card-index-query]");
        next?.focus();
        next?.setSelectionRange?.(next.value.length, next.value.length);
      });
    };
    cardIndexQuery.addEventListener("compositionstart", () => { composing = true; });
    cardIndexQuery.addEventListener("compositionend", () => { composing = false; updateCardIndex(); });
    cardIndexQuery.addEventListener("input", () => {
      state.cardIndexFilters.query = cardIndexQuery.value;
      if (!composing) updateCardIndex();
    });
  }
  document.querySelector("[data-card-index-tab]")?.addEventListener("change", (event) => {
    state.cardIndexFilters.tabId = event.currentTarget.value;
    render();
  });
  document.querySelector("[data-card-index-favorite]")?.addEventListener("change", (event) => {
    state.cardIndexFilters.favoriteOnly = event.currentTarget.checked;
    render();
  });
  document.querySelectorAll("[data-card-index-select]").forEach((control) => {
    control.addEventListener("change", (event) => {
      state.cardIndexSelection ||= new Set();
      if (event.currentTarget.checked) state.cardIndexSelection.add(event.currentTarget.value);
      else state.cardIndexSelection.delete(event.currentTarget.value);
      render();
    });
  });
  const visibleCardSelector = document.querySelector("[data-card-index-select-visible]");
  if (visibleCardSelector) {
    const visibleControls = [...document.querySelectorAll("[data-card-index-select]")];
    visibleCardSelector.indeterminate = visibleControls.some((control) => control.checked) && !visibleControls.every((control) => control.checked);
    visibleCardSelector.addEventListener("change", (event) => {
      state.cardIndexSelection ||= new Set();
      visibleControls.forEach((control) => {
        if (event.currentTarget.checked) state.cardIndexSelection.add(control.value);
        else state.cardIndexSelection.delete(control.value);
      });
      render();
    });
  }

  document.querySelector("[data-line-move-target]")?.addEventListener("change", (event) => updateLineMoveTarget(event.currentTarget.value));
  document.querySelector("[data-line-move-query]")?.addEventListener("input", (event) => updateLineMoveQuery(event.currentTarget.value));
  document.querySelector("[data-selection-move-mode]")?.addEventListener("change", (event) => updateSelectionMoveMode(event.currentTarget.value));
  document.querySelector("[data-selection-move-target]")?.addEventListener("change", (event) => updateSelectionMoveTarget(event.currentTarget.value));
  document.querySelector("[data-selection-move-query]")?.addEventListener("input", (event) => updateSelectionMoveQuery(event.currentTarget.value));
  document.querySelector("[data-selection-move-tab]")?.addEventListener("change", (event) => updateSelectionMoveTab(event.currentTarget.value));
  document.querySelector("[data-selection-move-title]")?.addEventListener("input", (event) => updateSelectionMoveTitle(event.currentTarget.value));
  bindSetAssignmentControls({ updateEditorLine, updateLineEditDraft, updateSetAssignmentDraft });
  document.querySelector("[data-list-sort-mode]")?.addEventListener("change", (event) => updateListSortMode?.(event.currentTarget.value));
  document.querySelector("[data-duplicate-analysis-query]")?.addEventListener("input", (event) => updateDuplicateAnalysis({ query: event.currentTarget.value }));
  document.querySelector("[data-duplicate-analysis-min]")?.addEventListener("change", (event) => updateDuplicateAnalysis({ minOccurrences: Number(event.currentTarget.value) }));
  document.querySelector("[data-duplicate-analysis-visibility]")?.addEventListener("change", (event) => updateDuplicateAnalysis({ visibility: event.currentTarget.value }));

  document.querySelector("[data-table-quick-add]")?.addEventListener("submit", (event) => {
    event.preventDefault();
    quickAddLineFromForm(event.currentTarget);
  });

  document.querySelectorAll("[data-quick-line-form]").forEach((form) => {
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      quickAddLineFromForm(event.currentTarget);
    });
  });

  document.querySelectorAll("[data-field]").forEach((control) => {
    control.addEventListener("input", (event) => {
      const row = event.target.closest(".edit-line");
      const field = event.target.dataset.field;
      const value = field === "secret" ? event.target.checked : event.target.value;
      const patch = { [field]: value };
      if (field === "type" && value === "divider") {
        patch.value = "---";
        row.querySelector("[data-field='value']").value = "---";
        row.querySelector("[data-field='value']").readOnly = true;
      } else if (field === "type") {
        const valueField = row.querySelector("[data-field='value']");
        valueField.readOnly = false;
        if (valueField.value === "---") { valueField.value = ""; patch.value = ""; }
      }
      updateEditorLine(row.dataset.id, patch);
    });
  });
  document.querySelectorAll("[data-editor-line-details]").forEach((details) => {
    details.addEventListener("toggle", () => queueMicrotask(() => {
      state.expandedEditorLineId = document.querySelector("[data-editor-line-details][open]")?.dataset.id || "";
    }));
  });

  document.querySelectorAll("[data-setting]").forEach((control) => {
    control.addEventListener("change", (event) => {
      const key = event.target.dataset.setting;
      const type = event.target.dataset.settingType || "";
      const value = event.target.type === "checkbox"
        ? event.target.checked
        : type === "string"
          ? event.target.value
          : Number(event.target.value);
      updateSetting(key, value);
    });
  });

  document.querySelectorAll("[data-cell-edit]").forEach((element) => {
    element.addEventListener("dblclick", (event) => {
      startCellEdit(event.currentTarget.dataset.card, event.currentTarget.dataset.id, event.currentTarget.dataset.field);
    });
  });

  document.querySelectorAll("[data-cell-edit-input]").forEach((control) => {
    control.addEventListener("input", (event) => {
      state.cellEditValue = event.currentTarget.value;
    });
    control.addEventListener("change", (event) => {
      state.cellEditValue = event.currentTarget.value;
      if (event.currentTarget.tagName === "SELECT") saveCellEdit();
    });
    control.addEventListener("keydown", (event) => {
      if (event.key === "Enter" && !event.shiftKey && event.currentTarget.tagName !== "TEXTAREA") {
        event.preventDefault();
        saveCellEdit();
      }
      if (event.key === "Escape") {
        event.preventDefault();
        cancelCellEdit();
      }
    });
    control.addEventListener("blur", () => {
      if (state.editingCellKey) saveCellEdit();
    });
  });

  document.querySelectorAll("[data-line-edit-field]").forEach((control) => {
    control.addEventListener("input", (event) => {
      const field = event.currentTarget.dataset.lineEditField;
      const value = event.currentTarget.type === "checkbox" ? event.currentTarget.checked : event.currentTarget.value;
      updateLineEditDraft({ [field]: value });
      if (field === "type" && value === "divider") {
        const valueInput = document.querySelector("[data-line-edit-value]");
        if (valueInput) valueInput.value = "---";
      }
      if (field === "type") render();
    });
    control.addEventListener("keydown", (event) => {
      if (event.key === "Enter" && !event.shiftKey && event.currentTarget.tagName !== "TEXTAREA") {
        event.preventDefault();
        saveLineEdit();
      }
      if (event.key === "Escape") {
        event.preventDefault();
        cancelLineEdit();
      }
    });
  });

  document.querySelectorAll("[data-tag-input]").forEach((input) => {
    const preview = input.closest("form")?.querySelector("[data-tag-preview]");
    const sync = () => {
      if (preview) preview.innerHTML = renderTagPreview(input.value);
    };
    sync();
    input.addEventListener("input", sync);
  });

  document.querySelector("#import-file")?.addEventListener("change", (event) => handleImport(event.target.files?.[0]));
  for (const [selector, submit] of [
    ["#backup-export-form", submitBackupExport],
    ["#backup-password-form", unlockBackupImport],
    ["#backup-compare-form", applyBackupImportPreview]
  ]) {
    document.querySelector(selector)?.addEventListener("submit", async (event) => {
      event.preventDefault();
      const form = event.currentTarget;
      if (form.getAttribute("aria-busy") === "true") return;
      form.setAttribute("aria-busy", "true");
      const button = form.querySelector('button[type="submit"]');
      if (button) button.disabled = true;
      try {
        await submit(form);
      } catch (error) {
        if (form.isConnected) alert(error?.message || String(error));
      } finally {
        form.removeAttribute("aria-busy");
        if (button) button.disabled = false;
      }
    });
  }
  document.querySelectorAll(".file-button").forEach((button) => {
    button.addEventListener("keydown", (event) => {
      if (event.key !== "Enter" && event.key !== " ") return;
      event.preventDefault();
      button.querySelector("input[type='file']")?.click();
    });
  });

  bindManagerControls({ state, render });

  document.querySelectorAll("[data-action='select-line']").forEach((box) => {
    box.addEventListener("change", (event) => {
      toggleSelected(event.target.dataset.card, event.target.dataset.id, event.target.checked);
      render();
    });
  });
}
