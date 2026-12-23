"use client";

/**
 * "Send to my WhatsApp": this customer's details on the agent's own phone, where
 * the number is one tap from a call. For an agent working on a laptop, whose
 * Call button has nothing to dial with.
 *
 * Goes to the number saved as "Daily digest WhatsApp" in Edit profile.
 */

import Link from "next/link";
import { useEffect, useState } from "react";
import { ApiError } from "@/lib/api";
import { sendLeadToMyWhatsApp, type Lead } from "@/lib/outreach";

type State =
  | { at: "idle" | "sending" | "sent" }
  | { at: "failed"; message: string; needsNumber: boolean };

const STYLES = {
  /** Under the Call button on a "Call now" card. */
  wide: "w-full rounded-xl border border-success-300 px-4 py-2.5 text-sm font-medium text-success-700 hover:bg-success-50 dark:border-success-500/40 dark:text-success-400 dark:hover:bg-success-500/10",
  /** Beside the number in a list. */
  pill: "whitespace-nowrap rounded-full border border-success-300 px-2 py-0.5 text-xs font-medium text-success-700 hover:bg-success-50 dark:border-success-500/40 dark:text-success-400 dark:hover:bg-success-500/10",
};

export default function SendToMyWhatsApp({
  lead,
  variant = "pill",
}: {
  lead: Lead;
  variant?: keyof typeof STYLES;
}) {
  const [state, setState] = useState<State>({ at: "idle" });

  // "Sent" shows long enough to be read, then the button can be used again.
  useEffect(() => {
    if (state.at !== "sent") return;
    const timer = window.setTimeout(() => setState({ at: "idle" }), 5000);
    return () => window.clearTimeout(timer);
  }, [state]);

  if ((lead.phone || "").replace(/\D/g, "").length < 10) return null;

  const send = async () => {
    setState({ at: "sending" });
    try {
      await sendLeadToMyWhatsApp(lead.id);
      setState({ at: "sent" });
    } catch (error) {
      const known = error instanceof ApiError ? error : null;
      const details = known?.details as { reason?: string } | null | undefined;
      setState({
        at: "failed",
        message: known?.message || "Could not send. Check your connection and try again.",
        needsNumber: details?.reason === "no_number",
      });
    }
  };

  const label =
    state.at === "sending"
      ? "Sending…"
      : state.at === "sent"
        ? "Sent to your WhatsApp ✓"
        : variant === "wide"
          ? "Send to my WhatsApp"
          : "Send to my phone";

  return (
    <span
      className={variant === "wide" ? "block" : "inline-flex flex-col items-start gap-1"}
      // Some lists open the customer's profile when a row is clicked.
      onClick={(event) => event.stopPropagation()}
    >
      <button
        type="button"
        disabled={state.at === "sending" || state.at === "sent"}
        onClick={() => void send()}
        title="Send this customer's name, number and requirements to your own WhatsApp, to call from your phone"
        className={`transition disabled:opacity-70 ${STYLES[variant]}`}
      >
        <span aria-live="polite">{label}</span>
      </button>
      {state.at === "failed" ? (
        <span
          role="alert"
          className="mt-1 block max-w-[16rem] text-xs text-error-600 dark:text-error-400"
        >
          {state.message}{" "}
          {state.needsNumber ? (
            <Link href="/profile" className="font-medium underline">
              Open Edit profile
            </Link>
          ) : null}
        </span>
      ) : null}
    </span>
  );
}
