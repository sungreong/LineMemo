import { normalizeSearchText, parseTags, searchTokens, sortedItems } from "../domain.js";

export const DUPLICATE_VALUE_MASK = "********";
export const DUPLICATE_VALUE_LIMIT = 80;
export const DUPLICATE_MIN_OPTIONS = [2, 3, 5, 10];
export const DUPLICATE_VISIBILITY_OPTIONS = ["all", "current", "secret", "plain"];

export function normalizeDuplicateAnalysisSettings(settings = {}) {
  return {
    minOccurrences: normalizeMinOccurrences(settings.minOccurrences),
    query: String(settings.query || ""),
    visibility: normalizeVisibility(settings.visibility),
    selectedKey: String(settings.selectedKey || "")
  };
}

export function duplicateValueKey(value) {
  const text = String(value ?? "").trim();
  let hash = 2166136261;
  for (let index = 0; index < text.length; index += 1) {
    hash ^= text.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return `dup-${text.length}-${(hash >>> 0).toString(36)}`;
}

export function buildDuplicateValueAnalysis(data, options = {}) {
  const settings = normalizeDuplicateAnalysisSettings(options);
  const limit = normalizeLimit(options.limit);
  const highlightedCardIds = new Set(options.highlightedCardIds || []);
  const tabNames = new Map((data?.tabs || []).map((tab) => [tab.id, tab.name]));
  const grouped = collectDuplicateGroups(data, tabNames, highlightedCardIds);
  const duplicateGroups = [...grouped.values()].filter((group) => group.occurrences.length >= 2);
  const rowsBeforeFilter = duplicateGroups
    .filter((group) => group.occurrences.length >= settings.minOccurrences)
    .map((group) => buildDuplicateRow(group))
    .sort(compareDuplicateRows);
  const filteredRows = rowsBeforeFilter.filter((row) => rowMatchesSettings(row, settings));
  const rows = filteredRows.slice(0, limit);

  return {
    summary: summarizeDuplicateGroups(grouped, duplicateGroups, filteredRows, rows, settings.minOccurrences, limit),
    rows,
    selected: rows.find((row) => row.key === settings.selectedKey) || rows[0] || null,
    settings
  };
}

export function findDuplicateValueByKey(data, key) {
  if (!key) return null;
  const tabNames = new Map((data?.tabs || []).map((tab) => [tab.id, tab.name]));
  for (const group of collectDuplicateGroups(data, tabNames, new Set()).values()) {
    if (group.key === key && group.occurrences.length >= 2) return group;
  }
  return null;
}

export function duplicateAnalysisReportText(analysis) {
  const rows = analysis?.rows || [];
  const summary = analysis?.summary || {};
  const lines = [
    "중복값 분석",
    `전체 줄: ${summary.totalLines || 0}`,
    `중복값: ${summary.duplicateValueCount || 0}`,
    `중복 줄: ${summary.duplicateLineCount || 0}`,
    `영향 카드: ${summary.affectedCardCount || 0}`,
    "",
    "값\t사용\t카드\t탭\t태그\t최근 업데이트"
  ];
  for (const row of rows) {
    lines.push([
      row.displayValue,
      row.occurrenceCount,
      row.cardCount,
      row.tabNames.join(", "),
      row.tags.join(", "),
      row.latestUpdatedAt || ""
    ].join("\t"));
  }
  return lines.join("\n");
}

function collectDuplicateGroups(data, tabNames, highlightedCardIds) {
  const groups = new Map();
  for (const card of data?.cards || []) {
    const cardTags = parseTags(card.tags);
    const tabName = tabNames.get(card.tabId) || "Inbox";
    for (const item of sortedItems(card.items).filter((entry) => entry.type !== "divider")) {
      const value = String(item.value ?? "").trim();
      if (!value) continue;
      const key = duplicateValueKey(value);
      if (!groups.has(key)) {
        groups.set(key, { key, rawValue: value, occurrences: [], secretCount: 0 });
      }
      const group = groups.get(key);
      const secret = Boolean(item.secret);
      if (secret) group.secretCount += 1;
      group.occurrences.push({
        cardId: card.id,
        lineId: item.id,
        cardTitle: card.title,
        tabId: card.tabId,
        tabName,
        tags: cardTags,
        label: item.label || item.type || "값",
        group: item.group || "",
        type: item.type || "text",
        secret,
        isFilteredMatch: highlightedCardIds.has(card.id),
        updatedAt: item.updatedAt || card.updatedAt || card.createdAt || ""
      });
    }
  }
  return groups;
}

function buildDuplicateRow(group) {
  const cards = unique(group.occurrences.map((entry) => entry.cardId));
  const tabNames = unique(group.occurrences.map((entry) => entry.tabName)).sort((a, b) => a.localeCompare(b, "ko"));
  const tags = unique(group.occurrences.flatMap((entry) => entry.tags)).sort((a, b) => a.localeCompare(b, "ko"));
  const labels = unique(group.occurrences.map((entry) => entry.label).filter(Boolean)).slice(0, 8);
  const masked = group.secretCount > 0;
  const latestUpdatedAt = latestTimestamp(group.occurrences.map((entry) => entry.updatedAt));
  const displayValue = masked ? DUPLICATE_VALUE_MASK : group.rawValue;
  const searchText = [
    masked ? "민감값 secret" : group.rawValue,
    ...group.occurrences.map((entry) => `${entry.cardTitle} ${entry.tabName} ${entry.label} ${entry.group} ${entry.tags.join(" ")}`)
  ].join("\n");

  return {
    key: group.key,
    displayValue,
    masked,
    occurrenceCount: group.occurrences.length,
    cardCount: cards.length,
    tabNames,
    tags,
    labels,
    latestUpdatedAt,
    isFilteredMatch: group.occurrences.some((entry) => entry.isFilteredMatch),
    occurrences: group.occurrences.map((entry) => ({ ...entry })),
    searchText: normalizeSearchText(searchText)
  };
}

function summarizeDuplicateGroups(allGroups, duplicateGroups, filteredRows, rows, minOccurrences, limit) {
  const affectedCards = new Set();
  let totalLines = 0;
  let duplicateLineCount = 0;
  for (const group of allGroups.values()) totalLines += group.occurrences.length;
  for (const group of duplicateGroups) {
    duplicateLineCount += group.occurrences.length;
    group.occurrences.forEach((entry) => affectedCards.add(entry.cardId));
  }
  return {
    totalLines,
    duplicateValueCount: duplicateGroups.length,
    duplicateLineCount,
    affectedCardCount: affectedCards.size,
    filteredValueCount: filteredRows.length,
    visibleValueCount: rows.length,
    minOccurrences,
    limit,
    truncated: filteredRows.length > rows.length
  };
}

function rowMatchesSettings(row, settings) {
  if (settings.visibility === "current" && !row.isFilteredMatch) return false;
  if (settings.visibility === "secret" && !row.masked) return false;
  if (settings.visibility === "plain" && row.masked) return false;
  const query = normalizeSearchText(settings.query);
  if (!query) return true;
  if (row.searchText.includes(query)) return true;
  const tokens = searchTokens(query);
  return tokens.length > 0 && tokens.every((token) => row.searchText.includes(token));
}

function compareDuplicateRows(a, b) {
  return b.occurrenceCount - a.occurrenceCount
    || b.cardCount - a.cardCount
    || (Date.parse(b.latestUpdatedAt || "") || 0) - (Date.parse(a.latestUpdatedAt || "") || 0)
    || a.displayValue.localeCompare(b.displayValue, "ko");
}

function latestTimestamp(values) {
  return values
    .filter(Boolean)
    .sort((a, b) => (Date.parse(b) || 0) - (Date.parse(a) || 0))[0] || "";
}

function normalizeMinOccurrences(value) {
  const number = Number(value);
  return DUPLICATE_MIN_OPTIONS.includes(number) ? number : 2;
}

function normalizeVisibility(value) {
  return DUPLICATE_VISIBILITY_OPTIONS.includes(value) ? value : "all";
}

function normalizeLimit(value) {
  const number = Number(value);
  return Number.isFinite(number) && number > 0 ? Math.floor(number) : DUPLICATE_VALUE_LIMIT;
}

function unique(values) {
  return [...new Set(values.filter(Boolean))];
}
