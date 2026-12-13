import { writeText, readText } from "@tauri-apps/plugin-clipboard-manager";
import "./styles.css";
import { createRenderers } from "./ui/renderers.js";
import { createManagerPager } from "./ui/managerPager.js";
import { cardStats } from "./state/cardStats.js";
import { applyAppearanceSettings } from "./ui/appearance.js";
import { escapeHtml } from "./ui/utils.js";
import { cellKey } from "./ui/editableCell.js";
import { createBackupActions } from "./actions/backupActions.js";
import { createCopyActions } from "./actions/copyActions.js";
import { createDeleteConfirmActions } from "./actions/deleteConfirmActions.js";
import { syncDesktopPreferencesForState } from "./actions/desktopIntegration.js";
import { createDuplicateActions } from "./actions/duplicates.js";
import { createDuplicateLocationActions } from "./actions/duplicateLocationActions.js";
import { bindFormPanelEvents } from "./actions/formPanelEvents.js";
import { createLineMoveActions } from "./actions/lineMoveActions.js";
import { bindLineContextMenuActions } from "./actions/lineContextMenuActions.js";
import { bindLockForms, createLockActions } from "./actions/lockActions.js";
import { createQuickInputActions } from "./actions/quickInputActions.js";
import { createQuickLineActions } from "./actions/quickLineActions.js";
import { createSplitPatternActions } from "./actions/splitPatternActions.js";
import { bindRootActions } from "./actions/rootEvents.js";
import { bindKeyboardShortcuts } from "./actions/shortcuts.js";
import { createSelectionActions } from "./actions/selectionActions.js";
import { createTagActions } from "./actions/tagActions.js";
import { bindTagSuggestionActions } from "./actions/tagSuggestionActions.js";
import { createUiActionHandler } from "./actions/uiActions.js";
import { createViewActions } from "./actions/viewActions.js";
import { ITEM_TYPES, DEFAULT_SPLIT_PATTERN, applyExpiryToItems, copyTextForItems, defaultListSortDirection, formatTags, inferType, makeCard, mergeLineTimestamps, normalizeData, normalizeDateOnly, normalizeLineValueInput, normalizeListSortDirection, normalizeListSortMode, nowIso, parsePasteItems, parseTags, stampLine, sortedItems, uid } from "./domain.js";
import { createExpiryNotificationScheduler } from "./notifications/expiryNotifications.js";
import { cardPayloadHasChanges, lineEditHasChanges } from "./saveDiff.js";
import { applyDesktopPreferences, getStoragePathStatus, loadData, saveData } from "./storage.js";
import { clearQuickDraft, clearQuickLineDraft, clearTableAddDraft, createEmptyDrafts } from "./state/drafts.js";
import { createSaveQueue } from "./state/saveQueue.js";
import { bindEditorDraftPersistence, migrateEditorDraft, clearEditorDraftSnapshot, hasEditorDraftSnapshot, restoreEditorDraft } from "./state/editorDraftPersistence.js";
import { defaultTabId, syncActiveTabs } from "./state/tabs.js";
const app = document.querySelector("#app");
const state = {
  data: normalizeData(null),
  activeTabId: "inbox",
  activeTabIds: ["inbox"],
  lastRealTabId: "inbox",
  query: "",
  selected: new Set(),
  revealed: new Set(),
  expandedCards: new Set(),
  collapsedCards: new Set(),
  collapsedSets: {},
  activePanel: null,
  quickTargetPickerOpen: false,
  quickTargetView: "suggested",
  quickTargetQuery: "",
  quickTargetSetCardId: "",
  quickSetQuery: "",
  cardIndexFilters: { query: "", tabId: "all", favoriteOnly: false },
  cardIndexSelection: new Set(), cardFilterIds: new Set(),
  editingCardId: null,
  editorDraft: null, expandedEditorLineId: "",
  editingLineKey: null,
  lineEditDraft: null,
  editingCellKey: null,
  cellEditValue: "",
  editorItems: [],
  toast: "",
  lastCopiedKey: "",
  dataPath: "", storagePath: null,
  lastCopiedText: "",
  denseMode: localStorage.getItem("linememo-dense-mode") !== "false",
  viewMode: localStorage.getItem("linememo-view-mode") || "cards",
  showTableAdd: false,
  activeQuickLineCardId: "",
  activeQuickLineGroup: "",
  tableSortAsc: true,
  listSortMode: normalizeListSortMode(localStorage.getItem("linememo-list-sort-mode"), "updatedAt"),
  listSortDirection: normalizeListSortDirection(localStorage.getItem("linememo-list-sort-direction"), normalizeListSortMode(localStorage.getItem("linememo-list-sort-mode"), "updatedAt")),
  duplicateConflict: null,
  duplicateLocationPreview: null,
  deleteConfirm: null,
  deleteConfirmMutedUntil: 0,
  lineContextMenu: null,
  movingLineKey: null,
  lineMoveDraft: null,
  selectionMoveDraft: null, setAssignmentDraft: null,
  backupExportDraft: null,
  backupImportDraft: null,
  desktopIntegration: { available: false, minimizeToTray: false, launchOnStartup: false, error: "" },
  managerPages: { tabs: 1, tags: 1 },
  managerFilters: { tabQuery: "", tabVisibility: "all", tabSort: "order", tagQuery: "", tagSort: "name" },
  duplicateAnalysis: { minOccurrences: 2, query: "", visibility: "all", selectedKey: "" },
  drafts: createEmptyDrafts(),
  lock: { locked: false, reason: "", unlockError: "", lastActivityAt: Date.now() }
};

