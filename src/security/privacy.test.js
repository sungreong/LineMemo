import { expect, test } from "bun:test";
import { normalizeData, searchCards } from "../domain.js";
import { renderLineContextMenu } from "../ui/lineContextMenu.js";
import { renderLineValueHtml } from "../ui/lineValueView.js";
import { portableSettings } from "../data/portableSettings.js";
import { createLockActions } from "../actions/lockActions.js";
import { createPasswordRecord, verifyPassword } from "./appLock.js";

test("masked values stay out of tooltips, menu links and every search mode", () => {
  const value = "https://example.org/private-value";
  const item = { id: "row", type: "url", label: "service", value, secret: true };
  const data = normalizeData({ cards: [{ id: "card", items: [item] }] });
  const html = renderLineContextMenu({
    data, selected: new Set(), revealed: new Set(), lineContextMenu: { cardId: "card", lineId: "row" }
  });
  expect(html).not.toContain(value);
  expect(html).not.toContain("open-url");
  expect(searchCards(data, "all", "private-value")).toHaveLength(0);
  expect(searchCards(data, "all", "value:private")).toHaveLength(0);
  expect(searchCards(data, "all", "label:service")).toHaveLength(1);
  data.cards[0].items[0].secret = false;
  expect(searchCards(data, "all", "private-value")).toHaveLength(1);
});

test("only web links are navigable and remote images are opt-in", () => {
  for (const value of ["file:///notes", "mailto:test@example.org", "data:text/plain,sample", "https://a:b@example.org"]) {
    expect(renderLineValueHtml({ type: "url", value })).not.toContain("href=");
  }
  const image = renderLineValueHtml({ type: "image", value: "https://example.org/icon.png" });
  expect(image).toContain('href="https://example.org/icon.png"');
  expect(image).not.toContain("<img");
  expect(renderLineValueHtml({ type: "image", value: "data:image/png;base64,YQ==" })).toContain("<img");
});

test("portable settings cannot apply device-specific controls", () => {
  expect(portableSettings({
    darkMode: true, lockEnabled: false, lockPasswordHash: "hash",
    autoClearClipboard: false, launchOnStartup: true,
    cardEditorDraftSnapshot: { draft: { quickValues: "private" } }
  })).toEqual({ darkMode: true });
});

test("an existing lock always requires the current password and supports legacy records", async () => {
  const record = await createPasswordRecord("old-password", { iterations: 100 });
  const state = { data: { settings: record }, lock: { locked: false } };
  const actions = createLockActions({ state, notify() {}, render() {} });
  expect(await actions.setPassword("pass-new", "pass-new")).toBe(false);
  expect(await actions.changePassword("", "pass-new", "pass-new")).toBe(false);
  expect(await verifyPassword("old-password", record)).toBe(true);
  expect(await verifyPassword("old-password", { ...record, lockPasswordIterations: 3000000 })).toBe(false);
});

test("an interrupted unlock keeps the lock screen and allows a retry", async () => {
  const state = {
    data: { settings: { lockEnabled: true, lockPasswordHash: "!", lockPasswordSalt: "!" } },
    lock: { locked: true }
  };
  const actions = createLockActions({ state, render() {} });
  expect(await actions.unlockApp("any")).toBe(false);
  expect(state.lock.locked).toBe(true);
  expect(state.lock.verifying).toBe(false);
  expect(state.lock.unlockError).toBeTruthy();
});
