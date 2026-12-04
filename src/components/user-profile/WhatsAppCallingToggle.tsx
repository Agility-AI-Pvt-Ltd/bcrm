"use client";

import { useEffect, useState } from "react";
import {
  ApiError,
  getWhatsAppCalling,
  setWhatsAppCalling,
  type WhatsAppCallingState,
} from "@/lib/auth";

/* "Customers can call you on WhatsApp — the AI answers."
 *
 * Shown only on a connected number. The switch shows or hides the call button in the
 * customer's WhatsApp chat (a Meta setting on the number), and every call that comes in
 * through it is answered by the same AI that makes phone calls. Kept out of
 * MetaWhatsAppConnect so that card stays about the connection itself. */
export default function WhatsAppCallingToggle() {
  const [state, setState] = useState<WhatsAppCallingState | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    let alive = true;
    getWhatsAppCalling()
      .then((next) => {
        if (alive) setState(next);
      })
      .catch((err) => {
        if (alive) {
          setError(err instanceof ApiError ? err.message : "Could not read the call setting.");
        }
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, []);

  async function toggle() {
    if (!state) return;
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const next = await setWhatsAppCalling(!state.enabled);
      setState(next);
      setNotice(next.message ?? "");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not change the call setting.");
    } finally {
      setSaving(false);
    }
  }

  // Nothing to show until we know, and nothing at all while the server has WhatsApp
  // calls switched off (WHATSAPP_CALLS_ENABLED=false) and the number is not already
  // taking calls: a switch nobody can turn on is clutter.
  if (loading || (state && !state.available && !state.enabled)) return null;

  const enabled = state?.enabled ?? false;
  const disabled = saving || !state?.connected;

  return (
    <div className="mt-3 rounded-lg border border-gray-200 p-3 dark:border-gray-700">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="text-sm font-medium text-gray-800 dark:text-white/90">
            WhatsApp calls answered by AI
          </p>
          <p className="mt-1 max-w-xl text-sm text-gray-600 dark:text-gray-300">
            Customers see a call button in your WhatsApp chat. When they tap it, the AI picks
            up, asks what they need and saves their budget, BHK and area to the lead.
          </p>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={enabled}
          aria-label="WhatsApp calls answered by AI"
          disabled={disabled}
          onClick={() => void toggle()}
          className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition disabled:opacity-60 ${
            enabled ? "bg-brand-500" : "bg-gray-300 dark:bg-gray-700"
          }`}
        >
          <span
            className={`inline-block h-5 w-5 rounded-full bg-white shadow transition ${
              enabled ? "translate-x-6" : "translate-x-1"
            }`}
          />
        </button>
      </div>

      <div aria-live="polite">
        {notice ? <p className="mt-2 text-sm text-success-600">{notice}</p> : null}
        {error ? <p className="mt-2 text-sm text-error-600">{error}</p> : null}
      </div>
    </div>
  );
}
