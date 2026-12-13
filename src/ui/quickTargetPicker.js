import { normalizeSearchText, sortedItems } from "../domain.js";
import { defaultTabId } from "../state/tabs.js";
import { icon } from "./icons.js";
import { escapeAttr, escapeHtml } from "./utils.js";

const SUGGESTED_LIMIT = 8;

function tabName(state, tabId) {
  return state.data.tabs.find((tab) => tab.id === tabId)?.name || "Inbox";
}

function cardLineCount(card) {
  return sortedItems(card.items).filter((item) => item.type !== "divider").length;
}

function lineGroupName(item) {
  return String(item?.group || "").trim();
}

function itemUpdatedTime(item, card) {
  const value = Date.parse(item.updatedAt || item.createdAt || card.updatedAt || card.createdAt || "");
  return Number.isFinite(value) ? value : 0;
}

export function quickTargetSets(card, query = "") {
  if (!card) return [];
  const needle = normalizeSearchText(query);
  const groups = new Map();
  for (const item of sortedItems(card.items).filter((entry) => entry.type !== "divider")) {
    const name = lineGroupName(item);
    if (!name) continue;
    if (!groups.has(name)) groups.set(name, []);
    groups.get(name).push(item);
  }
  return [...groups.entries()]
    .map(([name, items]) => ({
      name,
      items,
      count: items.length,
      updatedAt: Math.max(...items.map((item) => itemUpdatedTime(item, card)))
    }))
    .filter((group) => !needle || normalizeSearchText(group.name).includes(needle))
    .sort((a, b) => b.updatedAt - a.updatedAt || a.name.localeCompare(b.name, "ko"));
}

function ungroupedLineCount(card) {
  return sortedItems(card.items).filter((item) => item.type !== "divider" && !lineGroupName(item)).length;
}

function updatedTime(card) {
  const value = Date.parse(card.updatedAt || card.createdAt || "");
  return Number.isFinite(value) ? value : 0;
}

function byRecentlyUpdated(a, b) {
  return updatedTime(b) - updatedTime(a) || String(a.title || "").localeCompare(String(b.title || ""), "ko");
}

function cardSearchText(state, card) {
  return normalizeSearchText([
    tabName(state, card.tabId),
    card.title,
    card.description,
    ...(card.tags || []),
    ...quickTargetSets(card).map((group) => group.name)
  ].filter(Boolean).join(" "));
}

function updatedLabel(card) {
  const timestamp = updatedTime(card);
  if (!timestamp) return "수정 기록 없음";
  const date = new Date(timestamp);
  const now = new Date();
  const options = date.getFullYear() === now.getFullYear()
    ? { month: "numeric", day: "numeric" }
    : { year: "numeric", month: "numeric", day: "numeric" };
  return `수정 ${new Intl.DateTimeFormat("ko-KR", options).format(date)}`;
}

export function quickTargetCards(state, view = "suggested", query = "") {
  const needle = normalizeSearchText(query);
  let cards = [...state.data.cards].sort(byRecentlyUpdated);
  if (view === "starred") cards = cards.filter((card) => card.favorite);
  if (needle) cards = cards.filter((card) => cardSearchText(state, card).includes(needle));
  return view === "suggested" ? cards.slice(0, SUGGESTED_LIMIT) : cards;
}

function renderTargetRow(state, card, selectedId, view) {
  const selected = card.id === selectedId;
  const starred = Boolean(card.favorite);
  const setCount = quickTargetSets(card).length;
  const meta = view === "suggested"
    ? `${tabName(state, card.tabId)} · ${cardLineCount(card)}줄${setCount ? ` · ${setCount}세트` : ""} · ${updatedLabel(card)}`
    : `${tabName(state, card.tabId)} · ${cardLineCount(card)}줄${setCount ? ` · ${setCount}세트` : ""}`;
  return `
    <div class="quick-target-row ${selected ? "is-selected" : ""}">
      <button type="button" class="quick-target-select" data-action="select-quick-target" data-id="${escapeAttr(card.id)}" aria-current="${selected ? "true" : "false"}">
        <span class="quick-target-card-icon">${icon("cards")}</span>
        <span class="quick-target-copy"><strong>${escapeHtml(card.title)}</strong><small>${escapeHtml(meta)}</small></span>
        <span class="quick-target-selected" aria-hidden="true">${icon("chevronRight")}</span>
      </button>
      <button type="button" class="icon-button quick-target-star ${starred ? "is-starred" : ""}" data-action="favorite" data-id="${escapeAttr(card.id)}" aria-label="${starred ? "별표 해제" : "별표 추가"}" title="${starred ? "별표 해제" : "별표 추가"}" aria-pressed="${starred}">${icon("star")}</button>
    </div>
  `;
}

