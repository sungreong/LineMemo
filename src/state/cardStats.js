import { parseTags } from "../domain.js";

export function cardStats(cards) {
  const tabs = new Map();
  const tags = new Map();
  function add(map, key, lines) {
    const count = map.get(key) || { cards: 0, lines: 0 };
    count.cards++;
    count.lines += lines;
    map.set(key, count);
  }
  for (const card of cards) {
    const lines = card.items.reduce((n, item) => n + Number(item.type !== "divider"), 0);
    add(tabs, "all", lines);
    if (card.tabId !== "all") add(tabs, card.tabId, lines);
    for (const tag of parseTags(card.tags)) add(tags, tag, lines);
  }
  return { tabs, tags };
}
