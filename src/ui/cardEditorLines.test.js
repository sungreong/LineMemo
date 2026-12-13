import { describe, expect, test } from "bun:test";
import { renderCardEditorLine } from "./cardEditorLines.js";

describe("card editor line accordion", () => {
  test("renders one spacious editable line with clear metadata", () => {
    const html = renderCardEditorLine({
      id: "line-1",
      label: "관리자 계정",
      value: "secret-value",
      group: "운영 로그인",
      type: "text",
      secret: true,
      expiresAt: "2026-12-31"
    }, 0, 2, { expanded: "line-1", groups: ["운영 로그인", "개발 계정"] });

    expect(html).toContain("data-editor-line-details");
    expect(html).toContain("name=\"card-editor-lines\"");
    expect(html).toContain("open");
    expect(html).toContain("복사할 값");
    expect(html).toContain('data-set-kind="editor"');
    expect(html).toContain('data-set-choice');
    expect(html).toContain('value="개발 계정"');
    expect(html).toContain("새 세트 만들기");
    expect(html).toContain("값 가리기");
    expect(html.split("</summary>")[0]).not.toContain("secret-value");
    expect(html.split("</summary>")[0]).toContain("가려진 값");
  });
});
