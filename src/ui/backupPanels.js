import { icon } from "./icons.js";
import { escapeAttr, escapeHtml } from "./utils.js";

function tabName(state, tabId) {
  return state.data.tabs.find((tab) => tab.id === tabId)?.name || "Inbox";
}

function formatDate(value) {
  if (!value) return "기록 없음";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? String(value) : date.toLocaleString("ko-KR");
}

function renderCardChoices(state) {
  const preselected = new Set(state.backupExportDraft?.selectedCardIds || []);
  const tabs = state.data.tabs.filter((tab) => tab.id !== "all");
  return tabs.map((tab) => {
    const cards = state.data.cards.filter((card) => card.tabId === tab.id);
    if (!cards.length) return "";
    return `
      <section class="backup-choice-group">
        <h3>${escapeHtml(tab.name)} <span>${cards.length}개</span></h3>
        ${cards.map((card) => `
          <label class="backup-card-choice">
            <input type="checkbox" name="backupCardId" value="${escapeAttr(card.id)}" ${preselected.has(card.id) ? "checked" : ""} />
            <span><strong>${escapeHtml(card.title)}</strong><small>${card.items.length}줄 · ${escapeHtml(formatDate(card.updatedAt))}</small></span>
          </label>
        `).join("")}
      </section>
    `;
  }).join("");
}

export function renderBackupExportPanel(state) {
  if (state.backupExportDraft?.stage === "saved") {
    const savedPath = state.backupExportDraft.savedPath;
    return `
      <section class="panel backup-transfer-panel backup-saved-panel">
        <header class="panel-head">
          <div><h2>백업 파일 저장 완료</h2><p class="panel-note">암호화된 카드 ${state.backupExportDraft.cardCount}개를 파일로 저장했습니다.</p></div>
          <button type="button" data-action="cancel-backup-transfer">닫기</button>
        </header>
        <div class="backup-saved-status">${icon("check")} <strong>이제 이 파일을 다른 PC로 옮기면 됩니다.</strong></div>
        <div class="backup-saved-path">
          <span>저장된 파일</span>
          <code>${escapeHtml(savedPath)}</code>
          <button type="button" class="icon-button" data-action="copy-saved-backup-path" title="경로 복사" aria-label="백업 파일 경로 복사">${state.lastCopiedKey === "backup:saved-path" ? icon("check") : icon("copy")}</button>
        </div>
        <ol class="backup-next-steps">
          <li>아래 버튼으로 파일이 있는 폴더를 엽니다.</li>
          <li>USB, 메일, 드라이브 등 원하는 방법으로 다른 PC에 옮깁니다.</li>
          <li>다른 PC의 LineMemo에서 설정 → 데이터 → 가져오기를 선택합니다.</li>
        </ol>
        <div class="backup-form-actions">
          <button type="button" data-action="cancel-backup-transfer">확인</button>
          <button type="button" class="primary" data-action="open-saved-backup-location">${icon("folder")} 파일 위치 열기</button>
        </div>
      </section>
    `;
  }
  const selectedMode = state.backupExportDraft?.scope === "selected";
  return `
    <section class="panel backup-transfer-panel">
      <header class="panel-head">
        <div><h2>암호화 백업 만들기</h2><p class="panel-note">다른 PC에서도 같은 비밀번호로 열 수 있습니다. 잠금 비밀번호와 편집 초안은 제외됩니다.</p></div>
        <button type="button" data-action="cancel-backup-transfer">닫기</button>
      </header>
      <form id="backup-export-form" class="backup-transfer-form">
        <fieldset class="backup-scope-options">
          <legend>백업 범위</legend>
          <label><input type="radio" name="backupScope" value="all" ${selectedMode ? "" : "checked"} /> 전체 데이터</label>
          <label><input type="radio" name="backupScope" value="selected" ${selectedMode ? "checked" : ""} /> 선택한 카드만</label>
        </fieldset>
        <div class="backup-picker-tools">
          <strong>가져갈 카드</strong>
          <span><button type="button" data-action="backup-select-all">전체 선택</button><button type="button" data-action="backup-select-none">선택 해제</button></span>
        </div>
        <div class="backup-card-picker" data-scroll-preserve="backup-export-cards">
          ${renderCardChoices(state) || `<p class="panel-note">백업할 카드가 없습니다.</p>`}
        </div>
        <div class="backup-password-grid">
          <label>백업 비밀번호 (8자 이상)<input name="backupPassword" type="password" minlength="8" autocomplete="new-password" required /></label>
          <label>비밀번호 확인<input name="backupPasswordConfirm" type="password" minlength="8" autocomplete="new-password" required /></label>
        </div>
        <p class="backup-security-note">${icon("shield")} 전체 데이터는 카드·탭·앱 설정을, 선택 백업은 고른 카드와 필요한 탭만 담습니다. 비밀번호는 저장되지 않으며 잊으면 복구할 수 없습니다.</p>
        <div class="backup-form-actions">
          <button type="button" data-action="cancel-backup-transfer">취소</button>
          <button type="submit" class="primary">${icon("download")} 저장 위치 선택</button>
        </div>
      </form>
    </section>
  `;
}

function linePreview(item) {
  if (item.secret) return `${item.label ? `${item.label}: ` : ""}민감값 · 내용 숨김`;
  const value = String(item.value || "").replace(/\s+/g, " ").trim();
  return `${item.label ? `${item.label}: ` : ""}${value || "(빈 값)"}`;
}

