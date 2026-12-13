import { describe, expect, test } from "bun:test";
import { buildDuplicateValueAnalysis } from "../analysis/duplicateValues.js";
import { createUiActionHandler } from "./uiActions.js";

describe("duplicate analysis actions", () => {
  test("copies duplicate values and masked reports without exposing secret text in report", async () => {
    const state = makeState();
    const analysis = buildDuplicateValueAnalysis(state.data, { visibility: "secret" });
    const calls = [];
    const handler = createHandler(state, { copyText: async (text, feedback) => calls.push({ text, feedback }) });

    await handler(fakeElement("copy-duplicate-value", { key: analysis.rows[0].key }), fakeEvent());
    await handler(fakeElement("copy-duplicate-report"), fakeEvent());

    expect(calls[0].text).toBe("secret-token");
    expect(calls[0].feedback.secret).toBe(true);
    expect(calls[1].text).toContain("********");
    expect(calls[1].text).not.toContain("secret-token");
    expect(calls[1].feedback.type).toBe("duplicate-report");
  });

  test("selects duplicate rows and opens a usage preview before focusing the card", async () => {
    const state = makeState();
    const analysis = buildDuplicateValueAnalysis(state.data);
    const focused = [];
    const previews = [];
    const handler = createHandler(state, {
      previewDuplicateLocation: (cardId, lineId, options) => previews.push({ cardId, lineId, options }),
      focusCard: (cardId, lineId) => focused.push({ cardId, lineId })
    });

    await handler(fakeElement("select-duplicate-value", { key: analysis.rows[0].key }), fakeEvent());
    await handler(fakeElement("open-duplicate-card", { card: "card-b", line: "b1", key: analysis.rows[0].key, sensitive: "true" }), fakeEvent());
    await handler(fakeElement("focus-duplicate-location", { card: "card-b", line: "b1" }), fakeEvent());

    expect(state.duplicateAnalysis.selectedKey).toBe(analysis.rows[0].key);
    expect(previews).toEqual([{ cardId: "card-b", lineId: "b1", options: { duplicateKey: analysis.rows[0].key, sensitive: true } }]);
    expect(focused).toEqual([{ cardId: "card-b", lineId: "b1" }]);
  });
});

function createHandler(state, overrides = {}) {
  return createUiActionHandler({
    state,
    render: () => {},
    openPanel: () => {},
    tagStats: () => [],
    moveManagerPage: () => {},
    setActiveTab: () => {},
    selectManagerTab: () => {},
    selectManagerTag: () => {},
    moveTab: () => {},
    renameTab: () => {},
    deleteTab: () => {},
    renameTag: () => {},
    deleteTag: () => {},
    toggleTagQuery: () => {},
    updateSetting: () => {},
    closeEditor: () => {},
    pasteToEditor: () => {},
    addEditorLine: () => {},
    moveEditorLine: () => {},
    deleteEditorLine: () => {},
    startEditCard: () => {},
    deleteCard: () => {},
    toggleFavorite: () => {},
    toggleReveal: () => {},
    saveLineEdit: () => {},
    cancelLineEdit: () => {},
    deleteCardLine: () => {},
    startLineEdit: () => {},
    startNewCard: () => {},
    createTab: () => {},
    focusDuplicate: () => {},
    commitDuplicatePending: () => {},
    selectedItemsForCard: () => [],
    copySelectedInView: () => {},
    clearSelection: () => {},
    copyText: async () => {},
    setViewMode: () => {},
    focusTableAdd: () => {},
    handleExport: () => {},
    lockApp: () => {},
    ...overrides
  });
}

function fakeElement(action, dataset = {}) {
  return { disabled: false, dataset: { action, ...dataset } };
}

function fakeEvent() {
  return { preventDefault: () => {}, target: null };
}

function makeState() {
  return {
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
    },
    activeTabId: "all",
    activeTabIds: [],
    query: "",
    duplicateAnalysis: { minOccurrences: 2, query: "", visibility: "all", selectedKey: "" }
  };
}
