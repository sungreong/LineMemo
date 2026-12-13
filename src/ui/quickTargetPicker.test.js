import { describe, expect, test } from "bun:test";
import { createEmptyData, makeCard, parseLines } from "../domain.js";
import { quickTargetCards, quickTargetSets, renderQuickTargetPicker } from "./quickTargetPicker.js";

function card(title, updatedAt, options = {}) {
  const value = makeCard({
    title,
    tabId: options.tabId || "inbox",
    description: options.description || "",
    tags: options.tags || [],
    items: parseLines(options.value || title)
  });
  value.updatedAt = updatedAt;
  value.favorite = Boolean(options.favorite);
  return value;
}

function pickerState(cards, overrides = {}) {
  const data = createEmptyData();
  data.cards = cards;
  return {
    data,
    drafts: { quick: { targetCardId: "" } },
    quickTargetView: "suggested",
    quickTargetQuery: "",
    ...overrides
  };
}

describe("quick target picker", () => {
  test("orders suggested cards by most recently updated and limits the list", () => {
    const cards = Array.from({ length: 10 }, (_, index) => card(`카드 ${index}`, `2026-10-${String(index + 1).padStart(2, "0")}T00:00:00.000Z`));
    const result = quickTargetCards(pickerState(cards), "suggested");

    expect(result).toHaveLength(8);
    expect(result[0].title).toBe("카드 9");
    expect(result.at(-1).title).toBe("카드 2");
  });

  test("shows only starred cards and searches card, tab, and tags", () => {
    const starred = card("운영 계정", "2026-10-18T00:00:00.000Z", { favorite: true, tabId: "account", tags: ["production"] });
    const plain = card("일반 메모", "2026-10-19T00:00:00.000Z");
    const state = pickerState([plain, starred]);

    expect(quickTargetCards(state, "starred")).toEqual([starred]);
    expect(quickTargetCards(state, "all", "production")).toEqual([starred]);
    expect(quickTargetCards(state, "all", "계정/접속")).toEqual([starred]);
  });

  test("renders tabs, search, new-card choice, and accessible star controls", () => {
    const starred = card("운영 계정", "2026-10-18T00:00:00.000Z", { favorite: true });
    const html = renderQuickTargetPicker(pickerState([starred], { quickTargetView: "starred" }));

    expect(html).toContain("저장 카드 선택");
    expect(html).toContain('data-quick-target-query');
    expect(html).toContain("새 카드로 저장");
    expect(html).toContain('aria-label="별표 해제"');
    expect(html).toContain('aria-pressed="true"');
  });

  test("collects existing sets and orders them by their latest line", () => {
    const target = card("시스템정보", "2026-10-10T00:00:00.000Z");
    target.items = [
      { ...target.items[0], id: "a1", group: "AIRFLOW", updatedAt: "2026-10-18T00:00:00.000Z" },
      { ...target.items[0], id: "a2", group: "AIRFLOW", updatedAt: "2026-10-19T00:00:00.000Z" },
      { ...target.items[0], id: "b1", group: "회계계정", updatedAt: "2026-10-17T00:00:00.000Z" },
      { ...target.items[0], id: "plain", group: "", updatedAt: "2026-10-20T00:00:00.000Z" }
    ];

    const sets = quickTargetSets(target);
    expect(sets.map((group) => group.name)).toEqual(["AIRFLOW", "회계계정"]);
    expect(sets[0].count).toBe(2);
    expect(quickTargetSets(target, "회계")).toHaveLength(1);
  });

  test("renders a second-level set picker with existing, plain, and new destinations", () => {
    const target = card("시스템정보", "2026-10-18T00:00:00.000Z");
    target.items = [
      { ...target.items[0], id: "a1", group: "AIRFLOW" },
      { ...target.items[0], id: "a2", group: "AIRFLOW" },
      { ...target.items[0], id: "plain", group: "" }
    ];
    const state = pickerState([target], {
      quickTargetSetCardId: target.id,
      quickSetQuery: "",
      drafts: { quick: { targetCardId: target.id, group: "AIRFLOW" } }
    });
    const html = renderQuickTargetPicker(state);

    expect(html).toContain("세트 선택");
    expect(html).toContain("AIRFLOW");
    expect(html).toContain("2줄 · 이 세트의 마지막 줄 뒤에 추가");
    expect(html).toContain("세트 없음");
    expect(html).toContain("새 세트 만들기");
    expect(html).toContain('data-action="select-quick-target-set"');
  });
});
