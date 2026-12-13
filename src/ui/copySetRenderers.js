import { sortedItems } from "../domain.js";
import { lineTypeLabel } from "./lineValueView.js";
import { renderExpiryBadge } from "./expiryBadge.js";
import { icon } from "./icons.js";
import { escapeAttr, escapeHtml } from "./utils.js";

export function lineGroupName(item) {
  return String(item.group || "").trim();
}

export function relatedLineItems(card, item) {
  const group = lineGroupName(item);
  if (!group) return [];
  return sortedItems(card.items).filter((entry) => entry.type !== "divider" && lineGroupName(entry) === group);
}

export function groupCopyKey(card, item) {
  return `group:${card.id}:${lineGroupName(item)}`;
}

export function setCollapseKey(cardId, groupName) {
  const cardKey = encodeURIComponent(String(cardId || ""));
  const groupKey = encodeURIComponent(String(groupName || "").trim());
  return `set:${cardKey}:${groupKey}`;
}

export function renderLineLabelHtml(card, item) {
  const groupItems = relatedLineItems(card, item);
  const label = escapeHtml(item.label || lineTypeLabel(item.type));
  const group = lineGroupName(item);
  return `
    <span class="line-label-text">${label}</span>
    ${renderExpiryBadge(item)}
    ${group ? `<span class="line-group-chip" title="복사 세트: ${escapeAttr(group)}">${escapeHtml(group)}${groupItems.length > 1 ? ` · ${groupItems.length}` : ""}</span>` : ""}
  `;
}

export function renderCopySetHeader(card, item, seen = new Set(), mode = "card", options = {}) {
  const group = lineGroupName(item);
  const groupItems = relatedLineItems(card, item);
  const key = `${card.id}:${group}`;
  if (!group || groupItems.length < 2 || seen.has(key)) return "";
  seen.add(key);
  const labels = [...new Set(groupItems.map((entry) => entry.label || lineTypeLabel(entry.type)).filter(Boolean))];
  const first = `${labels.slice(0, 2).join(" · ")}${labels.length > 2 ? ` 외 ${labels.length - 2}` : ""}`;
  const collapsible = options.collapsible === true || (mode === "table" && options.collapsible !== false);
  const forcedOpen = Boolean(options.isForcedOpenBySearch);
  const collapsed = Boolean(options.isCollapsed) && !forcedOpen;
  const expanded = !collapsed;
  const collapseKey = setCollapseKey(card.id, group);
  const status = forcedOpen ? `<em class="set-search-status">검색 결과 표시 중</em>` : "";
  const summary = first;
  const toggle = collapsible ? `
        <button type="button" class="set-collapse-toggle" data-action="toggle-set-collapse" data-set-key="${escapeAttr(collapseKey)}" aria-expanded="${expanded}" title="${expanded ? "세트 접기" : "세트 펼치기"}" aria-label="${escapeAttr(`세트 ${group} ${expanded ? "접기" : "펼치기"}`)}">${icon(expanded ? "chevronDown" : "chevronRight")}</button>` : "";
  return `
    <div class="${mode === "table" ? "table-set-row" : "copy-set-row"} ${collapsible ? "is-collapsible" : ""} ${collapsed ? "is-collapsed" : ""} ${forcedOpen ? "search-forced-open" : ""}" data-set-key="${escapeAttr(collapseKey)}">
      ${toggle}
      <strong class="set-heading"><span class="set-kicker">세트</span><span class="set-name">${escapeHtml(group)}</span><span class="set-count">${groupItems.length}줄</span></strong>
      <span class="set-summary">${escapeHtml(summary)}${status}</span>
      <div class="set-actions">
        ${mode === "card" ? `<button type="button" class="set-add-line set-icon-action" data-action="toggle-quick-line" data-card="${escapeAttr(card.id)}" data-group="${escapeAttr(group)}" title="이 세트에 줄 추가" aria-label="이 세트에 줄 추가">${icon("plus")}<span>줄 추가</span></button>` : ""}
        <button type="button" class="set-copy-primary" data-action="copy-line-group" data-card="${escapeAttr(card.id)}" data-id="${escapeAttr(item.id)}" title="세트의 모든 값 복사" aria-label="${escapeAttr(`세트 ${group}의 모든 값 복사`)}">${icon("copyStack")}<span>세트 복사</span></button>
        <details class="set-more-menu">
          <summary title="세트 복사 옵션" aria-label="세트 복사 옵션 열기">${icon("more")}</summary>
          <div>
            <button type="button" data-action="copy-line-group-tab" data-card="${escapeAttr(card.id)}" data-id="${escapeAttr(item.id)}">${icon("tabCopy")} 탭으로 나눠 복사</button>
            <button type="button" data-action="copy-line-group-next" data-card="${escapeAttr(card.id)}" data-id="${escapeAttr(item.id)}">${icon("rotate")} 다음 값 복사</button>
          </div>
        </details>
      </div>
    </div>
  `;
}
