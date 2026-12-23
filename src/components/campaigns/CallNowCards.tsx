"use client";

/**
 * "Call now": the next few people to phone, as cards an agent can act on
 * without opening anything — who, what they last said, what they want, why
 * they are on the list, how long they have waited, and Call / Chat.
 *
 * Callback requests come first (the customer asked for a call), then everyone
 * who replied and was never phoned, longest wait first (the server's order).
 * Every line is read from the lead; a line with nothing behind it is left out
 * rather than guessed.
 */

import { useEffect, useMemo, useState } from "react";
import Badge from "@/components/ui/badge/Badge";
import CallOutcomePicker, { type CallLogInput } from "@/components/campaigns/CallOutcomePicker";
import SendToMyWhatsApp from "@/components/campaigns/SendToMyWhatsApp";
import { BAND_LABELS, bandBadgeColor, interestLabel, knownBand } from "@/lib/inbox";
import { listLeads, type Lead } from "@/lib/outreach";

const SHOWN = 3;
const DAY_MS = 24 * 60 * 60 * 1000;

/** "+91 75052 14520" for an Indian mobile, the digits as given otherwise. */
export function phoneLabel(phone: string | null): string {
  const digits = (phone || "").replace(/\D/g, "");
  if (digits.length === 12 && digits.startsWith("91")) {
    return `+91 ${digits.slice(2, 7)} ${digits.slice(7)}`;
  }
  if (digits.length === 10) return `+91 ${digits.slice(0, 5)} ${digits.slice(5)}`;
  return phone || "";
}

/** "3d 04h 12m 15s", "04h 05m 15s", "12m 03s". */
export function waitedLabel(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const days = Math.floor(total / 86400);
  const hours = Math.floor((total % 86400) / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const seconds = total % 60;
  const pad = (n: number) => String(n).padStart(2, "0");
  if (days > 0) return `${days}d ${pad(hours)}h ${pad(minutes)}m ${pad(seconds)}s`;
  if (hours > 0) return `${pad(hours)}h ${pad(minutes)}m ${pad(seconds)}s`;
  return `${pad(minutes)}m ${pad(seconds)}s`;
}

/** Why this person is on the call list, from what the CRM knows. */
export function callReasons(lead: Lead): string[] {
  const reasons: string[] = [];
  if (lead.callback_requested_at) reasons.push("asked for a callback");
  const outcome = lead.last_call?.outcome;
  if (outcome === "interested") reasons.push("called before, said interested");
  if (outcome === "call_back") reasons.push("asked to be called back");
  if (outcome === "not_picked" && lead.last_call?.attempts) {
    const times = lead.last_call.attempts;
    reasons.push(`didn't pick up ${times === 1 ? "once" : `${times} times`}`);
  }
  if (lead.visit_missed) reasons.push("visit missed");
  if (!reasons.length && lead.needs_call) reasons.push("replied, never phoned");
  return reasons;
}

/** When the wait started: the callback request, else their last reply. */
function waitingSince(lead: Lead): number | null {
  const value = lead.callback_requested_at || lead.last_reply_at;
  const at = value ? new Date(value).getTime() : Number.NaN;
  return Number.isNaN(at) ? null : at;
}

export default function CallNowCards({
  refreshKey,
  waitingCount,
  needsCallCount,
  marking,
  onSeeAll,
  onOpen,
  onLogCall,
}: {
  refreshKey: number;
  /** Callback requests not yet phoned (the whole list, every period). */
  waitingCount: number;
  /** Replied and never phoned (the whole list, every period). */
  needsCallCount: number;
  /** The lead id whose call is being saved, or "". */
  marking: string;
  onSeeAll: (list: "waiting" | "needs_call") => void;
  /** Open the customer's profile and chat. */
  onOpen: (lead: Lead) => void;
  onLogCall: (lead: Lead, input: CallLogInput) => Promise<boolean>;
}) {
  const [leads, setLeads] = useState<Lead[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [asked, owed] = await Promise.all([
          listLeads({ awaitingCallback: true, limit: SHOWN }),
          listLeads({ needsCall: true, limit: SHOWN * 2 }),
        ]);
        if (cancelled) return;
        const seen = new Set<string>();
        const picked: Lead[] = [];
        for (const lead of [...asked.items, ...owed.items]) {
          if (seen.has(lead.id)) continue;
          seen.add(lead.id);
          picked.push(lead);
        }
        setLeads(picked.slice(0, SHOWN));
        setFailed(false);
      } catch {
        if (!cancelled) setFailed(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [refreshKey]);

  // One clock for every card, so the timers tick together.
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const total = waitingCount + needsCallCount;
  const links = useMemo(
    () =>
      [
        waitingCount > 0
          ? { key: "waiting" as const, label: `${waitingCount} asked for a call` }
          : null,
        needsCallCount > 0
          ? { key: "needs_call" as const, label: `${needsCallCount} never phoned` }
          : null,
      ].filter((item): item is { key: "waiting" | "needs_call"; label: string } => item !== null),
    [waitingCount, needsCallCount],
  );

  return (
    <section className="mb-6">
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-lg font-semibold text-gray-900 dark:text-white/90">Call now</h2>
        {links.length ? (
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
            <span className="text-gray-500 dark:text-gray-400">See all {total} waiting:</span>
            {links.map((link) => (
              <button
                key={link.key}
                type="button"
                onClick={() => onSeeAll(link.key)}
                className="font-medium text-brand-600 hover:text-brand-700 dark:text-brand-400"
              >
                {link.label}
              </button>
            ))}
          </div>
        ) : null}
      </div>

      {failed ? (
        <p className="rounded-2xl border border-gray-200 bg-white p-5 text-sm text-gray-500 dark:border-gray-800 dark:bg-white/[0.03]">
          Could not load the call list. Refresh to try again.
        </p>
      ) : leads === null ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: SHOWN }, (_, index) => (
            <div
              key={index}
              className="h-64 animate-pulse rounded-2xl border border-gray-200 bg-white dark:border-gray-800 dark:bg-white/[0.03]"
            />
          ))}
        </div>
      ) : leads.length === 0 ? (
        <p className="rounded-2xl border border-gray-200 bg-white p-5 text-sm text-gray-500 dark:border-gray-800 dark:bg-white/[0.03]">
          Nobody is waiting for a call. Everyone who replied has been phoned.
        </p>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {leads.map((lead) => (
            <CallCard
              key={lead.id}
              lead={lead}
              now={now}
              busy={marking === lead.id}
              onOpen={onOpen}
              onLogCall={onLogCall}
            />
          ))}
        </div>
      )}
    </section>
  );
}

