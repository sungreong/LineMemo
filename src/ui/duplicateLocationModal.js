import { findDuplicateValueByKey } from "../analysis/duplicateValues.js";
import { renderLineValueHtml } from "./lineValueView.js";
import { icon } from "./icons.js";
import { escapeAttr, escapeHtml, formatDateTime } from "./utils.js";

export function renderDuplicateLocationModal(state, tabNameForCard) {
  const target = state.duplicateLocationPreview;
  if (!target?.cardId || !target?.lineId) return "";
  const card = state.data.cards.find((entry) => entry.id === target.cardId);
  const item = card?.items.find((line) => line.id === target.lineId);
  if (!card || !item) return "";
  const lineUpdated = item.updatedAt ? formatDateTime(item.updatedAt) : "기록 없음";
  const duplicateGroup = findDuplicateValueByKey(state.data, target.duplicateKey);
  const sensitive = Boolean(item.secret || target.sensitive || duplicateGroup?.secretCount > 0);
  const revealed = !sensitive || state.revealed.has(item.id);
  return `
    <aside class="panel duplicate-location-modal">
      <header class="panel-head">
        <div>
          <h2>사용 위치</h2>
          <p class="panel-note" title="${escapeAttr(`${tabNameForCard(card)} · ${card.title}`)}">${escapeHtml(tabNameForCard(card))} · ${escapeHtml(card.title)}</p>
        </div>
        <button type="button" data-action="close-duplicate-location">닫기</button>
      </header>
      <div class="duplicate-location-preview">
        <div class="duplicate-location-title">
          <strong>${escapeHtml(card.title)}</strong>
          <span>${escapeHtml(item.label || item.type || "값")}</span>
        </div>
        <div class="manager-state-badges">
          <span>${escapeHtml(item.type || "text")}</span>
          ${item.group ? `<span>세트 ${escapeHtml(item.group)}</span>` : ""}
          ${sensitive ? "<span>민감값</span>" : "<span>일반값</span>"}
          <span>최근 ${escapeHtml(lineUpdated)}</span>
        </div>
        <div class="duplicate-location-value ${sensitive && !revealed ? "masked" : ""}">
          ${renderLineValueHtml(item, { revealed, expandable: true })}
        </div>
        ${card.tags?.length ? `<div class="duplicate-location-tags">${card.tags.map((tag) => `<span>#${escapeHtml(tag)}</span>`).join("")}</div>` : ""}
      </div>
      <div class="duplicate-location-actions sticky-actions">
        <button type="button" data-action="copy-line" data-card="${escapeAttr(card.id)}" data-id="${escapeAttr(item.id)}" data-sensitive="${sensitive ? "true" : "false"}">${icon("copy")} 값 복사</button>
        ${sensitive ? `<button type="button" data-action="reveal" data-id="${escapeAttr(item.id)}">${icon(revealed ? "eyeOff" : "eye")} ${revealed ? "숨김" : "표시"}</button>` : ""}
        <span></span>
        <button type="button" data-action="focus-duplicate-location" data-card="${escapeAttr(card.id)}" data-line="${escapeAttr(item.id)}">목록에서 보기</button>
        <button type="button" class="primary" data-action="edit-line-detail" data-card="${escapeAttr(card.id)}" data-id="${escapeAttr(item.id)}">${icon("pencil")} 줄 수정</button>
      </div>
    </aside>
  `;
}
