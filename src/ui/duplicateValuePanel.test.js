import { describe, expect, test } from "bun:test";
import { renderDuplicateValuePanel } from "./duplicateValuePanel.js";

describe("renderDuplicateValuePanel", () => {
  test("renders duplicate controls and masks secret values", () => {
    const html = renderDuplicateValuePanel(makeState(), { highlightedCardIds: ["card-a"] });

    expect(html).toContain("중복값 분석");
    expect(html).toContain("data-duplicate-analysis-query");
    expect(html).toContain("data-duplicate-analysis-min");
    expect(html).toContain("data-duplicate-analysis-visibility");
    expect(html).toContain('data-action="copy-duplicate-report"');
    expect(html).toContain("현재 목록에 있음");
    expect(html).toContain('data-action="open-duplicate-card"');
    expect(html).toContain('data-action="focus-duplicate-location"');
    expect(html).toContain('data-line="a2"');
    expect(html).toContain('data-sensitive="true"');
    expect(html).toContain("목록 이동");
    expect(html).toContain("********");
    expect(html).not.toContain("secret-token");
  });
});

function makeState() {
  return {
    duplicateAnalysis: { minOccurrences: 2, query: "", visibility: "all", selectedKey: "" },
    data: {
      tabs: [{ id: "account", name: "계정" }],
      cards: [
        {
          id: "card-a",
          tabId: "account",
          title: "A",
          tags: ["prod"],
          items: [
            { id: "a1", label: "id", value: "same", type: "text", order: 1 },
            { id: "a2", label: "token", value: "secret-token", type: "text", secret: true, order: 2 }
          ]
        },
        {
          id: "card-b",
          tabId: "account",
          title: "B",
          tags: ["prod"],
          items: [
            { id: "b1", label: "id", value: "same", type: "text", order: 1 },
            { id: "b2", label: "token", value: "secret-token", type: "text", secret: true, order: 2 }
          ]
        }
      ]
    }
  };
}
