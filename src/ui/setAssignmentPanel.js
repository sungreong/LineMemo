import { icon } from "./icons.js";
import { renderSetAssignmentControl } from "./setAssignmentControl.js";

export function renderSetAssignmentPanel(state) {
  const draft = state.setAssignmentDraft;
  if (!draft) return "";
  const scope = draft.cardCount === 1 ? "같은 카드 안에서 이동합니다." : `${draft.cardCount}개 카드에 같은 세트 이름을 적용합니다.`;
  return `
    <aside class="panel set-assignment-panel">
      <header class="panel-head">
        <div><h2>세트 지정</h2><p class="panel-note">선택한 ${draft.count}줄 · ${scope}</p></div>
        <button type="button" data-action="cancel-set-assignment">닫기</button>
      </header>
      <section class="set-assignment-intro">
        <span class="set-assignment-icon">${icon("layers")}</span>
        <div><strong>줄을 어디에 둘까요?</strong><small>세트를 바꾸면 값은 그대로 유지되고 위치만 정리됩니다.</small></div>
      </section>
      ${draft.mixed ? `<p class="set-assignment-notice">서로 다른 세트의 줄이 선택되어 있습니다. 아래 선택으로 모두 통일됩니다.</p>` : ""}
      ${renderSetAssignmentControl({ currentGroup: draft.group, groups: draft.groups, kind: "bulk", newMode: draft.mode === "new" })}
      <div class="set-assignment-actions sticky-actions">
        <button type="button" data-action="cancel-set-assignment">취소</button>
        <button type="button" class="primary" data-action="confirm-set-assignment">${icon("check")} 적용</button>
      </div>
    </aside>
  `;
}
