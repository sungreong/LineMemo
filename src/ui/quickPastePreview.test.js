import { describe, expect, test } from "bun:test";
import { DEFAULT_SPLIT_PATTERN, parsePasteItems } from "../domain.js";
import { buildQuickPastePreview, renderQuickPastePreview } from "./quickPastePreview.js";

describe("quick paste preview", () => {
  test("uses the same line split count as quick paste parsing", () => {
    const text = "alpha\nbeta\n\npassword = hidden";
    const preview = buildQuickPastePreview({ text, splitMode: "line", baseLabel: "A" });
    const parsed = parsePasteItems(text, { splitMode: "line" }).filter((item) => item.type !== "divider");

    expect(preview.count).toBe(parsed.length);
    expect(preview.itemLabel).toBe("줄");
    expect(preview.splitLabel).toBe("줄바꿈");
    expect(preview.group).toBe("");
    expect(preview.samples.map((item) => item.label)).toEqual(["A.1", "A.2", "password"]);
    expect(preview.sensitiveCount).toBe(1);
    expect(preview.samples.at(-1).value).toBe("가리기 권장");
  });

  test("uses the same pattern split count as quick paste parsing", () => {
    const text = `first block\nkept\n${DEFAULT_SPLIT_PATTERN}\nsecond block`;
    const preview = buildQuickPastePreview({ text, splitMode: "pattern", splitPattern: DEFAULT_SPLIT_PATTERN });
    const parsed = parsePasteItems(text, { splitMode: "pattern", splitPattern: DEFAULT_SPLIT_PATTERN }).filter((item) => item.type !== "divider");

    expect(preview.count).toBe(parsed.length);
    expect(preview.itemLabel).toBe("항목");
    expect(preview.splitLabel).toBe(`패턴 ${DEFAULT_SPLIT_PATTERN}`);
    expect(preview.samples.map((item) => item.value)).toEqual(["first block\nkept", "second block"]);
  });

  test("renders nothing visible for empty text and escapes samples", () => {
    expect(buildQuickPastePreview({ text: "   " })).toEqual({ empty: true, count: 0, samples: [], sensitiveCount: 0 });
    const html = renderQuickPastePreview({ text: "<script>x</script>", splitMode: "line" });

    expect(html).toContain("quick-paste-preview");
    expect(html).toContain("1줄 저장");
    expect(html).toContain("&lt;script&gt;x&lt;/script&gt;");
    expect(html).not.toContain("<script>x</script>");
  });

  test("shows the copy set name in the preview", () => {
    const preview = buildQuickPastePreview({ text: "id = lee\npw = secret", group: "로그인" });
    const html = renderQuickPastePreview({ text: "id = lee\npw = secret", group: "로그인" });

    expect(preview.group).toBe("로그인");
    expect(html).toContain("세트: 로그인");
  });

  test("shows when every pasted value will be hidden", () => {
    const preview = buildQuickPastePreview({ text: "password = secret", splitMode: "line", secret: true });
    expect(preview.hidden).toBe(true);
    expect(preview.samples[0].value).toBe("저장 후 숨김");
    expect(renderQuickPastePreview({ text: "password = secret", splitMode: "line", secret: true })).toContain("모든 값 숨김");
  });
});
