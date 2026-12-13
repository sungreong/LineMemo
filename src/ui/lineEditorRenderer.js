import { ITEM_TYPES } from "../domain.js";
import { icon } from "./icons.js";
import { lineTypeLabel, renderLineValueHtml } from "./lineValueView.js";
import { cardSetNames, renderSetAssignmentControl } from "./setAssignmentControl.js";
import { escapeAttr, escapeHtml, formatDateTime } from "./utils.js";

export function renderLineEditorModal(state, tabNameForCard) {
  if (!state.editingLineKey || !state.lineEditDraft) return "";
  const [cardId, lineId] = state.editingLineKey.split(":");
  const card = state.data.cards.find((entry) => entry.id === cardId);
  const item = card?.items.find((line) => line.id === lineId);
  if (!card || !item) return "";
  const draft = state.lineEditDraft;
  const lineUpdated = item.updatedAt ? (item.updatedAt === item.createdAt ? "아직 수정 없음" : formatDateTime(item.updatedAt)) : "기록 없음";
  return `
    <aside class="panel line-editor-panel">
      <header class="panel-head">
        <div>
          <h2>줄 상세 수정</h2>
          <p class="panel-note" title="${escapeAttr(`${tabNameForCard(card)} · ${card.title}`)}">${escapeHtml(tabNameForCard(card))} · ${escapeHtml(card.title)}</p>
        </div>
        <button type="button" data-action="cancel-line-edit">닫기</button>
      </header>
      <div class="line-editor-grid">
        <label>줄 이름<input data-line-edit-field="label" value="${escapeAttr(draft.label || "")}" placeholder="예: 관리자 계정" /></label>
        <label>값 형식<select data-line-edit-field="type">${ITEM_TYPES.map((type) => `<option value="${type}" ${type === draft.type ? "selected" : ""}>${lineTypeLabel(type)}</option>`).join("")}</select></label>
        ${renderSetAssignmentControl({ currentGroup: draft.group, groups: cardSetNames(card), kind: "line-detail" })}
        <label>유효기간<input type="date" data-line-edit-field="expiresAt" value="${escapeAttr(draft.expiresAt || "")}" /></label>
        <label class="check line-editor-secret" title="목록에서 값을 가려 표시합니다"><input type="checkbox" data-line-edit-field="secret" ${draft.secret ? "checked" : ""} /> 값 가리기</label>
        <label class="line-editor-value">값<textarea data-line-edit-value data-line-edit-field="value" rows="9" placeholder="복사할 값" ${draft.type === "divider" ? "readonly" : ""}>${escapeHtml(draft.value || "")}</textarea></label>
        ${draft.type === "image" ? `<div class="line-editor-preview">${renderLineValueHtml(draft, { revealed: true })}</div>` : ""}
      </div>
      <details class="line-history-details">
        <summary>마지막 수정 · ${escapeHtml(lineUpdated)} · 기록 보기</summary>
        <dl class="line-history">
          <div><dt>카드 생성</dt><dd>${formatDateTime(card.createdAt)}</dd></div>
          <div><dt>카드 수정</dt><dd>${formatDateTime(card.updatedAt)}</dd></div>
          <div><dt>줄 생성</dt><dd>${formatDateTime(item.createdAt)}</dd></div>
          <div><dt>줄 수정</dt><dd>${lineUpdated}</dd></div>
        </dl>
      </details>
      <div class="line-editor-actions sticky-actions">
        <button type="button" class="danger" data-action="delete-line" data-card="${escapeAttr(card.id)}" data-id="${escapeAttr(item.id)}">${icon("trash")} 삭제</button>
        <span></span>
        <button type="button" data-action="cancel-line-edit">취소</button>
        <button type="button" class="primary" data-action="save-line-edit">저장</button>
      </div>
    </aside>
  `;
}
