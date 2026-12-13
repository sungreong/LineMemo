import {
  buildDuplicateValueAnalysis,
  DUPLICATE_MIN_OPTIONS,
  DUPLICATE_VALUE_MASK,
  DUPLICATE_VISIBILITY_OPTIONS,
  normalizeDuplicateAnalysisSettings
} from "../analysis/duplicateValues.js";
import { icon } from "./icons.js";
import { escapeAttr, escapeHtml, formatDateTime } from "./utils.js";

const VISIBILITY_LABELS = {
  all: "모든 중복",
  current: "현재 목록",
  secret: "민감값 포함",
  plain: "일반값만"
};

export function renderDuplicateValuePanel(state, options = {}) {
  const settings = normalizeDuplicateAnalysisSettings(state.duplicateAnalysis);
  const analysis = buildDuplicateValueAnalysis(state.data, {
    ...settings,
    highlightedCardIds: options.highlightedCardIds || []
  });
  const selected = analysis.selected;
  return `
    <aside class="panel duplicate-analysis-panel">
      <header class="panel-head duplicate-analysis-head">
        <div>
          <h2>중복값 분석</h2>
          <p class="panel-note">같은 값의 사용 위치를 찾아 복사하거나 목록으로 이동합니다.</p>
        </div>
        <button type="button" data-action="open-panel" data-panel="duplicates">닫기</button>
      </header>
      ${renderSummary(analysis.summary)}
      ${renderControls(settings, analysis)}
      <div class="duplicate-analysis-shell">
        <section class="duplicate-analysis-table" aria-label="중복값 목록">
          ${renderRows(analysis.rows, selected?.key)}
        </section>
        ${renderDetail(selected)}
      </div>
    </aside>
  `;
}

function renderSummary(summary) {
  return `
    <div class="duplicate-summary" role="status">
      ${summaryItem("검사한 줄", summary.totalLines)}
      ${summaryItem("중복값", summary.duplicateValueCount)}
      ${summaryItem("중복 줄", summary.duplicateLineCount)}
      ${summaryItem("영향 카드", summary.affectedCardCount)}
    </div>
  `;
}

function summaryItem(label, value) {
  return `<span><strong>${Number(value || 0).toLocaleString("ko-KR")}</strong><small>${escapeHtml(label)}</small></span>`;
}

function renderControls(settings, analysis) {
  return `
    <div class="duplicate-controls">
      <label class="duplicate-search">검색
        <input data-duplicate-analysis-query value="${escapeAttr(settings.query)}" placeholder="값, 카드명, 라벨, #태그 검색" autocomplete="off" />
      </label>
      <label>최소 사용
        <select data-duplicate-analysis-min aria-label="최소 사용 횟수">
          ${DUPLICATE_MIN_OPTIONS.map((value) => `<option value="${value}" ${settings.minOccurrences === value ? "selected" : ""}>${value}회 이상</option>`).join("")}
        </select>
      </label>
      <label>필터
        <select data-duplicate-analysis-visibility aria-label="중복값 필터">
          ${DUPLICATE_VISIBILITY_OPTIONS.map((value) => `<option value="${value}" ${settings.visibility === value ? "selected" : ""}>${VISIBILITY_LABELS[value]}</option>`).join("")}
        </select>
      </label>
      <button type="button" data-action="copy-duplicate-report" title="현재 결과를 탭 구분 텍스트로 복사">${icon("copy")} 결과 복사</button>
      <span class="duplicate-legend"><i></i>현재 목록에 있음</span>
      ${analysis.summary.truncated ? `<span class="duplicate-limit">상위 ${analysis.summary.limit}개 표시 중</span>` : ""}
    </div>
  `;
}

function renderRows(rows, selectedKey) {
  if (!rows.length) {
    return `
      <div class="duplicate-empty">
        <h3>조건에 맞는 중복값이 없습니다.</h3>
        <p>검색어를 지우거나 최소 사용 횟수를 낮춰보세요.</p>
      </div>
    `;
  }
  return `
    <div class="duplicate-table-head">
      <span>값</span>
      <span>횟수</span>
      <span>카드/탭</span>
      <span>태그</span>
      <span>바로가기</span>
    </div>
    <div class="duplicate-table-body">
      ${rows.map((row) => renderRow(row, row.key === selectedKey)).join("")}
    </div>
  `;
}