let render = () => {};
let renderTagPreview = () => "";
let resolveDuplicatesBeforeAdd = () => false;
let focusDuplicate = () => {};
let commitDuplicatePending = () => {};
let selectedItemsInView = () => [];
let copySelectedInView = async () => {};
let clearSelection = () => {};
let startSetAssignment = () => false, updateSetAssignmentDraft = () => {}, cancelSetAssignment = () => {}, confirmSetAssignment = () => false;
let copyText = async () => {};
let setViewMode = () => {};
let focusTableAdd = () => {};
let toggleSetCollapse = () => {};
let toggleVisibleSetCollapse = () => {};
let selectManagerTag = () => {};
let toggleTagQuery = () => {};
let renameTag = () => {};
let deleteTag = () => {};
let handleImport = async () => {}, handleExport = async () => {}, submitBackupExport = async () => {}, unlockBackupImport = async () => {};
let applyBackupImportPreview = async () => {}, closeBackupTransfer = () => {}, selectBackupCards = () => {}, chooseAllImportConflicts = () => {};
let openSavedBackupLocation = async () => {};
let handleDataPathChange = async () => {}, handleDataPathReset = async () => {};
let lockApp = () => false, unlockApp = async () => false, setLockPassword = async () => false;
let changeLockPassword = async () => false, removeLockPassword = async () => false;
let lockOnBoot = () => {}, touchLockActivity = () => {}, bindLockActivityTracking = () => {};
let quickPaste = () => {}, quickAddLineFromForm = () => {}, copySplitPattern = async () => {}, insertSplitPattern = () => {}, startLineMove = () => {}, updateLineMoveTarget = () => {}, updateLineMoveQuery = () => {};
let cancelLineMove = () => {}, confirmLineMove = () => {};
let requestDeleteConfirm = (_message, onConfirm) => onConfirm?.(), cancelDeleteConfirm = () => {}, confirmPendingDelete = () => {};
let previewDuplicateLocation = () => {}, closeDuplicateLocation = () => {}, focusCard = () => {};
let syncExpiryNotificationSchedule = () => {}, checkExpiryNotifications = async () => {};

let ready = false;
let revealTimers = new Map();
let toastTimer = null;
let isComposingSearch = false;
let searchRenderTimer = null;
let startSelectionMove = () => false, updateSelectionMoveMode = () => {}, updateSelectionMoveTarget = () => {}, updateSelectionMoveQuery = () => {};
let updateSelectionMoveTab = () => {}, updateSelectionMoveTitle = () => {}, cancelSelectionMove = () => {}, confirmSelectionMove = () => false;

async function syncDesktopPreferences({ silent = true } = {}) {
  return syncDesktopPreferencesForState({ state, applyDesktopPreferences, scheduleSave, render: () => render(), notify }, { silent });
}

async function boot() {
  state.data = await loadData();
  lockOnBoot();
  applyAppearanceSettings(state.data.settings);
  const remembered = state.data.settings.rememberLastTab ? state.data.settings.lastTabId || "inbox" : "inbox";
  syncActiveTabs(state, remembered, { single: true });
  state.storagePath = await getStoragePathStatus(); state.dataPath = state.storagePath.path;
  ready = true;
  const migrated = migrateEditorDraft(state);
  if (migrated && await scheduleSave({ immediate: true })) migrated();
  await syncDesktopPreferences();
  render();
  syncExpiryNotificationSchedule({ immediate: true });
}