function renderCardSide(card, label, state) {
  return `
    <section class="backup-compare-side">
      <span>${label}</span>
      <strong>${escapeHtml(card.title)}</strong>
      <small>${escapeHtml(tabName(state, card.tabId))} · ${card.items.length}줄 · ${escapeHtml(formatDate(card.updatedAt))}</small>
      ${card.description ? `<p>${escapeHtml(card.description)}</p>` : ""}
      <ol>
        ${card.items.slice(0, 8).map((item) => `<li>${escapeHtml(linePreview(item))}</li>`).join("")}
        ${card.items.length > 8 ? `<li>외 ${card.items.length - 8}줄</li>` : ""}
      </ol>
    </section>
  `;
}

function renderConflict(conflict, state) {
  const difference = conflict.difference;
  const details = [
    difference.changedFields.length ? `${difference.changedFields.join("·")} 다름` : "카드 정보 같음",
    `백업에만 ${difference.addedLines}줄`,
    `현재에만 ${difference.removedLines}줄`
  ].join(" · ");
  return `
    <article class="backup-conflict-card">
      <header><strong>${escapeHtml(conflict.importedCard.title)}</strong><span>${escapeHtml(conflict.matchReason)} · ${escapeHtml(details)}</span></header>
      <details>
        <summary>내용 나란히 비교</summary>
        <div class="backup-compare-grid">
          ${renderCardSide(conflict.currentCard, "현재 데이터", state)}
          ${renderCardSide(conflict.importedCard, "백업 데이터", state)}
        </div>
      </details>
      <fieldset class="backup-conflict-choice">
        <legend>처리 방법</legend>
        <label><input type="radio" name="conflict:${escapeAttr(conflict.id)}" value="current" checked /> 현재본 유지</label>
        <label><input type="radio" name="conflict:${escapeAttr(conflict.id)}" value="backup" /> 백업본으로 교체</label>
        <label><input type="radio" name="conflict:${escapeAttr(conflict.id)}" value="both" /> 둘 다 보관</label>
      </fieldset>
    </article>
  `;
}

function renderImportPassword(draft) {
  return `
    <section class="panel backup-transfer-panel backup-password-panel">
      <header class="panel-head">
        <div><h2>백업 잠금 해제</h2><p class="panel-note">${escapeHtml(draft.fileName || "백업 파일")}</p></div>
        <button type="button" data-action="cancel-backup-transfer">닫기</button>
      </header>
      <form id="backup-password-form" class="backup-transfer-form">
        <label>백업 비밀번호<input name="backupPassword" type="password" minlength="4" autocomplete="current-password" required autofocus /></label>
        ${draft.error ? `<p class="form-error">${escapeHtml(draft.error)}</p>` : ""}
        <p class="backup-security-note">${icon("shield")} 비밀번호는 이 파일을 여는 데만 사용하고 저장하지 않습니다.</p>
        <div class="backup-form-actions">
          <button type="button" data-action="cancel-backup-transfer">취소</button>
          <button type="submit" class="primary">백업 열기</button>
        </div>
      </form>
    </section>
  `;
}

export function renderBackupImportPanel(state) {
  const draft = state.backupImportDraft;
  if (!draft || draft.stage === "password") return renderImportPassword(draft || {});
  const analysis = draft.analysis;
  const noChanges = !analysis.newCards.length && !analysis.conflicts.length;
  return `
    <section class="panel backup-transfer-panel backup-import-panel">
      <header class="panel-head">
        <div><h2>가져오기 비교</h2><p class="panel-note">${escapeHtml(draft.fileName || "가져오기 파일")} · ${draft.encrypted ? "비밀번호 확인됨" : "암호화되지 않은 이전 형식"}</p></div>
        <button type="button" data-action="cancel-backup-transfer">닫기</button>
      </header>
      <form id="backup-compare-form" class="backup-transfer-form">
        <div class="backup-import-summary">
          <div><strong>${analysis.importedCardCount}</strong><span>파일 카드</span></div>
          <div><strong>${analysis.newCards.length}</strong><span>새 카드</span></div>
          <div><strong>${analysis.duplicateCards.length}</strong><span>완전 동일</span></div>
          <div class="${analysis.conflicts.length ? "has-conflict" : ""}"><strong>${analysis.conflicts.length}</strong><span>충돌</span></div>
        </div>
        ${analysis.duplicateCards.length ? `<p class="panel-note">완전히 같은 카드 ${analysis.duplicateCards.length}개는 자동으로 건너뜁니다.</p>` : ""}
        ${draft.importedSettings ? `<label class="backup-import-settings"><input type="checkbox" name="importSettings" /> <span><strong>백업의 화면 및 탭 설정 적용</strong><small>잠금, 클립보드, 알림, 자동 실행 설정은 이 PC의 설정을 유지합니다.</small></span></label>` : ""}
        ${analysis.conflicts.length ? `
          <div class="backup-picker-tools">
            <strong>충돌 항목 선택</strong>
            <span>
              <button type="button" data-action="backup-conflicts-all" data-choice="current">모두 현재본</button>
              <button type="button" data-action="backup-conflicts-all" data-choice="backup">모두 백업본</button>
              <button type="button" data-action="backup-conflicts-all" data-choice="both">모두 둘 다</button>
            </span>
          </div>
          <div class="backup-conflict-list" data-scroll-preserve="backup-import-conflicts">
            ${analysis.conflicts.map((conflict) => renderConflict(conflict, state)).join("")}
          </div>
        ` : `<div class="backup-no-conflict">${noChanges ? "가져올 새 데이터가 없습니다." : "충돌 없이 바로 가져올 수 있습니다."}</div>`}
        <div class="backup-form-actions">
          <button type="button" data-action="cancel-backup-transfer">취소</button>
          <button type="submit" class="primary" ${noChanges ? "disabled" : ""}>${noChanges ? "가져올 항목 없음" : `${icon("upload")} 가져오기 적용`}</button>
        </div>
      </form>
    </section>
  `;
}
