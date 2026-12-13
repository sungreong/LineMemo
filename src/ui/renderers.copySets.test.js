import { describe, expect, test } from "bun:test";
import { createEmptyData, DEFAULT_SPLIT_PATTERN, makeCard } from "../domain.js";
import { setCollapseKey } from "./copySetRenderers.js";
import { createRenderers } from "./renderers.js";

describe("copy set renderers", () => {
  test("collapses table copy sets while keeping set actions available", () => {
    const data = createEmptyData();
    data.settings.acknowledgedPlainTextWarning = true;
    const card = makeCard({
      title: "배포",
      tabId: "code",
      description: "",
      tags: [],
      items: [
        { id: "line-a", label: "계정", value: "deploy-user", group: "Deploy", type: "text", secret: false, order: 1 },
        { id: "line-b", label: "토큰", value: "deploy-token", group: "Deploy", type: "text", secret: false, order: 2 },
        { id: "line-c", label: "메모", value: "plain-note", group: "", type: "text", secret: false, order: 3 }
      ]
    });
    data.cards = [card];
    const { app, render, state } = renderWithState(data, {
      activeTabId: "code",
      activeTabIds: ["code"],
      viewMode: "table",
      collapsedSets: { [setCollapseKey(card.id, "Deploy")]: true }
    });

    render();
    expect(app.innerHTML).toContain('<span class="set-kicker">세트</span>');
    expect(app.innerHTML).toContain('<span class="set-name">Deploy</span>');
    expect(app.innerHTML).toContain('<span class="set-count">2줄</span>');
    expect(app.innerHTML).toContain('data-action="toggle-visible-sets"');
    expect(app.innerHTML).toContain("세트 모두 펼치기");
    expect(app.innerHTML).toContain("계정 · 토큰");
    expect(app.innerHTML).toContain('data-action="toggle-set-collapse"');
    expect(app.innerHTML).toContain('aria-expanded="false"');
    expect(app.innerHTML).toContain('data-action="copy-line-group"');
    expect(app.innerHTML).toContain("세트 복사");
    expect(app.innerHTML).toContain('data-action="copy-line-group-tab"');
    expect(app.innerHTML).toContain('data-action="copy-line-group-next"');
    expect(app.innerHTML).not.toContain("deploy-user");
    expect(app.innerHTML).not.toContain("deploy-token");
    expect(app.innerHTML).toContain("plain-note");

    state.query = "deploy-token";
    render();
    expect(app.innerHTML).toContain("검색 결과 표시 중");
    expect(app.innerHTML).toContain('aria-expanded="true"');
    expect(app.innerHTML).toContain("검색 중에는 일치한 세트를 펼쳐 둡니다");
    expect(app.innerHTML).toContain("view-options-menu");
    expect(app.innerHTML).toContain("disabled");
    expect(app.innerHTML).toContain("deploy-token");

    state.query = "";
    render();
    expect(app.innerHTML).not.toContain("deploy-token");
  });

  test("collapses card copy sets as section-like groups", () => {
    const data = createEmptyData();
    data.settings.acknowledgedPlainTextWarning = true;
    const card = makeCard({
      title: "계정",
      tabId: "account",
      description: "",
      tags: [],
      items: [
        { id: "line-a", label: "user", value: "deploy-user", group: "Deploy", type: "text", secret: false, order: 1 },
        { id: "line-b", label: "token", value: "deploy-token", group: "Deploy", type: "text", secret: false, order: 2 }
      ]
    });
    data.cards = [card];
    const { app, render, state } = renderWithState(data, {
      activeTabId: "account",
      activeTabIds: ["account"],
      viewMode: "cards",
      collapsedSets: { [setCollapseKey(card.id, "Deploy")]: true }
    });

    render();
    expect(app.innerHTML).toContain("copy-set-cluster is-collapsed");
    expect(app.innerHTML).toContain('<span class="set-kicker">세트</span>');
    expect(app.innerHTML).toContain('<span class="set-name">Deploy</span>');
    expect(app.innerHTML).toContain('<span class="set-count">2줄</span>');
    expect(app.innerHTML).toContain("user · token");
    expect(app.innerHTML).toContain('data-action="toggle-set-collapse"');
    expect(app.innerHTML).toContain('aria-expanded="false"');
    expect(app.innerHTML).toContain('data-action="copy-line-group"');
    expect(app.innerHTML).toContain('data-group="Deploy"');
    expect(app.innerHTML).toContain("줄 추가");
    expect(app.innerHTML).not.toContain("deploy-user");
    expect(app.innerHTML).not.toContain("deploy-token");

    state.query = "deploy-token";
    render();
    expect(app.innerHTML).toContain("검색 결과 표시 중");
    expect(app.innerHTML).toContain("deploy-token");
  });

  test("sorts table copy sets by the newest line in the set", () => {
    const data = createEmptyData();
    data.settings.acknowledgedPlainTextWarning = true;
    const card = makeCard({
      title: "계정",
      tabId: "account",
      description: "",
      tags: [],
      items: [
        { id: "line-old", label: "legacy-user", value: "old", group: "legacy", type: "text", secret: false, order: 1, createdAt: "2026-01-01T00:00:00.000Z", updatedAt: "2026-01-01T00:00:00.000Z" },
        { id: "line-new", label: "legacy-token", value: "new", group: "legacy", type: "text", secret: false, order: 2, createdAt: "2026-01-01T00:00:00.000Z", updatedAt: "2026-05-01T00:00:00.000Z" },
        { id: "line-solo", label: "solo", value: "middle", group: "", type: "text", secret: false, order: 3, createdAt: "2026-04-01T00:00:00.000Z", updatedAt: "2026-04-01T00:00:00.000Z" }
      ]
    });
    data.cards = [card];
    const { app, render } = renderWithState(data, {
      activeTabId: "account",
      activeTabIds: ["account"],
      viewMode: "table",
      listSortMode: "updatedAt",
      listSortDirection: "desc"
    });

    render();
    expect(app.innerHTML.indexOf("세트 legacy · 2줄")).toBeLessThan(app.innerHTML.indexOf("solo"));
    expect(app.innerHTML.indexOf("legacy-user")).toBeLessThan(app.innerHTML.indexOf("solo"));
    expect(app.innerHTML.indexOf("legacy-token")).toBeLessThan(app.innerHTML.indexOf("solo"));
  });
});

