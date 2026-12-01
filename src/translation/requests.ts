// Serialize native sessions; a newer toggle cancels both current and waiting work.
export function translationRequests(cancelCurrent: () => void) {
  let revision = 0;
  let running: Promise<void> | null = null;
  return {
    cancel() { revision++; cancelCurrent(); },
    async start(task: () => Promise<void>) {
      const current = ++revision;
      if (running) { cancelCurrent(); await running; }
      if (current !== revision) return;
      const next = task();
      running = next;
      try { await next; }
      finally { if (running === next) running = null; }
    },
  };
}