const { scheduleSave, flush } = createSaveQueue({
  write: () => ready ? saveData(state.data) : Promise.reject(new Error("아직 불러오는 중입니다.")),
  onError: () => { state.saveFailed = true; render(); },
  onSaved: () => { if (state.saveFailed) { state.saveFailed = false; render(); } }
});

function notify(message) {
  state.toast = message;
  clearTimeout(toastTimer);
  render();
  toastTimer = setTimeout(() => {
    state.toast = "";
    app.querySelector(".toast")?.remove();
  }, 1400);
}

({ sync: syncExpiryNotificationSchedule, runNow: checkExpiryNotifications } = createExpiryNotificationScheduler({ state, notify, scheduleSave }));

function confirmSave(message = "변경사항을 저장하시겠습니까?") { return !state.data.settings.confirmBeforeSave || confirm(message); }

function scheduleSearchRender() {
  clearTimeout(searchRenderTimer);
  searchRenderTimer = setTimeout(() => {
    searchRenderTimer = null;
    render();
    queueMicrotask(() => {
      const search = document.querySelector("#search");
      search?.focus();
      search?.setSelectionRange?.(search.value.length, search.value.length);
    });
  }, 25);
}

function setActiveTab(id, options = {}) {
  syncActiveTabs(state, id, options);
  state.selected.clear();
  if (options.closePanel) state.activePanel = null;
  if (state.data.settings.rememberLastTab) {
    state.data.settings.lastTabId = state.activeTabId === "all" ? "all" : defaultTabId(state);
    scheduleSave();
  }
  render();
}

function selectManagerTab(id) {
  setActiveTab(id, { single: true, closePanel: true });
}

function openPanel(panel) {
  const nextPanel = state.activePanel === panel ? null : panel;
  state.activePanel = nextPanel;
  if (panel === "card-index" && nextPanel) {
    state.cardIndexSelection = new Set(state.cardFilterIds || []);
  }
  if (panel === "quick") {
    state.quickTargetPickerOpen = false;
    state.quickTargetQuery = "";
    state.quickTargetSetCardId = "";
    state.quickSetQuery = "";
  }
  if (nextPanel === "tabs") clampManagerPage("tabs", state.data.tabs.length);
  if (nextPanel === "tags") clampManagerPage("tags", tagStats().length);
  if (state.editingCardId && panel !== "editor") closeEditor(false);
  render();
}

const { pageCountFor, clampManagerPage, moveManagerPage, renderManagerPager } = createManagerPager(state, () => render());

function updateDuplicateAnalysis(patch) {
  state.duplicateAnalysis = { ...state.duplicateAnalysis, ...patch };
  render();
}

function persistListSort() {
  localStorage.setItem("linememo-list-sort-mode", state.listSortMode);
  localStorage.setItem("linememo-list-sort-direction", state.listSortDirection);
}

function updateListSortMode(mode) {
  const nextMode = normalizeListSortMode(mode, "updatedAt");
  state.listSortMode = nextMode;
  state.listSortDirection = defaultListSortDirection(nextMode);
  state.tableSortAsc = state.listSortDirection === "asc";
  persistListSort();
  render();
}

function toggleListSortDirection() {
  const mode = normalizeListSortMode(state.listSortMode, "updatedAt");
  const direction = normalizeListSortDirection(state.listSortDirection, mode);
  state.listSortMode = mode;
  state.listSortDirection = direction === "asc" ? "desc" : "asc";
  state.tableSortAsc = state.listSortDirection === "asc";
  persistListSort();
  render();
}

function createTab() {
  const name = prompt("새 탭 이름");
  if (!name?.trim()) return;
  state.data.tabs.push({ id: uid("tab"), name: name.trim(), order: state.data.tabs.length, system: false });
  state.managerPages.tabs = pageCountFor(state.data.tabs.length);
  scheduleSave();
  render();
}

function renameTab(id) {
  const tab = state.data.tabs.find((entry) => entry.id === id);
  if (!tab || tab.system) return;
  const name = prompt("탭 이름", tab.name);
  if (!name?.trim()) return;
  tab.name = name.trim();
  scheduleSave();
  render();
}