function renderRow(row, selected) {
  return `
    <div class="duplicate-row ${selected ? "selected" : ""} ${row.isFilteredMatch ? "current-match" : ""}">
      <button type="button" class="duplicate-value-button" data-action="select-duplicate-value" data-key="${escapeAttr(row.key)}" title="상세 보기">
        <strong>${renderValueLabel(row)}</strong>
        <small>${escapeHtml(row.labels.slice(0, 3).join(" / ") || "라벨 없음")}</small>
      </button>
      <span><strong>${row.occurrenceCount}</strong><small>줄</small></span>
      <span><strong>${row.cardCount}</strong><small>${escapeHtml(row.tabNames.slice(0, 2).join(", ") || "Inbox")}</small></span>
      <span class="duplicate-tag-list">${row.tags.slice(0, 3).map((tag) => `<em>#${escapeHtml(tag)}</em>`).join("") || "<small>태그 없음</small>"}</span>
      <div class="duplicate-row-actions">
        <button type="button" class="tiny icon-button" data-action="copy-duplicate-value" data-key="${escapeAttr(row.key)}" title="값 복사" aria-label="값 복사">${icon("copy")}</button>
        <button type="button" class="tiny icon-button" data-action="select-duplicate-value" data-key="${escapeAttr(row.key)}" title="사용 위치" aria-label="사용 위치">${icon("eye")}</button>
      </div>
    </div>
  `;
}

function renderDetail(row) {
  if (!row) {
    return `
      <section class="duplicate-detail empty-detail">
        <h3>중복값을 선택하세요</h3>
        <p class="panel-note">표에서 값을 고르면 사용 위치가 여기에 모입니다.</p>
      </section>
    `;
  }
  return `
    <section class="duplicate-detail">
      <span class="manager-detail-kicker">선택한 중복값</span>
      <h3>${renderValueLabel(row)}</h3>
      <p>${row.occurrenceCount}줄 · ${row.cardCount}카드 · ${row.tabNames.map(escapeHtml).join(", ")}</p>
      <div class="manager-state-badges">
        ${row.masked ? "<span>민감값 마스킹</span>" : "<span>일반값</span>"}
        ${row.isFilteredMatch ? "<span>현재 목록에 있음</span>" : ""}
        <span>최근 ${escapeHtml(formatDateTime(row.latestUpdatedAt))}</span>
      </div>
      <div class="duplicate-detail-actions">
        <button type="button" class="primary" data-action="copy-duplicate-value" data-key="${escapeAttr(row.key)}">${icon("copy")} 값 복사</button>
      </div>
      <div class="duplicate-location-list">
        <h4>사용 위치</h4>
        ${row.occurrences.map((entry) => renderOccurrence(entry, row)).join("")}
      </div>
    </section>
  `;
}

function renderOccurrence(entry, row) {
  return `
    <div class="duplicate-location ${entry.isFilteredMatch ? "current-match" : ""}">
      <div>
        <strong>${escapeHtml(entry.cardTitle)}</strong>
        <span>${escapeHtml(entry.tabName)} · ${escapeHtml(entry.label || entry.type || "값")}</span>
        ${entry.tags.length ? `<small>${entry.tags.map((tag) => `#${escapeHtml(tag)}`).join(" ")}</small>` : ""}
      </div>
      <div class="duplicate-location-actions">
        <button type="button" class="tiny" data-action="focus-duplicate-location" data-card="${escapeAttr(entry.cardId)}" data-line="${escapeAttr(entry.lineId)}" title="목록에서 이 줄로 이동" aria-label="목록으로 이동">목록 이동</button>
        <button type="button" class="tiny icon-button" data-action="open-duplicate-card" data-card="${escapeAttr(entry.cardId)}" data-line="${escapeAttr(entry.lineId)}" data-key="${escapeAttr(row.key)}" data-sensitive="${row.masked ? "true" : "false"}" title="이 값이 있는 위치 미리보기" aria-label="위치 미리보기">${icon("eye")}</button>
      </div>
    </div>
  `;
}

function renderValueLabel(row) {
  if (row.masked) return `민감값 <code>${DUPLICATE_VALUE_MASK}</code>`;
  return `<code>${escapeHtml(row.displayValue)}</code>`;
}
