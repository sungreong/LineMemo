import { DEFAULT_SPLIT_PATTERN, splitPasteText } from "../domain.js";
import { escapeHtml } from "./utils.js";

export function buildNewCardCaptureSummary(fields = {}) {
  const splitMode = fields.splitMode === "pattern" ? "pattern" : "line";
  const splitPattern = String(fields.splitPattern || DEFAULT_SPLIT_PATTERN).trim() || DEFAULT_SPLIT_PATTERN;
  const lines = splitPasteText(String(fields.text || ""), { splitMode, splitPattern });
  const title = String(fields.title || "").trim();
  const firstLine = lines[0]?.slice(0, 44) || "";
  return {
    empty: lines.length === 0,
    count: lines.length,
    itemLabel: splitMode === "pattern" ? "항목" : "줄",
    title: title || firstLine,
    automaticTitle: !title && Boolean(firstLine),
    labelDetected: lines.some((line) => /[:：=]|\s{2,}/.test(line))
  };
}

function renderStatusContent(fields) {
  const summary = buildNewCardCaptureSummary(fields);
  if (summary.empty) {
    return `<span>값을 붙여넣으면 저장될 줄 수와 카드 이름을 바로 확인할 수 있습니다.</span>`;
  }
  return `
    <strong>${summary.count}${summary.itemLabel} 저장</strong>
    <span>${summary.automaticTitle ? "자동 이름" : "카드 이름"}: ${escapeHtml(summary.title)}</span>
    ${summary.labelDetected ? "<em>라벨 자동 인식</em>" : ""}
  `;
}

export function renderNewCardCaptureStatus(fields) {
  return `<div class="capture-status ${String(fields.text || "").trim() ? "has-value" : ""}" data-new-card-status aria-live="polite">${renderStatusContent(fields)}</div>`;
}

export function bindNewCardCaptureStatus() {
  const form = document.querySelector("#card-form");
  const status = form?.querySelector("[data-new-card-status]");
  if (!form || !status) return;
  const update = () => {
    const formData = new FormData(form);
    const text = String(formData.get("quickValues") || "");
    status.innerHTML = renderStatusContent({
      text,
      title: formData.get("title"),
      splitMode: formData.get("quickSplitMode"),
      splitPattern: formData.get("quickSplitPattern")
    });
    status.classList.toggle("has-value", Boolean(text.trim()));
  };
  form.addEventListener("input", update);
  form.addEventListener("change", update);
  update();
}