function renderSetRow(card, group, selectedGroup) {
  const selected = group.name === selectedGroup;
  return `
    <button type="button" class="quick-set-row ${selected ? "is-selected" : ""}" data-action="select-quick-target-set" data-card="${escapeAttr(card.id)}" data-group="${escapeAttr(group.name)}" aria-current="${selected ? "true" : "false"}">
      <span class="quick-set-icon">${icon("copyStack")}</span>
      <span><strong>${escapeHtml(group.name)}</strong><small>${group.count}줄 · 이 세트의 마지막 줄 뒤에 추가</small></span>
      ${selected ? icon("check") : icon("chevronRight")}
    </button>
  `;
}

function renderQuickSetPicker(state, card) {
  const draft = state.drafts?.quick || {};
  const query = String(state.quickSetQuery || "");
  const sets = quickTargetSets(card, query);
  const allSets = quickTargetSets(card);
  const selectedGroup = String(draft.targetCardId === card.id ? draft.group || "" : "").trim();
  const noSetSelected = draft.targetCardId === card.id && !selectedGroup;
  const plainCount = ungroupedLineCount(card);
  return `
    <aside class="panel quick-panel quick-target-picker-panel quick-set-picker-panel">
      <header class="panel-head quick-target-picker-head">
        <div>
          <button type="button" class="icon-button quick-target-back" data-action="back-quick-target-cards" title="카드 목록으로 돌아가기" aria-label="카드 목록으로 돌아가기">${icon("chevronLeft")}</button>
          <span><h2>세트 선택</h2><p class="panel-note">${escapeHtml(card.title)} 카드 안의 저장 위치를 고르세요.</p></span>
        </div>
        <button type="button" data-action="open-panel" data-panel="quick">닫기</button>
      </header>
      <div class="quick-set-card-context">
        <span>${icon("cards")}</span>
        <div><small>${escapeHtml(tabName(state, card.tabId))} 탭</small><strong>${escapeHtml(card.title)}</strong></div>
        <em>${cardLineCount(card)}줄 · ${allSets.length}세트</em>
      </div>
      ${allSets.length ? `
        <label class="quick-target-search quick-set-search">
          ${icon("search")}
          <input data-quick-set-query value="${escapeAttr(query)}" placeholder="세트 이름 검색" autocomplete="off" aria-label="세트 검색" />
        </label>
      ` : ""}
      <div class="quick-target-list quick-set-list">
        <div class="quick-target-list-head"><strong>저장 위치</strong><span>카드 또는 세트</span></div>
        <button type="button" class="quick-set-row quick-set-none ${noSetSelected ? "is-selected" : ""}" data-action="select-quick-target-set" data-card="${escapeAttr(card.id)}" data-group="" aria-current="${noSetSelected ? "true" : "false"}">
          <span class="quick-set-icon">${icon("rows")}</span>
          <span><strong>세트 없음</strong><small>카드에 바로 저장 · 현재 ${plainCount}줄</small></span>
          ${noSetSelected ? icon("check") : icon("chevronRight")}
        </button>
        ${sets.map((group) => renderSetRow(card, group, selectedGroup)).join("")}
        ${query && !sets.length ? `<div class="quick-set-empty">검색한 이름의 세트가 없습니다.</div>` : ""}
      </div>
      <form class="quick-set-create" data-quick-new-group-form>
        <label for="quick-new-group"><span>새 세트 만들기</span><small>새 이름으로 저장하면 세트가 자동으로 생깁니다.</small></label>
        <div><input id="quick-new-group" data-quick-new-group placeholder="예: 운영 로그인" autocomplete="off" /><button type="submit" class="primary" data-action="select-quick-new-group" data-card="${escapeAttr(card.id)}">새 세트에 저장</button></div>
      </form>
    </aside>
  `;
}

