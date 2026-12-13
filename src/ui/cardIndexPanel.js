import { normalizeSearchText, searchCards, sortedItems } from "../domain.js";
import { icon } from "./icons.js";
import { escapeAttr, escapeHtml } from "./utils.js";

export function cardIndexCards(data, filters = {}) {
  const tabId = filters.tabId && filters.tabId !== "all" ? filters.tabId : "all";
  const query = String(filters.query || "").trim();
  const cards = searchCards(data, tabId, query)
    .filter((card) => !filters.favoriteOnly || card.favorite);
  return [...cards].sort((a, b) => {
    if (a.favorite !== b.favorite) return a.favorite ? -1 : 1;
    const titleOrder = normalizeSearchText(a.title).localeCompare(normalizeSearchText(b.title), "ko");
    if (titleOrder) return titleOrder;
    return new Date(b.updatedAt || 0) - new Date(a.updatedAt || 0);
  });
}

export function renderCardIndexPanel(state) {
  const filters = state.cardIndexFilters || {};
  const cards = cardIndexCards(state.data, filters);
  const selection = state.cardIndexSelection instanceof Set ? state.cardIndexSelection : new Set();
  const selectedCount = selection.size;
  const visibleSelectedCount = cards.filter((card) => selection.has(card.id)).length;
  const allVisibleSelected = cards.length > 0 && visibleSelectedCount === cards.length;
  const total = state.data.cards.length;
  const filtered = Boolean(String(filters.query || "").trim() || (filters.tabId && filters.tabId !== "all") || filters.favoriteOnly);
  return `
    <section class="panel card-index-panel">
      <header class="panel-head">
        <div><span class="eyebrow">전체 카드</span><h2>카드 찾기</h2><p class="panel-note">${filtered ? `${cards.length}개 검색됨 · 전체 ${total}개` : `${total}개 카드를 한곳에서 찾고 열 수 있습니다.`}</p></div>
        <button type="button" data-action="close-panel">닫기</button>
      </header>
      <div class="card-index-controls">
        <label class="card-index-search"><span>${icon("search")}</span><input type="search" data-card-index-query value="${escapeAttr(filters.query || "")}" placeholder="카드명, 세트, 라벨, 값 검색" aria-label="카드 검색" /></label>
        <select data-card-index-tab aria-label="탭으로 필터링">
          <option value="all">모든 탭</option>
          ${state.data.tabs.filter((tab) => tab.id !== "all").map((tab) => `<option value="${escapeAttr(tab.id)}" ${filters.tabId === tab.id ? "selected" : ""}>${escapeHtml(tab.name)}</option>`).join("")}
        </select>
        <label class="card-index-favorite"><input type="checkbox" data-card-index-favorite ${filters.favoriteOnly ? "checked" : ""} />${icon("star")}<span>별표만</span></label>
      </div>
      <div class="card-index-table" role="table" aria-label="카드 목록" data-scroll-preserve="card-index">
        <div class="card-index-table-head" role="row"><label class="card-index-select-all" title="현재 검색 결과 모두 선택"><input type="checkbox" data-card-index-select-visible ${allVisibleSelected ? "checked" : ""} ${cards.length ? "" : "disabled"} aria-label="현재 검색 결과 모두 선택" /></label><span>별표</span><span>카드</span><span>탭</span><span>태그</span><span>줄</span></div>
        <div class="card-index-rows" role="rowgroup">
          ${cards.length ? cards.map((card) => renderCardIndexRow(state, card)).join("") : `<div class="card-index-empty">조건에 맞는 카드가 없습니다.<small>검색어나 탭, 별표 필터를 바꿔보세요.</small></div>`}
        </div>
      </div>
      <footer class="card-index-selection-bar">
        <div><strong>${selectedCount}개 선택</strong><span>${selectedCount ? "선택한 카드만 작업 화면에 표시합니다." : "카드를 여러 개 선택할 수 있습니다."}</span></div>
        <div class="card-index-selection-actions">
          <button type="button" data-action="clear-card-index-selection" ${selectedCount ? "" : "disabled"}>선택 해제</button>
          <button type="button" class="primary" data-action="apply-card-index-selection" ${selectedCount ? "" : "disabled"}>선택한 카드 보기</button>
        </div>
      </footer>
    </section>
  `;
}

function renderCardIndexRow(state, card) {
  const tabName = state.data.tabs.find((tab) => tab.id === card.tabId)?.name || "Inbox";
  const tags = Array.isArray(card.tags) ? card.tags : [];
  const lines = sortedItems(card.items).filter((item) => item.type !== "divider");
  const groups = new Set(lines.map((item) => String(item.group || "").trim()).filter(Boolean));
  const visibleLine = lines.find((item) => !item.secret);
  const preview = visibleLine ? visibleLine.label || "라벨 없는 줄" : lines.some((item) => item.secret) ? "가려진 값 포함" : "아직 줄 없음";
  return `
    <div class="card-index-row ${state.cardIndexSelection?.has(card.id) ? "is-selected" : ""}" role="row" aria-selected="${Boolean(state.cardIndexSelection?.has(card.id))}">
      <label class="card-index-select" title="${escapeAttr(`${card.title} 선택`)}"><input type="checkbox" data-card-index-select value="${escapeAttr(card.id)}" ${state.cardIndexSelection?.has(card.id) ? "checked" : ""} aria-label="${escapeAttr(`${card.title} 선택`)}" /></label>
      <button type="button" class="card-index-star ${card.favorite ? "is-starred" : ""}" data-action="favorite" data-id="${escapeAttr(card.id)}" title="${card.favorite ? "별표 해제" : "별표 추가"}" aria-label="${escapeAttr(`${card.title} ${card.favorite ? "별표 해제" : "별표 추가"}`)}" aria-pressed="${Boolean(card.favorite)}">${icon("star")}</button>
      <button type="button" class="card-index-open" data-action="open-card-index-card" data-id="${escapeAttr(card.id)}" title="${escapeAttr(`${card.title} 카드 열기`)}">
        <span class="card-index-name"><strong>${escapeHtml(card.title)}</strong><small>${escapeHtml(preview)}${groups.size ? ` · ${groups.size}세트` : ""}</small></span>
        <span class="card-index-tab">${escapeHtml(tabName)}</span>
        <span class="card-index-tags">${tags.length ? tags.slice(0, 2).map((tag) => `<em>#${escapeHtml(tag)}</em>`).join("") + (tags.length > 2 ? `<small>+${tags.length - 2}</small>` : "") : `<small>태그 없음</small>`}</span>
        <span class="card-index-count">${lines.length}<small>줄</small></span>
        <span class="card-index-arrow">${icon("chevronRight")}</span>
      </button>
    </div>
  `;
}
