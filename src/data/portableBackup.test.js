import { describe, expect, test } from "bun:test";
import { createEmptyData, makeCard, parseLines } from "../domain.js";
import { createPortableBackup, decryptPortableBackup, parseBackupJson } from "./portableBackup.js";

describe("portable encrypted backup", () => {
  test("encrypts selected cards without exposing their values", async () => {
    const data = createEmptyData();
    const first = makeCard({ title: "첫 카드", tabId: "inbox", description: "", tags: [], items: parseLines("very-secret-value") });
    const second = makeCard({ title: "둘째 카드", tabId: "api", description: "", tags: [], items: parseLines("other-value") });
    data.cards = [first, second];

    const envelope = await createPortableBackup(data, "test-password", { cardIds: [first.id] });
    const serialized = JSON.stringify(envelope);
    expect(serialized).not.toContain("very-secret-value");
    expect(serialized).not.toContain("첫 카드");
    expect(envelope.scope).toEqual({ type: "selected", cardCount: 1 });

    const restored = await decryptPortableBackup(envelope, "test-password");
    expect(restored.data.cards).toHaveLength(1);
    expect(restored.data.cards[0].title).toBe("첫 카드");
    expect(restored.data.cards[0].items[0].value).toBe("very-secret-value");
    expect(restored.meta.hasSettings).toBe(false);
  });

  test("rejects a wrong password", async () => {
    const envelope = await createPortableBackup(createEmptyData(), "right-password");
    await expect(decryptPortableBackup(envelope, "wrong-password")).rejects.toThrow("비밀번호가 다르거나");
  });

  test("keeps empty tabs in a full backup", async () => {
    const data = createEmptyData();
    data.settings.darkMode = true;
    data.settings.lockEnabled = true;
    data.settings.lockPasswordSalt = "device-only";
    data.settings.lockPasswordHash = "local-lock";
    data.settings.cardEditorDraftSnapshot = { cardId: "new", draft: { quickValues: "private" } };
    data.tabs.push({ id: "empty-custom", name: "빈 탭", order: data.tabs.length, system: false });
    const envelope = await createPortableBackup(data, "test-password");
    const restored = await decryptPortableBackup(envelope, "test-password");
    expect(restored.data.tabs.some((tab) => tab.id === "empty-custom" && tab.name === "빈 탭")).toBe(true);
    expect(restored.data.settings.darkMode).toBe(true);
    expect(restored.data.settings.lockPasswordHash).toBe("");
    expect(restored.data.settings.lockEnabled).toBe(false);
    expect(restored.data.settings.cardEditorDraftSnapshot).toBeNull();
    expect(restored.meta.hasSettings).toBe(true);
  });

  test("recognizes legacy plain JSON backups", () => {
    const data = createEmptyData();
    expect(parseBackupJson(JSON.stringify(data))).toEqual({ encrypted: false, data });
  });
});
