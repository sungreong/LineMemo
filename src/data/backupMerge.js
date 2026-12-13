import { normalizeData, normalizeSearchText, uid } from "../domain.js";

function tabNameKey(value) {
  return normalizeSearchText(value);
}

function cardTitleKey(card) {
  return `${card.tabId}\u001f${normalizeSearchText(card.title)}`;
}

function itemFingerprint(item) {
  return JSON.stringify({
    label: String(item.label || "").trim(),
    value: String(item.value || ""),
    group: String(item.group || "").trim(),
    type: item.type || "text",
    secret: Boolean(item.secret),
    expiresAt: item.expiresAt || ""
  });
}

function cardFingerprint(card) {
  return JSON.stringify({
    tabId: card.tabId,
    title: String(card.title || "").trim(),
    description: String(card.description || ""),
    tags: [...(card.tags || [])].sort(),
    favorite: Boolean(card.favorite),
    items: [...(card.items || [])]
      .sort((a, b) => Number(a.order || 0) - Number(b.order || 0))
      .map(itemFingerprint)
  });
}

function allocateTabId(preferred, usedIds) {
  const base = String(preferred || "import-tab").replace(/[^a-zA-Z0-9가-힣_-]+/g, "-") || "import-tab";
  let id = base;
  let suffix = 2;
  while (usedIds.has(id)) {
    id = `${base}-${suffix}`;
    suffix += 1;
  }
  usedIds.add(id);
  return id;
}

function buildTabPlan(currentTabs, importedTabs) {
  const usedIds = new Set(currentTabs.map((tab) => tab.id));
  const byId = new Map(currentTabs.map((tab) => [tab.id, tab]));
  const byName = new Map(currentTabs.map((tab) => [tabNameKey(tab.name), tab]));
  const tabMap = { all: "all" };
  const tabsToAdd = [];

  for (const tab of importedTabs) {
    if (tab.id === "all") continue;
    const sameId = byId.get(tab.id);
    const sameName = byName.get(tabNameKey(tab.name));
    if (sameId && tabNameKey(sameId.name) === tabNameKey(tab.name)) {
      tabMap[tab.id] = sameId.id;
    } else if (sameName) {
      tabMap[tab.id] = sameName.id;
    } else {
      const id = allocateTabId(tab.id, usedIds);
      tabMap[tab.id] = id;
      tabsToAdd.push({ ...tab, id, order: currentTabs.length + tabsToAdd.length, system: false });
    }
  }
  return { tabMap, tabsToAdd };
}

function overlapScore(current, imported) {
  const currentItems = new Set((current.items || []).map(itemFingerprint));
  return (imported.items || []).reduce((score, item) => score + Number(currentItems.has(itemFingerprint(item))), 0);
}

export function summarizeCardDifference(current, imported) {
  const changedFields = [];
  if (current.title !== imported.title) changedFields.push("제목");
  if (current.tabId !== imported.tabId) changedFields.push("탭");
  if (current.description !== imported.description) changedFields.push("설명");
  if (JSON.stringify([...(current.tags || [])].sort()) !== JSON.stringify([...(imported.tags || [])].sort())) changedFields.push("태그");
  if (Boolean(current.favorite) !== Boolean(imported.favorite)) changedFields.push("별표");

  const currentItems = new Set((current.items || []).map(itemFingerprint));
  const importedItems = new Set((imported.items || []).map(itemFingerprint));
  const addedLines = [...importedItems].filter((key) => !currentItems.has(key)).length;
  const removedLines = [...currentItems].filter((key) => !importedItems.has(key)).length;
  return { changedFields, addedLines, removedLines };
}