function deleteTab(id) {
  const tab = state.data.tabs.find((entry) => entry.id === id);
  if (!tab || tab.system) return;
  const affectedCards = state.data.cards.filter((card) => card.tabId === id).length;
  requestDeleteConfirm(`'${tab.name}' 탭을 삭제할까요?`, () => {
    state.data.cards.forEach((card) => {
      if (card.tabId === id) card.tabId = "inbox";
    });
    state.data.tabs = state.data.tabs.filter((entry) => entry.id !== id).map((entry, index) => ({ ...entry, order: index }));
    syncActiveTabs(state, "inbox", { single: true });
    clampManagerPage("tabs", state.data.tabs.length);
    scheduleSave();
    render();
  }, { detail: `${affectedCards}개 카드가 Inbox로 이동됩니다.` });
}

function moveTab(id, direction) {
  const tabs = state.data.tabs;
  const index = tabs.findIndex((tab) => tab.id === id);
  const target = index + direction;
  if (index < 0 || target < 1 || target >= tabs.length) return;
  if (tabs[index].system || tabs[target].id === "all") return;
  [tabs[index], tabs[target]] = [tabs[target], tabs[index]];
  state.data.tabs = tabs.map((tab, order) => ({ ...tab, order }));
  scheduleSave();
  render();
}

function tagStats() {
  return Array.from(cardStats(state.data.cards).tags, ([tag, { cards, lines }]) => ({ tag, cards, items: lines }));
}

function startNewCard() {
  if (hasEditorDraftSnapshot(state)) {
    const loadDraft = confirm("작성 중이던 카드 초안이 있습니다.\n불러올까요?\n\n취소하면 이전 초안을 지우고 새 카드로 시작합니다.");
    if (loadDraft && restoreEditorDraft(state)) { render(); queueMicrotask(() => document.querySelector("#quick-values")?.focus()); return; }
    clearEditorDraftSnapshot(state); scheduleSave();
  }
  state.editingCardId = "new"; state.activePanel = "editor";
  state.editorDraft = { title: "", tabId: defaultTabId(state), tags: "", description: "", quickValues: "", quickSplitMode: "line", quickSplitPattern: DEFAULT_SPLIT_PATTERN, quickExpiresAt: "" };
  state.editorItems = []; state.expandedEditorLineId = ""; render(); queueMicrotask(() => document.querySelector("#quick-values")?.focus());
}

function startEditCard(cardId) {
  const card = state.data.cards.find((entry) => entry.id === cardId);
  if (!card) return;
  state.editingCardId = cardId;
  state.activePanel = "editor";
  state.editorDraft = {
    title: card.title,
    tabId: card.tabId,
    tags: formatTags(card.tags),
    description: card.description,
    quickValues: "",
    quickSplitMode: "line",
    quickSplitPattern: DEFAULT_SPLIT_PATTERN,
    quickExpiresAt: ""
  };
  state.editorItems = sortedItems(card.items).map((item) => ({ ...item }));
  state.expandedEditorLineId = state.editorItems.find((item) => !item.secret)?.id || "";
  render();
}

function closeEditor(shouldRender = true) {
  clearEditorDraftSnapshot(state);
  scheduleSave();
  state.editingCardId = null;
  state.editorDraft = null;
  state.editorItems = []; state.expandedEditorLineId = "";
  if (state.activePanel === "editor") state.activePanel = null;
  if (shouldRender) render();
}

function pasteToEditor(text) {
  syncEditorDraft();
  state.editorItems = parsePasteItems(text, {
    splitMode: state.editorDraft?.quickSplitMode,
    splitPattern: state.editorDraft?.quickSplitPattern
  }); state.expandedEditorLineId = state.editorItems[0]?.id || "";
  render();
}

function addEditorLine() {
  syncEditorDraft();
  state.editorItems.push(stampLine({
    id: uid("line"),
    label: "",
    value: "",
    type: "text",
    secret: false,
    expiresAt: "",
    order: state.editorItems.length + 1
  })); state.expandedEditorLineId = state.editorItems.at(-1)?.id || "";
  render();
}

function updateEditorLine(id, patch) {
  state.editorItems = state.editorItems.map((item) => (item.id === id ? { ...item, ...patch } : item));
}

function deleteEditorLine(id) {
  syncEditorDraft();
  requestDeleteConfirm("이 줄을 삭제할까요?", () => {
    state.editorItems = state.editorItems.filter((item) => item.id !== id).map((item, index) => ({ ...item, order: index + 1 })); state.expandedEditorLineId = state.editorItems[0]?.id || "";
    render();
  });
}

