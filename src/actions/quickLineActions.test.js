import { describe, expect, test } from "bun:test";
import { createEmptyData, makeCard, parseLines } from "../domain.js";
import { clearQuickLineDraft, clearTableAddDraft, createEmptyDrafts } from "../state/drafts.js";
import { createQuickLineActions } from "./quickLineActions.js";

function makeForm(cardId, fields = {}, table = false) {
  return {
    dataset: table ? {} : { card: cardId },
    elements: {
      cardId: { value: cardId },
      lineLabel: { value: fields.lineLabel || "" },
      lineValue: { value: fields.lineValue || "" },
      lineGroup: { value: fields.lineGroup || "" },
      lineExpiresAt: { value: fields.lineExpiresAt || "" },
      lineSecret: { checked: Boolean(fields.lineSecret) }
    },
    hasAttribute: (name) => table && name === "data-table-quick-add"
  };
}

describe("quick line actions", () => {
  test("stores manually added secret lines as hidden by default", () => {
    const data = createEmptyData();
    const card = makeCard({ title: "계정", tabId: "account", description: "", tags: [], items: parseLines("email user@example.com") });
    data.cards = [card];
    const state = {
      data,
      drafts: createEmptyDrafts(),
      expandedCards: new Set(),
      collapsedCards: new Set()
    };
    const actions = createQuickLineActions({
      state,
      resolveDuplicatesBeforeAdd: () => false,
      scheduleSave: () => {},
      notify: () => {},
      clearTableAddDraft,
      clearQuickLineDraft
    });

    actions.quickAddLineFromForm(makeForm(card.id, { lineLabel: "토큰", lineValue: "hidden-token", lineSecret: true }));

    expect(card.items.at(-1)).toMatchObject({
      label: "토큰",
      value: "hidden-token",
      secret: true
    });
  });

  test("adds a line directly to the selected copy set", () => {
    const data = createEmptyData();
    const card = makeCard({ title: "서버", tabId: "ssh", description: "", tags: [], items: parseLines("host example.com") });
    data.cards = [card];
    const state = { data, drafts: createEmptyDrafts(), expandedCards: new Set(), collapsedCards: new Set() };
    const actions = createQuickLineActions({
      state,
      resolveDuplicatesBeforeAdd: () => false,
      scheduleSave: () => {},
      notify: () => {},
      clearTableAddDraft,
      clearQuickLineDraft
    });

    actions.quickAddLineFromForm(makeForm(card.id, { lineLabel: "비밀번호", lineValue: "secret", lineGroup: "운영 서버" }));

    expect(card.items.at(-1)).toMatchObject({ label: "비밀번호", value: "secret", group: "운영 서버" });
  });
});
