import { escapeAttr, escapeHtml } from "./utils.js";

export const NEW_SET_CHOICE = "__new_set__";

function normalizedGroups(groups = []) {
  return [...new Set(groups.map((name) => String(name || "").trim()).filter(Boolean))]
    .sort((a, b) => a.localeCompare(b, "ko"));
}

export function cardSetNames(card) {
  return normalizedGroups(card?.items?.map((item) => item.group) || []);
}

export function renderSetAssignmentControl({ currentGroup = "", groups = [], kind, lineId = "", newMode = false, compact = false } = {}) {
  const names = normalizedGroups(groups);
  const current = String(currentGroup || "").trim();
  const isExisting = names.includes(current);
  const isNew = newMode || Boolean(current && !isExisting);
  const choice = isNew ? NEW_SET_CHOICE : current;
  const existingOptions = names.map((name) => `<option value="${escapeAttr(name)}" ${choice === name ? "selected" : ""}>${escapeHtml(name)}</option>`).join("");
  return `
    <div class="set-assignment-control ${compact ? "is-compact" : ""}" data-set-assignment data-set-kind="${escapeAttr(kind)}" data-line-id="${escapeAttr(lineId)}">
      <label class="set-choice-field"><span>세트 지정 <small>선택</small></span><select data-set-choice>
        <option value="" ${choice === "" ? "selected" : ""}>세트 없음</option>
        ${existingOptions ? `<optgroup label="기존 세트">${existingOptions}</optgroup>` : ""}
        <option value="${NEW_SET_CHOICE}" ${choice === NEW_SET_CHOICE ? "selected" : ""}>＋ 새 세트 만들기</option>
      </select></label>
      <label class="set-new-field" ${isNew ? "" : "hidden"}><span>새 세트 이름</span><input data-set-new value="${escapeAttr(isNew ? current : "")}" placeholder="예: 운영 로그인" autocomplete="off" /></label>
    </div>
  `;
}

export function bindSetAssignmentControls({ updateEditorLine, updateLineEditDraft, updateSetAssignmentDraft }) {
  document.querySelectorAll("[data-set-assignment]").forEach((control) => {
    const select = control.querySelector("[data-set-choice]");
    const newField = control.querySelector(".set-new-field");
    const newInput = control.querySelector("[data-set-new]");
    const commit = (group, mode) => {
      const kind = control.dataset.setKind;
      if (kind === "editor") updateEditorLine(control.dataset.lineId, { group });
      if (kind === "line-detail") updateLineEditDraft({ group });
      if (kind === "bulk") updateSetAssignmentDraft(group, mode);
    };
    select?.addEventListener("change", () => {
      const creating = select.value === NEW_SET_CHOICE;
      newField.hidden = !creating;
      commit(creating ? newInput.value.trim() : select.value, creating ? "new" : "existing");
      if (creating) queueMicrotask(() => newInput.focus());
    });
    newInput?.addEventListener("input", () => commit(newInput.value, "new"));
  });
}
