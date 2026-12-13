import { ITEM_TYPES } from "../domain.js";
import { icon } from "./icons.js";
import { lineTypeLabel } from "./lineValueView.js";
import { renderSetAssignmentControl } from "./setAssignmentControl.js";
import { escapeAttr, escapeHtml } from "./utils.js";

const TYPE_LABELS = { divider: "구분선" };

function editorTypeLabel(type) {
  return TYPE_LABELS[type] || lineTypeLabel(type);
}

function compactPreview(item) {
  if (item.type === "divider") return "내용을 나누는 구분선";
  if (item.secret) return "가려진 값";
  const value = String(item.value || "").replace(/\s+/g, " ").trim();
  return value || "아직 값이 없습니다";
}

export function renderCardEditorLine(item, index, total, options = {}) {
  const expanded = options.expanded === item.id;
  const groups = Array.isArray(options.groups) ? options.groups : [];
  const isDivider = item.type === "divider";
  const name = isDivider ? "구분선" : String(item.label || "").trim() || "이름 없는 줄";
  const group = String(item.group || "").trim();
  return `
    <details class="edit-line editor-line-card" data-id="${escapeAttr(item.id)}" data-editor-line-details name="card-editor-lines" ${expanded ? "open" : ""}>
      <summary class="editor-line-summary">
        <span class="editor-line-number">${index + 1}</span>
        <span class="editor-line-identity"><strong>${escapeHtml(name)}</strong><small>${escapeHtml(compactPreview(item))}</small></span>
        <span class="editor-line-badges">
          ${group ? `<em>${icon("layers")} ${escapeHtml(group)}</em>` : ""}
          <em>${escapeHtml(editorTypeLabel(item.type))}</em>
          ${item.secret ? `<em class="is-secret">${icon("lock")} 숨김</em>` : ""}
        </span>
        <span class="editor-line-chevron">${icon("chevronDown")}</span>
      </summary>
      <div class="editor-line-body">
        <label class="editor-line-value-field"><span>복사할 값</span><textarea class="edit-line-value" data-field="value" rows="4" placeholder="복사할 값을 입력하세요" ${isDivider ? "readonly" : ""}>${escapeHtml(item.value)}</textarea></label>
        <div class="editor-line-meta-grid">
          <label><span>줄 이름 <small>선택</small></span><input data-field="label" value="${escapeAttr(item.label)}" placeholder="예: 관리자 계정" /></label>
          ${renderSetAssignmentControl({ currentGroup: group, groups, kind: "editor", lineId: item.id, compact: true })}
          <label><span>값 형식</span><select data-field="type">${ITEM_TYPES.map((type) => `<option value="${type}" ${type === item.type ? "selected" : ""}>${escapeHtml(editorTypeLabel(type))}</option>`).join("")}</select></label>
          <label><span>만료일 <small>선택</small></span><input class="expiry-inline" type="date" data-field="expiresAt" value="${escapeAttr(item.expiresAt || "")}" /></label>
        </div>
        <footer class="editor-line-footer">
          <label class="editor-line-secret-toggle" title="목록에서 값을 가려 표시합니다"><input type="checkbox" data-field="secret" ${item.secret ? "checked" : ""} /><span><strong>값 가리기</strong><small>목록에서 내용을 숨깁니다</small></span></label>
          <div class="edit-line-controls">
            <button type="button" data-action="line-up" data-id="${escapeAttr(item.id)}" ${index === 0 ? "disabled" : ""}>${icon("arrowUp")} 위로</button>
            <button type="button" data-action="line-down" data-id="${escapeAttr(item.id)}" ${index === total - 1 ? "disabled" : ""}>${icon("arrowDown")} 아래로</button>
            <button type="button" class="danger" data-action="line-delete" data-id="${escapeAttr(item.id)}">${icon("trash")} 삭제</button>
          </div>
        </footer>
      </div>
    </details>
  `;
}
