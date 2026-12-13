import { describe, expect, test } from "bun:test";
import { createEmptyData, makeCard, parseLines } from "../domain.js";
import { analyzeBackupImport, applyBackupImport } from "./backupMerge.js";

function card(title, value, options = {}) {
  return makeCard({ title, tabId: options.tabId || "inbox", description: options.description || "", tags: options.tags || [], items: parseLines(value) });
}

describe("backup import comparison", () => {
  test("classifies new, identical, and conflicting cards", () => {
    const current = createEmptyData();
    const same = card("같음", "one");
    const conflict = card("충돌", "current");
    current.cards = [same, conflict];

    const imported = createEmptyData();
    const importedSame = structuredClone(same);
    const importedConflict = card("충돌", "backup");
    const added = card("새 카드", "new");
    imported.cards = [importedSame, importedConflict, added];

    const analysis = analyzeBackupImport(current, imported);
    expect(analysis.duplicateCards).toHaveLength(1);
    expect(analysis.conflicts).toHaveLength(1);
    expect(analysis.newCards).toHaveLength(1);
    expect(analysis.conflicts[0].matchReason).toBe("같은 탭과 카드명");
  });

  test("applies per-conflict choices and preserves current settings", () => {
    const current = createEmptyData();
    current.settings.darkMode = true;
    current.cards = [card("교체", "current"), card("둘 다", "current-two")];
    const imported = createEmptyData();
    imported.cards = [card("교체", "backup"), card("둘 다", "backup-two"), card("신규", "new")];

    const analysis = analyzeBackupImport(current, imported);
    const choices = Object.fromEntries(analysis.conflicts.map((entry) => [entry.id, entry.importedCard.title === "교체" ? "backup" : "both"]));
    const merged = applyBackupImport(current, analysis, choices);

    expect(merged.settings.darkMode).toBe(true);
    expect(merged.cards.find((entry) => entry.title === "교체").items[0].value).toBe("backup");
    expect(merged.cards.some((entry) => entry.title === "둘 다 (백업)")).toBe(true);
    expect(merged.cards.some((entry) => entry.title === "신규")).toBe(true);
  });
});
