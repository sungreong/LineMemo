import { describe, expect, test } from "bun:test";
import { buildDuplicateValueAnalysis, duplicateAnalysisReportText, findDuplicateValueByKey } from "./duplicateValues.js";

describe("duplicate value analysis", () => {
  test("groups the same value across cards without exposing secret values", () => {
    const data = sampleData();
    const analysis = buildDuplicateValueAnalysis(data, { highlightedCardIds: ["card-a"] });
    const tokenRow = analysis.rows.find((row) => row.masked);
    const emailRow = analysis.rows.find((row) => row.displayValue === "shared@example.com");

    expect(analysis.summary.totalLines).toBe(8);
    expect(analysis.summary.duplicateValueCount).toBe(3);
    expect(analysis.summary.duplicateLineCount).toBe(7);
    expect(analysis.summary.affectedCardCount).toBe(3);
    expect(emailRow.occurrenceCount).toBe(3);
    expect(emailRow.cardCount).toBe(2);
    expect(emailRow.isFilteredMatch).toBe(true);
    expect(tokenRow.displayValue).toBe("********");
    expect(JSON.stringify(tokenRow)).not.toContain("secret-token");
  });

  test("filters by minimum occurrences, query, visibility, and limit", () => {
    const data = sampleData();

    expect(buildDuplicateValueAnalysis(data, { minOccurrences: 3 }).rows.map((row) => row.displayValue)).toEqual(["shared@example.com"]);
    expect(buildDuplicateValueAnalysis(data, { query: "ops" }).rows.map((row) => row.displayValue)).toEqual(["same-command"]);
    expect(buildDuplicateValueAnalysis(data, { query: "prod email" }).rows.map((row) => row.displayValue)).toEqual(["shared@example.com"]);
    expect(buildDuplicateValueAnalysis(data, { visibility: "secret" }).rows).toHaveLength(1);
    expect(buildDuplicateValueAnalysis(data, { visibility: "current", highlightedCardIds: ["card-c"] }).rows.map((row) => row.displayValue)).toEqual(["same-command"]);

    const limited = buildDuplicateValueAnalysis(data, { limit: 1 });
    expect(limited.rows).toHaveLength(1);
    expect(limited.summary.filteredValueCount).toBe(3);
    expect(limited.summary.truncated).toBe(true);
  });

  test("finds raw duplicate values only through the keyed lookup for copy actions", () => {
    const data = sampleData();
    const analysis = buildDuplicateValueAnalysis(data, { visibility: "secret" });
    const group = findDuplicateValueByKey(data, analysis.rows[0].key);
    const report = duplicateAnalysisReportText(analysis);

    expect(group.rawValue).toBe("secret-token");
    expect(report).toContain("********");
    expect(report).not.toContain("secret-token");
  });
});

function sampleData() {
  return {
    tabs: [
      { id: "account", name: "계정" },
      { id: "code", name: "코드" }
    ],
    cards: [
      {
        id: "card-a",
        tabId: "account",
        title: "Google",
        tags: ["login", "prod"],
        updatedAt: "2026-05-01T00:00:00.000Z",
        items: [
          { id: "a1", label: "email", value: "shared@example.com", type: "text", order: 1 },
          { id: "a2", label: "token", value: "secret-token", type: "text", secret: true, order: 2 },
          { id: "a3", label: "skip", value: "---", type: "divider", order: 3 }
        ]
      },
      {
        id: "card-b",
        tabId: "account",
        title: "Github",
        tags: ["login"],
        updatedAt: "2026-05-02T00:00:00.000Z",
        items: [
          { id: "b1", label: "email", value: "shared@example.com", type: "text", order: 1 },
          { id: "b2", label: "email again", value: "shared@example.com", type: "text", order: 2 },
          { id: "b3", label: "token", value: "secret-token", type: "text", secret: true, order: 3 },
          { id: "b4", label: "unique", value: "only-here", type: "text", order: 4 }
        ]
      },
      {
        id: "card-c",
        tabId: "code",
        title: "Deploy",
        tags: ["ops"],
        updatedAt: "2026-05-03T00:00:00.000Z",
        items: [
          { id: "c1", label: "cmd", value: "same-command", type: "command", order: 1 },
          { id: "c2", label: "cmd2", value: "same-command", type: "command", order: 2 }
        ]
      }
    ]
  };
}
