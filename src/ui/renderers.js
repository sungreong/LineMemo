import { createDialogFocus } from "./dialogFocus.js";
import { cardStats } from "../state/cardStats.js";
import {
  DEFAULT_SPLIT_PATTERN,
  buildLineSortUnits,
  compareCardsByListSort,
  defaultListSortDirection,
  formatTags,
  getBlocks,
  normalizeListSortDirection,
  normalizeListSortMode,
  normalizeSearchText,
  parseSearchQuery,
  parseTags,
  searchCards,
  searchTokens,
  sortedItems
} from "../domain.js";
import { renderLineMovePanel, renderQuickPastePanel, renderSelectionMovePanel } from "./destinationRenderers.js";
import { applyAppearanceSettings } from "./appearance.js";
import { groupCopyKey, lineGroupName, relatedLineItems, renderCopySetHeader, renderLineLabelHtml, setCollapseKey } from "./copySetRenderers.js";
import { renderEditableCell as renderCell } from "./editableCell.js";
import { expiryStateClass } from "./expiryBadge.js";
import { icon } from "./icons.js";
import { renderLineContextMenu } from "./lineContextMenu.js";
import { renderLineEditorModal } from "./lineEditorRenderer.js";
import { renderDuplicateLocationModal } from "./duplicateLocationModal.js";
import { lineTypeLabel, renderLineValueHtml } from "./lineValueView.js";
import { renderEmptyState } from "./emptyStateRenderer.js";
import { renderTabManagerPanel, renderTagManagerPanel } from "./managerPanels.js";
import { renderDuplicateValuePanel } from "./duplicateValuePanel.js";
import { renderPatternInsertButton, renderSplitPatternTools } from "./splitPatternControls.js";
import { renderSettingsPanel } from "./settingsPanel.js";
import { renderBackupExportPanel, renderBackupImportPanel } from "./backupPanels.js";
import { renderNewCardCaptureStatus } from "./captureFormPreview.js";
import { resultMetaLabel, searchMatchReasons } from "./searchFeedback.js";
import { renderTagSuggestions } from "./tagSuggestions.js";
import { renderToolbar } from "./toolbarRenderer.js";
import { createStickyLayout } from "./stickyLayout.js";
import { renderCardIndexPanel } from "./cardIndexPanel.js";
import { renderCardEditorLine } from "./cardEditorLines.js";
import { renderSetAssignmentPanel } from "./setAssignmentPanel.js";
import { escapeAttr, escapeHtml } from "./utils.js";
import { activeTabFilter, defaultTabId, isAllTabsActive, isTabActive, selectedTabIds } from "../state/tabs.js";

const SORT_LABELS = {
  updatedAt: "업데이트",
  createdAt: "등록",
  title: "카드명",
  favorite: "별표 우선"
};

const REQUIRED_RENDERER_DEPS = {
  app: "object",
  state: "object",
  bindEvents: "function",
  clampManagerPage: "function",
  renderManagerPager: "function",
  selectedItemsForCard: "function"
};

function assertRendererDeps(ctx) {
  for (const [key, type] of Object.entries(REQUIRED_RENDERER_DEPS)) {
    if (!ctx?.[key] || typeof ctx[key] !== type) {
      throw new Error(`Missing renderer dependency: ${key}`);
    }
  }
}

function capturePreservedScroll(root) {
  const positions = new Map();
  if (typeof root?.querySelectorAll !== "function") return positions;
  root.querySelectorAll("[data-scroll-preserve]").forEach((element) => {
    const key = element.dataset?.scrollPreserve || element.getAttribute?.("data-scroll-preserve");
    if (!key) return;
    positions.set(key, { left: element.scrollLeft || 0, top: element.scrollTop || 0 });
  });
  return positions;
}

function restorePreservedScroll(root, positions) {
  if (!positions?.size || typeof root?.querySelectorAll !== "function") return;
  root.querySelectorAll("[data-scroll-preserve]").forEach((element) => {
    const key = element.dataset?.scrollPreserve || element.getAttribute?.("data-scroll-preserve");
    const position = positions.get(key);
    if (!position) return;
    element.scrollLeft = position.left;
    element.scrollTop = position.top;
  });
}

