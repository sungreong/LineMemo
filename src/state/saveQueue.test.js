import { expect, test } from "bun:test";
import { createSaveQueue } from "./saveQueue.js";
import { cardStats } from "./cardStats.js";

test("serializes saves and coalesces edits made during a write", async () => {
  const writes = [];
  let release;
  let current = "one";
  const queue = createSaveQueue({
    async write() {
      writes.push(current);
      if (writes.length === 1) await new Promise((resolve) => { release = resolve; });
    }
  });
  const first = queue.scheduleSave({ immediate: true });
  current = "two";
  queue.scheduleSave();
  current = "three";
  const last = queue.scheduleSave({ immediate: true });
  expect(writes).toEqual(["one"]);
  release();
  expect(await first).toBe(true);
  expect(await last).toBe(true);
  expect(writes).toEqual(["one", "three"]);
});

test("a failed write is retained for retry without a new edit", async () => {
  let calls = 0;
  let errors = 0;
  const queue = createSaveQueue({
    async write() { if (++calls === 1) throw new Error("disk full"); },
    onError() { errors++; }
  });
  expect(await queue.scheduleSave({ immediate: true })).toBe(false);
  expect(await queue.flush()).toBe(true);
  expect(await queue.flush()).toBe(true);
  expect(calls).toBe(2);
  expect(errors).toBe(1);
});

test("card totals count unique tags per card and exclude dividers", () => {
  const { tabs, tags } = cardStats([
    { tabId: "inbox", tags: ["home", "home"], items: [{type:"text"}, {type:"divider"}] },
    { tabId: "work", tags: ["home"], items: [] }
  ]);
  expect(tabs.get("all")).toEqual({ cards: 2, lines: 1 });
  expect(tabs.get("work")).toEqual({ cards: 1, lines: 0 });
  expect(tags.get("home")).toEqual({ cards: 2, lines: 1 });
});
