import { describe, expect, test } from "bun:test";
import { DEFAULT_SPLIT_PATTERN } from "../domain.js";
import { buildNewCardCaptureSummary, renderNewCardCaptureStatus } from "./captureFormPreview.js";

describe("new card capture preview", () => {
  test("uses the first pasted line as the automatic card name", () => {
    const summary = buildNewCardCaptureSummary({ text: "server = prod\npassword = hidden" });

    expect(summary.count).toBe(2);
    expect(summary.itemLabel).toBe("줄");
    expect(summary.title).toBe("server = prod");
    expect(summary.automaticTitle).toBe(true);
    expect(summary.labelDetected).toBe(true);
  });

  test("prefers a manually entered card name", () => {
    const html = renderNewCardCaptureStatus({ text: "value", title: "운영 계정" });

    expect(html).toContain("1줄 저장");
    expect(html).toContain("카드 이름: 운영 계정");
    expect(html).not.toContain("자동 이름");
  });

  test("uses pattern item terminology and escapes generated titles", () => {
    const html = renderNewCardCaptureStatus({
      text: `<first>\n${DEFAULT_SPLIT_PATTERN}\nsecond`,
      splitMode: "pattern",
      splitPattern: DEFAULT_SPLIT_PATTERN
    });

    expect(html).toContain("2항목 저장");
    expect(html).toContain("&lt;first&gt;");
    expect(html).not.toContain("<first>");
  });
});