function moveEditorLine(id, direction) {
  syncEditorDraft();
  const index = state.editorItems.findIndex((item) => item.id === id);
  const target = index + direction;
  if (index < 0 || target < 0 || target >= state.editorItems.length) return;
  [state.editorItems[index], state.editorItems[target]] = [state.editorItems[target], state.editorItems[index]];
  state.editorItems = state.editorItems.map((item, order) => ({ ...item, order: order + 1 }));
  render();
}

function syncEditorDraft() {
  const form = document.querySelector("#card-form");
  if (!form) return;
  const formData = new FormData(form);
  state.editorDraft = {
    title: String(formData.get("title") || ""),
    tabId: String(formData.get("tabId") || "inbox"),
    tags: String(formData.get("tags") || ""),
    description: String(formData.get("description") || ""),
    quickValues: String(formData.get("quickValues") || ""),
    quickSplitMode: String(formData.get("quickSplitMode") || "line"),
    quickSplitPattern: String(formData.get("quickSplitPattern") || DEFAULT_SPLIT_PATTERN),
    quickExpiresAt: normalizeDateOnly(formData.get("quickExpiresAt"))
  };
}

function saveEditor(form) {
  syncEditorDraft();
  const formData = new FormData(form);
  const quickValues = String(formData.get("quickValues") || "");
  const quickItems = applyExpiryToItems(parsePasteItems(quickValues, {
    splitMode: formData.get("quickSplitMode"),
    splitPattern: formData.get("quickSplitPattern")
  }), formData.get("quickExpiresAt"));
  const items = state.editorItems
    .map((item, index) => ({ ...item, order: index + 1, value: item.type === "divider" ? "---" : item.value, expiresAt: item.type === "divider" ? "" : normalizeDateOnly(item.expiresAt) }))
    .filter((item) => item.type === "divider" || item.value.trim() || item.label.trim());
  const mergedItems = items.length ? items : quickItems;
  const payload = {
    title: String(formData.get("title") || "").trim() || firstMeaningfulLine(mergedItems) || "새 카드",
    tabId: formData.get("tabId"),
    description: formData.get("description"),
    tags: parseTags(formData.get("tags")),
    items: mergedItems
  };

  if (state.editingCardId === "new") {
    if (resolveDuplicatesBeforeAdd(payload.items, { type: "new-card", payload })) return;
    const card = makeCard(payload);
    state.data.cards.unshift(card);
    state.expandedCards.add(card.id);
    state.collapsedCards.delete(card.id);
  } else {
    const card = state.data.cards.find((entry) => entry.id === state.editingCardId);
    if (card) {
      if (!cardPayloadHasChanges(card, payload)) { closeEditor(false); notify("변경 없음"); render(); return; }
      if (!confirmSave()) return;
      const time = nowIso();
      Object.assign(card, payload, { items: mergeLineTimestamps(payload.items, card.items, time), updatedAt: time });
    }
  }
  closeEditor(false);
  scheduleSave();
  notify("저장됨");
}

function clearDraftForPending(pending) {
  if (pending?.type === "quick-paste") clearQuickDraft(state);
  if (pending?.type === "quick-lines") clearQuickDraft(state);
  if (pending?.type === "quick-line" && pending.draftKind === "table") clearTableAddDraft(state, pending.draftCardId);
  if (pending?.type === "quick-line" && pending.draftKind === "quickLine") clearQuickLineDraft(state, pending.draftCardId);
}

function firstMeaningfulLine(items) {
  return sortedItems(items).find((item) => item.type !== "divider")?.value.slice(0, 42);
}

function startLineEdit(cardId, lineId) {
  const card = state.data.cards.find((entry) => entry.id === cardId);
  const item = card?.items.find((line) => line.id === lineId);
  if (!card || !item || item.type === "divider") return;
  state.editingLineKey = `${cardId}:${lineId}`;
  state.activePanel = "line-editor";
  state.lineEditDraft = {
    label: item.label,
    value: item.value,
    group: item.group || "",
    type: item.type,
    secret: item.secret,
    expiresAt: item.expiresAt || ""
  };
  render();
  queueMicrotask(() => document.querySelector("[data-line-edit-value]")?.focus());
}

function startCellEdit(cardId, lineId, field) {
  const card = state.data.cards.find((entry) => entry.id === cardId);
  const item = lineId ? card?.items.find((line) => line.id === lineId) : null;
  if (!card) return;
  let value = "";
  if (field === "title") value = card.title;
  else if (field === "tabId") value = card.tabId;
  else if (item && field === "label") value = item.label || "";
  else if (item && field === "value") value = item.value || "";
  else return;
  state.editingCellKey = cellKey(cardId, lineId, field);
  state.cellEditValue = value;
  state.editingLineKey = null;
  state.lineEditDraft = null;
  render();
  queueMicrotask(() => {
    const input = document.querySelector("[data-cell-edit-input]");
    input?.focus();
    if (input?.select) input.select();
  });
}

