import { expect, test } from "bun:test";
import { createStickyLayout } from "./stickyLayout.js";

test("sticky offset tracks toolbar resizing and disconnects replaced toolbars", () => {
  const previousObserver = globalThis.ResizeObserver;
  const previousStyle = globalThis.getComputedStyle;
  const observed = [];
  let toolbarHeight = 52;
  let offset;
  let toolbar = { getBoundingClientRect: () => ({ height: toolbarHeight }) };
  const workspace = { style: { setProperty: (_key, value) => { offset = value; } } };
  globalThis.getComputedStyle = () => ({ rowGap: "8px" });
  globalThis.ResizeObserver = class {
    constructor(callback) { this.callback = callback; observed.push(this); }
    observe(element) { this.element = element; }
    disconnect() { this.disconnected = true; }
  };
  try {
    const sync = createStickyLayout({ querySelector: (selector) => selector === ".toolbar" ? toolbar : workspace });
    sync();
    expect(offset).toBe("60px");
    toolbarHeight = 104;
    observed[0].callback();
    expect(offset).toBe("112px");
    const oldToolbar = toolbar;
    toolbar = { getBoundingClientRect: () => ({ height: 64 }) };
    sync();
    expect(observed[0].disconnected).toBe(true);
    expect(observed[0].element).toBe(oldToolbar);
    expect(observed[1].element).toBe(toolbar);
    expect(offset).toBe("72px");
    toolbar = null; // Lock screen: release the observer without querying geometry.
    sync();
    expect(observed[1].disconnected).toBe(true);
    expect(observed).toHaveLength(2);
  } finally {
    globalThis.ResizeObserver = previousObserver;
    globalThis.getComputedStyle = previousStyle;
  }
});
