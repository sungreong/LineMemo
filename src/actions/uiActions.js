import { buildDuplicateValueAnalysis, duplicateAnalysisReportText, findDuplicateValueByKey } from "../analysis/duplicateValues.js";
import { copyTextForItems, getBlocks, searchCards, sortedItems } from "../domain.js";
import { importSampleCsvText, importSampleJsonText } from "../data/importSamples.js";
import { activeTabFilter } from "../state/tabs.js";

function copyTextWithTitle(card) {
  return [card.title, copyTextForItems(card.items, true)].filter(Boolean).join("\n");
}

function escapeMarkdownCell(value) {
  return String(value || "").replace(/\|/g, "\\|").replace(/\n/g, "<br>");
}

function markdownValueForItem(item) {
  if (item.type === "image" && /^https?:\/\/\S+|^data:image\//i.test(item.value || "")) {
    return `![${item.label || "image"}](${item.value})`;
  }
  return item.value;
}

function copyMarkdownForCard(card) {
  const rows = sortedItems(card.items).filter((item) => item.type !== "divider");
  const table = rows.map((item) => `| ${escapeMarkdownCell(item.label || item.type)} | ${escapeMarkdownCell(markdownValueForItem(item))} |`).join("\n");
  return [`## ${card.title}`, "", "| 라벨 | 값 |", "| --- | --- |", table].join("\n");
}

function lineGroupName(item) {
  return String(item?.group || "").trim();
}

function relatedLineItems(card, item) {
  const group = lineGroupName(item);
  if (!group) return [];
  return sortedItems(card.items).filter((entry) => entry.type !== "divider" && lineGroupName(entry) === group);
}

function copyableItems(items = []) {
  return sortedItems(items).filter((item) => item.type !== "divider");
}

function hasSecret(items = []) {
  return copyableItems(items).some((item) => item.secret);
}

function visibleCards(state) {
  const cards = searchCards(state.data, activeTabFilter(state), state.query);
  return state.cardFilterIds?.size ? cards.filter((card) => state.cardFilterIds.has(card.id)) : cards;
}

function duplicateAnalysisForState(state) {
  return buildDuplicateValueAnalysis(state.data, {
    ...(state.duplicateAnalysis || {}),
    highlightedCardIds: visibleCards(state).map((card) => card.id)
  });
}

