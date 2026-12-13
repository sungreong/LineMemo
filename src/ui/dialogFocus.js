// Render replaces the DOM, so remember a stable action instead of a detached element.
export function createDialogFocus(root) {
  let previousAction;
  let previousDialog;
  const controls = "button:enabled, input:enabled:not([type=hidden]), select:enabled, textarea:enabled, a[href], summary";
  function beforeRender() {
    if (!root.querySelector || previousDialog) return;
    const trigger = root.ownerDocument.activeElement?.closest("[data-action]");
    previousAction = trigger ? { ...trigger.dataset } : null;
  }

  function afterRender() {
    if (!root.querySelectorAll || !root.ownerDocument) return;
    const dialog = [...root.querySelectorAll(".modal-backdrop")].at(-1);
    if (!dialog) {
      if (previousDialog && previousAction) {
        const button = [...root.querySelectorAll("[data-action]")].find((node) =>
          Object.entries(previousAction).every(([key, value]) => node.dataset[key] === value));
        button?.focus({ preventScroll: true });
      }
      previousDialog = null;
      return;
    }

    for (const sibling of dialog.parentElement.children) sibling.inert = sibling !== dialog;
    previousDialog = dialog;
    const visible = () => [...dialog.querySelectorAll(controls)].filter((el) => el.getClientRects().length);
    dialog.addEventListener("keydown", (event) => {
      if (event.key !== "Tab") return;
      const nodes = visible();
      const first = nodes[0];
      const last = nodes.at(-1);
      if (event.shiftKey ? event.target === first : event.target === last) {
        event.preventDefault();
        (event.shiftKey ? last : first)?.focus();
      }
    });
    queueMicrotask(() => {
      if (dialog.isConnected && !dialog.contains(root.ownerDocument.activeElement)) {
        visible()[0]?.focus({ preventScroll: true });
      }
    });
  }
  return { beforeRender, afterRender };
}