export function analyzeBackupImport(currentData, importedData) {
  const current = normalizeData(currentData);
  const imported = normalizeData(importedData);
  const { tabMap, tabsToAdd } = buildTabPlan(current.tabs, imported.tabs);
  const mappedCards = imported.cards.map((card) => ({ ...card, tabId: tabMap[card.tabId] || "inbox" }));
  const currentById = new Map(current.cards.map((card) => [card.id, card]));
  const currentByTitle = new Map();
  for (const card of current.cards) {
    const key = cardTitleKey(card);
    if (!currentByTitle.has(key)) currentByTitle.set(key, []);
    currentByTitle.get(key).push(card);
  }

  const matchedCurrentIds = new Set();
  const newCards = [];
  const duplicateCards = [];
  const conflicts = [];

  for (const importedCard of mappedCards) {
    let currentCard = currentById.get(importedCard.id);
    let matchReason = currentCard ? "같은 카드 ID" : "";
    if (!currentCard) {
      const candidates = (currentByTitle.get(cardTitleKey(importedCard)) || [])
        .filter((card) => !matchedCurrentIds.has(card.id))
        .sort((a, b) => overlapScore(b, importedCard) - overlapScore(a, importedCard));
      currentCard = candidates[0];
      if (currentCard) matchReason = "같은 탭과 카드명";
    }

    if (!currentCard) {
      newCards.push(importedCard);
      continue;
    }
    matchedCurrentIds.add(currentCard.id);
    if (cardFingerprint(currentCard) === cardFingerprint(importedCard)) {
      duplicateCards.push({ currentCard, importedCard, matchReason });
    } else {
      conflicts.push({
        id: `conflict-${conflicts.length + 1}`,
        currentCard,
        importedCard,
        matchReason,
        difference: summarizeCardDifference(currentCard, importedCard)
      });
    }
  }

  return {
    tabsToAdd,
    newCards,
    duplicateCards,
    conflicts,
    importedCardCount: mappedCards.length
  };
}

function uniqueCardId(preferred, usedIds) {
  if (preferred && !usedIds.has(preferred)) {
    usedIds.add(preferred);
    return preferred;
  }
  let id = uid("card");
  while (usedIds.has(id)) id = uid("card");
  usedIds.add(id);
  return id;
}

function uniqueBackupTitle(title, cards, tabId) {
  const base = `${title} (백업)`;
  const names = new Set(cards.filter((card) => card.tabId === tabId).map((card) => normalizeSearchText(card.title)));
  if (!names.has(normalizeSearchText(base))) return base;
  let suffix = 2;
  while (names.has(normalizeSearchText(`${base} ${suffix}`))) suffix += 1;
  return `${base} ${suffix}`;
}

function copyForAddition(card, cards, usedIds, rename = false) {
  const id = uniqueCardId(rename ? "" : card.id, usedIds);
  return {
    ...structuredClone(card),
    id,
    title: rename ? uniqueBackupTitle(card.title, cards, card.tabId) : card.title,
    items: (card.items || []).map((item, index) => ({
      ...item,
      id: rename ? uid("line") : item.id,
      order: index + 1
    }))
  };
}

export function applyBackupImport(currentData, analysis, choices = {}) {
  const current = normalizeData(currentData);
  const tabs = [...current.tabs.map((tab) => ({ ...tab })), ...analysis.tabsToAdd.map((tab) => ({ ...tab }))]
    .map((tab, index) => ({ ...tab, order: index }));
  const cards = current.cards.map((card) => structuredClone(card));
  const usedIds = new Set(cards.map((card) => card.id));

  for (const card of analysis.newCards) cards.push(copyForAddition(card, cards, usedIds));

  for (const conflict of analysis.conflicts) {
    const choice = choices[conflict.id] || "current";
    if (choice === "backup") {
      const index = cards.findIndex((card) => card.id === conflict.currentCard.id);
      if (index >= 0) cards[index] = { ...structuredClone(conflict.importedCard), id: conflict.currentCard.id };
    } else if (choice === "both") {
      cards.push(copyForAddition(conflict.importedCard, cards, usedIds, true));
    }
  }

  return normalizeData({ ...current, tabs, cards });
}