export function createUiActionHandler(deps) {
  const {
    state,
    render,
    openPanel,
    tagStats,
    moveManagerPage,
    setActiveTab,
    selectManagerTab,
    selectManagerTag,
    moveTab,
    renameTab,
    deleteTab,
    renameTag,
    deleteTag,
    toggleTagQuery,
    updateSetting,
    closeEditor,
    pasteToEditor,
    addEditorLine,
    moveEditorLine,
    deleteEditorLine,
    startEditCard,
    deleteCard,
    toggleFavorite,
    toggleReveal,
    saveLineEdit,
    cancelLineEdit,
    deleteCardLine,
    startLineEdit,
    startLineMove = () => {},
    cancelLineMove = () => {},
    confirmLineMove = () => {},
    startNewCard,
    createTab,
    focusDuplicate,
    commitDuplicatePending,
    selectedItemsForCard,
    copySelectedInView,
    clearSelection,
    startSetAssignment = () => false,
    cancelSetAssignment = () => {},
    confirmSetAssignment = () => false,
    focusCard = () => {},
    previewDuplicateLocation = () => {},
    closeDuplicateLocation = () => {},
    startSelectionMove = () => false,
    cancelSelectionMove = () => {},
    confirmSelectionMove = () => false,
    copyText,
    copySplitPattern = () => {},
    insertSplitPattern = () => {},
    setViewMode,
    focusTableAdd,
    toggleSetCollapse = () => {},
    toggleVisibleSetCollapse = () => {},
    updateListSortMode = () => {},
    toggleListSortDirection = () => {},
    handleExport,
    closeBackupTransfer = () => {},
    selectBackupCards = () => {},
    chooseAllImportConflicts = () => {},
    openSavedBackupLocation = async () => {},
    handleDataPathChange = async () => {},
    handleDataPathReset = async () => {},
    lockApp,
    checkExpiryNotifications = async () => {},
    cancelDeleteConfirm = () => {},
    confirmPendingDelete = () => {}
  } = deps;

  return async function handleAction(element, event) {
    const action = element.dataset.action;
    const id = element.dataset.id;
    const cardId = element.dataset.card || id;
    const card = state.data.cards.find((entry) => entry.id === cardId);
    if (element.disabled) return;
    if (action === "menu-toggle") return;
    if (action !== "close-panel" && action !== "select-line") event.preventDefault();

    if (action === "open-panel") openPanel(element.dataset.panel);
    if (action === "open-quick-target-picker") {
      state.quickTargetPickerOpen = true;
      state.quickTargetView = state.quickTargetView || "suggested";
      state.quickTargetSetCardId = state.drafts.quick.targetCardId || "";
      state.quickSetQuery = "";
      render();
      queueMicrotask(() => document.querySelector("[data-quick-set-query], [data-quick-target-query]")?.focus());
    }
    if (action === "close-quick-target-picker") {
      state.quickTargetPickerOpen = false;
      state.quickTargetSetCardId = "";
      state.quickSetQuery = "";
      render();
      queueMicrotask(() => document.querySelector("[data-action='open-quick-target-picker']")?.focus());
    }
    if (action === "back-quick-target-cards") {
      state.quickTargetSetCardId = "";
      state.quickSetQuery = "";
      render();
      queueMicrotask(() => document.querySelector("[data-quick-target-query]")?.focus());
    }
    if (action === "set-quick-target-view") {
      state.quickTargetView = element.dataset.view || "suggested";
      render();
      queueMicrotask(() => document.querySelector(`[data-action='set-quick-target-view'][data-view='${state.quickTargetView}']`)?.focus());
    }
    if (action === "select-quick-target") {
      if (id) {
        state.quickTargetSetCardId = id;
        state.quickSetQuery = "";
        render();
        queueMicrotask(() => document.querySelector("[data-quick-set-query], [data-action='select-quick-target-set']")?.focus());
      } else {
        state.drafts.quick.targetCardId = "";
        state.drafts.quick.group = "";
        state.quickTargetPickerOpen = false;
        state.quickTargetSetCardId = "";
        state.quickTargetQuery = "";
        render();
        queueMicrotask(() => document.querySelector("#quick-text")?.focus());
      }
    }
    if (action === "select-quick-target-set") {
      state.drafts.quick.targetCardId = element.dataset.card || "";
      state.drafts.quick.group = element.dataset.group || "";
      state.quickTargetPickerOpen = false;
      state.quickTargetSetCardId = "";
      state.quickTargetQuery = "";
      state.quickSetQuery = "";
      render();
      queueMicrotask(() => document.querySelector("#quick-text")?.focus());
    }
    if (action === "select-quick-new-group") {
      const group = String(document.querySelector("[data-quick-new-group]")?.value || "").trim();
      if (!group) {
        document.querySelector("[data-quick-new-group]")?.focus();
      } else {
        state.drafts.quick.targetCardId = element.dataset.card || "";
        state.drafts.quick.group = group;
        state.quickTargetPickerOpen = false;
        state.quickTargetSetCardId = "";
        state.quickTargetQuery = "";
        state.quickSetQuery = "";
        render();
        queueMicrotask(() => document.querySelector("#quick-text")?.focus());
      }
    }
    if (action === "settings-tab") {
      state.settingsTab = element.dataset.tab || "behavior";
      render();
    }
    if (action === "close-panel" && event.target === element) {
      if (state.activePanel === "line-move") cancelLineMove();
      else if (state.activePanel === "selection-move") cancelSelectionMove();
      else if (state.activePanel === "set-assignment") cancelSetAssignment();
      else openPanel(state.activePanel);
    }
    if (action === "close-duplicate-location" && event.target === element) closeDuplicateLocation();
    if (action === "duplicate-cancel") {
      state.duplicateConflict = null;
      render();
    }
    if (action === "delete-confirm-cancel") cancelDeleteConfirm();
    if (action === "delete-confirm-now") confirmPendingDelete(Boolean(document.querySelector("[name='skipDeleteConfirm']")?.checked));
    if (action === "delete-confirm-skip") confirmPendingDelete(true);
    if (action === "duplicate-keep") commitDuplicatePending();
    if (action === "duplicate-go") focusDuplicate(Number(element.dataset.index || 0));
    if (action === "toggle-density") {
      state.denseMode = !state.denseMode;
      localStorage.setItem("linememo-dense-mode", String(state.denseMode));
      render();
    }
    if (action === "show-recent-saved") {
      state.query = "";
      state.activePanel = null;
      state.viewMode = "cards";
      state.listSortMode = "updatedAt";
      state.listSortDirection = "desc";
      state.tableSortAsc = false;
      localStorage.setItem("linememo-view-mode", state.viewMode);
      localStorage.setItem("linememo-list-sort-mode", state.listSortMode);
      localStorage.setItem("linememo-list-sort-direction", state.listSortDirection);
      setActiveTab("all", { single: true, closePanel: true });
    }
    if (action === "toggle-collapse-all") {
      const cards = visibleCards(state);
      const shouldExpand = cards.length > 0 && cards.every((entry) => state.collapsedCards.has(entry.id));
      cards.forEach((entry) => {
        if (shouldExpand) state.collapsedCards.delete(entry.id);
        else state.collapsedCards.add(entry.id);
      });
      render();
    }
    if (action === "set-view") setViewMode(element.dataset.mode);
    if (action === "toggle-set-collapse") toggleSetCollapse(element.dataset.setKey);
    if (action === "toggle-visible-sets") toggleVisibleSetCollapse(String(element.dataset.setKeys || "").split("|"));
    if (action === "toggle-view") {
      state.viewMode = state.viewMode === "table" ? "cards" : "table";
      localStorage.setItem("linememo-view-mode", state.viewMode);
      render();
    }
    if (action === "focus-table-add") focusTableAdd();
    if (action === "lock-now") lockApp();
    if (action === "toggle-table-add") {
      state.showTableAdd = !state.showTableAdd;
      render();
    }
    if (action === "toggle-table-sort") {
      toggleListSortDirection();
    }
    if (action === "toggle-list-sort-direction") {
      toggleListSortDirection();
    }
    if (action === "set-list-sort") {
      const mode = element.dataset.sortMode || "updatedAt";
      if (state.listSortMode === mode) toggleListSortDirection();
      else updateListSortMode(mode);
    }
    if (action === "open-card-index-card") focusCard(id);
    if (action === "clear-card-index-selection") {
      state.cardIndexSelection?.clear();
      render();
    }
    if (action === "apply-card-index-selection" && state.cardIndexSelection?.size) {
      const validIds = new Set(state.data.cards.filter((entry) => state.cardIndexSelection.has(entry.id)).map((entry) => entry.id));
      state.cardFilterIds = validIds;
      state.query = "";
      setActiveTab("all", { single: true, closePanel: true });
    }
    if (action === "clear-card-filter") {
      state.cardFilterIds?.clear();
      render();
    }
    if (action === "toggle-quick-line") {
      const targetCardId = element.dataset.card || id;
      const targetGroup = String(element.dataset.group || "");
      const sameTarget = state.activeQuickLineCardId === targetCardId && String(state.activeQuickLineGroup || "") === targetGroup;
      state.activeQuickLineCardId = sameTarget ? "" : targetCardId;
      state.activeQuickLineGroup = sameTarget ? "" : targetGroup;
      render();
      queueMicrotask(() => document.querySelector(`[data-quick-line-form][data-card="${targetCardId}"] [name='lineValue']`)?.focus());
    }
    if (action === "toggle-collapse") {
      if (state.collapsedCards.has(id)) state.collapsedCards.delete(id);
      else state.collapsedCards.add(id);
      render();
    }
    if (action === "save-line-edit") saveLineEdit();
    if (action === "cancel-line-edit") cancelLineEdit();
    if (action === "delete-line") deleteCardLine(element.dataset.card, id);
    if (action === "edit-line-detail") startLineEdit(element.dataset.card, id);
    if (action === "move-line") startLineMove(element.dataset.card, id);
    if (action === "cancel-line-move") cancelLineMove();
    if (action === "confirm-line-move") confirmLineMove();
    if (action === "move-selected") startSelectionMove();
    if (action === "cancel-selection-move") cancelSelectionMove();
    if (action === "confirm-selection-move") confirmSelectionMove();
    if (action === "new-card") startNewCard();
    if (action === "new-tab") createTab();
    if (action === "manager-page") {
      const kind = element.dataset.kind;
      const total = Number(element.dataset.total || (kind === "tags" ? tagStats().length : state.data.tabs.length));
      moveManagerPage(kind, Number(element.dataset.direction || 0), total);
    }
    if (action === "tab") setActiveTab(id);
    if (action === "manager-focus-tab") {
      state.managerFocusTabId = id;
      render();
    }
    if (action === "manager-focus-tag") {
      state.managerFocusTag = element.dataset.tag;
      render();
    }
    if (action === "manager-select-tab") selectManagerTab(id);
    if (action === "manager-select-tag") selectManagerTag(element.dataset.tag);
    if (action === "select-duplicate-value") {
      state.duplicateAnalysis = { ...(state.duplicateAnalysis || {}), selectedKey: element.dataset.key || "" };
      render();
    }
    if (action === "copy-duplicate-value") {
      const group = findDuplicateValueByKey(state.data, element.dataset.key);
      if (group) await copyText(group.rawValue, { key: `duplicate:${group.key}`, type: "duplicate-value", count: group.occurrences.length, secret: group.secretCount > 0 });
    }
    if (action === "copy-duplicate-report") {
      const analysis = duplicateAnalysisForState(state);
      await copyText(duplicateAnalysisReportText(analysis), { key: "duplicate:report", type: "duplicate-report", count: analysis.rows.length, secret: analysis.rows.some((row) => row.masked) });
    }
    if (action === "open-duplicate-card") previewDuplicateLocation(element.dataset.card, element.dataset.line || "", {
      duplicateKey: element.dataset.key || "",
      sensitive: element.dataset.sensitive === "true"
    });
    if (action === "focus-duplicate-location") focusCard(element.dataset.card, element.dataset.line || "");
    if (action === "tab-up") moveTab(id, -1);
    if (action === "tab-down") moveTab(id, 1);
    if (action === "tab-rename") renameTab(id);
    if (action === "tab-delete") deleteTab(id);
    if (action === "tag-rename") renameTag(element.dataset.tag);
    if (action === "tag-delete") deleteTag(element.dataset.tag);
    if (action === "search-tag") toggleTagQuery(element.dataset.tag);
    if (action === "ack-warning") updateSetting("acknowledgedPlainTextWarning", true);
    if (action === "close-editor") closeEditor();
    if (action === "parse-paste") pasteToEditor(document.querySelector("#paste-area").value);
    if (action === "add-line") addEditorLine();
    if (action === "line-up") moveEditorLine(id, -1);
    if (action === "line-down") moveEditorLine(id, 1);
    if (action === "line-delete") deleteEditorLine(id);
    if (action === "edit-card") startEditCard(id);
    if (action === "delete-card") deleteCard(id);
    if (action === "favorite") toggleFavorite(id);
    if (action === "reveal") toggleReveal(id);
    if (action === "toggle-expand") {
      if (state.expandedCards.has(id)) state.expandedCards.delete(id);
      else state.expandedCards.add(id);
      render();
    }
    if (action === "copy-line" && card) {
      const item = card.items.find((line) => line.id === element.dataset.id);
      await copyText(item?.value || "", { key: `line:${card.id}:${item?.id}`, type: "line", label: item?.label || item?.type || "값", secret: item?.secret || element.dataset.sensitive === "true" });
    }
    if (action === "copy-line-group" && card) {
      const item = card.items.find((line) => line.id === element.dataset.id);
      const related = relatedLineItems(card, item);
      await copyText(copyTextForItems(related, true), { key: `group:${card.id}:${lineGroupName(item)}`, type: "group", label: lineGroupName(item), count: related.length, secret: related.some((entry) => entry.secret) });
    }
    if (action === "copy-line-group-tab" && card) {
      const item = card.items.find((line) => line.id === element.dataset.id);
      const related = relatedLineItems(card, item);
      await copyText(related.map((entry) => entry.value).join("\t"), { key: `group:${card.id}:${lineGroupName(item)}:tab`, type: "group-tab", label: lineGroupName(item), count: related.length, secret: related.some((entry) => entry.secret) });
    }
    if (action === "copy-line-group-next" && card) {
      const item = card.items.find((line) => line.id === element.dataset.id);
      const related = relatedLineItems(card, item);
      const key = `group:${card.id}:${lineGroupName(item)}:next`;
      state.groupCopyCursor = state.groupCopyCursor || {};
      const index = state.groupCopyCursor[key] || 0;
      const next = related[index % Math.max(related.length, 1)];
      state.groupCopyCursor[key] = (index + 1) % Math.max(related.length, 1);
      await copyText(next?.value || "", { key, type: "group-next", label: next?.label || lineGroupName(item), index: index + 1, count: related.length, secret: next?.secret });
    }
    if (action === "copy-card" && card) await copyText(copyTextForItems(card.items), { key: `card:${card.id}`, type: "card", title: card.title, count: copyableItems(card.items).length, secret: hasSecret(card.items) });
    if (action === "copy-card-labels" && card) await copyText(copyTextForItems(card.items, true), { key: `card:${card.id}`, type: "card", title: card.title, count: copyableItems(card.items).length, secret: hasSecret(card.items) });
    if (action === "copy-card-title" && card) await copyText(copyTextWithTitle(card), { key: `card:${card.id}:title`, type: "card-title", title: card.title, count: copyableItems(card.items).length, secret: hasSecret(card.items) });
    if (action === "copy-card-markdown" && card) await copyText(copyMarkdownForCard(card), { key: `card:${card.id}:markdown`, type: "card-markdown", title: card.title, count: copyableItems(card.items).length, secret: hasSecret(card.items) });
    if (action === "copy-selected" && card) {
      const items = selectedItemsForCard(card);
      await copyText(copyTextForItems(items), { key: `card:${card.id}`, type: "selected", count: items.length, secret: hasSecret(items) });
    }
    if (action === "copy-selected-labels" && card) {
      const items = selectedItemsForCard(card);
      await copyText(copyTextForItems(items, true), { key: `card:${card.id}`, type: "selected", count: items.length, includeLabels: true, secret: hasSecret(items) });
    }
    if (action === "copy-selected-global") await copySelectedInView(false);
    if (action === "copy-selected-global-labels") await copySelectedInView(true);
    if (action === "group-selected") startSetAssignment();
    if (action === "cancel-set-assignment") cancelSetAssignment();
    if (action === "confirm-set-assignment") confirmSetAssignment();
    if (action === "clear-selection") clearSelection();
    if (action === "copy-block" && card) {
      const block = getBlocks(card.items)[Number(element.dataset.index)];
      await copyText(copyTextForItems(block), { key: `card:${card.id}`, type: "block", count: copyableItems(block).length, secret: hasSecret(block) });
    }
    if (action === "copy-path") await copyText(state.dataPath, "settings:path");
    if (action === "copy-import-csv") await copyText(importSampleCsvText(), "settings:import-csv");
    if (action === "copy-import-json") await copyText(importSampleJsonText(), "settings:import-json");
    if (action === "copy-split-pattern") await copySplitPattern(element.closest("form"));
    if (action === "insert-split-pattern") insertSplitPattern(element.closest("form"), element);
    if (action === "set-data-path") await handleDataPathChange();
    if (action === "reset-data-path") await handleDataPathReset();
    if (action === "export") await handleExport();
    if (action === "cancel-backup-transfer") closeBackupTransfer();
    if (action === "backup-select-all") selectBackupCards("all");
    if (action === "backup-select-none") selectBackupCards("none");
    if (action === "backup-conflicts-all") chooseAllImportConflicts(element.dataset.choice);
    if (action === "open-saved-backup-location") await openSavedBackupLocation();
    if (action === "copy-saved-backup-path") await copyText(state.backupExportDraft?.savedPath || "", "backup:saved-path");
    if (action === "check-expiry-notifications") await checkExpiryNotifications();
  };
}