function cancelCellEdit() {
  state.editingCellKey = null;
  state.cellEditValue = "";
  render();
}

function saveCellEdit() {
  if (!state.editingCellKey) return;
  const [cardId, lineId, field] = state.editingCellKey.split("|");
  const card = state.data.cards.find((entry) => entry.id === cardId);
  if (!card) return;
  const rawValue = normalizeLineValueInput(state.cellEditValue);
  const value = rawValue.trim();
  if ((field === "title" || field === "value") && !value) {
    notify(field === "title" ? "제목을 입력하세요" : "값을 입력하세요");
    return;
  }

  if (field === "title") {
    card.title = value;
  } else if (field === "tabId") {
    if (state.data.tabs.some((tab) => tab.id === value && tab.id !== "all")) card.tabId = value;
  } else {
    const item = card.items.find((line) => line.id === lineId);
    if (!item) return;
    const time = nowIso();
    if (field === "label") item.label = value;
    if (field === "value") {
      item.value = rawValue;
      item.type = inferType(rawValue);
    }
    item.updatedAt = time;
    card.updatedAt = time;
  }
  if (field === "title" || field === "tabId") card.updatedAt = nowIso();
  state.editingCellKey = null;
  state.cellEditValue = "";
  scheduleSave();
  notify("수정됨");
  render();
}

function updateLineEditDraft(patch) {
  state.lineEditDraft = { ...(state.lineEditDraft || {}), ...patch };
  if (patch.type === "divider") {
    state.lineEditDraft.label = "";
    state.lineEditDraft.value = "---";
  }
}

function cancelLineEdit() {
  state.editingLineKey = null;
  state.lineEditDraft = null;
  if (state.activePanel === "line-editor") state.activePanel = null;
  render();
}

function saveLineEdit() {
  if (!state.editingLineKey || !state.lineEditDraft) return;
  const [cardId, lineId] = state.editingLineKey.split(":");
  const draft = { ...state.lineEditDraft };
  const draftValue = normalizeLineValueInput(draft.value);
  if (draft.type !== "divider" && !draftValue.trim()) {
    notify("값을 입력하세요");
    return;
  }
  const card = state.data.cards.find((entry) => entry.id === cardId);
  const item = card?.items.find((line) => line.id === lineId);
  if (!card || !item) return;
  if (!lineEditHasChanges(item, draft)) { cancelLineEdit(); notify("변경 없음"); return; }
  if (!confirmSave()) return;
  const time = nowIso();
  Object.assign(item, {
    label: draft.type === "divider" ? "" : String(draft.label || "").trim(),
    value: draft.type === "divider" ? "---" : draftValue,
    group: draft.type === "divider" ? "" : String(draft.group || "").trim(),
    type: ITEM_TYPES.includes(draft.type) ? draft.type : "text",
    secret: Boolean(draft.secret),
    expiresAt: draft.type === "divider" ? "" : normalizeDateOnly(draft.expiresAt),
    updatedAt: time
  });
  card.updatedAt = time;
  state.editingLineKey = null;
  state.lineEditDraft = null;
  if (state.activePanel === "line-editor") state.activePanel = null;
  scheduleSave();
  notify("줄 저장됨");
  render();
}

function deleteCardLine(cardId, lineId) {
  const card = state.data.cards.find((entry) => entry.id === cardId);
  if (!card) return;
  requestDeleteConfirm("이 줄을 삭제할까요?", () => {
    card.items = card.items.filter((line) => line.id !== lineId).map((line, index) => ({ ...line, order: index + 1 }));
    card.updatedAt = nowIso();
    state.selected.delete(`${cardId}:${lineId}`);
    if (state.editingLineKey === `${cardId}:${lineId}`) {
      state.editingLineKey = null;
      state.lineEditDraft = null;
      if (state.activePanel === "line-editor") state.activePanel = null;
    }
    scheduleSave();
    render();
  }, { detail: `${card.title} 카드에서 제거됩니다.` });
}

