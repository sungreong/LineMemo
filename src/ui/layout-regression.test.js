import { describe, expect, test } from "bun:test";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { extname, join } from "node:path";
import { fileURLToPath } from "node:url";

const toolbarCss = readFileSync(new URL("../styles/components/toolbar.css", import.meta.url), "utf8");
const baseCss = readFileSync(new URL("../styles/01-base-layout.css", import.meta.url), "utf8");
const cardRowsCss = readFileSync(new URL("../styles/02-card-rows.css", import.meta.url), "utf8");
const actionCss = readFileSync(new URL("../styles/components/action-rails.css", import.meta.url), "utf8");
const modalShellCss = readFileSync(new URL("../styles/components/modal-shell.css", import.meta.url), "utf8");
const settingsCss = readFileSync(new URL("../styles/features/settings-backup.css", import.meta.url), "utf8");
const duplicateCss = readFileSync(new URL("../styles/features/duplicate-analysis.css", import.meta.url), "utf8");
const managerPanelsCss = readFileSync(new URL("../styles/features/manager-panels.css", import.meta.url), "utf8");
const captureFormsCss = readFileSync(new URL("../styles/features/capture-forms.css", import.meta.url), "utf8");
const quickLineFormCss = readFileSync(new URL("../styles/features/quick-line-form.css", import.meta.url), "utf8");
const tagSuggestionsCss = readFileSync(new URL("../styles/components/tag-suggestions.css", import.meta.url), "utf8");
const responsiveCss = readFileSync(new URL("../styles/05-responsive-dense.css", import.meta.url), "utf8");
const rendererSource = readFileSync(new URL("./renderers.js", import.meta.url), "utf8");
const toolbarRendererSource = readFileSync(new URL("./toolbarRenderer.js", import.meta.url), "utf8");
const formPanelEventsSource = readFileSync(new URL("../actions/formPanelEvents.js", import.meta.url), "utf8");

function walkFiles(dir, predicate, acc = []) {
  for (const entry of readdirSync(dir)) {
    const path = join(dir, entry);
    const stat = statSync(path);
    if (stat.isDirectory()) {
      walkFiles(path, predicate, acc);
    } else if (predicate(path)) {
      acc.push(path);
    }
  }
  return acc;
}