function CallCard({
  lead,
  now,
  busy,
  onOpen,
  onLogCall,
}: {
  lead: Lead;
  now: number;
  busy: boolean;
  onOpen: (lead: Lead) => void;
  onLogCall: (lead: Lead, input: CallLogInput) => Promise<boolean>;
}) {
  const since = waitingSince(lead);
  const waited = since === null ? null : now - since;
  // A day or more is overdue: red. Under a day: amber.
  const overdue = waited !== null && waited >= DAY_MS;
  const band = knownBand(lead.interest_band);
  const wants = [lead.bhk, lead.preferred_location, lead.budget_label].filter(Boolean).join(" · ");
  const reasons = callReasons(lead);
  const digits = (lead.phone || "").replace(/\D/g, "");
  const repliedAt = lead.last_reply_at ? new Date(lead.last_reply_at).getTime() : Number.NaN;
  // WhatsApp lets a business reply freely for 24 hours after the customer's
  // last message; after that only an approved template can be sent.
  const windowLeft = Number.isNaN(repliedAt) ? 0 : repliedAt + DAY_MS - now;

  return (
    <article
      className={`flex flex-col rounded-2xl border bg-white p-5 dark:bg-white/[0.03] ${
        overdue
          ? "border-error-300 dark:border-error-500/40"
          : "border-warning-300 dark:border-warning-500/40"
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <h3 className="min-w-0 truncate text-lg font-semibold text-gray-900 dark:text-white/90">
          {lead.name || phoneLabel(lead.phone) || "Unnamed"}
        </h3>
        {band && lead.intent_score !== null ? (
          <span className="shrink-0" title={interestLabel(lead.intent_score, band)}>
            <Badge color={bandBadgeColor(band)} size="sm">
              {BAND_LABELS[band]} {lead.intent_score}
            </Badge>
          </span>
        ) : null}
      </div>

      {lead.last_reply_text ? (
        <p
          className="mt-2 line-clamp-2 text-base text-gray-800 dark:text-gray-200"
          title={lead.last_reply_text}
        >
          “{lead.last_reply_text}”
        </p>
      ) : null}
      {wants ? <p className="mt-2 text-sm text-gray-500 dark:text-gray-400">{wants}</p> : null}
      {reasons.length ? (
        <p className="mt-2 text-sm text-gray-500 dark:text-gray-400">Why: {reasons.join(", ")}</p>
      ) : null}

      {waited !== null ? (
        <p
          className={`mt-3 rounded-lg px-3 py-2 text-sm ${
            overdue
              ? "bg-error-50 text-error-700 dark:bg-error-500/10 dark:text-error-300"
              : "bg-warning-50 text-warning-700 dark:bg-warning-500/10 dark:text-warning-300"
          }`}
        >
          Waiting <span className="font-semibold tabular-nums">{waitedLabel(waited)}</span>
        </p>
      ) : null}

      {windowLeft > 0 ? (
        <p className="mt-3 text-sm text-gray-500 dark:text-gray-400">
          Free WhatsApp reply window closes in{" "}
          {windowLeft >= 60 * 60 * 1000
            ? `${Math.floor(windowLeft / (60 * 60 * 1000))}h`
            : `${Math.max(1, Math.floor(windowLeft / 60000))}m`}
        </p>
      ) : null}

      <div className="mt-auto pt-4">
        <div className="flex gap-3">
          {digits ? (
            <a
              href={`tel:+${digits.length === 10 ? `91${digits}` : digits}`}
              className="flex-1 rounded-xl bg-brand-600 px-4 py-3 text-center text-sm font-semibold text-white transition hover:bg-brand-700"
            >
              Call {phoneLabel(lead.phone)}
            </a>
          ) : null}
          <button
            type="button"
            onClick={() => onOpen(lead)}
            className="rounded-xl border border-gray-300 px-5 py-3 text-sm font-medium text-gray-700 transition hover:bg-gray-50 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-white/[0.03]"
          >
            Chat
          </button>
        </div>
        <div className="mt-2">
          <SendToMyWhatsApp lead={lead} variant="wide" />
        </div>
        <div className="mt-2 flex items-center justify-between gap-2 text-xs text-gray-500">
          <span>After the call:</span>
          <CallOutcomePicker lead={lead} busy={busy} urgent onLog={onLogCall} />
        </div>
      </div>
    </article>
  );
}