function deleteCard(cardId) {
  const card = state.data.cards.find((entry) => entry.id === cardId);
  if (!card) return;
  requestDeleteConfirm("카드를 삭제할까요?", () => {
    state.data.cards = state.data.cards.filter((entry) => entry.id !== cardId);
    state.cardFilterIds.delete(cardId); state.cardIndexSelection.delete(cardId);
    for (const id of [...state.selected]) {
      if (id.startsWith(`${cardId}:`)) state.selected.delete(id);
    }
    scheduleSave();
    render();
  }, { detail: `${card.title} 카드와 안의 줄이 삭제됩니다.` });
}

function toggleFavorite(cardId) {
  const card = state.data.cards.find((entry) => entry.id === cardId);
  if (!card) return;
  card.favorite = !card.favorite;
  card.updatedAt = nowIso();
  scheduleSave();
  render();
}

function toggleReveal(lineId) {
  if (state.revealed.has(lineId)) {
    state.revealed.delete(lineId);
    clearTimeout(revealTimers.get(lineId));
    revealTimers.delete(lineId);
  } else {
    state.revealed.add(lineId);
    clearTimeout(revealTimers.get(lineId));
    const timer = setTimeout(() => {
      state.revealed.delete(lineId);
      revealTimers.delete(lineId);
      render();
    }, Number(state.data.settings.secretRevealSeconds || 10) * 1000);
    revealTimers.set(lineId, timer);
  }
  render();
}

function clearRevealedSecrets() {
  for (const timer of revealTimers.values()) clearTimeout(timer);
  revealTimers.clear();
  state.revealed.clear();
  state.lastCopiedKey = "";
  state.lastCopiedText = "";
  state.lineContextMenu = null;
}

function toggleSelected(cardId, lineId, checked) {
  const key = `${cardId}:${lineId}`;
  if (checked) state.selected.add(key);
  else state.selected.delete(key);
}

function selectedItemsForCard(card) {
  return sortedItems(card.items).filter((item) => state.selected.has(`${card.id}:${item.id}`));
}

function updateSetting(key, value) {
  state.data.settings[key] = value;
  if (key === "cardDraftAutosave" && !value) clearEditorDraftSnapshot(state);
  applyAppearanceSettings(state.data.settings);
  scheduleSave();
  if (key === "lockTimeoutMinutes") touchLockActivity();
  if (key === "minimizeToTray" || key === "launchOnStartup") {
    syncDesktopPreferences({ silent: false });
  }
  if (key.startsWith("expiryNotification") || key === "expiryNotifications" || key === "expiryNotifyBeforeDays") {
    syncExpiryNotificationSchedule({ immediate: Boolean(state.data.settings.expiryNotifications) });
  }
  render();
}

function bindEvents() {
  app.querySelector("[data-retry-save]")?.addEventListener("click", flush);
  bindLockForms({ unlockApp, setPassword: setLockPassword, changePassword: changeLockPassword, removePassword: removeLockPassword });

  const searchInput = document.querySelector("#search");
  searchInput?.addEventListener("compositionstart", () => {
    isComposingSearch = true;
    clearTimeout(searchRenderTimer);
  });
  searchInput?.addEventListener("compositionend", (event) => {
    isComposingSearch = false;
    state.query = event.target.value;
    scheduleSearchRender();
  });
  searchInput?.addEventListener("input", (event) => {
    state.query = event.target.value;
    const inputType = event.inputType || "";
    if (isComposingSearch || event.isComposing || inputType.includes("Composition")) return;
    scheduleSearchRender();
  });

  bindFormPanelEvents({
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
    updateSelectionMoveTitle, updateSetAssignmentDraft,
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
    submitBackupExport,
    unlockBackupImport,
    applyBackupImportPreview,
    toggleSelected,
    updateListSortMode,
    updateDuplicateAnalysis
  });
}

({ render, renderTagPreview } = createRenderers({
  app,
  state,
  bindEvents,
  clampManagerPage,
  renderManagerPager,
  selectedItemsForCard
}));

({ resolveDuplicatesBeforeAdd, focusDuplicate, commitDuplicatePending } = createDuplicateActions({
  state,
  scheduleSave,
  notify,
  closeEditor,
  render: () => render(),
  clearDraftForPending
}));

({ requestDeleteConfirm, cancelDeleteConfirm, confirmPendingDelete } = createDeleteConfirmActions({
  state,
  render: () => render(),
  notify
}));

({ quickPaste } = createQuickInputActions({
  state,
  resolveDuplicatesBeforeAdd,
  scheduleSave,
  notify,
  clearQuickDraft,
  render: () => render()
}));

({ quickAddLineFromForm } = createQuickLineActions({
  state,
  resolveDuplicatesBeforeAdd,
  scheduleSave,
  notify,
  clearTableAddDraft,
  clearQuickLineDraft
}));

