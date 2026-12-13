import { describe, expect, test } from "bun:test";
import { createEmptyData, makeCard, parseLines } from "../domain.js";
import { analyzeBackupImport } from "../data/backupMerge.js";
import { renderBackupExportPanel, renderBackupImportPanel } from "./backupPanels.js";

describe("backup transfer panels", () => {
  test("renders full and selected encrypted backup choices", () => {
    const data = createEmptyData();
    const card = makeCard({ title: "옮길 카드", tabId: "inbox", description: "", tags: [], items: parseLines("value") });
    data.cards = [card];
    const html = renderBackupExportPanel({ data, backupExportDraft: { scope: "selected", selectedCardIds: [card.id] } });

    expect(html).toContain("암호화 백업 만들기");
    expect(html).toContain("전체 데이터");
    expect(html).toContain('value="selected" checked');
    expect(html).toContain(`value="${card.id}" checked`);
    expect(html).toContain('type="password"');
  });

  test("renders side-by-side conflict choices without exposing secret values", () => {
    const current = createEmptyData();
    const currentCard = makeCard({ title: "계정", tabId: "inbox", description: "", tags: [], items: parseLines("old-secret") });
    currentCard.items[0].secret = true;
    current.cards = [currentCard];
    const imported = createEmptyData();
    const importedCard = makeCard({ title: "계정", tabId: "inbox", description: "", tags: [], items: parseLines("new-secret") });
    importedCard.items[0].secret = true;
    imported.cards = [importedCard];
    const analysis = analyzeBackupImport(current, imported);
    const html = renderBackupImportPanel({
      data: current,
      backupImportDraft: { stage: "compare", fileName: "backup.json", encrypted: true, analysis }
    });

    expect(html).toContain("내용 나란히 비교");
    expect(html).toContain("현재본 유지");
    expect(html).toContain("백업본으로 교체");
    expect(html).toContain("둘 다 보관");
    expect(html).not.toContain("old-secret");
    expect(html).not.toContain("new-secret");
  });

  test("renders the saved file path and next-step actions", () => {
    const data = createEmptyData();
    const html = renderBackupExportPanel({
      data,
      lastCopiedKey: "",
      backupExportDraft: { stage: "saved", savedPath: "D:\\Backups\\linememo.json", cardCount: 3 }
    });

    expect(html).toContain("백업 파일 저장 완료");
    expect(html).toContain("D:\\Backups\\linememo.json");
    expect(html).toContain("파일 위치 열기");
    expect(html).toContain("다른 PC의 LineMemo");
  });

  test("explains when an imported backup contains no applicable changes", () => {
    const current = createEmptyData();
    const card = makeCard({ title: "같은 카드", tabId: "inbox", description: "", tags: [], items: parseLines("same") });
    current.cards = [card];
    const imported = structuredClone(current);
    const analysis = analyzeBackupImport(current, imported);
    const html = renderBackupImportPanel({
      data: current,
      backupImportDraft: { stage: "compare", fileName: "same.json", encrypted: true, analysis }
    });

    expect(html).toContain("가져올 새 데이터가 없습니다.");
    expect(html).toContain("가져올 항목 없음");
    expect(html).toContain("disabled");
  });
});
