import { clearPendingPage, startPendingPage } from "@/lib/pendingPage";

/**
 * Shows at once that a page is on its way (`pendingPage`), and rescues page
 * changes that never finish.
 *
 * Next.js fetches the next page in the background and puts no time limit on it.
 * When that request stalls (a laptop waking from sleep, a network that dropped
 * without closing its connections) the click does nothing at all, and clicking
 * again only cancels the wait and starts another. A refresh was the only way
 * out, because it loads the page over a new connection.
 *
 * So the browser does that load itself when a page change has not landed in
 * time. Next.js calls `onRouterTransitionStart` for every link and router.push,
 * which covers the sidebar and every other link, not only the menu.
 */

const GIVE_UP_AFTER_MS = 5_000;

let waiting: { target: string; timer: number } | null = null;

function stopWaiting() {
  if (waiting) window.clearTimeout(waiting.timer);
  waiting = null;
}

const pageOf = (url: URL) => url.pathname + url.search;

export function onRouterTransitionStart(href: string, type: "push" | "replace" | "traverse") {
  const target = new URL(href, window.location.href);
  const from = pageOf(new URL(window.location.href));

  // Back and forward have already changed the address, and a link to the page
  // already open has nowhere to go.
  if (type === "traverse" || target.origin !== window.location.origin || pageOf(target) === from) {
    stopWaiting();
    clearPendingPage();
    return;
  }

  startPendingPage(window.location.pathname, target.pathname);

  // Clicking the same link again must not push the deadline back.
  if (waiting?.target === target.href) return;

  stopWaiting();
  const timer = window.setTimeout(() => {
    waiting = null;
    // The address changes when the new page appears, so an unchanged one means
    // the click is still stuck. Offline, a reload would only lose this page.
    const stuck = pageOf(new URL(window.location.href)) === from;
    if (!stuck) return;
    if (!navigator.onLine) {
      clearPendingPage();
      return;
    }
    // Drop the stalled requests first: they hold the browser's connections to
    // this site, and the new page would queue behind them.
    window.stop();
    window.location.assign(target.href);
  }, GIVE_UP_AFTER_MS);
  waiting = { target: target.href, timer };
}
