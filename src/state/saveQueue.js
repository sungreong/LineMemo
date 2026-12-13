// At most one write in flight. A change during a write schedules a fresh snapshot.
// Never assign a completed write back to the live editor.
export function createSaveQueue({ write, onError, onSaved, delay = 350 }) {
  let timer;
  let pending = false;
  let running;

  async function drain() {
    while (pending) {
      pending = false;
      try {
        await write();
      } catch (error) {
        pending = true;
        onError(error);
        return false;
      }
      onSaved?.();
    }
    return true;
  }

  function flush() {
    clearTimeout(timer);
    if (!running) {
      running = drain().finally(() => { running = null; });
    }
    return running;
  }

  function scheduleSave({ immediate = false } = {}) {
    pending = true;
    clearTimeout(timer);
    if (immediate) return flush();
    timer = setTimeout(flush, delay);
  }

  return { scheduleSave, flush };
}
