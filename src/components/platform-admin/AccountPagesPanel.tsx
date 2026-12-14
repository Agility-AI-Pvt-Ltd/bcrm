"use client";

import { useState } from "react";
import { failureText } from "@/lib/api";
import { type FeatureGrant, fetchAccountFeatures, setAccountFeature } from "@/lib/adminApi";

/**
 * Which workspace pages this agency can open, one switch each.
 *
 * Leads (home), Profile and Plans are always open and not listed. A page that is
 * off stays in the agency's sidebar, faded, and does not open. Changes apply on
 * the agent's next click: the app re-reads their access on every navigation.
 * AI calling and Flow voice have their own switches above, which also open
 * their pages.
 *
 * Loaded on demand, so the account list does not ask once per row.
 */
export default function AccountPagesPanel({
  userId,
  name,
  note,
}: {
  userId: string;
  name: string;
  note?: string;
}) {
  const [open, setOpen] = useState(false);
  const [pages, setPages] = useState<FeatureGrant[] | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState("");

  const apply = (items: FeatureGrant[]) => setPages(items.filter((item) => item.kind === "page"));

  const toggle = async () => {
    const next = !open;
    setOpen(next);
    if (next && pages === null) {
      setError("");
      try {
        apply((await fetchAccountFeatures(userId)).items);
      } catch (err) {
        setError(failureText(err, "Could not load this account's pages."));
      }
    }
  };

  const setPage = async (feature: string, allowed: boolean) => {
    setBusy(feature);
    setError("");
    try {
      apply((await setAccountFeature(userId, feature, allowed, note)).items);
    } catch (err) {
      setError(failureText(err, "Could not change that page."));
    } finally {
      setBusy(null);
    }
  };

  const setAll = async (allowed: boolean) => {
    for (const page of pages || []) {
      if (page.allowed !== allowed) await setPage(page.feature, allowed);
    }
  };

  const onCount = (pages || []).filter((page) => page.allowed).length;

  return (
    <div className="mt-3 rounded-xl border border-gray-100 bg-gray-50 p-4 dark:border-gray-800 dark:bg-white/[0.02]">
      <button
        type="button"
        onClick={() => void toggle()}
        aria-expanded={open}
        className="flex w-full items-center justify-between text-left"
      >
        <span>
          <span className="block text-sm font-medium text-gray-800 dark:text-white/90">Pages</span>
          <span className="mt-0.5 block text-xs text-gray-500">
            {pages === null
              ? "Which sidebar pages this agency can open. Leads, Profile and Plans are always open."
              : `${onCount} of ${pages.length} pages on. Leads, Profile and Plans are always open.`}
          </span>
        </span>
        <span className="text-xs text-brand-600 dark:text-brand-400">{open ? "Hide" : "Show"}</span>
      </button>

      {open ? (
        <div className="mt-3">
          {error ? (
            <p className="mb-2 text-xs text-error-500" role="alert">
              {error}
            </p>
          ) : null}
          {pages === null && !error ? <p className="text-xs text-gray-500">Loading…</p> : null}
          {pages && pages.length > 0 ? (
            <>
              <div className="mb-2 flex gap-3 text-xs">
                <button
                  type="button"
                  disabled={busy !== null}
                  onClick={() => void setAll(true)}
                  className="text-brand-600 hover:underline disabled:opacity-50 dark:text-brand-400"
                >
                  All on
                </button>
                <button
                  type="button"
                  disabled={busy !== null}
                  onClick={() => void setAll(false)}
                  className="text-gray-600 hover:underline disabled:opacity-50 dark:text-gray-300"
                >
                  All off
                </button>
              </div>
              <ul className="grid gap-2 sm:grid-cols-2">
                {pages.map((page) => (
                  <li
                    key={page.feature}
                    className="flex items-center gap-3 rounded-lg bg-white px-3 py-2 dark:bg-white/[0.03]"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="text-sm text-gray-800 dark:text-white/90">{page.label}</p>
                      <p className="truncate text-xs text-gray-500" title={page.description}>
                        {page.description}
                      </p>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={page.allowed}
                      aria-label={`${page.label} page for ${name}`}
                      disabled={busy !== null}
                      onClick={() => void setPage(page.feature, !page.allowed)}
                      className={`relative inline-flex h-6 w-10 shrink-0 items-center rounded-full transition disabled:opacity-50 ${
                        page.allowed ? "bg-brand-500" : "bg-gray-300 dark:bg-gray-700"
                      }`}
                    >
                      <span
                        className={`inline-block h-4 w-4 rounded-full bg-white shadow transition ${
                          page.allowed ? "translate-x-5" : "translate-x-1"
                        }`}
                      />
                    </button>
                  </li>
                ))}
              </ul>
            </>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
