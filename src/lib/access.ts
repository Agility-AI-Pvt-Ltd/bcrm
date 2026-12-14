/**
 * What an account that has not been verified yet may open.
 *
 * One list, used by every place that has to make this decision — the route gate,
 * the sidebar, the user menu. Three copies of it would drift, and the way you
 * find out is a user clicking a link that renders for a moment and then throws
 * them out.
 *
 * Deliberately an allow-list of exact paths rather than a prefix match. It used
 * to allow anything under `/profile/`, which quietly included
 * `/profile/availability` and `/profile/api-management` — pages that read and
 * write organisation settings, for an account nobody has confirmed paid yet.
 *
 * `/profile/change-password` is the one subpage kept open on purpose: someone
 * who thinks their password has leaked must be able to change it while they wait
 * for verification. Everything else waits.
 *
 * The API enforces the same boundary independently (`ENFORCE_ACCOUNT_ENABLED`
 * plus `EnabledUser` on the settings routes), so this list is what stops the
 * page being *drawn*, not what stops the data being read. Both are needed: this
 * one alone would be a client-side check anyone could skip.
 */
const ALLOWED_WHEN_DISABLED = new Set([
  "/plans",
  "/profile",
  "/profile/change-password",
]);

export function isAllowedWhenDisabled(pathname: string): boolean {
  return ALLOWED_WHEN_DISABLED.has(pathname);
}

/** True when this account is still waiting on verification. */
export function isAwaitingVerification(user: { is_enabled: boolean } | null): boolean {
  return user !== null && !user.is_enabled;
}

/**
 * Pages every account can always open: home (leads), the profile and plans. A
 * lapsed account must always be able to pick a plan.
 */
const ALWAYS_OPEN = ["/leads", "/profile", "/plans"] as const;

/**
 * What agents could open before the platform admin decided page by page. Used
 * only while the signed-in user was cached by an older build and carries no
 * `pages` list yet; the next `/auth/me` (fetched on every navigation) replaces
 * it with the admin's real list.
 */
const LEGACY_AGENT_PATHS = [
  "/messages",
  "/properties",
  "/site-visits",
  "/daily-digest",
  "/calendar",
  "/notifications",
  "/follow-ups",
  "/whatsapp-templates",
  "/ai-callback",
  "/voice-flow",
] as const;

function underAny(pathname: string, roots: readonly string[]): boolean {
  return roots.some((root) => pathname === root || pathname.startsWith(`${root}/`));
}

/**
 * May this user open this page?
 *
 * Every other page opens only when the platform admin has switched it on for
 * the agency (`pages`, from `/auth/me`; set in the admin console per account).
 * Pages not switched on stay in the sidebar, faded, and do not open, whether
 * from the menu, a typed URL or an in-page link (`AgentRouteGuard`).
 *
 * A developer session (a developer the platform admin let into this account) is
 * not limited: they are there to debug the whole workspace.
 *
 * This stops a page being drawn. AI Callback and Flow voice are also enforced
 * by the API; the data behind most other pages is shared with Leads, so the API
 * does not filter it by page.
 */
export function canOpen(
  pathname: string,
  user: { acting_developer?: unknown; pages?: string[] | null } | null,
): boolean {
  if (user?.acting_developer) return true;
  if (underAny(pathname, ALWAYS_OPEN)) return true;
  const pages = user?.pages ?? LEGACY_AGENT_PATHS;
  return underAny(pathname, pages);
}

export const NOT_AVAILABLE_HINT = "Not available on your account";
