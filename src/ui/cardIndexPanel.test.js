import { describe, expect, test } from "bun:test";
import { createEmptyData, makeCard, parseLines } from "../domain.js";
import { cardIndexCards, renderCardIndexPanel } from "./cardIndexPanel.js";

function dataWithCards() {
  const data = createEmptyData();
  data.cards = [
    { ...makeCard({ title: "일반 카드", tabId: "inbox", tags: ["업무"], description: "", items: parseLines("이름: 값") }), favorite: false },
    { ...makeCard({ title: "즐겨찾는 카드", tabId: "account", tags: ["계정", "운영"], description: "", items: parseLines("서버: 계정") }), favorite: true }
  ];
  return data;
}

describe("card index panel", () => {
  test("filters by query, tab, and favorite while keeping starred cards first", () => {
    const data = dataWithCards();
    expect(cardIndexCards(data).map((card) => card.title)).toEqual(["즐겨찾는 카드", "일반 카드"]);
    expect(cardIndexCards(data, { query: "업무" }).map((card) => card.title)).toEqual(["일반 카드"]);
    expect(cardIndexCards(data, { tabId: "account", favoriteOnly: true }).map((card) => card.title)).toEqual(["즐겨찾는 카드"]);
  });

  test("renders a filterable card table with direct card and star actions", () => {
    const data = dataWithCards();
    const html = renderCardIndexPanel({ data, cardIndexFilters: { query: "", tabId: "all", favoriteOnly: false }, cardIndexSelection: new Set([data.cards[0].id]) });
    expect(html).toContain("카드 찾기");
    expect(html).toContain("data-card-index-query");
    expect(html).toContain("data-card-index-tab");
    expect(html).toContain("data-card-index-favorite");
    expect(html).toContain('data-action="open-card-index-card"');
    expect(html).toContain('data-action="favorite"');
    expect(html).toContain("data-card-index-select-visible");
    expect(html).toContain("data-card-index-select");
    expect(html).toContain("1개 선택");
    expect(html).toContain('data-action="apply-card-index-selection"');
  });
});
