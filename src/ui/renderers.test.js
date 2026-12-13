import { describe, expect, test } from "bun:test";
import { createEmptyData, DEFAULT_SPLIT_PATTERN, makeCard, parseLines } from "../domain.js";
import { createRenderers } from "./renderers.js";

describe("createRenderers", () => {
  test("fails fast when a renderer dependency is missing", () => {
    expect(() => createRenderers({ app: {}, state: {} })).toThrow("Missing renderer dependency: bindEvents");
  });

  test("renders editable cells without ReferenceError", () => {
    const data = createEmptyData();
    data.settings.acknowledgedPlainTextWarning = true;
    data.cards = [
      makeCard({
        title: "서버 접속",
        tabId: "ssh",
        description: "",
        tags: ["뉴스모니터링"],
        items: parseLines("command: ssh user@host")
      })
    ];
    const app = { innerHTML: "" };
    const state = {
      data,
      activeTabId: "all",
      query: "",
      selected: new Set(),
      revealed: new Set(),
      expandedCards: new Set(),
      collapsedCards: new Set(),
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
      duplicateConflict: null,
      managerPages: { tabs: 1, tags: 1 }
    };
    const { render } = createRenderers({
      app,
      state,
      bindEvents: () => {},
      clampManagerPage: () => ({ page: 1, pageCount: 1, start: 0, end: 5 }),
      renderManagerPager: () => "",
      selectedItemsForCard: () => []
    });

    expect(() => render()).not.toThrow();
    expect(app.innerHTML).toContain("서버 접속");
    expect(app.innerHTML).toContain("toolbar-actions");
    expect(app.innerHTML).toContain("preview-actions");
    expect(app.innerHTML).toContain('type="button" class="icon-button');
    expect(app.innerHTML).toContain('aria-label="탭 관리 열기"');
    expect(app.innerHTML).toContain('class="view-group"');
    expect(app.innerHTML).toContain('aria-label="표시 옵션 열기"');
    expect(app.innerHTML).toContain("<em>압축</em>");
    expect(app.innerHTML).toContain('data-action="toggle-collapse-all"');
    expect(app.innerHTML).toContain("카드 모두 접기");
    expect(app.innerHTML).toContain("filter-strip");
    expect(app.innerHTML).toContain("sort-controls");
    expect(app.innerHTML).toContain("data-list-sort-mode");
    expect(app.innerHTML).toContain('value="favorite"');

    state.viewMode = "table";
    render();
    expect(app.innerHTML).not.toContain('data-action="toggle-density"');
    expect(app.innerHTML).not.toContain('data-action="toggle-collapse-all"');
    expect(app.innerHTML).toContain('data-action="toggle-visible-sets"');
  });

  test("renders toolbar panels as dialogs", () => {
    const data = createEmptyData();
    data.settings.acknowledgedPlainTextWarning = true;
    const state = {
      data,
      activeTabId: "all",
      query: "",
      selected: new Set(),
      revealed: new Set(),
      expandedCards: new Set(),
      collapsedCards: new Set(),
      activePanel: "tabs",
      editingCardId: null,
      editorDraft: null,
      editingLineKey: null,
      lineEditDraft: null,
      editingCellKey: null,
      cellEditValue: "",
      editorItems: [],
      toast: "",
      lastCopiedKey: "",
      dataPath: "C:\\data.json",
      denseMode: true,
      viewMode: "cards",
      showTableAdd: false,
      tableSortAsc: true,
      duplicateConflict: null,
      managerPages: { tabs: 1, tags: 1 }
    };
    const app = { innerHTML: "" };
    const { render } = createRenderers({
      app,
      state,
      bindEvents: () => {},
      clampManagerPage: () => ({ page: 1, pageCount: 1, start: 0, end: 5 }),
      renderManagerPager: () => "",
      selectedItemsForCard: () => []
    });

    for (const panel of ["tabs", "tags", "settings"]) {
      state.activePanel = panel;
      render();
      expect(app.innerHTML).toContain('role="dialog"');
      expect(app.innerHTML).toContain('aria-modal="true"');
    }
  });

  test("renders search affordance, first-run copy, and storage notice", () => {
    const data = createEmptyData();
    const app = { innerHTML: "" };
    const { render } = createRenderers({
      app,
      state: makeRendererState(data),
      bindEvents: () => {},
      clampManagerPage: () => ({ page: 1, pageCount: 1, start: 0, end: 5 }),
      renderManagerPager: () => "",
      selectedItemsForCard: () => []
    });

    render();

    expect(app.innerHTML).toContain('placeholder="카드명, 값, 라벨 또는 #태그 검색"');
    expect(app.innerHTML).toContain('title="카드명, 설명, 탭, 태그, 라벨, 값까지 검색합니다. 값:ssh, 제목:서버처럼 필드 검색도 가능합니다"');
    expect(app.innerHTML).toContain('aria-label="카드명, 설명, 탭, 태그, 라벨, 값 검색"');
    expect(app.innerHTML).toContain('title="새 카드"');
    expect(app.innerHTML).toContain("아직 카드 없음");
    expect(app.innerHTML).toContain("저장된 카드가 없습니다");
    expect(app.innerHTML).toContain("빠른 입력에 문구를 붙여넣어 첫 카드를 만드세요.");
    expect(app.innerHTML).toContain("민감값 파일 보호");
    expect(app.innerHTML).toContain("민감값과 카드 편집 초안을 Windows 계정으로 암호화");
    expect(app.innerHTML).toContain("이해했습니다");
  });

  test("renders compact search match reasons", () => {
    const data = createEmptyData();
    data.settings.acknowledgedPlainTextWarning = true;
    data.cards = [
      makeCard({
        title: "서버 접속",
        tabId: "ssh",
        description: "",
        tags: ["prod"],
        items: parseLines("command: ssh user@host")
      })
    ];
    const app = { innerHTML: "" };
    const state = makeRendererState(data, { query: "서버" });
    const { render } = createRenderers({
      app,
      state,
      bindEvents: () => {},
      clampManagerPage: () => ({ page: 1, pageCount: 1, start: 0, end: 5 }),
      renderManagerPager: () => "",
      selectedItemsForCard: () => []
    });

    render();
    expect(app.innerHTML).toContain("카드명 일치");
    expect(app.innerHTML).toContain("1 / 1 결과");

    state.query = "ssh";
    render();
    expect(app.innerHTML).toContain("값 일치");

    state.query = "#prod";
    render();
    expect(app.innerHTML).toContain("#태그 일치");
  });

  test("renders scalable tag counts and compact type-specific line viewers", () => {
    const data = createEmptyData();
    data.settings.acknowledgedPlainTextWarning = true;
    data.cards = [
      makeCard({
        title: "LangChain",
        tabId: "code",
        description: "",
        tags: ["코드", "복붙", "api", "apikey", "팀즈", "서버", "연동", "프롬프트", "sql", "url", "image", "python", "n8n", "테스트"],
        items: [
          { id: "line-code", label: "Streaming", value: "from langchain_openai import ChatOpenAI\nllm = ChatOpenAI(\n    temperature=0,\n)", group: "ChatOpenAI", type: "code", secret: false, order: 1 },
          { id: "line-image", label: "diagram", value: "https://example.com/diagram.png", group: "ChatOpenAI", type: "image", secret: false, order: 2 }
        ]
      })
    ];
    const app = { innerHTML: "" };
    const state = makeRendererState(data, { activeTabId: "code", activeTabIds: ["code"] });
    const { render } = createRenderers({
      app,
      state,
      bindEvents: () => {},
      clampManagerPage: () => ({ page: 1, pageCount: 1, start: 0, end: 5 }),
      renderManagerPager: () => "",
      selectedItemsForCard: () => []
    });

    render();
    expect(app.innerHTML).toContain("<small>1</small>");
    expect(app.innerHTML).toContain("태그 관리에서");
    expect(app.innerHTML).toContain("line-value-details");
    expect(app.innerHTML).toContain('class="line-type-pill">코드</span>');
    expect(app.innerHTML).toContain("4줄");
    expect(app.innerHTML).toContain('class="line-type-pill">이미지</span>');
    expect(app.innerHTML).not.toContain('src="https://example.com/diagram.png"');
    expect(app.innerHTML).toContain('href="https://example.com/diagram.png"');
    expect(app.innerHTML).toContain("ChatOpenAI · 2");
    expect(app.innerHTML).toContain("copy-set-cluster");
    expect(app.innerHTML).toContain("copy-set-lines");
    expect(app.innerHTML).toContain('data-action="copy-line-group"');

    state.query = "Streaming";
    render();
    expect(app.innerHTML).toContain("diagram");

    state.query = "";
    state.viewMode = "table";
    render();
    expect(app.innerHTML).toContain("grouped-row");
    expect(app.innerHTML).toContain("ChatOpenAI · 2");
  });

  test("keeps collapsed card metadata on one line and summarizes extra tags", () => {
    const data = createEmptyData(); data.settings.acknowledgedPlainTextWarning = true;
    const card = makeCard({
      title: "시스템정보", tabId: "account", description: "",
      tags: ["롯데카드", "시스템", "운영", "계정"],
      items: parseLines("whatap monitor@lottecard.com")
    });
    data.cards = [card];
    const app = { innerHTML: "" };
    const state = makeRendererState(data, { activeTabId: "account", activeTabIds: ["account"], collapsedCards: new Set([card.id]) });
    const { render } = createRenderers({
      app,
      state,
      bindEvents: () => {},
      clampManagerPage: () => ({ page: 1, pageCount: 1, start: 0, end: 5 }),
      renderManagerPager: () => "",
      selectedItemsForCard: () => []
    });

    render();
    const collapsedCard = app.innerHTML.match(/<article class="card collapsed">[\s\S]*?<\/article>/)?.[0] || "";
    expect(collapsedCard).toContain("#롯데카드");
    expect(collapsedCard).toContain("#시스템");
    expect(collapsedCard).toContain('class="tag-overflow"');
    expect(collapsedCard).toContain("+2");
    expect(collapsedCard).not.toContain("#운영");

    state.collapsedCards.clear();
    render();
    const expandedCard = app.innerHTML.match(/<article class="card ">[\s\S]*?<\/article>/)?.[0] || "";
    expect(expandedCard).toContain("#운영");
    expect(expandedCard).toContain("#계정");
    expect(expandedCard).not.toContain('class="tag-overflow"');
  });

  test("does not leak secret values through hidden cell titles", () => {
    const data = createEmptyData();
    data.settings.acknowledgedPlainTextWarning = true;
    data.cards = [
      makeCard({
        title: "계정",
        tabId: "account",
        description: "",
        tags: [],
        items: [{ id: "line-secret", label: "비밀번호", value: "real-password", type: "text", secret: true, order: 1 }]
      })
    ];
    const app = { innerHTML: "" };
    const state = makeRendererState(data, { activeTabId: "account", activeTabIds: ["account"], viewMode: "table" });
    const { render } = createRenderers({
      app,
      state,
      bindEvents: () => {},
      clampManagerPage: () => ({ page: 1, pageCount: 1, start: 0, end: 5 }),
      renderManagerPager: () => "",
      selectedItemsForCard: () => []
    });

    render();
    expect(app.innerHTML).toContain("********");
    expect(app.innerHTML).not.toContain("real-password");
    expect(app.innerHTML).toContain('title="********"');

    state.revealed.add("line-secret");
    render();
    expect(app.innerHTML).toContain("real-password");
  });

  test("prioritizes line copy actions while keeping secondary row actions accessible", () => {
    const data = createEmptyData();
    data.settings.acknowledgedPlainTextWarning = true;
    data.cards = [
      makeCard({
        title: "계정",
        tabId: "account",
        description: "",
        tags: [],
        items: [
          { id: "line-user", label: "아이디", value: "deploy-user", group: "로그인", type: "text", secret: false, order: 1 },
          { id: "line-secret", label: "비밀번호", value: "real-password", group: "로그인", type: "text", secret: true, order: 2 }
        ]
      })
    ];
    const app = { innerHTML: "" };
    const state = makeRendererState(data, { activeTabId: "account", activeTabIds: ["account"] });
    const { render } = createRenderers({
      app,
      state,
      bindEvents: () => {},
      clampManagerPage: () => ({ page: 1, pageCount: 1, start: 0, end: 5 }),
      renderManagerPager: () => "",
      selectedItemsForCard: () => []
    });

    render();
    expect(app.innerHTML).toContain("row-copy-primary");
    expect(app.innerHTML).toContain('aria-label="줄 작업 더보기"');
    expect(app.innerHTML).toContain('class="danger delete-line-button" data-action="delete-line"');
    expect(app.innerHTML.indexOf('data-action="copy-line"')).toBeLessThan(app.innerHTML.indexOf('data-action="edit-line-detail"'));
    expect(app.innerHTML).not.toContain("real-password");
    expect(app.innerHTML).toContain('title="********"');

    state.viewMode = "table";
    render();
    expect(app.innerHTML).toContain("table-actions");
    expect(app.innerHTML.indexOf('data-action="select-line"')).toBeLessThan(app.innerHTML.indexOf('data-action="copy-line"'));
    expect(app.innerHTML.indexOf('data-action="copy-line"')).toBeLessThan(app.innerHTML.indexOf('data-action="edit-line-detail"'));
    expect(app.innerHTML).toContain('aria-label="줄 작업 더보기"');
  });

  test("renders manager filters and row selection actions", () => {
    const data = createEmptyData();
    data.settings.acknowledgedPlainTextWarning = true;
    data.cards = [
      makeCard({
        title: "서버",
        tabId: "ssh",
        description: "",
        tags: ["server"],
        items: parseLines("ssh user@host")
      })
    ];
    const state = {
      data,
      activeTabId: "ssh",
      activeTabIds: ["ssh"],
      lastRealTabId: "ssh",
      query: "",
      selected: new Set(),
      revealed: new Set(),
      expandedCards: new Set(),
      collapsedCards: new Set(),
      activePanel: "tabs",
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
      duplicateConflict: null,
      managerPages: { tabs: 1, tags: 1 },
      managerFilters: { tabQuery: "ssh", tabVisibility: "lines", tabSort: "lines", tagQuery: "", tagSort: "name" }
    };
    const app = { innerHTML: "" };
    const { render } = createRenderers({
      app,
      state,
      bindEvents: () => {},
      clampManagerPage: () => ({ page: 1, pageCount: 1, start: 0, end: 5 }),
      renderManagerPager: () => "",
      selectedItemsForCard: () => []
    });

    render();
    expect(app.innerHTML).toContain('data-manager-field="tabQuery"');
    expect(app.innerHTML).toContain('data-action="manager-focus-tab"');
    expect(app.innerHTML).toContain('data-action="manager-select-tab"');
    expect(app.innerHTML).toContain("tab-manager-panel");
    expect(app.innerHTML).toContain("manager-shell");
    expect(app.innerHTML).toContain("선택한 탭");
    expect(app.innerHTML).toContain("현재 선택");
    expect(app.innerHTML).toContain("manager-card-row");
    expect(app.innerHTML).toContain("SSH/서버");

    state.activePanel = "tags";
    state.managerFilters = { ...state.managerFilters, tagQuery: "server", tagSort: "cards" };
    render();
    expect(app.innerHTML).toContain('data-manager-field="tagQuery"');
    expect(app.innerHTML).toContain('data-action="manager-focus-tag"');
    expect(app.innerHTML).toContain('data-action="manager-select-tag"');
    expect(app.innerHTML).toContain("#server");
    expect(app.innerHTML).toContain("1개 카드에서 변경됨");
  });

  test("renders line editor history metadata for legacy lines", () => {
    const data = createEmptyData();
    data.settings.acknowledgedPlainTextWarning = true;
    data.cards = [
      {
        id: "card-legacy",
        tabId: "inbox",
        title: "기존 카드",
        description: "",
        tags: [],
        favorite: false,
        createdAt: "2026-05-05T01:02:00.000Z",
        updatedAt: "2026-05-05T02:03:00.000Z",
        items: [{ id: "line-legacy", label: "라벨", value: "값", type: "text", secret: false, order: 1, createdAt: "", updatedAt: "" }]
      }
    ];
    const app = { innerHTML: "" };
    const state = {
      data,
      activeTabId: "all",
      query: "",
      selected: new Set(),
      revealed: new Set(),
      expandedCards: new Set(),
      collapsedCards: new Set(),
      activePanel: "line-editor",
      editingCardId: null,
      editorDraft: null,
      editingLineKey: "card-legacy:line-legacy",
      lineEditDraft: { label: "라벨", value: "값", type: "text", secret: false, expiresAt: "2026-12-31" },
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
      duplicateConflict: null,
      managerPages: { tabs: 1, tags: 1 }
    };
    const { render } = createRenderers({
      app,
      state,
      bindEvents: () => {},
      clampManagerPage: () => ({ page: 1, pageCount: 1, start: 0, end: 5 }),
      renderManagerPager: () => "",
      selectedItemsForCard: () => []
    });

    render();
    expect(app.innerHTML).toContain("line-history-details");
    expect(app.innerHTML).toContain('data-set-kind="line-detail"');
    expect(app.innerHTML).toContain('data-line-edit-field="secret"');
    expect(app.innerHTML).toContain("값 가리기");
    expect(app.innerHTML).toContain("새 세트 만들기");
    expect(app.innerHTML).toContain("기록 보기");
    expect(app.innerHTML).not.toContain("<details class=\"line-history-details\" open");
    expect(app.innerHTML).toContain('rows="9"');
    expect(app.innerHTML).toContain("유효기간");
    expect(app.innerHTML).toContain("2026-12-31");
    expect(app.innerHTML).toContain("카드 생성");
    expect(app.innerHTML).toContain("2026-05-05");
    expect(app.innerHTML).toContain("기록 없음");
  });

  test("renders secret controls where lines are added or edited", () => {
    const data = createEmptyData();
    data.settings.acknowledgedPlainTextWarning = true;
    data.cards = [
      makeCard({
        title: "계정",
        tabId: "account",
        description: "",
        tags: [],
        items: [{ id: "line-secret", label: "토큰", value: "hidden-token", type: "text", secret: true, order: 1 }]
      })
    ];
    const app = { innerHTML: "" };
    const state = makeRendererState(data, {
      activeTabId: "account",
      activeTabIds: ["account"],
      activePanel: "editor",
      editingCardId: data.cards[0].id,
      editorDraft: { title: "계정", tabId: "account", tags: "", description: "", quickValues: "", quickSplitMode: "line", quickSplitPattern: DEFAULT_SPLIT_PATTERN, quickExpiresAt: "" },
      editorItems: data.cards[0].items,
      activeQuickLineCardId: data.cards[0].id,
      showTableAdd: true
    });
    const { render } = createRenderers({
      app,
      state,
      bindEvents: () => {},
      clampManagerPage: () => ({ page: 1, pageCount: 1, start: 0, end: 5 }),
      renderManagerPager: () => "",
      selectedItemsForCard: () => []
    });

    render();
    expect(app.innerHTML).toContain('data-field="secret"');
    expect(app.innerHTML).toContain("값 가리기");
    expect(app.innerHTML).toContain("checked");

    state.activePanel = null;
    render();
    expect(app.innerHTML).toContain('name="lineSecret"');

    state.viewMode = "table";
    render();
    expect(app.innerHTML).toContain('data-draft="tableAdd"');
    expect(app.innerHTML).toContain('name="lineSecret"');
  });

  test("renders lock screen without leaking card values", () => {
    const data = createEmptyData();
    data.cards = [makeCard({ title: "비밀 카드", tabId: "inbox", description: "", tags: [], items: parseLines("token: should-not-render") })];
    const app = { innerHTML: "" };
    const { render } = createRenderers({
      app,
      state: makeRendererState(data, { lock: { locked: true, reason: "timeout", unlockError: "" } }),
      bindEvents: () => {},
      clampManagerPage: () => ({ page: 1, pageCount: 1, start: 0, end: 5 }),
      renderManagerPager: () => "",
      selectedItemsForCard: () => []
    });

    render();
    expect(app.innerHTML).toContain("LineMemo 잠김");
    expect(app.innerHTML).not.toContain("should-not-render");
  });

  test("renders lock settings and preserved input drafts", () => {
    const data = createEmptyData();
    data.cards = [makeCard({ title: "계정", tabId: "account", description: "", tags: [], items: parseLines("email user@example.com") })];
    const app = { innerHTML: "" };
    const state = makeRendererState(data, {
      activeTabId: "account",
      activeTabIds: ["account"],
      activePanel: "settings",
      settingsTab: "security",
      viewMode: "table",
      showTableAdd: true,
      drafts: {
        quick: { title: "드래프트", tags: "api", text: "one\ntwo", targetCardId: "", baseLabel: "", group: "", expiresAt: "", splitMode: "line", splitPattern: DEFAULT_SPLIT_PATTERN },
        tableAdd: { cardId: data.cards[0].id, lineLabel: "pw", lineValue: "typed-value", lineExpiresAt: "2026-12-31" },
        quickLines: {}
      }
    });
    const { render } = createRenderers({
      app,
      state,
      bindEvents: () => {},
      clampManagerPage: () => ({ page: 1, pageCount: 1, start: 0, end: 5 }),
      renderManagerPager: () => "",
      selectedItemsForCard: () => []
    });

    render();
    expect(app.innerHTML).toContain("앱 잠금");
    expect(app.innerHTML).toContain("잠금 켜기");
    state.activePanel = null;
    render();
    expect(app.innerHTML).toContain('name="lineValue"');
    expect(app.innerHTML).toContain(">typed-value</textarea>");
    expect(app.innerHTML).toContain('name="lineExpiresAt"');
    expect(app.innerHTML).toContain("2026-12-31");
    state.activePanel = "quick";
    render();
    expect(app.innerHTML).toContain("one\ntwo");
    startNewCardState(state);
    render();
    expect(app.innerHTML.indexOf("저장할 값")).toBeLessThan(app.innerHTML.indexOf("카드 이름"));
    expect(app.innerHTML.indexOf("카드 이름")).toBeLessThan(app.innerHTML.indexOf("저장할 탭"));
    expect(app.innerHTML).toContain("capture-status");
    expect(app.innerHTML).toContain("2줄 저장");
    expect(app.innerHTML).toContain("자동 이름: one");
    expect(app.innerHTML).toContain("정리 옵션");
    expect(app.innerHTML).toContain("태그 · 분할 · 유효기간 · 세부 편집");
    expect(app.innerHTML).toContain("paste-options");
    expect(app.innerHTML).toContain('name="quickSplitMode"');
    expect(app.innerHTML).toContain("editor-import-head");
    expect(app.innerHTML).toContain("줄을 직접 다듬기");
    expect(app.innerHTML).toContain("세부 편집으로 가져오기");
    expect(app.innerHTML).toContain("붙여넣기만으로도 카드 생성 가능");
    expect(app.innerHTML).toContain("카드 저장");
    expect(app.innerHTML).not.toContain('name="quickSplitPattern"');
    expect(app.innerHTML).not.toContain('data-action="insert-split-pattern"');
    state.editorDraft.quickSplitMode = "pattern";
    state.editorDraft.quickSplitPattern = DEFAULT_SPLIT_PATTERN;
    render();
    expect(app.innerHTML).toContain('name="quickSplitPattern"');
    expect(app.innerHTML).toContain('data-action="copy-split-pattern"');
    expect(app.innerHTML).toContain('data-action="insert-split-pattern"');
    expect(app.innerHTML).toContain("패턴 넣기");
  });

  test("renders multiline values in textarea editors", () => {
    const data = createEmptyData();
    const card = makeCard({
      title: "Snippet",
      tabId: "code",
      description: "",
      tags: [],
      items: [{ id: "line-code", label: "python", value: "def run():\n    return 1", type: "text", secret: false, order: 1 }]
    });
    data.cards = [card];
    const app = { innerHTML: "" };
    const state = makeRendererState(data, {
      activeTabId: "code",
      activeTabIds: ["code"],
      viewMode: "table",
      showTableAdd: true,
      drafts: {
        quick: { title: "", tags: "", text: "", targetCardId: "", baseLabel: "", group: "", expiresAt: "", splitMode: "line", splitPattern: DEFAULT_SPLIT_PATTERN },
        tableAdd: { cardId: card.id, lineLabel: "", lineValue: "alpha\n  beta", lineExpiresAt: "" },
        quickLines: {}
      }
    });
    const { render } = createRenderers({
      app,
      state,
      bindEvents: () => {},
      clampManagerPage: () => ({ page: 1, pageCount: 1, start: 0, end: 5 }),
      renderManagerPager: () => "",
      selectedItemsForCard: () => []
    });

    render();
    expect(app.innerHTML).toContain('<textarea name="lineValue"');
    expect(app.innerHTML).toContain("alpha\n  beta</textarea>");
    expect(app.innerHTML).toContain("def run():\n    return 1");

    state.editingCellKey = `${card.id}|line-code|value`;
    state.cellEditValue = "first\n  second";
    render();
    expect(app.innerHTML).toContain('<textarea class="cell-edit-input');
    expect(app.innerHTML).toContain("first\n  second</textarea>");
  });

  test("preserves table scroll position across rerenders", () => {
    const data = createEmptyData();
    data.settings.acknowledgedPlainTextWarning = true;
    data.cards = [
      makeCard({ title: "A", tabId: "inbox", description: "", tags: [], items: parseLines("one") }),
      makeCard({ title: "B", tabId: "inbox", description: "", tags: [], items: parseLines("two") })
    ];
    const beforeRender = { dataset: { scrollPreserve: "table:all:updatedAt:desc:" }, scrollLeft: 18, scrollTop: 420 };
    const afterRender = { dataset: { scrollPreserve: "table:all:updatedAt:desc:" }, scrollLeft: 0, scrollTop: 0 };
    const app = {
      _html: "",
      _rendered: false,
      get innerHTML() {
        return this._html;
      },
      set innerHTML(value) {
        this._html = value;
        this._rendered = true;
      },
      querySelectorAll(selector) {
        if (selector !== "[data-scroll-preserve]") return [];
        return this._rendered ? [afterRender] : [beforeRender];
      }
    };
    const state = makeRendererState(data, { viewMode: "table" });
    const { render } = createRenderers({
      app,
      state,
      bindEvents: () => {},
      clampManagerPage: () => ({ page: 1, pageCount: 1, start: 0, end: 5 }),
      renderManagerPager: () => "",
      selectedItemsForCard: () => []
    });

    render();

    expect(app.innerHTML).toContain('data-scroll-preserve="table:all:updatedAt:desc:"');
    expect(afterRender.scrollTop).toBe(420);
    expect(afterRender.scrollLeft).toBe(18);
  });

  test("renders settings guidance and keyboard shortcuts", () => {
    const data = createEmptyData();
    const app = { innerHTML: "" };
    const { render } = createRenderers({
      app,
      state: makeRendererState(data, { activePanel: "settings", settingsTab: "help" }),
      bindEvents: () => {},
      clampManagerPage: () => ({ page: 1, pageCount: 1, start: 0, end: 5 }),
      renderManagerPager: () => "",
      selectedItemsForCard: () => []
    });

    render();
    expect(app.innerHTML).toContain("settings-tabs");
    expect(app.innerHTML).toContain('data-tab="behavior"');
    expect(app.innerHTML).toContain('data-tab="help"');
    expect(app.innerHTML).not.toContain("저장 위치");
    expect(app.innerHTML).toContain("빠른 사용법");
    expect(app.innerHTML).toContain("새 카드");
    expect(app.innerHTML).toContain("단축키");
    for (const key of ["Ctrl+N", "Ctrl+Shift+N", "Ctrl+Shift+A", "Ctrl+Shift+L", "Alt+1 / 2", "Ctrl+Enter", "Ctrl+S", "Ctrl+C", "Escape"]) {
      expect(app.innerHTML).toContain(key);
    }
  });

  test("renders save confirmation setting", () => {
    const data = createEmptyData();
    const app = { innerHTML: "" };
    const { render } = createRenderers({
      app,
      state: makeRendererState(data, { activePanel: "settings", settingsTab: "behavior" }),
      bindEvents: () => {},
      clampManagerPage: () => ({ page: 1, pageCount: 1, start: 0, end: 5 }),
      renderManagerPager: () => "",
      selectedItemsForCard: () => []
    });

    render();
    expect(app.innerHTML).toContain('data-setting="confirmBeforeSave"');
    expect(app.innerHTML).toContain("편집 저장 전에 확인");
  });

  test("renders configurable data path controls", () => {
    const data = createEmptyData();
    const app = { innerHTML: "" };
    const { render } = createRenderers({
      app,
      state: makeRendererState(data, {
        activePanel: "settings",
        settingsTab: "data",
        dataPath: "D:\\LineMemo\\data.json",
        storagePath: { path: "D:\\LineMemo\\data.json", defaultPath: "C:\\data.json", custom: true }
      }),
      bindEvents: () => {},
      clampManagerPage: () => ({ page: 1, pageCount: 1, start: 0, end: 5 }),
      renderManagerPager: () => "",
      selectedItemsForCard: () => []
    });

    render();
    expect(app.innerHTML).toContain("사용자 지정");
    expect(app.innerHTML).toContain('data-action="set-data-path"');
    expect(app.innerHTML).toContain('data-action="reset-data-path"');
    expect(app.innerHTML).not.toContain('data-action="reset-data-path" disabled');
  });

  test("renders quick input destination choices and target-card mode", () => {
    const data = createEmptyData();
    data.cards = [makeCard({ title: "계정 카드", tabId: "account", description: "", tags: [], items: parseLines("email user@example.com") })];
    const app = { innerHTML: "" };
    const state = makeRendererState(data, { activePanel: "quick", activeTabId: "inbox", activeTabIds: ["inbox"] });
    const { render } = createRenderers({
      app,
      state,
      bindEvents: () => {},
      clampManagerPage: () => ({ page: 1, pageCount: 1, start: 0, end: 5 }),
      renderManagerPager: () => "",
      selectedItemsForCard: () => []
    });

    render();
    expect(app.innerHTML).toContain("quick-target-field");
    expect(app.innerHTML).toContain("저장 위치");
    expect(app.innerHTML).toContain("Inbox에 새 카드로 저장");
    expect(app.innerHTML).toContain("Inbox 탭에 새 카드를 만듭니다.");
    expect(app.innerHTML).toContain('data-action="open-quick-target-picker"');
    expect(app.innerHTML.indexOf("저장할 값")).toBeLessThan(app.innerHTML.indexOf("정리 옵션"));
    expect(app.innerHTML).toContain("quick-card-meta-row");
    expect(app.innerHTML).toContain('name="quickTitle"');
    expect(app.innerHTML).toContain('name="quickBaseLabel"');
    expect(app.innerHTML).toContain('name="quickGroup"');
    expect(app.innerHTML).toContain('name="quickSplitMode"');
    expect(app.innerHTML).not.toContain('name="quickSplitPattern"');
    expect(app.innerHTML).not.toContain('data-action="insert-split-pattern"');
    expect(app.innerHTML).not.toContain(DEFAULT_SPLIT_PATTERN);
    expect(app.innerHTML).toContain("새 카드 저장");

    state.quickTargetPickerOpen = true;
    state.quickTargetView = "suggested";
    state.quickTargetQuery = "";
    render();
    expect(app.innerHTML).toContain("저장 카드 선택");
    expect(app.innerHTML).toContain("추천");
    expect(app.innerHTML).toContain("별표");
    expect(app.innerHTML).toContain("전체");
    expect(app.innerHTML).toContain("최근 수정한 카드");
    expect(app.innerHTML).toContain("계정 카드");
    expect(app.innerHTML).toContain('data-action="select-quick-target"');
    expect(app.innerHTML).toContain('data-action="favorite"');
    state.quickTargetPickerOpen = false;

    state.drafts.quick.splitMode = "pattern";
    render();
    expect(app.innerHTML).toContain('name="quickSplitPattern"');
    expect(app.innerHTML).toContain(DEFAULT_SPLIT_PATTERN);
    expect(app.innerHTML).toContain('data-action="copy-split-pattern"');
    expect(app.innerHTML).toContain('data-action="insert-split-pattern"');
    expect(app.innerHTML).toContain("분리 기준");
    expect(app.innerHTML).toContain("패턴 넣기");
    expect(app.innerHTML).toContain('for="quick-text"');

    state.drafts.quick.targetCardId = data.cards[0].id;
    render();
    expect(app.innerHTML).toContain("계정/접속 탭 · 계정 카드");
    expect(app.innerHTML).toContain("바로 아래에 저장 · 세트로 묶지 않음");
    expect(app.innerHTML).toContain("카드에 저장");
    expect(app.innerHTML).not.toContain('name="quickTitle"');
    expect(app.innerHTML).toContain('type="hidden" name="quickGroup"');

    state.drafts.quick.group = "운영 로그인";
    render();
    expect(app.innerHTML).toContain("계정 카드 › 운영 로그인");
    expect(app.innerHTML).toContain("운영 로그인에 저장");

    state.quickTargetPickerOpen = true;
    state.quickTargetSetCardId = data.cards[0].id;
    render();
    expect(app.innerHTML).toContain("세트 선택");
    expect(app.innerHTML).toContain("세트 없음");
    expect(app.innerHTML).toContain("새 세트 만들기");
    expect(app.innerHTML).toContain('data-action="select-quick-new-group"');
  });

  test("renders line move action and target-card modal", () => {
    const data = createEmptyData();
    const source = makeCard({ title: "원본", tabId: "inbox", description: "", tags: [], items: parseLines("token source") });
    const target = makeCard({ title: "대상", tabId: "api", description: "", tags: [], items: parseLines("key target") });
    data.cards = [source, target];
    const app = { innerHTML: "" };
    const state = makeRendererState(data, { expandedCards: new Set([source.id]) });
    const { render } = createRenderers({
      app,
      state,
      bindEvents: () => {},
      clampManagerPage: () => ({ page: 1, pageCount: 1, start: 0, end: 5 }),
      renderManagerPager: () => "",
      selectedItemsForCard: () => []
    });

    render();
    expect(app.innerHTML).toContain('data-action="move-line"');
    expect(app.innerHTML).toContain('aria-label="줄 이동"');

    state.activePanel = "line-move";
    state.movingLineKey = `${source.id}:${source.items[0].id}`;
    state.lineMoveDraft = { targetCardId: target.id };
    render();
    expect(app.innerHTML).toContain("줄 이동");
    expect(app.innerHTML).toContain("line-move-flow");
    expect(app.innerHTML).toContain("From");
    expect(app.innerHTML).toContain("To");
    expect(app.innerHTML).toContain('data-line-move-query');
    expect(app.innerHTML).toContain("카드명 또는 탭 검색");
    expect(app.innerHTML).toContain("이동할 카드");
    expect(app.innerHTML).toContain("API 탭");
    expect(app.innerHTML).toContain("대상");
    expect(app.innerHTML).not.toContain(`<option value="${source.id}"`);
  });

  test("renders selected-row move action and destination modal", () => {
    const data = createEmptyData();
    const source = makeCard({ title: "원본", tabId: "inbox", description: "", tags: [], items: parseLines("token source\nsecret source") });
    const target = makeCard({ title: "대상", tabId: "api", description: "", tags: [], items: parseLines("key target") });
    data.cards = [source, target];
    const selectedLine = source.items[0];
    const app = { innerHTML: "" };
    const state = makeRendererState(data, {
      selected: new Set([`${source.id}:${selectedLine.id}`]),
      viewMode: "table"
    });
    const { render } = createRenderers({
      app,
      state,
      bindEvents: () => {},
      clampManagerPage: () => ({ page: 1, pageCount: 1, start: 0, end: 5 }),
      renderManagerPager: () => "",
      selectedItemsForCard: (card) => card.items.filter((item) => state.selected.has(`${card.id}:${item.id}`))
    });

    render();
    expect(app.innerHTML).toContain('data-action="move-selected"');
    expect(app.innerHTML).toContain("1줄 선택됨");

    state.activePanel = "selection-move";
    state.selectionMoveDraft = { mode: "card", targetCardId: target.id, targetQuery: "", count: 1, sourceCount: 1 };
    render();
    expect(app.innerHTML).toContain("선택 줄 이동");
    expect(app.innerHTML).toContain('data-selection-move-mode');
    expect(app.innerHTML).toContain("기존 카드로 이동");
    expect(app.innerHTML).toContain("탭에 새 카드로 이동");
    expect(app.innerHTML).toContain('data-selection-move-query');
    expect(app.innerHTML).toContain('data-selection-move-target');
    expect(app.innerHTML).toContain("API 탭 · 대상 카드");

    state.selectionMoveDraft = { mode: "new-card", targetTabId: "api", targetTitle: "옮긴 카드", count: 1, sourceCount: 1 };
    render();
    expect(app.innerHTML).toContain('data-selection-move-tab');
    expect(app.innerHTML).toContain('data-selection-move-title');
    expect(app.innerHTML).toContain("옮긴 카드");
  });

  test("renders delete confirmation with temporary skip action", () => {
    const data = createEmptyData();
    const app = { innerHTML: "" };
    const { render } = createRenderers({
      app,
      state: makeRendererState(data, {
        deleteConfirm: {
          message: "카드를 삭제할까요?",
          detail: "계정 카드와 안의 줄이 삭제됩니다."
        }
      }),
      bindEvents: () => {},
      clampManagerPage: () => ({ page: 1, pageCount: 1, start: 0, end: 5 }),
      renderManagerPager: () => "",
      selectedItemsForCard: () => []
    });

    render();
    expect(app.innerHTML).toContain("delete-confirm-panel");
    expect(app.innerHTML).toContain("5분 동안 다시 묻지 않기");
    expect(app.innerHTML).toContain('name="skipDeleteConfirm"');
    expect(app.innerHTML).toContain("계정 카드와 안의 줄이 삭제됩니다.");
  });
});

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

function startNewCardState(state) {
  state.activePanel = "editor";
  state.editingCardId = "new";
  state.editorDraft = { title: "", tabId: "account", tags: "", description: "", quickValues: "one\ntwo", quickExpiresAt: "" };
}