export function createRenderers(ctx) {
  assertRendererDeps(ctx);
  const { app, state, bindEvents, clampManagerPage, renderManagerPager, selectedItemsForCard } = ctx;
  const renderEditableCell = (options) => renderCell({ state, ...options });
  const focus = createDialogFocus(app);
  const syncStickyLayout = createStickyLayout(app);

function copyIcon(key) {
  return state.lastCopiedKey === key ? icon("check") : icon("copy");
}

let lastFocusKey = "";

function focusAfterRender(key) {
  if (!key) { lastFocusKey = ""; return; }
  if (lastFocusKey === key && key !== "lock") return;
  lastFocusKey = key;
  queueMicrotask(() => {
    if (typeof document === "undefined") return;
    const selector = key === "lock"
      ? "#unlock-password"
      : state.activePanel === "quick"
        ? "[name='quickText']"
        : state.activePanel === "settings"
          ? ".settings-panel input, .settings-panel button"
          : state.activePanel === "backup-export"
            ? "#backup-export-form input"
            : state.activePanel === "backup-import"
              ? "#backup-password-form input, #backup-compare-form input"
          : state.activePanel === "line-editor"
            ? "[data-line-edit-value]"
            : state.activePanel === "line-move"
              ? "[data-line-move-query]"
              : state.activePanel === "selection-move"
                ? "[data-selection-move-query], [data-selection-move-title]"
                : state.activePanel === "set-assignment"
                  ? "[data-set-choice]"
            : "#card-title";
    document.querySelector(selector)?.focus();
  });
}

function render() {
  focus.beforeRender();
  const preservedScroll = capturePreservedScroll(app);
  applyAppearanceSettings(state.data?.settings);
  if (state.lock?.locked) {
    app.innerHTML = renderLockScreen();
    syncStickyLayout();
    bindEvents();
    restorePreservedScroll(app, preservedScroll);
    focusAfterRender("lock");
    return;
  }

  counts = cardStats(state.data.cards);
  const searchedCards = sortCardsForCurrentMode(searchCards(state.data, activeTabFilter(state), state.query));
  const cards = state.cardFilterIds?.size
    ? searchedCards.filter((card) => state.cardFilterIds.has(card.id))
    : searchedCards;
  const settings = state.data?.settings || {};
  const shellDensityClasses = [
    state.viewMode !== "table" && state.denseMode ? "dense" : "",
    settings.compactLineText ? "compact-lines" : "",
    settings.compactManager ? "compact-manager" : ""
  ].filter(Boolean).join(" ");

  app.innerHTML = `
    <main class="shell ${state.activePanel ? "has-panel" : ""} ${shellDensityClasses}">
      <section class="workspace">
        ${state.saveFailed ? `<section class="warning save-failed" role="alert"><strong>저장 실패 · 창을 닫기 전에 저장 위치와 여유 공간을 확인하세요.</strong><button type="button" data-retry-save>다시 저장</button></section>` : ""}
        ${renderWarning()}
        ${renderToolbar(state, cards)}
        <div class="workbench">
          ${renderScopeRail()}
          <section class="content-panel">
            <div class="filter-bar">
              <div class="filter-strip">
                <button type="button" class="list-meta" data-action="open-panel" data-panel="card-index" title="전체 카드 목록에서 찾기">${icon("cards")}<span>${escapeHtml(resultMetaLabel(cards.length, state.data.cards.length, Boolean(state.query.trim()) || !isAllTabsActive(state)))}</span></button>
                ${state.cardFilterIds?.size ? `<button type="button" class="applied-card-filter" data-action="clear-card-filter" title="선택 카드 필터 해제"><span>선택 카드 ${state.cardFilterIds.size}개</span>${icon("close")}</button>` : ""}
                ${renderTagFilters()}
              </div>
              ${renderSortControls()}
            </div>
            <section class="content">
              <div class="cards">
                ${cards.length ? (state.viewMode === "table" ? renderTableView(cards) : cards.map(renderCard).join("")) : renderEmptyState(state)}
              </div>
            </section>
          </section>
        </div>
        ${renderSelectionBar(cards)}
        ${renderModalPanel()}
        ${renderDuplicateLocationPreview()}
        ${renderDuplicateConflict()}
        ${renderDeleteConfirm()}
        ${renderLineContextMenu(state)}
      </section>
      ${state.toast ? `<div class="toast" role="status" aria-live="polite">${escapeHtml(state.toast)}</div>` : ""}
    </main>
  `;
  bindEvents();
  syncStickyLayout();
  restorePreservedScroll(app, preservedScroll);
  focus.afterRender();
  focusAfterRender(state.activePanel ? `${state.activePanel}:${state.editingCardId || state.editingLineKey || ""}` : "");
}

function currentListSortMode(fallback = state.viewMode === "table" ? "title" : "updatedAt") {
  return normalizeListSortMode(state.listSortMode, fallback);
}

function currentListSortDirection(mode = currentListSortMode()) {
  if (state.listSortDirection) return normalizeListSortDirection(state.listSortDirection, mode);
  if (mode === "title" && typeof state.tableSortAsc === "boolean") return state.tableSortAsc ? "asc" : "desc";
  return defaultListSortDirection(mode);
}

function sortCardsForCurrentMode(cards) {
  const mode = currentListSortMode("updatedAt");
  const direction = currentListSortDirection(mode);
  return [...cards].sort((a, b) => compareCardsByListSort(a, b, { mode, direction }));
}

function renderSortControls() {
  const mode = currentListSortMode("updatedAt");
  const direction = currentListSortDirection(mode);
  const directionLabel = mode === "title"
    ? direction === "asc" ? "가나다순" : "역순"
    : mode === "favorite" ? direction === "asc" ? "일반 먼저" : "별표 먼저"
    : direction === "asc" ? "오래된순" : "최신순";
  return `
    <div class="sort-controls" role="group" aria-label="목록 정렬">
      <label class="sort-select"><span>정렬</span>
        <select data-list-sort-mode aria-label="정렬 기준">
          ${Object.entries(SORT_LABELS).map(([value, label]) => `<option value="${value}" ${mode === value ? "selected" : ""}>${label}</option>`).join("")}
        </select>
      </label>
      <button type="button" class="sort-direction" data-action="toggle-list-sort-direction" title="${escapeAttr(directionLabel)}" aria-label="${escapeAttr(`정렬 방향: ${directionLabel}`)}">${icon(direction === "asc" ? "arrowUp" : "arrowDown")}<span>${escapeHtml(directionLabel)}</span></button>
    </div>
  `;
}

function renderLockScreen() {
  const reason = state.lock?.reason === "timeout" ? "일정 시간 사용하지 않아 잠겼습니다." : "비밀번호를 입력해 메모를 여세요.";
  return `
    <main class="lock-shell">
      <section class="lock-card" role="dialog" aria-modal="true" aria-label="LineMemo 잠금 해제">
        <div class="lock-mark">${icon("lock")}</div>
        <div class="lock-copy">
          <strong>LineMemo 잠김</strong>
          <p>${escapeHtml(reason)}</p>
        </div>
        <form id="unlock-form" class="lock-form">
          <label>비밀번호
            <input id="unlock-password" ${state.lock?.unlockError ? 'aria-invalid="true" aria-describedby="unlock-error"' : ""} name="password" type="password" autocomplete="current-password" required />
          </label>
          ${state.lock?.unlockError ? `<p id="unlock-error" class="form-error" role="alert">${escapeHtml(state.lock.unlockError)}</p>` : ""}
          <button type="submit" class="primary">잠금 해제</button>
        </form>
        <p class="lock-note">앱 화면 잠금입니다. 민감값으로 표시한 줄은 설치 앱에서 Windows 사용자 계정으로 파일 암호화됩니다.</p>
      </section>
    </main>
  `;
}

function renderSelectionBar(cards) {
  const selected = selectedItemsInCards(cards);
  if (!selected.length) return "";
  return `
    <div class="selection-bar" role="status">
      <strong>${selected.length}줄 선택됨</strong>
      <button type="button" class="primary" data-action="copy-selected-global">${icon("copy")} 값 복사</button>
      <button type="button" data-action="copy-selected-global-labels">라벨 포함</button>
      <button type="button" data-action="move-selected">${icon("move")} 이동</button>
      <button type="button" data-action="group-selected">세트 지정</button>
      <button type="button" data-action="clear-selection">선택 해제</button>
    </div>
  `;
}

function selectedItemsInCards(cards) {
  return cards.flatMap((card) => selectedItemsForCard(card));
}

function renderTableView(cards) {
  const showTabColumn = isAllTabsActive(state) || selectedTabIds(state).length > 1;
  const mode = currentListSortMode("title");
  const direction = currentListSortDirection(mode);
  const units = buildLineSortUnits(cards, { mode, direction });

  if (!units.length) return `<section class="line-table ${showTabColumn ? "with-tabs" : "single-tab"}">${renderTableHead(showTabColumn)}<div class="table-scroll-body" data-scroll-preserve="${escapeAttr(tableScrollKey())}"></div>${renderTableQuickAdd(cards, showTabColumn)}</section><section class="empty compact-empty"><h2>표시할 줄이 없습니다.</h2></section>`;
  return `
    <section class="line-table ${showTabColumn ? "with-tabs" : "single-tab"}">
      ${renderTableHead(showTabColumn)}
      <div class="table-scroll-body" data-scroll-preserve="${escapeAttr(tableScrollKey())}">${renderTableRows(units, showTabColumn)}</div>
      ${renderTableQuickAdd(cards, showTabColumn)}
    </section>
  `;
}

function tableScrollKey() {
  const tabs = selectedTabIds(state).join(",") || "all";
  const query = state.query || "";
  const mode = currentListSortMode("title");
  const direction = currentListSortDirection(mode);
  return `table:${tabs}:${mode}:${direction}:${query}`;
}

function renderTableRows(units, showTabColumn) {
  const seenSets = new Set();
  const rendered = [];
  for (const unit of units) {
    const { card, item, items } = unit;
    const hasSet = unit.type === "set";
    const group = hasSet ? unit.group : "";
    const key = hasSet ? setCollapseKey(card.id, group) : "";
    const collapsed = Boolean(key && state.collapsedSets?.[key]);
    const forcedOpen = hasSet && items.some((entry) => itemMatchesActiveQuery(entry));
    rendered.push(renderCopySetHeader(card, item, seenSets, "table", {
      isCollapsed: collapsed,
      isForcedOpenBySearch: forcedOpen,
      collapsible: true
    }));
    if (hasSet && collapsed && !forcedOpen) continue;
    for (const line of items) rendered.push(renderTableRow(card, line, showTabColumn));
  }
  return rendered.join("");
}

function renderTableHead(showTabColumn) {
  const mode = currentListSortMode("title");
  const direction = currentListSortDirection(mode);
  return `
    <div class="table-head">
      <span class="table-select-head" title="줄 선택" aria-hidden="true"></span>
      ${showTabColumn ? "<span>탭</span>" : ""}
      <button type="button" class="sort-button ${mode === "title" ? "active-sort" : ""}" data-action="set-list-sort" data-sort-mode="title" title="카드명 정렬">카드 ${mode === "title" ? icon(direction === "asc" ? "arrowUp" : "arrowDown") : ""}</button>
      <span>라벨</span>
      <span>값</span>
      <span class="table-action-head">작업</span>
    </div>
  `;
}

function renderTableRow(card, item, showTabColumn) {
  const revealed = !item.secret || state.revealed.has(item.id);
  const selected = state.selected.has(`${card.id}:${item.id}`);
  const valueHtml = renderLineValueHtml(item, { revealed, expandable: false });
  const groupItems = relatedLineItems(card, item);
  const groupKey = groupCopyKey(card, item);
  return `
    <div class="table-row ${item.secret ? "secret" : ""} ${expiryStateClass(item)} ${selected ? "selected" : ""} ${groupItems.length > 1 ? "grouped-row" : ""} type-${escapeAttr(item.type || "text")}" data-line-row data-card="${escapeAttr(card.id)}" data-id="${escapeAttr(item.id)}">
      <input class="table-select" type="checkbox" title="줄 선택" aria-label="줄 선택" data-action="select-line" data-card="${escapeAttr(card.id)}" data-id="${escapeAttr(item.id)}" ${selected ? "checked" : ""} />
      ${showTabColumn ? renderEditableCell({ card, field: "tabId", className: "tab-badge", value: card.tabId, display: tabNameForCard(card) }) : ""}
      ${renderEditableCell({ card, field: "title", tag: "strong", value: card.title, display: card.title })}
      ${renderEditableCell({ card, item, field: "label", value: item.label || "", displayHtml: renderLineLabelHtml(card, item) })}
      ${renderEditableCell({ card, item, field: "value", tag: "div", className: "line-value table-line-value", value: item.value, displayHtml: valueHtml })}
      <div class="table-actions">
        <button type="button" class="tiny icon-button copy-line row-copy-primary ${state.lastCopiedKey === `line:${card.id}:${item.id}` ? "copied" : ""}" data-action="copy-line" data-card="${escapeAttr(card.id)}" data-id="${escapeAttr(item.id)}" title="이 줄의 값 복사" aria-label="이 줄의 값 복사">${copyIcon(`line:${card.id}:${item.id}`)}</button>
        ${item.secret ? `<button type="button" class="tiny icon-button" data-action="reveal" aria-pressed="${revealed}" data-id="${escapeAttr(item.id)}" title="${revealed ? "숨김" : "표시"}" aria-label="${revealed ? "숨김" : "표시"}">${icon(revealed ? "eyeOff" : "eye")}</button>` : ""}
        <details class="row-more-menu">
          <summary title="줄 작업 더보기" aria-label="줄 작업 더보기">${icon("more")}</summary>
          <div>
            <button type="button" data-action="edit-line-detail" data-card="${escapeAttr(card.id)}" data-id="${escapeAttr(item.id)}" title="줄 상세 수정" aria-label="줄 상세 수정">${icon("pencil")} 줄 상세 수정</button>
            <button type="button" data-action="move-line" data-card="${escapeAttr(card.id)}" data-id="${escapeAttr(item.id)}" title="줄 이동" aria-label="줄 이동">${icon("move")} 줄 이동</button>
            <button type="button" class="danger delete-line-button" data-action="delete-line" data-card="${escapeAttr(card.id)}" data-id="${escapeAttr(item.id)}" title="줄 삭제" aria-label="줄 삭제">${icon("trash")} 줄 삭제</button>
          </div>
        </details>
      </div>
    </div>
  `;
}

function renderTableQuickAdd(cards, showTabColumn) {
  const targetCards = cards;
  if (!targetCards.length) return "";
  const draft = state.drafts?.tableAdd || {};
  const selectedCardId = targetCards.some((card) => card.id === draft.cardId) ? draft.cardId : targetCards[0].id;
  if (!state.showTableAdd) {
    return `
      <div class="table-add-footer">
        <button type="button" class="table-add-trigger" data-action="toggle-table-add" title="행 추가" aria-label="행 추가">${icon("plus")} 행 추가</button>
      </div>
    `;
  }
  return `
    <form id="table-add-row" class="table-add-row ${showTabColumn ? "with-tabs" : "single-tab"}" data-table-quick-add>
      <select name="cardId" data-draft="tableAdd" data-draft-field="cardId" aria-label="카드 선택">
        ${targetCards.map((card) => `<option value="${escapeAttr(card.id)}" ${card.id === selectedCardId ? "selected" : ""}>${escapeHtml(tabNameForCard(card))} · ${escapeHtml(card.title)}</option>`).join("")}
      </select>
      <input class="optional-label" name="lineLabel" data-draft="tableAdd" data-draft-field="lineLabel" value="${escapeAttr(draft.lineLabel || "")}" placeholder="라벨(선택)" autocomplete="off" />
      <textarea name="lineValue" data-draft="tableAdd" data-draft-field="lineValue" rows="2" placeholder="값 붙여넣기" autocomplete="off">${escapeHtml(draft.lineValue || "")}</textarea>
      <input class="expiry-input" type="date" name="lineExpiresAt" data-draft="tableAdd" data-draft-field="lineExpiresAt" value="${escapeAttr(draft.lineExpiresAt || "")}" aria-label="유효기간" title="유효기간" />
      <label class="secret-toggle" title="목록에서 값을 가려 표시합니다"><input type="checkbox" name="lineSecret" data-draft="tableAdd" data-draft-field="lineSecret" ${draft.lineSecret ? "checked" : ""} /> 값 가리기</label>
      <div class="table-add-actions">
        <button class="primary icon-button" type="submit" title="줄 추가" aria-label="줄 추가">${icon("plus")}</button>
        <button class="icon-button" type="button" data-action="toggle-table-add" title="행 추가 닫기" aria-label="행 추가 닫기">${icon("chevronDown")}</button>
      </div>
    </form>
  `;
}

function renderWarning() {
  if (state.data.settings.acknowledgedPlainTextWarning) return "";
  return `
    <section class="warning">
      <span><strong>민감값 파일 보호</strong> · 설치 앱은 민감값과 카드 편집 초안을 Windows 계정으로 암호화합니다. 일반 줄과 브라우저 미리보기 데이터는 평문으로 저장됩니다.</span>
      <button type="button" data-action="ack-warning">이해했습니다</button>
    </section>
  `;
}

let counts;
function tabStatsFor(tabId) {
  return counts.tabs.get(tabId) || { cards: 0, lines: 0 };
}

function renderScopeRail() {
  const activeStats = tabStatsFor(isAllTabsActive(state) ? "all" : selectedTabIds(state).at(-1));
  const activeName = isAllTabsActive(state)
    ? "전체"
    : state.data.tabs.find((tab) => tab.id === selectedTabIds(state).at(-1))?.name || "Inbox";
  return `
    <div class="scope-area">
      <details class="scope-menu">
        <summary>
          <span>범위</span>
          <strong>${escapeHtml(activeName)}</strong>
          <em>${activeStats.cards}카드 · ${activeStats.lines}줄</em>
        </summary>
        <nav class="scope-list scope-menu-list" aria-label="카드 범위">
          ${state.data.tabs.map(renderTab).join("")}
        </nav>
      </details>
      <aside class="scope-rail" aria-label="카드 범위">
        <div class="scope-rail-head">
          <span>탭</span>
          <button type="button" class="icon-button ${state.activePanel === "tabs" ? "active-toggle" : ""}" data-action="open-panel" data-panel="tabs" title="탭 관리" aria-label="탭 관리 열기">${icon("folder")}</button>
        </div>
        <nav class="scope-list">
          ${state.data.tabs.map(renderTab).join("")}
        </nav>
      </aside>
    </div>
  `;
}

function renderTab(tab) {
  const active = isTabActive(state, tab.id) ? "active" : "";
  const stats = tabStatsFor(tab.id);
  return `
    <button type="button" class="tab scope-tab ${active}" data-action="tab" data-id="${escapeAttr(tab.id)}" aria-pressed="${active ? "true" : "false"}" title="${escapeAttr(`${tab.name} · ${stats.cards}카드 · ${stats.lines}줄`)}">
      <span class="scope-tab-name">${escapeHtml(tab.name)}</span>
      <span class="scope-count">${stats.cards}</span>
      <small>${stats.lines}줄</small>
    </button>
  `;
}

function renderTagFilters() {
  const tags = Array.from(counts.tags, ([tag, stats]) => ({ tag, stats }));
  if (!tags.length) return "";
  const selectedTags = parseSearchQuery(state.query).tags;
  const selected = tags.filter((entry) => selectedTags.includes(entry.tag));
  const rest = tags
    .filter((entry) => !selectedTags.includes(entry.tag))
    .sort((a, b) => b.stats.cards - a.stats.cards || a.tag.localeCompare(b.tag, "ko"));
  const limit = Math.max(8, 12 - selected.length);
  const visible = [...selected, ...rest.slice(0, limit)];
  const hidden = tags.length - visible.length;
  return `
    <nav class="tag-filters" aria-label="태그 필터">
      ${visible.map(({ tag, stats }) => `<button type="button" class="tag-filter ${selectedTags.includes(tag) ? "active" : ""}" data-action="search-tag" data-tag="${escapeAttr(tag)}" title="#${escapeAttr(tag)} · ${stats.cards}카드 · ${stats.lines}줄"><span>#${escapeHtml(tag)}</span><small>${stats.cards}</small></button>`).join("")}
      ${hidden > 0 ? `<button type="button" class="tag-filter tag-more" data-action="open-panel" data-panel="tags" title="태그 관리에서 ${hidden}개 더 보기"><span>+${hidden}</span><small>관리</small></button>` : ""}
    </nav>
  `;
}

function renderCard(card) {
  const blocks = getBlocks(card.items);
  const visibleItems = visiblePreviewItems(card);
  const isCollapsed = state.collapsedCards.has(card.id);
  const lines = sortedItems(card.items).filter((item) => item.type !== "divider");
  const lineCount = lines.length;
  const firstLine = lines[0];
  const firstLineLabel = firstLine ? firstLine.label || lineTypeLabel(firstLine.type) : "";
  const firstLineValue = firstLine ? firstLine.secret ? "********" : firstLine.value : card.description || "내용 없음";
  const remaining = lineCount - visibleItems.filter((item) => item.type !== "divider").length;
  const hasCardFooter = true;
  const matchReasons = searchMatchReasons(card, state.query, tabNameForCard(card));
  const quickLineOpen = isQuickLineOpen(card.id);
  const hasQuickLineDraft = quickLineDraftHasValue(state.drafts?.quickLines?.[card.id]);
  return `
    <article class="card ${isCollapsed ? "collapsed" : ""}">
      <header class="card-head">
        <div class="card-title ${isCollapsed ? "collapsed-card-title" : ""}">
          <div class="card-heading-line">
            <h2><button type="button" class="collapse-toggle" data-action="toggle-collapse" data-id="${escapeAttr(card.id)}" title="${isCollapsed ? "펼치기" : "접기"}" aria-label="${isCollapsed ? "펼치기" : "접기"}">${icon(isCollapsed ? "chevronRight" : "chevronDown")}</button>${renderEditableCell({ card, field: "title", className: "card-title-text", value: card.title, display: card.title })}</h2>
            ${isCollapsed ? `<div class="card-meta">${renderEditableCell({ card, field: "tabId", className: "tab-badge", value: card.tabId, display: tabNameForCard(card) })}${renderCardCounts(card, blocks)}${renderCardTags(card, { compact: true })}</div>` : ""}
          </div>
          ${!isCollapsed && card.description ? `<p>${escapeHtml(card.description)}</p>` : ""}
          ${!isCollapsed ? `<div class="card-meta">${renderEditableCell({ card, field: "tabId", className: "tab-badge", value: card.tabId, display: tabNameForCard(card) })}${renderCardCounts(card, blocks)}${renderCardTags(card)}</div>` : ""}
          ${matchReasons.length ? `<div class="match-reasons">${matchReasons.map((reason) => `<span>${escapeHtml(reason)}</span>`).join("")}</div>` : ""}
          ${isCollapsed ? `<p class="collapsed-preview"><span class="collapsed-preview-label">${escapeHtml(firstLineLabel || "요약")}</span><span class="collapsed-preview-value">${escapeHtml(firstLineValue)}</span></p>` : ""}
        </div>
        <div class="card-actions">
          <button type="button" class="icon-button card-star-button ${card.favorite ? "is-starred" : ""}" data-action="favorite" data-id="${escapeAttr(card.id)}" title="${card.favorite ? "별표 해제" : "별표 추가"}" aria-label="${card.favorite ? "별표 해제" : "별표 추가"}" aria-pressed="${Boolean(card.favorite)}">${icon("star")}</button>
          <button type="button" class="icon-button copy-main ${state.lastCopiedKey === `card:${card.id}` ? "copied" : ""}" data-action="copy-card" data-id="${escapeAttr(card.id)}" title="카드 전체 복사" aria-label="카드 전체 복사">${copyIcon(`card:${card.id}`)}</button>
          <details class="more-menu">
            <summary title="더보기" aria-label="더보기">${icon("more")}</summary>
            <div>
              <button type="button" data-action="edit-card" data-id="${escapeAttr(card.id)}">수정</button>
              <button type="button" data-action="copy-card-labels" data-id="${escapeAttr(card.id)}">라벨 포함 복사</button>
              <button type="button" data-action="copy-card-title" data-id="${escapeAttr(card.id)}">제목 포함 복사</button>
              <button type="button" data-action="copy-card-markdown" data-id="${escapeAttr(card.id)}">마크다운 복사</button>
              <button type="button" class="danger menu-danger" data-action="delete-card" data-id="${escapeAttr(card.id)}">${icon("trash")} 카드 삭제</button>
            </div>
          </details>
        </div>
      </header>
      ${isCollapsed ? "" : `
        <div class="preview-list">
          ${visibleItems.length ? renderPreviewItems(card, visibleItems) : renderEmptyCardPreview(card)}
        </div>
        ${hasCardFooter ? `<footer class="card-foot">
          <div class="card-foot-left">
            ${remaining > 0 ? `<button type="button" class="text-button" data-action="toggle-expand" data-id="${escapeAttr(card.id)}">${state.expandedCards.has(card.id) ? "접기" : `+ ${remaining}줄 펼치기`}</button>` : `<span class="card-foot-summary">${lineCount}줄${blocks.length > 1 ? ` · ${blocks.length}블록` : ""}</span>`}
            ${quickLineOpen ? "" : `<button type="button" class="text-button add-line-trigger" data-action="toggle-quick-line" data-card="${escapeAttr(card.id)}">${hasQuickLineDraft ? "입력 이어서" : "+ 카드에 줄 추가"}</button>`}
          </div>
          <div class="block-actions">
            ${blocks.length > 1 ? blocks.map((block, index) => `<button type="button" data-action="copy-block" data-card="${escapeAttr(card.id)}" data-index="${index}" title="블록 ${index + 1} 복사">블록 ${index + 1} · ${block.filter((item) => item.type !== "divider").length}줄</button>`).join("") : ""}
          </div>
        </footer>` : ""}
        ${renderQuickLineForm(card)}
      `}
    </article>
  `;
}

function renderCardCounts(card, blocks) {
  const lines = sortedItems(card.items).filter((item) => item.type !== "divider");
  const datedCount = lines.filter((item) => item.expiresAt).length;
  return `
    <span class="card-count" title="${lines.length}줄${blocks.length > 1 ? ` · ${blocks.length}블록` : ""}${datedCount ? ` · 유효기간 ${datedCount}` : ""}">
      ${lines.length}줄${blocks.length > 1 ? ` · ${blocks.length}블록` : ""}${datedCount ? ` · 유효기간 ${datedCount}` : ""}
    </span>
  `;
}

function quickLineDraftHasValue(draft = {}) {
  return Boolean(String(draft.lineValue || "").trim() || String(draft.lineLabel || "").trim() || draft.lineExpiresAt);
}

function renderCardTags(card, options = {}) {
  const tags = parseTags(card.tags);
  if (!tags.length) return "";
  const visible = options.compact ? tags.slice(0, 2) : tags;
  const hidden = Math.max(0, tags.length - visible.length);
  return `<div class="card-tags">${visible.map((tag) => `<button type="button" class="tag-chip" data-action="search-tag" data-tag="${escapeAttr(tag)}">#${escapeHtml(tag)}</button>`).join("")}${hidden ? `<span class="tag-overflow" title="태그 ${hidden}개 더 있음">+${hidden}</span>` : ""}</div>`;
}

function renderPreviewItems(card, items) {
  const seenSets = new Set();
  const rendered = [];
  for (const item of items) {
    if (item.type === "divider") {
      rendered.push(renderPreviewLine(card, item));
      continue;
    }

    const group = lineGroupName(item);
    const groupItems = relatedLineItems(card, item);
    const setKey = `${card.id}:${group}`;
    if (!group || groupItems.length < 2) {
      rendered.push(renderPreviewLine(card, item));
      continue;
    }
    if (seenSets.has(setKey)) continue;

    seenSets.add(setKey);
    const groupIds = new Set(groupItems.map((entry) => entry.id));
    const visibleGroupItems = items.filter((entry) => entry.type !== "divider" && groupIds.has(entry.id));
    const collapseKey = setCollapseKey(card.id, group);
    const forcedOpen = visibleGroupItems.some((entry) => itemMatchesActiveQuery(entry));
    const collapsed = Boolean(state.collapsedSets?.[collapseKey]) && !forcedOpen;
    const hiddenCount = Math.max(0, groupItems.length - visibleGroupItems.length);
    rendered.push(`
      <section class="copy-set-cluster ${collapsed ? "is-collapsed" : ""}" aria-label="${escapeAttr(`세트 ${group}`)}">
        ${renderCopySetHeader(card, item, new Set(), "card", {
          collapsible: true,
          isCollapsed: collapsed,
          isForcedOpenBySearch: forcedOpen
        })}
        ${collapsed ? "" : `
          <div class="copy-set-lines">
            ${visibleGroupItems.map((entry) => renderPreviewLine(card, entry)).join("")}
          </div>
          ${hiddenCount ? `<div class="copy-set-more">세트에 ${hiddenCount}줄 더 있음</div>` : ""}
        `}
      </section>
    `);
  }
  return rendered.join("");
}

function tabNameForCard(card) {
  return state.data.tabs.find((tab) => tab.id === card.tabId)?.name || "Inbox";
}

function visiblePreviewItems(card) {
  const items = sortedItems(card.items);
  if (state.expandedCards.has(card.id)) return items;
  const matchedRelated = relatedItemsForActiveQuery(card, items);
  if (matchedRelated.length) return matchedRelated;
  const limit = Math.min(Math.max(Number(state.data.settings.previewLineLimit || 10), 3), 30);
  let count = 0;
  const result = [];
  for (const item of items) {
    if (item.type !== "divider") count += 1;
    if (count > limit) break;
    result.push(item);
  }
  return result;
}

function relatedItemsForActiveQuery(card, items) {
  const lineItems = items.filter((item) => item.type !== "divider");
  if (!lineItems.length) return [];
  const matched = lineItems.filter((item) => itemMatchesActiveQuery(item));
  if (!matched.length) return [];
  const visibleIds = new Set(matched.map((item) => item.id));
  for (const item of matched) {
    for (const related of relatedLineItems(card, item)) visibleIds.add(related.id);
  }
  return items.filter((item) => visibleIds.has(item.id));
}

function itemMatchesActiveQuery(item) {
  const parsed = parseSearchQuery(state.query);
  const q = normalizeSearchText(parsed.text);
  if (parsed.fields.groups.length && includesAnyNormalized(item.group, parsed.fields.groups)) return true;
  if (parsed.fields.labels.length && includesAnyNormalized(item.label, parsed.fields.labels)) return true;
  if (parsed.fields.values.length && includesAnyNormalized(item.value, parsed.fields.values)) return true;
  if (!q) return false;
  const tokens = searchTokens(q);
  const text = normalizeSearchText([item.group, item.label, item.secret ? "" : item.value, item.type].join("\n"));
  return text.includes(q) || tokens.some((token) => text.includes(token));
}

function includesAnyNormalized(value, terms = []) {
  const text = normalizeSearchText(value);
  return terms.some((term) => text.includes(term));
}

function renderPreviewLine(card, item) {
  if (item.type === "divider") return `<div class="preview-divider"></div>`;
  const revealed = !item.secret || state.revealed.has(item.id);
  const valueHtml = renderLineValueHtml(item, { revealed, expandable: true });
  const groupItems = relatedLineItems(card, item);
  const groupKey = groupCopyKey(card, item);
  return `
    <div class="preview-row ${item.secret ? "secret" : ""} ${expiryStateClass(item)} ${state.selected.has(`${card.id}:${item.id}`) ? "selected" : ""} ${groupItems.length > 1 ? "grouped-row" : ""} type-${escapeAttr(item.type || "text")}" data-line-row data-card="${escapeAttr(card.id)}" data-id="${escapeAttr(item.id)}">
      <input type="checkbox" title="선택" data-action="select-line" data-card="${escapeAttr(card.id)}" data-id="${escapeAttr(item.id)}" ${state.selected.has(`${card.id}:${item.id}`) ? "checked" : ""} />
      ${renderEditableCell({ card, item, field: "label", className: "line-label", value: item.label || "", displayHtml: renderLineLabelHtml(card, item) })}
      ${renderEditableCell({ card, item, field: "value", tag: "div", className: "line-value", value: item.value, displayHtml: valueHtml })}
      <div class="preview-actions">
        <button type="button" class="tiny icon-button copy-line row-copy-primary ${state.lastCopiedKey === `line:${card.id}:${item.id}` ? "copied" : ""}" data-action="copy-line" data-card="${escapeAttr(card.id)}" data-id="${escapeAttr(item.id)}" title="이 줄의 값 복사" aria-label="이 줄의 값 복사">${copyIcon(`line:${card.id}:${item.id}`)}</button>
        ${item.secret ? `<button type="button" class="tiny icon-button" data-action="reveal" aria-pressed="${revealed}" data-id="${escapeAttr(item.id)}" title="${revealed ? "숨김" : "표시"}" aria-label="${revealed ? "숨김" : "표시"}">${icon(revealed ? "eyeOff" : "eye")}</button>` : ""}
        <details class="row-more-menu">
          <summary title="줄 작업 더보기" aria-label="줄 작업 더보기">${icon("more")}</summary>
          <div>
            <button type="button" data-action="edit-line-detail" data-card="${escapeAttr(card.id)}" data-id="${escapeAttr(item.id)}" title="줄 상세 수정" aria-label="줄 상세 수정">${icon("pencil")} 줄 상세 수정</button>
            <button type="button" data-action="move-line" data-card="${escapeAttr(card.id)}" data-id="${escapeAttr(item.id)}" title="줄 이동" aria-label="줄 이동">${icon("move")} 줄 이동</button>
            <button type="button" class="danger delete-line-button" data-action="delete-line" data-card="${escapeAttr(card.id)}" data-id="${escapeAttr(item.id)}" title="줄 삭제" aria-label="줄 삭제">${icon("trash")} 줄 삭제</button>
          </div>
        </details>
      </div>
    </div>
  `;
}

function renderEmptyCardPreview(card) {
  return `
    <div class="empty-preview">
      <span>아직 줄이 없습니다. 아래에 값을 바로 추가하세요.</span>
    </div>
  `;
}

function renderQuickLineForm(card) {
  const draft = state.drafts?.quickLines?.[card.id] || {};
  if (!isQuickLineOpen(card.id)) return "";
  const group = String(state.activeQuickLineGroup || draft.lineGroup || "");
  const destinationName = group || card.title;
  const destinationKind = group ? "세트" : "카드";
  const saveLabel = group ? `${group}에 저장` : "카드에 저장";
  return `
    <form class="quick-line-form" data-quick-line-form data-card="${escapeAttr(card.id)}">
      <div class="quick-line-context">
        <span class="quick-line-context-icon">${icon(group ? "copyStack" : "cards")}</span>
        <span class="quick-line-context-copy"><small>저장 위치</small><strong>${escapeHtml(destinationName)}</strong></span>
        <span class="quick-line-context-kind">${destinationKind}</span>
      </div>
      <input type="hidden" name="lineGroup" data-draft="quickLine" data-draft-field="lineGroup" value="${escapeAttr(group)}" />
      <label class="quick-line-field quick-line-value-field">
        <span>새 값</span>
        <textarea name="lineValue" data-draft="quickLine" data-draft-field="lineValue" rows="3" placeholder="복사할 값을 붙여넣으세요" autocomplete="off">${escapeHtml(draft.lineValue || "")}</textarea>
      </label>
      <div class="quick-line-details">
        <label class="quick-line-field"><span>줄 이름 <small>선택</small></span><input name="lineLabel" data-draft="quickLine" data-draft-field="lineLabel" value="${escapeAttr(draft.lineLabel || "")}" placeholder="예: 관리자 계정" autocomplete="off" /></label>
        <label class="quick-line-field"><span>만료일 <small>선택</small></span><input class="expiry-input" type="date" name="lineExpiresAt" data-draft="quickLine" data-draft-field="lineExpiresAt" value="${escapeAttr(draft.lineExpiresAt || "")}" /></label>
      </div>
      <div class="quick-line-footer">
        <label class="secret-toggle" title="목록에서 값을 가려 표시합니다">
          <input type="checkbox" name="lineSecret" data-draft="quickLine" data-draft-field="lineSecret" ${draft.lineSecret ? "checked" : ""} />
          <span class="secret-toggle-visual" aria-hidden="true"></span>
          <span><strong>값 가리기</strong><small>목록에서 내용을 숨깁니다</small></span>
        </label>
        <div class="quick-line-actions">
          <button type="button" data-action="toggle-quick-line" data-card="${escapeAttr(card.id)}" data-group="${escapeAttr(group)}">닫기</button>
          <button class="primary" type="submit" aria-label="${escapeAttr(group ? `${group} 세트에 새 줄 저장` : `${card.title} 카드에 새 줄 저장`)}">${icon("plus")} <span>${escapeHtml(saveLabel)}</span></button>
        </div>
      </div>
    </form>
  `;
}

function isQuickLineOpen(cardId) {
  return state.activeQuickLineCardId === cardId;
}

function renderActivePanel() {
  if (state.activePanel === "backup-export") return renderBackupExportPanel(state);
  if (state.activePanel === "backup-import") return renderBackupImportPanel(state);
  if (state.activePanel === "card-index") return renderCardIndexPanel(state);
  if (state.activePanel === "quick") return renderQuickPastePanel(state, renderTagPreview);
  if (state.activePanel === "duplicates") return renderDuplicateValuePanel(state, { highlightedCardIds: duplicateHighlightCardIds() });
  if (state.activePanel === "tabs") return renderTabManager();
  if (state.activePanel === "tags") return renderTagManager();
  if (state.activePanel === "settings") return renderSettingsPanel(state);
  if (state.activePanel === "editor") return renderEditor();
  if (state.activePanel === "line-editor") return renderLineEditorModal(state, tabNameForCard);
  if (state.activePanel === "line-move") return renderLineMovePanel(state);
  if (state.activePanel === "selection-move") return renderSelectionMovePanel(state);
  if (state.activePanel === "set-assignment") return renderSetAssignmentPanel(state);
  return "";
}

function renderModalPanel() {
  const panel = renderActivePanel();
  if (!panel) return "";
  const labels = { quick: "빠른 입력", "card-index": "카드 찾기", duplicates: "중복값 분석", tabs: "탭/카드 관리", tags: "태그 관리", settings: "설정", editor: "카드 편집", "line-editor": "줄 편집", "line-move": "줄 이동", "selection-move": "선택 줄 이동", "set-assignment": "세트 지정", "backup-export": "암호화 백업 만들기", "backup-import": "백업 가져오기" };
  return `<div class="modal-backdrop" data-action="close-panel" role="presentation"><div class="modal-sheet" role="dialog" aria-modal="true" aria-label="${escapeAttr(labels[state.activePanel] || "패널")}">${panel}</div></div>`;
}

function duplicateHighlightCardIds() {
  const cards = searchCards(state.data, activeTabFilter(state), state.query);
  return (state.cardFilterIds?.size ? cards.filter((card) => state.cardFilterIds.has(card.id)) : cards).map((card) => card.id);
}

function renderDuplicateLocationPreview() {
  const panel = renderDuplicateLocationModal(state, tabNameForCard);
  if (!panel) return "";
  return `<div class="modal-backdrop duplicate-location-backdrop" data-action="close-duplicate-location" role="presentation"><div class="modal-sheet duplicate-location-sheet" role="dialog" aria-modal="true" aria-label="사용 위치">${panel}</div></div>`;
}

function renderDuplicateConflict() {
  const conflict = state.duplicateConflict;
  if (!conflict) return "";
  return `
    <div class="modal-backdrop conflict-backdrop">
      <aside class="panel conflict-panel" role="dialog" aria-modal="true" aria-label="중복 확인">
        <header class="panel-head">
          <div>
            <h2>같은 값이 이미 있습니다</h2>
            <p class="panel-note">${conflict.total}개 위치에서 발견됐습니다.</p>
          </div>
          <button type="button" data-action="duplicate-cancel">닫기</button>
        </header>
        <div class="conflict-list">
          ${conflict.matches.map((match, index) => `
            <button type="button" class="conflict-row" data-action="duplicate-go" data-index="${index}" title="기존 위치 보기">
              <span class="tab-badge">${escapeHtml(match.tabName)}</span>
              <strong>${escapeHtml(match.cardTitle)}</strong>
              <span>${escapeHtml(match.label)}</span>
              <code>${escapeHtml(match.value)}</code>
            </button>
          `).join("")}
        </div>
        <footer class="conflict-actions">
          <button type="button" data-action="duplicate-cancel">취소</button>
          <button type="button" data-action="duplicate-go" data-index="0">기존 위치 보기</button>
          <button type="button" class="primary" data-action="duplicate-keep">그래도 추가</button>
        </footer>
      </aside>
    </div>
  `;
}

function renderDeleteConfirm() {
  const pending = state.deleteConfirm;
  if (!pending) return "";
  const mutedUntil = Number(state.deleteConfirmMutedUntil || 0);
  const mutedActive = mutedUntil > Date.now();
  return `
    <div class="modal-backdrop delete-confirm-backdrop">
      <aside class="panel delete-confirm-panel" role="dialog" aria-modal="true" aria-label="삭제 확인">
        <header class="panel-head">
          <div>
            <h2>삭제할까요?</h2>
            <p class="panel-note">${escapeHtml(pending.message || "선택한 항목을 삭제합니다.")}</p>
          </div>
          <button type="button" data-action="delete-confirm-cancel">닫기</button>
        </header>
        ${pending.detail ? `<p class="delete-confirm-detail">${escapeHtml(pending.detail)}</p>` : ""}
        ${mutedActive ? `<p class="delete-confirm-muted">잠시 삭제 확인을 건너뛰는 중입니다.</p>` : ""}
        <label class="delete-confirm-skip"><input type="checkbox" name="skipDeleteConfirm" /> 5분 동안 다시 묻지 않기</label>
        <footer class="delete-confirm-actions">
          <button type="button" data-action="delete-confirm-cancel">취소</button>
          <button type="button" class="danger delete-confirm-delete" data-action="delete-confirm-now">삭제</button>
        </footer>
      </aside>
    </div>
  `;
}

function renderTabManager() {
  return renderTabManagerPanel({ state, clampManagerPage, renderManagerPager });
}

function renderTagManager() {
  return renderTagManagerPanel({ state, clampManagerPage, renderManagerPager });
}

function renderPasteOptions(draft) {
  const splitMode = draft.quickSplitMode === "pattern" ? "pattern" : "line";
  const splitPattern = draft.quickSplitPattern || DEFAULT_SPLIT_PATTERN;
  const patternTools = splitMode === "pattern" ? renderSplitPatternTools(splitPattern, "", state.lastCopiedKey === "split-pattern") : "";
  return `
    <section class="paste-options ${splitMode === "pattern" ? "has-pattern" : "line-mode"}" aria-label="붙여넣기 분할 옵션">
      <label>분할 방식
        <select name="quickSplitMode">
          <option value="line" ${splitMode === "line" ? "selected" : ""}>줄마다 저장</option>
          <option value="pattern" ${splitMode === "pattern" ? "selected" : ""}>구분 패턴으로 저장</option>
        </select>
      </label>
      <label>유효기간
        <input type="date" name="quickExpiresAt" value="${escapeAttr(draft.quickExpiresAt || "")}" />
      </label>
      ${patternTools}
    </section>
  `;
}

function renderEditor() {
  if (!state.editingCardId) return "";
  const card = state.data.cards.find((entry) => entry.id === state.editingCardId) || {
    title: "",
    tabId: defaultTabId(state),
    tags: [],
    description: ""
  };
  const draft = state.editorDraft || {
    title: card.title,
    tabId: card.tabId,
    tags: formatTags(card.tags),
    description: card.description,
    quickValues: "",
    quickSplitMode: "line",
    quickSplitPattern: DEFAULT_SPLIT_PATTERN,
    quickExpiresAt: ""
  };
  const isNew = state.editingCardId === "new";
  const splitMode = draft.quickSplitMode === "pattern" ? "pattern" : "line";
  const splitPattern = draft.quickSplitPattern || DEFAULT_SPLIT_PATTERN;
  const editorGroups = [...new Set(state.editorItems.map((item) => String(item.group || "").trim()).filter(Boolean))];
  const tabField = `<label class="editor-tab-field">저장할 탭<select name="tabId">${state.data.tabs.filter((tab) => tab.id !== "all").map((tab) => `<option value="${escapeAttr(tab.id)}" ${tab.id === draft.tabId ? "selected" : ""}>${escapeHtml(tab.name)}</option>`).join("")}</select></label>`;
  const lineSection = `
    <section class="editor-line-section">
      <div class="editor-line-head">
        <div><strong>줄 ${state.editorItems.length}</strong><small>한 줄씩 펼쳐 수정하고, 세트를 바꾸면 카드 안에서 이동합니다.</small></div>
        <button type="button" class="compact" data-action="add-line">${icon("plus")} 빈 줄</button>
      </div>
      <div class="editor-lines">${state.editorItems.length ? state.editorItems.map((item, index) => renderCardEditorLine(item, index, state.editorItems.length, { expanded: state.expandedEditorLineId, groups: editorGroups })).join("") : `<p class="panel-note">붙여넣기만으로도 카드 생성 가능. 필요한 경우에만 빈 줄을 추가하세요.</p>`}</div>
    </section>
  `;
  const importSection = `
    <section class="editor-import" aria-label="여러 줄 붙여넣기">
      <div class="editor-import-head">
        <strong>줄을 직접 다듬기</strong>
        <button type="button" class="compact" data-action="parse-paste">세부 편집으로 가져오기</button>
      </div>
      <textarea id="paste-area" rows="3" aria-label="세부 편집할 값" placeholder="여기에 붙여넣은 값을 아래 줄 편집 목록으로 가져옵니다"></textarea>
    </section>
  `;
  const tagFields = `
    <label class="editor-tags-field"><span class="field-caption">태그 <small class="optional-label">선택</small></span><input name="tags" data-tag-input value="${escapeAttr(draft.tags)}" placeholder="예: apikey, 운영, 개인" autocomplete="off" /></label>
    <div class="tag-preview" data-tag-preview>${renderTagPreview(draft.tags)}</div>
    ${renderTagSuggestions(state, draft)}
  `;
  const newCardFields = `
    <section class="new-card-value-panel">
      <div class="primary-value-field field-shell">
        <div class="field-label-row"><label for="quick-values">저장할 값</label>${splitMode === "pattern" ? renderPatternInsertButton() : ""}</div>
        <textarea id="quick-values" name="quickValues" rows="7" placeholder="한 줄 또는 여러 줄을 붙여넣으세요&#10;비밀번호 = 예시값&#10;apikey example-key">${escapeHtml(draft.quickValues || "")}</textarea>
      </div>
      ${renderNewCardCaptureStatus({ text: draft.quickValues, title: draft.title, splitMode, splitPattern })}
    </section>
    <div class="capture-primary-grid">
      <label class="editor-title-field"><span class="field-caption">카드 이름 <small class="optional-label">선택</small></span><input id="card-title" name="title" value="${escapeAttr(draft.title)}" placeholder="비워두면 첫 줄로 자동 생성" /></label>
      ${tabField}
    </div>
    <details class="editor-details capture-options-details" ${splitMode === "pattern" ? "open" : ""}>
      <summary><span>정리 옵션</span><small>태그 · 분할 · 유효기간 · 세부 편집</small></summary>
      ${tagFields}
      ${renderPasteOptions(draft)}
      <label class="editor-description-field"><span class="field-caption">설명 <small class="optional-label">선택</small></span><textarea name="description" rows="2" placeholder="이 카드의 용도나 사용 맥락">${escapeHtml(draft.description)}</textarea></label>
      ${importSection}
      ${lineSection}
    </details>
  `;
  const editCardFields = `
    <div class="editor-meta-grid">
      ${tabField}
      <label class="editor-title-field">카드 이름<input id="card-title" name="title" value="${escapeAttr(draft.title)}" required /></label>
      ${tagFields}
    </div>
    <details class="editor-details capture-options-details" ${splitMode === "pattern" ? "open" : ""}>
      <summary><span>설명과 줄 가져오기</span><small>설명 · 분할 · 유효기간</small></summary>
      <label class="editor-description-field"><span class="field-caption">설명 <small class="optional-label">선택</small></span><textarea name="description" rows="2">${escapeHtml(draft.description)}</textarea></label>
      ${renderPasteOptions(draft)}
      ${importSection}
    </details>
    ${lineSection}
  `;
  return `
    <aside class="panel editor ${isNew ? "new-card-editor" : "edit-card-editor"}">
      <form id="card-form">
        <header class="panel-head">
          <h2>${isNew ? "새 카드" : "카드 수정"}</h2>
          <button type="button" data-action="close-editor">닫기</button>
        </header>
        ${isNew ? newCardFields : editCardFields}
        <div class="sticky-save"><button class="primary" type="submit">${isNew ? "카드 저장" : "변경 저장"}</button></div>
      </form>
    </aside>
  `;
}

function renderTagPreview(input) {
  const tags = parseTags(input);
  if (!tags.length) return "";
  return tags.map((tag) => `<span class="tag-preview-chip">#${escapeHtml(tag)}</span>`).join("");
}

  return { render, renderTagPreview, tabNameForCard };
}