describe("layout regression guards", () => {
  test("toolbar actions are owned by the toolbar module and are not clipped", () => {
    const block = toolbarCss.match(/\.toolbar-actions\s*\{[^}]+\}/)?.[0] || "";
    expect(block).toContain("overflow: visible");
    expect(block).not.toContain("overflow: hidden");
    expect(toolbarCss).toContain("grid-template-areas:");
    expect(toolbarCss).toContain("@media (max-width: 640px)");
  });

  test("preview and table row actions are grouped in the action rail module", () => {
    expect(actionCss).toContain(".preview-actions");
    expect(actionCss).toContain(".table-actions");
    expect(actionCss).toContain(".line-edit-actions");
    expect(actionCss).toContain(".row-more-menu");
    expect(actionCss).toContain("min-width: max-content");
    expect(responsiveCss).not.toContain(".preview-row .copy-line");
    expect(responsiveCss).not.toContain(".preview-row button:not(.copy-line)");
  });

  test("primary copy rails keep stable width on compact layouts", () => {
    expect(rendererSource).toContain("row-copy-primary");
    expect(cardRowsCss).toContain(".set-copy-primary");
    expect(toolbarCss).toContain("min-height: 36px");
    expect(toolbarCss).toContain("minmax(320px, 1fr)");
    expect(baseCss).toContain("scrollbar-width: none");
    expect(rendererSource).toContain('aria-label="줄 작업 더보기"');
    expect(baseCss).toContain(".tag-filters::-webkit-scrollbar");
    expect(responsiveCss).toContain("minmax(104px, auto)");
  });

  test("compact toolbar keeps primary controls visible without a nested scrollbar", () => {
    expect(toolbarCss).toContain("@media (max-width: 640px)");
    expect(toolbarCss).toContain("justify-self: stretch");
    expect(toolbarCss).toContain("overflow: visible");
    expect(toolbarCss).not.toContain("overflow-x: scroll");
    expect(toolbarCss).not.toContain(".toolbar-actions::-webkit-scrollbar");
  });

  test("control sizing stays on shared tokens across compact and dense layouts", () => {
    expect(baseCss).toContain("var(--control-height)");
    expect(cardRowsCss).toContain("var(--control-height-compact)");
    expect(cardRowsCss).toContain("var(--control-height-small)");
    expect(responsiveCss).not.toContain('content: "⋮⋮"');
    expect(responsiveCss).toContain("prefers-reduced-motion: reduce");
    expect(toolbarRendererSource).toContain('aria-label="빠른 입력 열기"');
    expect(toolbarRendererSource).toContain('icon("compose")');
    expect(toolbarRendererSource).toContain('aria-label="표시 옵션 열기"');
    expect(toolbarRendererSource).not.toContain("조밀 보기");
  });

  test("open row menus have an explicit local stacking layer", () => {
    expect(actionCss).toContain(".row-more-menu[open]");
    expect(actionCss).toContain("right: calc(100% + 6px)");
    expect(actionCss).toContain("z-index: 48");
    expect(cardRowsCss).toContain(".card:has(.row-more-menu[open])");
    expect(cardRowsCss).toContain(".copy-set-cluster:has(.row-more-menu[open])");
    expect(cardRowsCss).toContain(".more-menu[open]");
    expect(cardRowsCss).toContain("overflow: visible");
    expect(actionCss).not.toContain("z-index: 999");
    expect(cardRowsCss).not.toContain("z-index: 999");
  });

  test("modal and backup controls stay compact and consistent", () => {
    expect(modalShellCss).toContain("width: min(calc(100vw - 24px), 460px)");
    expect(modalShellCss).toContain("@media (max-width: 560px)");
    expect(settingsCss).toContain(".backup-button");
    expect(settingsCss).toContain("font-size: var(--font-sm)");
    expect(baseCss).toContain("button:focus-visible");
    expect(baseCss).toContain('[role="button"]:focus-visible');
  });

  test("settings controls keep checkbox and button sizing separate", () => {
    expect(settingsCss).toContain('.settings-section input:not([type="checkbox"]):not([type="file"])');
    expect(settingsCss).toContain('.settings-panel input[type="checkbox"]');
    expect(settingsCss).toContain("width: 24px");
    expect(settingsCss).toContain("min-height: 24px");
    expect(settingsCss).toContain(".settings-panel .feature-toggle");
    expect(settingsCss).toContain("min-height: 54px");
    expect(settingsCss).toContain(".settings-panel button:not(.icon-button)");
    expect(settingsCss).toContain(".settings-panel button:focus-visible");
    expect(settingsCss).not.toContain(".settings-section input,\n.suffix-input");
  });

  test("settings tabs and content expose thin scroll controls", () => {
    expect(modalShellCss).toContain(".modal-sheet:has(.settings-panel)");
    expect(modalShellCss).toContain("overflow-y: scroll");
    expect(modalShellCss).toContain("scrollbar-gutter: stable");
    expect(settingsCss).toContain("overscroll-behavior-inline: contain");
    expect(settingsCss).toContain("scrollbar-width: thin");
    expect(settingsCss).toContain(".settings-tabs::-webkit-scrollbar-thumb");
    expect(settingsCss).not.toContain(".settings-tabs::-webkit-scrollbar {\n  display: none");
  });

  test("modal headers reserve space instead of covering the first content row", () => {
    expect(modalShellCss).toContain("calc(var(--panel-pad, var(--space-4)) * -1) var(--panel-pad, var(--space-4))");
    expect(modalShellCss).toContain("overscroll-behavior: contain");
    expect(modalShellCss).toContain(".modal-sheet .panel-head > div");
    expect(modalShellCss).toContain("min-width: 0");
    expect(modalShellCss).toContain("overflow-wrap: anywhere");
  });

  test("duplicate analysis controls resist dense-mode shrinkage", () => {
    expect(duplicateCss).toContain(".modal-sheet .duplicate-controls button");
    expect(duplicateCss).toContain("min-height: 30px");
    expect(duplicateCss).toContain("grid-template-columns: minmax(240px, 1fr)");
    expect(duplicateCss).toContain("grid-column: 1 / -1");
    expect(duplicateCss).toContain("minmax(106px, auto)");
  });

  test("modal controls and file import stay keyboard friendly in dense mode", () => {
    expect(responsiveCss).toContain(".dense .modal-sheet button:not(.icon-button):not(.tiny)");
    expect(responsiveCss).toContain('.dense .modal-sheet input:not([type="checkbox"]):not([type="file"])');
    expect(responsiveCss).toContain(".dense .modal-sheet .settings-panel button:not(.icon-button)");
    expect(formPanelEventsSource).toContain('document.querySelectorAll(".file-button")');
    expect(formPanelEventsSource).toContain('event.key !== "Enter" && event.key !== " "');
    expect(formPanelEventsSource).toContain("input[type='file']");
  });

  test("expanded capture options keep a stable single-column flow without footer overlap", () => {
    expect(captureFormsCss).toContain(".capture-options-details .quick-options-row");
    expect(captureFormsCss).toContain("grid-template-columns: minmax(0, 1fr)");
    expect(captureFormsCss).toContain(".capture-options-details[open] + .sticky-save");
    expect(captureFormsCss).toContain("position: static");
    expect(captureFormsCss).toContain(".tag-preview:empty");
    expect(tagSuggestionsCss).toContain(".tag-suggestions[hidden]");
    expect(tagSuggestionsCss).toContain("display: none");
  });

  test("collapsed card metadata never breaks counts or tags into vertical text", () => {
    expect(baseCss).toContain(".card.collapsed .card-meta > .card-count");
    expect(baseCss).toContain("white-space: nowrap");
    expect(baseCss).toContain(".tag-overflow");
    expect(responsiveCss).toContain("@media (max-width: 720px)");
    expect(rendererSource).toContain("renderCardTags(card, { compact: true })");
  });

  test("card count opens a filterable index and quick line entry has clear hierarchy", () => {
    expect(rendererSource).toContain('data-panel="card-index"');
    expect(quickLineFormCss).toContain(".quick-line-footer");
    expect(quickLineFormCss).toContain(".secret-toggle-visual");
    expect(responsiveCss).toContain(".quick-line-details");
    expect(responsiveCss).toContain('.dense .quick-line-form input:not([type="checkbox"]):not([type="hidden"])');
    expect(responsiveCss).toContain(".dense .quick-line-form textarea");
  });

  test("line detail editor keeps label and type on the same row", () => {
    expect(responsiveCss).not.toContain(".line-editor-grid,\n  .line-editor-actions");
    expect(responsiveCss).toContain(".line-editor-grid");
    expect(responsiveCss).toContain("minmax(104px, 0.45fr)");
  });

  test("manager panels keep list rows and pagers from collapsing", () => {
    expect(managerPanelsCss).toContain("grid-template-rows: auto minmax(0, 1fr) auto");
    expect(managerPanelsCss).toContain(".manager-list-row");
    expect(managerPanelsCss).toContain("min-height: 54px");
    expect(managerPanelsCss).toContain("max-width: 96px");
    expect(managerPanelsCss).toContain("text-overflow: ellipsis");
    expect(managerPanelsCss).toContain(".manager-list-row.current:not(.active)");
    expect(managerPanelsCss).toContain(".modal-sheet button.manager-list-row:not(.icon-button):not(.tiny)");
    expect(managerPanelsCss).toContain("min-height: 38px");
    expect(responsiveCss).toContain(".dense .manager-list-row");
    expect(responsiveCss).toContain(".dense .modal-sheet button.manager-list-row:not(.icon-button):not(.tiny)");
    expect(responsiveCss).toContain("min-height: 48px");
  });

  test("form fields use theme-aware backgrounds", () => {
    expect(baseCss).toContain("--field-bg");
    expect(toolbarCss).toContain("background: var(--field-bg)");
    expect(quickLineFormCss).toContain("background: var(--field-bg)");
    expect(`${toolbarCss}\n${cardRowsCss}\n${quickLineFormCss}`).not.toContain("background: oklch(99% 0.006 82)");
  });

  test("source JS and CSS files stay under the 1000 line budget", () => {
    const srcDir = fileURLToPath(new URL("..", import.meta.url));
    const files = walkFiles(srcDir, (path) => [".css", ".js"].includes(extname(path)));
    const overBudget = files
      .map((path) => ({ path, lines: readFileSync(path, "utf8").split(/\r?\n/).length }))
      .filter(({ lines }) => lines > 1000);

    expect(overBudget).toEqual([]);
  });

  test("rendered buttons declare their button type explicitly", () => {
    expect(rendererSource.match(/<button(?![^>]*\btype=)/g)).toBeNull();
  });
});
