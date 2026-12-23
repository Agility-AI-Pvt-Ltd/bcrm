import { useSyncExternalStore } from "react";

/**
 * The page somebody has clicked but which has not appeared yet.
 *
 * Next.js keeps the old page on screen until the new one is ready, so a click
 * looks ignored for as long as that takes. This lets the menu and the page area
 * answer the click at once. Set by `instrumentation-client.ts`, which Next.js
 * calls at the start of every page change.
 */
export type PendingPage = {
  /** Where they were when they clicked. */
  from: string;
  /** Where they are going. */
  to: string;
  /** True once it has taken long enough to be worth a loading view. */
  slow: boolean;
};

/** Pages already fetched open sooner than this; a loading view would only flash. */
const SLOW_AFTER_MS = 100;

let pending: PendingPage | null = null;
let slowTimer: number | undefined;
const listeners = new Set<() => void>();

function set(next: PendingPage | null) {
  if (pending === next) return;
  pending = next;
  for (const listener of [...listeners]) listener();
}

export function startPendingPage(from: string, to: string) {
  if (pending?.from === from && pending.to === to) return;
  window.clearTimeout(slowTimer);
  if (from === to) {
    set(null);
    return;
  }
  set({ from, to, slow: false });
  slowTimer = window.setTimeout(() => {
    if (pending) set({ ...pending, slow: true });
  }, SLOW_AFTER_MS);
}

export function clearPendingPage() {
  window.clearTimeout(slowTimer);
  set(null);
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** The page on its way, or null. `pathname` is the page on screen: once that
 * changes, whatever was pending has arrived (or was redirected). */
export function usePendingPage(pathname: string): PendingPage | null {
  const current = useSyncExternalStore(
    subscribe,
    () => pending,
    () => null,
  );
  return current?.from === pathname ? current : null;
}