function renderGroupedTargets(state, cards, selectedId, view) {
  if (view !== "all") return cards.map((card) => renderTargetRow(state, card, selectedId, view)).join("");
  return state.data.tabs
    .filter((tab) => tab.id !== "all")
    .map((tab) => {
      const tabCards = cards.filter((card) => card.tabId === tab.id);
      if (!tabCards.length) return "";
      return `
        <section class="quick-target-group">
          <header><strong>${escapeHtml(tab.name)}</strong><span>${tabCards.length}카드</span></header>
          ${tabCards.map((card) => renderTargetRow(state, card, selectedId, view)).join("")}
        </section>
      `;
    }).join("");
}

function emptyMessage(view, query) {
  if (query) return "검색 결과가 없습니다. 카드 이름이나 탭 이름을 다시 확인하세요.";
  if (view === "starred") return "별표한 카드가 없습니다. 자주 쓰는 카드의 별표를 눌러 모아두세요.";
  return "선택할 카드가 없습니다. 새 카드로 저장해 먼저 만들어보세요.";
}

export function renderQuickTargetPicker(state) {
  const draft = state.drafts?.quick || {};
  const setCard = state.data.cards.find((card) => card.id === state.quickTargetSetCardId);
  if (setCard) return renderQuickSetPicker(state, setCard);
  const view = ["suggested", "starred", "all"].includes(state.quickTargetView) ? state.quickTargetView : "suggested";
  const query = String(state.quickTargetQuery || "");
  const cards = quickTargetCards(state, view, query);
  const selectedId = draft.targetCardId || "";
  const defaultName = tabName(state, defaultTabId(state));
  const counts = {
    suggested: Math.min(state.data.cards.length, SUGGESTED_LIMIT),
    starred: state.data.cards.filter((card) => card.favorite).length,
    all: state.data.cards.length
  };
  const views = [
    ["suggested", "추천"],
    ["starred", "별표"],
    ["all", "전체"]
  ];

  return `
    <aside class="panel quick-panel quick-target-picker-panel">
      <header class="panel-head quick-target-picker-head">
        <div>
          <button type="button" class="icon-button quick-target-back" data-action="close-quick-target-picker" title="빠른 입력으로 돌아가기" aria-label="빠른 입력으로 돌아가기">${icon("chevronLeft")}</button>
          <span><h2>저장 카드 선택</h2><p class="panel-note">값을 추가할 카드나 새 카드 저장을 선택하세요.</p></span>
        </div>
        <button type="button" data-action="open-panel" data-panel="quick">닫기</button>
      </header>
      <nav class="quick-target-tabs" aria-label="카드 분류" role="tablist">
        ${views.map(([key, label]) => `<button type="button" class="${view === key ? "active" : ""}" data-action="set-quick-target-view" data-view="${key}" role="tab" aria-selected="${view === key}"><span>${label}</span><small>${counts[key]}</small></button>`).join("")}
      </nav>
      <label class="quick-target-search">
        ${icon("search")}
        <input data-quick-target-query value="${escapeAttr(query)}" placeholder="카드 이름, 탭 또는 태그 검색" autocomplete="off" aria-label="저장 카드 검색" />
      </label>
      <button type="button" class="quick-target-new ${selectedId ? "" : "is-selected"}" data-action="select-quick-target" data-id="" aria-current="${selectedId ? "false" : "true"}">
        <span class="quick-target-new-icon">${icon("cardPlus")}</span>
        <span><strong>새 카드로 저장</strong><small>${escapeHtml(defaultName)} 탭에 새 카드를 만듭니다.</small></span>
        ${selectedId ? "" : icon("check")}
      </button>
      <div class="quick-target-list" role="tabpanel">
        <div class="quick-target-list-head"><strong>${view === "suggested" ? "최근 수정한 카드" : view === "starred" ? "별표한 카드" : "모든 카드"}</strong><span>${view === "suggested" ? "최근 순" : view === "starred" ? "최근 순" : "탭별"}</span></div>
        ${cards.length ? renderGroupedTargets(state, cards, selectedId, view) : `<div class="quick-target-empty">${icon(view === "starred" ? "star" : "search")}<p>${escapeHtml(emptyMessage(view, query))}</p></div>`}
      </div>
    </aside>
  `;
}