function renderWithState(data, overrides = {}) {
  const app = { innerHTML: "" };
  const state = makeRendererState(data, overrides);
  const { render } = createRenderers({
    app,
    state,
    bindEvents: () => {},
    clampManagerPage: () => ({ page: 1, pageCount: 1, start: 0, end: 5 }),
    renderManagerPager: () => "",
    selectedItemsForCard: () => []
  });
  return { app, render, state };
}

function makeRendererState(data, overrides = {}) {
  return {
    data,
    activeTabId: "all",
    activeTabIds: [],
    lastRealTabId: "inbox",
    query: "",
    selected: new Set(),
    revealed: new Set(),
    expandedCards: new Set(),
    collapsedCards: new Set(),
    collapsedSets: {},
    activePanel: null,
    editingCardId: null,
    editorDraft: null,
    editingLineKey: null,
    lineEditDraft: null,
    editingCellKey: null,
    cellEditValue: "",
    editorItems: [],
    toast: "",
    lastCopiedKey: "",
    dataPath: "",
    denseMode: true,
    viewMode: "cards",
    showTableAdd: false,
    tableSortAsc: true,
    listSortMode: "updatedAt",
    listSortDirection: "desc",
    duplicateConflict: null,
    managerPages: { tabs: 1, tags: 1 },
    managerFilters: { tabQuery: "", tabVisibility: "all", tabSort: "order", tagQuery: "", tagSort: "name" },
    drafts: { quick: { title: "", tags: "", text: "", targetCardId: "", baseLabel: "", group: "", expiresAt: "", splitMode: "line", splitPattern: DEFAULT_SPLIT_PATTERN }, tableAdd: { cardId: "", lineLabel: "", lineValue: "", lineExpiresAt: "", lineSecret: false }, quickLines: {} },
    movingLineKey: null,
    lineMoveDraft: null,
    selectionMoveDraft: null,
    deleteConfirm: null,
    deleteConfirmMutedUntil: 0,
    lock: { locked: false, reason: "", unlockError: "" },
    ...overrides
  };
}
