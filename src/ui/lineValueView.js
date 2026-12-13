import { escapeAttr, escapeHtml } from "./utils.js";
import { webLink } from "../security/webLinks.js";
import { icon } from "./icons.js";

const TYPE_LABELS = {
  text: "텍스트",
  url: "링크",
  command: "명령",
  code: "코드",
  image: "이미지",
  note: "메모"
};

export function lineTypeLabel(type) {
  return TYPE_LABELS[type] || type || "text";
}

export function isImageValue(value) {
  const text = String(value || "").trim();
  return /^data:image\/[a-z0-9.+-]+;base64,/i.test(text)
    || /^https?:\/\/\S+\.(png|jpe?g|gif|webp|svg|avif)(?:[?#]\S*)?$/i.test(text);
}

function safeImageSrc(value) {
  const text = String(value || "").trim();
  return /^data:image\/(png|jpe?g|gif|webp|avif);base64,[a-z0-9+/]+=*$/i.test(text) ? text : "";
}

function compactLine(value) {
  const text = String(value || "").replace(/\r\n?/g, "\n").trim();
  const first = text.split("\n").find((line) => line.trim()) || text;
  return first.replace(/\s+/g, " ").trim();
}

function isLongValue(value) {
  const text = String(value || "");
  return text.length > 120 || text.split(/\r?\n/).length > 1;
}

function typePill(type) {
  if (!type || type === "text") return "";
  return `<span class="line-type-pill">${escapeHtml(lineTypeLabel(type))}</span>`;
}

export function renderLineValueHtml(item, options = {}) {
  const { revealed = true, expandable = false } = options;
  const type = item.type || "text";
  const value = String(item.value || "");
  if (!revealed) return `<span class="line-type-pill secret-type">${icon("lock")}<span>민감</span></span><span class="masked-value">********</span>`;

  const link = type === "url" || type === "image" ? webLink(value) : "";
  if (type === "image" && !link) {
    const src = safeImageSrc(value);
    return `
      <span class="image-value-view">
        ${typePill(type)}
        ${src ? `<img src="${escapeAttr(src)}" alt="메모에 포함된 이미지" loading="lazy" />` : ""}
        ${src ? "" : `<code>${escapeHtml(compactLine(value) || "이미지 URL")}</code>`}
      </span>
    `;
  }

  if (link) {
    return `${typePill(type)}<a class="value-link" href="${escapeAttr(link)}" target="_blank" rel="noopener noreferrer" title="브라우저에서 열기">${escapeHtml(compactLine(value))}</a>`;
  }

  const body = `${typePill(type)}<code>${escapeHtml(compactLine(value))}</code>`;
  if (!expandable || !isLongValue(value)) return body;

  const lineCount = value.split(/\r?\n/).length;
  return `
    <details class="line-value-details">
      <summary>${body}<span class="line-more">${lineCount}줄</span></summary>
      <pre>${escapeHtml(value)}</pre>
    </details>
  `;
}
