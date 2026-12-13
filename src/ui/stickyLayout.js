// The sidebar must stick inside the full-height workbench, not its short wrapper.
// Measure the toolbar because its height changes with window width and text size.
export function createStickyLayout(root) {
  let observer;
  return function syncStickyLayout() {
    observer?.disconnect();
    if (typeof ResizeObserver === "undefined") return;
    const toolbar = root.querySelector?.(".toolbar");
    const workspace = root.querySelector?.(".workspace");
    if (!toolbar || !workspace) return;
    const update = () => {
      const gap = parseFloat(getComputedStyle(workspace).rowGap) || 0;
      workspace.style.setProperty("--toolbar-offset", `${Math.ceil(toolbar.getBoundingClientRect().height + gap)}px`);
    };
    update();
    observer = new ResizeObserver(update);
    observer.observe(toolbar);
  };
}
