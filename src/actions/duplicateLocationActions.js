import { setCollapseKey } from "../ui/copySetRenderers.js";
import { syncActiveTabs } from "../state/tabs.js";

export function createDuplicateLocationActions({ state, render, notify }) {
  function previewDuplicateLocation(cardId, lineId, options = {}) {
    if (!state.data.cards.some((card) => card.id === cardId && card.items.some((line) => line.id === lineId))) return;
    state.duplicateLocationPreview = {
      cardId,
      lineId,
      duplicateKey: String(options.duplicateKey || ""),
      sensitive: Boolean(options.sensitive)
    };
    render();
  }

  function closeDuplicateLocation() {
    state.duplicateLocationPreview = null;
    render();
  }

  function focusCard(cardId, lineId = "") {
    const card = state.data.cards.find((entry) => entry.id === cardId);
    if (!card) return;
    const item = lineId ? card.items.find((line) => line.id === lineId) : null;
    syncActiveTabs(state, card.tabId, { single: true });
    state.query = "";
    state.cardFilterIds?.clear();
    state.selected.clear();
    if (lineId) state.selected.add(`${cardId}:${lineId}`);
    if (item?.group) delete state.collapsedSets[setCollapseKey(card.id, item.group)];
    state.expandedCards.add(card.id);
    state.collapsedCards.delete(card.id);
    state.activePanel = null;
    state.duplicateLocationPreview = null;
    notify(lineId ? "사용 위치로 이동 · 해당 줄을 강조했습니다" : `${card.title} 카드를 열었습니다`);
    render();
    scrollToFocusedLine(cardId, lineId);
  }

  return { previewDuplicateLocation, closeDuplicateLocation, focusCard };
}

function scrollToFocusedLine(cardId, lineId = "") {
  if (typeof document === "undefined") return;
  [0, 90, 220].forEach((delay) => setTimeout(() => {
    if (document.querySelector(".line-focus-pulse")) return;
    const cardSelector = `[data-action="toggle-collapse"][data-id="${cssEscape(cardId)}"]`;
    const lineSelector = lineId ? `[data-line-row][data-card="${cssEscape(cardId)}"][data-id="${cssEscape(lineId)}"]` : "";
    const target = lineSelector ? document.querySelector(lineSelector) : null;
    const fallback = document.querySelector(cardSelector)?.closest(".card");
    const element = target || fallback;
    if (!element) return;
    element.scrollIntoView({ block: "center", behavior: "smooth" });
    element.classList.add("line-focus-pulse");
    setTimeout(() => element.classList.remove("line-focus-pulse"), 1400);
  }, delay));
}

function cssEscape(value) {
  const text = String(value || "");
  if (typeof CSS !== "undefined" && typeof CSS.escape === "function") return CSS.escape(text);
  return text.replace(/["\\]/g, "\\$&");
}