({ copyText } = createCopyActions({ state, notify, render: () => render(), writeText, readText }));

({ copySplitPattern, insertSplitPattern } = createSplitPatternActions({ copyText, notify }));

({ startLineMove, updateLineMoveTarget, updateLineMoveQuery, cancelLineMove, confirmLineMove } = createLineMoveActions({
  state,
  scheduleSave,
  notify,
  render: () => render()
}));

({
  selectedItemsInView,
  copySelectedInView,
  clearSelection,
  focusCard,
  startSetAssignment, updateSetAssignmentDraft, cancelSetAssignment, confirmSetAssignment,
  startSelectionMove,
  updateSelectionMoveMode,
  updateSelectionMoveTarget,
  updateSelectionMoveQuery,
  updateSelectionMoveTab,
  updateSelectionMoveTitle,
  cancelSelectionMove,
  confirmSelectionMove
} = createSelectionActions({
  state,
  copyText,
  selectedItemsForCard,
  render: () => render(),
  scheduleSave,
  notify
}));

({ setViewMode, focusTableAdd, toggleSetCollapse, toggleVisibleSetCollapse } = createViewActions({
  state,
  render: () => render()
}));

({ previewDuplicateLocation, closeDuplicateLocation, focusCard } = createDuplicateLocationActions({
  state,
  render: () => render(),
  notify
}));

({ selectManagerTag, toggleTagQuery, renameTag, deleteTag } = createTagActions({
  state,
  scheduleSave,
  notify,
  render: () => render(),
  tagStats,
  clampManagerPage,
  requestDeleteConfirm
}));

({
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
} = createBackupActions({
  state, flush, clearRevealedSecrets,
  notify,
  render: () => render()
}));

({
  lockApp,
  unlockApp,
  setPassword: setLockPassword,
  changePassword: changeLockPassword,
  removePassword: removeLockPassword,
  lockOnBoot,
  touchActivity: touchLockActivity,
  bindActivityTracking: bindLockActivityTracking
} = createLockActions({
  state,
  scheduleSave,
  notify,
  render: () => render(),
  clearSecrets: clearRevealedSecrets,
  openSettings: () => {
    state.settingsTab = "security";
    if (state.activePanel === "settings") render();
    else openPanel("settings");
  }
}));

const handleAction = createUiActionHandler({
  state,
  render: () => render(),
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
  startLineMove,
  cancelLineMove,
  confirmLineMove,
  startNewCard,
  createTab,
  focusDuplicate,
  commitDuplicatePending,
  selectedItemsForCard,
  copySelectedInView,
  clearSelection,
  startSetAssignment, cancelSetAssignment, confirmSetAssignment,
  focusCard,
  previewDuplicateLocation,
  closeDuplicateLocation,
  startSelectionMove,
  cancelSelectionMove, cancelSetAssignment,
  confirmSelectionMove,
  copyText,
  copySplitPattern,
  insertSplitPattern,
  setViewMode,
  focusTableAdd,
  toggleSetCollapse,
  toggleVisibleSetCollapse,
  updateListSortMode,
  toggleListSortDirection,
  handleExport,
  closeBackupTransfer,
  selectBackupCards,
  chooseAllImportConflicts,
  openSavedBackupLocation,
  handleDataPathChange,
  handleDataPathReset,
  lockApp,
  checkExpiryNotifications,
  cancelDeleteConfirm,
  confirmPendingDelete
});

bindRootActions(app, handleAction);
bindTagSuggestionActions(app, { state });
bindLineContextMenuActions(app, { state, render: () => render(), copyText, startLineEdit, startLineMove, deleteCardLine, toggleReveal, scheduleSave, notify });
bindEditorDraftPersistence(app, { state, syncEditorDraft, scheduleDraftSave: scheduleSave });
window.addEventListener("beforeunload", flush);
bindLockActivityTracking();
bindKeyboardShortcuts({
  state,
  startNewCard,
  openPanel,
  setViewMode,
  focusTableAdd,
  lockApp,
  cancelCellEdit,
  cancelLineEdit,
  cancelLineMove,
  cancelSelectionMove,
  closeEditor,
  saveCellEdit,
  saveLineEdit,
  scheduleSave,
  notify,
  selectedItemsInView,
  copySelectedInView
});

boot().catch((error) => {
  app.innerHTML = `<pre class="fatal">${escapeHtml(error.message || error)}</pre>`;
});
