import { sortedItems } from "../domain.js";
import { relatedLineItems, setCollapseKey } from "./copySetRenderers.js";
import { icon } from "./icons.js";
import { escapeAttr } from "./utils.js";

function collectTableSetKeys(cards = []) {
  const keys = new Set();
  for (const card of cards) {
    const seenGroups = new Set();
    for (const item of sortedItems(card.items)) {
      const groupItems = relatedLineItems(card, item);
      if (item.type === "divider" || groupItems.length < 2) continue;
      const group = groupItems[0].group || item.group;
      if (!group || seenGroups.has(group)) continue;
      seenGroups.add(group);
      keys.add(setCollapseKey(card.id, group));
    }
  }
  return [...keys];
}

function renderViewOptions(state, cards, tableMode) {
  const allCardsCollapsed = cards.length > 0 && cards.every((card) => state.collapsedCards.has(card.id));
  const tableSetKeys = tableMode ? collectTableSetKeys(cards) : [];
  const allSetsCollapsed = tableSetKeys.length > 0 && tableSetKeys.every((key) => state.collapsedSets?.[key]);
  const searchActive = Boolean(state.query.trim());
  const setToggleDisabled = !tableSetKeys.length || searchActive;
  const setAction = allSetsCollapsed && !searchActive ? "세트 모두 펼치기" : "세트 모두 접기";
  const setHelp = searchActive ? "검색 중에는 일치한 세트를 펼쳐 둡니다" : "표에 표시된 세트를 한 번에 정리합니다";
  return `
    <details class="toolbar-menu view-options-menu">
      <summary title="표시 옵션" aria-label="표시 옵션 열기">${icon("tune")}</summary>
      <div class="toolbar-menu-popover">
        <div class="toolbar-menu-head"><strong>표시 옵션</strong></div>
        ${tableMode ? `
          <button type="button" class="toolbar-menu-item" data-action="toggle-visible-sets" data-set-keys="${escapeAttr(tableSetKeys.join("|"))}" aria-label="${escapeAttr(setAction)}" ${setToggleDisabled ? "disabled" : ""}>
            <span class="toolbar-menu-icon">${icon(allSetsCollapsed && !searchActive ? "expandAll" : "collapseAll")}</span>
            <span><strong>${setAction}</strong><small>${setHelp}</small></span>
          </button>
        ` : `
          <button type="button" class="toolbar-menu-item" data-action="toggle-density" aria-label="카드 간격: ${state.denseMode ? "압축" : "보통"}. 눌러서 변경" aria-pressed="${state.denseMode}">
            <span class="toolbar-menu-icon">${icon("density")}</span>
            <span><strong>카드 간격</strong></span>
            <em>${state.denseMode ? "압축" : "보통"}</em>
          </button>
          <button type="button" class="toolbar-menu-item" data-action="toggle-collapse-all" aria-label="${allCardsCollapsed ? "카드 모두 펼치기" : "카드 모두 접기"}">
            <span class="toolbar-menu-icon">${icon(allCardsCollapsed ? "expandAll" : "collapseAll")}</span>
            <span><strong>${allCardsCollapsed ? "카드 모두 펼치기" : "카드 모두 접기"}</strong></span>
          </button>
        `}
      </div>
    </details>
  `;
}

function renderViewSwitch(state, cards) {
  const tableMode = state.viewMode === "table";
  return `
    <div class="view-group">
      <div class="view-switch" role="group" aria-label="보기 방식">
        <button type="button" class="view-card-button ${tableMode ? "" : "active-toggle"}" data-action="set-view" data-mode="cards" title="카드 보기" aria-label="카드 보기" aria-pressed="${!tableMode}">${icon("cards")}<span>카드</span></button>
        <button type="button" class="view-table-button ${tableMode ? "active-toggle" : ""}" data-action="set-view" data-mode="table" title="표 보기" aria-label="표 보기" aria-pressed="${tableMode}">${icon("table")}<span>표</span></button>
      </div>
      ${renderViewOptions(state, cards, tableMode)}
    </div>
  `;
}

function renderToolsMenu(state) {
  return `
    <details class="toolbar-menu tools-menu">
      <summary class="${["duplicates", "tabs", "tags"].includes(state.activePanel) ? "active-toggle" : ""}" title="관리 도구" aria-label="관리 도구 열기">${icon("toolbox")}</summary>
      <div class="toolbar-menu-popover">
        <div class="toolbar-menu-head"><strong>관리 도구</strong></div>
        <button type="button" class="toolbar-menu-item" data-action="open-panel" data-panel="duplicates" aria-label="중복값 찾기 열기">
          <span class="toolbar-menu-icon">${icon("chart")}</span><span><strong>중복값 찾기</strong></span>
        </button>
        <button type="button" class="toolbar-menu-item" data-action="open-panel" data-panel="tabs" aria-label="탭과 카드 관리 열기">
          <span class="toolbar-menu-icon">${icon("layers")}</span><span><strong>탭과 카드</strong></span>
        </button>
        <button type="button" class="toolbar-menu-item" data-action="open-panel" data-panel="tags" aria-label="태그 관리 열기">
          <span class="toolbar-menu-icon">${icon("tag")}</span><span><strong>태그</strong></span>
        </button>
      </div>
    </details>
  `;
}

export function renderToolbar(state, cards) {
  return `
    <header class="toolbar">
      <div class="brand"><strong>LineMemo</strong><span>Lite</span></div>
      <div class="toolbar-actions">
        <div class="create-actions" role="group" aria-label="추가">
          <button type="button" class="primary primary-action" data-action="open-panel" data-panel="quick" title="빠른 입력 (Ctrl+Shift+N)" aria-label="빠른 입력 열기">${icon("compose")}<span>빠른 입력</span></button>
          <button type="button" class="icon-button new-card-button" data-action="new-card" title="새 카드" aria-label="새 카드 만들기">${icon("cardPlus")}</button>
        </div>
        <span class="toolbar-separator" aria-hidden="true"></span>
        ${renderViewSwitch(state, cards)}
        <span class="toolbar-separator" aria-hidden="true"></span>
        <div class="utility-actions" role="group" aria-label="보안과 관리">
          <button type="button" class="icon-button security-action" data-action="lock-now" title="지금 잠그기" aria-label="지금 잠그기">${icon("lock")}</button>
          ${renderToolsMenu(state)}
          <button type="button" class="icon-button settings-main-button ${state.activePanel === "settings" ? "active-toggle" : ""}" data-action="open-panel" data-panel="settings" title="설정" aria-label="설정 열기">${icon("settings")}</button>
        </div>
      </div>
      <input id="search" class="search" placeholder="카드명, 값, 라벨 또는 #태그 검색" title="카드명, 설명, 탭, 태그, 라벨, 값까지 검색합니다. 값:ssh, 제목:서버처럼 필드 검색도 가능합니다" aria-label="카드명, 설명, 탭, 태그, 라벨, 값 검색" value="${escapeAttr(state.query)}" />
    </header>
  `;
}
