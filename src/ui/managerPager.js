import { icon } from "./icons.js";

const MANAGER_PAGE_SIZE = 12;

export function createManagerPager(state, render) {
  function pageCountFor(total) {
    return Math.max(1, Math.ceil(total / MANAGER_PAGE_SIZE));
  }

  function clampManagerPage(kind, total) {
    const pageCount = pageCountFor(total);
    const current = Number(state.managerPages[kind] || 1);
    const page = Math.min(Math.max(1, current), pageCount);
    state.managerPages[kind] = page;
    return {
      page,
      pageCount,
      start: (page - 1) * MANAGER_PAGE_SIZE,
      end: page * MANAGER_PAGE_SIZE
    };
  }

  function moveManagerPage(kind, direction, total) {
    const pageState = clampManagerPage(kind, total);
    state.managerPages[kind] = Math.min(Math.max(1, pageState.page + direction), pageState.pageCount);
    render();
  }

  function renderManagerPager(kind, total) {
    const pageState = clampManagerPage(kind, total);
    if (pageState.pageCount <= 1) return "";
    return `
      <div class="manager-pager">
        <button type="button" data-action="manager-page" data-kind="${kind}" data-total="${total}" data-direction="-1" ${pageState.page <= 1 ? "disabled" : ""} title="이전 페이지" aria-label="이전 페이지">${icon("chevronLeft")}</button>
        <span>${pageState.page} / ${pageState.pageCount}</span>
        <button type="button" data-action="manager-page" data-kind="${kind}" data-total="${total}" data-direction="1" ${pageState.page >= pageState.pageCount ? "disabled" : ""} title="다음 페이지" aria-label="다음 페이지">${icon("chevronRight")}</button>
      </div>
    `;
  }

  return { pageCountFor, clampManagerPage, moveManagerPage, renderManagerPager };
}
