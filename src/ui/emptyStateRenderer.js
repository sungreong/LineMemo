import { icon } from "./icons.js";

export function renderEmptyState(state) {
  if (state.data.cards.length > 0) {
    return `
      <section class="empty">
        <h2>조건에 맞는 카드가 없습니다.</h2>
        <p>검색어나 탭 필터를 변경하세요.</p>
        <div class="empty-actions">
          <button type="button" class="primary" data-action="show-recent-saved">${icon("clock")} 최근 저장 보기</button>
          <button type="button" data-action="open-panel" data-panel="quick">빠른 입력</button>
        </div>
      </section>
    `;
  }

  return `
    <section class="empty">
      <h2>저장된 카드가 없습니다</h2>
      <p>빠른 입력에 문구를 붙여넣어 첫 카드를 만드세요.</p>
      <div class="empty-actions">
        <button type="button" class="primary" data-action="open-panel" data-panel="quick">빠른 입력</button>
      </div>
    </section>
  `;
}
