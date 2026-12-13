import { describe, expect, test } from "bun:test";
import { buildDuplicateValueAnalysis } from "../analysis/duplicateValues.js";
import { renderDuplicateLocationModal } from "./duplicateLocationModal.js";

describe("renderDuplicateLocationModal", () => {
  test("masks a plain occurrence when its duplicate group contains a secret value", () => {
    const data = makeData();
    const analysis = buildDuplicateValueAnalysis(data, { visibility: "secret" });
    const state = {
      data,
      revealed: new Set(),
      duplicateLocationPreview: {
        cardId: "card-a",
        lineId: "a1",
        duplicateKey: analysis.rows[0].key,
        sensitive: true
      }
    };

    const html = renderDuplicateLocationModal(state, (card) => card.tabId === "account" ? "계정" : "Inbox");

    expect(html).toContain("민감값");
    expect(html).toContain("********");
    expect(html).toContain('data-sensitive="true"');
    expect(html).toContain("표시");
    expect(html).not.toContain("mixed-secret");
  });
});

function makeData() {
  return {
    tabs: [{ id: "account", name: "계정" }],
    cards: [
      {
        id: "card-a",
        tabId: "account",
        title: "A",
        tags: ["prod"],
        items: [{ id: "a1", label: "token", value: "mixed-secret", type: "text", secret: false, order: 1 }]
      },
      {
        id: "card-b",
        tabId: "account",
        title: "B",
        tags: ["prod"],
        items: [{ id: "b1", label: "token", value: "mixed-secret", type: "text", secret: true, order: 1 }]
      }
    ]
  };
}
