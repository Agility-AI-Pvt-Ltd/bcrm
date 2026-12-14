"use client";

/**
 * The page the emailed setup link opens. Only the admin's real inbox gets the
 * link, so reaching this page is what proves the email is theirs.
 *
 * 1. Scan the QR code with an authenticator app (or type the key in).
 * 2. Choose a password, if this is a new admin.
 * 3. Enter the 6-digit code the app shows, to prove the scan worked.
 * 4. Save the recovery codes, shown once.
 */

import { useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ApiError } from "@/lib/api";
import { completeAdminSetup, getAdminSetup, type AdminSetup } from "@/lib/adminApi";

const MIN_PASSWORD_LENGTH = 12;

const input =
  "mt-1.5 w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm text-gray-900 outline-none focus:border-brand-500 dark:border-gray-700 dark:bg-gray-900 dark:text-white";

export default function AdminSetupClient() {
  const token = useSearchParams().get("token") || "";
  const [setup, setSetup] = useState<AdminSetup | null>(null);
  const [loadError, setLoadError] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [code, setCode] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [recoveryCodes, setRecoveryCodes] = useState<string[] | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!token) return;
    let alive = true;
    getAdminSetup(token)
      .then((next) => {
        if (alive) setSetup(next);
      })
      .catch((err) => {
        if (alive) {
          setLoadError(
            err instanceof ApiError ? err.message : "Could not open this setup link.",
          );
        }
      });
    return () => {
      alive = false;
    };
  }, [token]);

  const onSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!setup) return;
    setError("");
    if (setup.needs_password) {
      if (password.length < MIN_PASSWORD_LENGTH) {
        setError(`Choose a password of at least ${MIN_PASSWORD_LENGTH} characters.`);
        return;
      }
      if (password !== confirm) {
        setError("The two passwords do not match.");
        return;
      }
    }
    setSubmitting(true);
    try {
      const done = await completeAdminSetup(
        token,
        code.trim(),
        setup.needs_password ? password : undefined,
      );
      setRecoveryCodes(done.recovery_codes);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not finish setup.");
    } finally {
      setSubmitting(false);
    }
  };

  const copyCodes = async () => {
    if (!recoveryCodes) return;
    try {
      await navigator.clipboard.writeText(recoveryCodes.join("\n"));
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center px-4 py-12">
      <div className="w-full max-w-md">
        <div className="mb-8 text-center">
          <p className="text-xs font-semibold uppercase tracking-wide text-brand-500">
            EstateFlow
          </p>
          <h1 className="mt-2 text-2xl font-semibold text-gray-900 dark:text-white/90">
            Set up two-step sign-in
          </h1>
          {setup ? (
            <p className="mt-2 text-sm text-gray-500 dark:text-gray-400">
              Admin account <span className="font-medium">{setup.email}</span>
            </p>
          ) : null}
        </div>

        <div className="rounded-2xl border border-gray-200 bg-white p-6 dark:border-gray-800 dark:bg-white/[0.03]">
          {!token || loadError ? (
            <p className="text-sm text-error-500" role="alert">
              {loadError || "This page needs the link from your setup email."}
            </p>
          ) : recoveryCodes ? (
            <>
              <p className="text-sm font-medium text-gray-800 dark:text-white/90">
                Two-step sign-in is on.
              </p>
              <p className="mt-2 text-sm text-gray-600 dark:text-gray-300">
                Save these recovery codes somewhere safe, such as a password manager. Each one
                signs you in once if you lose your phone. They will not be shown again.
              </p>
              <ul className="mt-4 grid grid-cols-2 gap-2 rounded-lg bg-gray-50 p-4 font-mono text-sm text-gray-800 dark:bg-gray-900 dark:text-white/90">
                {recoveryCodes.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
              <button
                type="button"
                onClick={() => void copyCodes()}
                className="mt-3 w-full rounded-lg border border-gray-300 px-4 py-2.5 text-sm font-medium text-gray-700 hover:bg-gray-50 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-white/5"
              >
                {copied ? "Copied" : "Copy codes"}
              </button>
              <Link
                href="/admin/login"
                className="mt-3 block w-full rounded-lg bg-brand-500 px-4 py-2.5 text-center text-sm font-medium text-white hover:bg-brand-600"
              >
                I saved them — sign in
              </Link>
            </>
          ) : !setup ? (
            <p className="text-sm text-gray-500">Opening your setup link…</p>
          ) : (
            <form onSubmit={onSubmit}>
              <p className="text-sm font-medium text-gray-800 dark:text-white/90">
                1. Scan this with your authenticator app
              </p>
              <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                Google Authenticator, Microsoft Authenticator or Authy.
              </p>
              {setup.qr_svg ? (
                <div className="mt-3 flex justify-center">
                  {/* An inline SVG data URL: nothing for next/image to optimise. */}
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    alt="QR code for your authenticator app"
                    width={200}
                    height={200}
                    className="rounded-lg bg-white p-2"
                    src={`data:image/svg+xml;utf8,${encodeURIComponent(setup.qr_svg)}`}
                  />
                </div>
              ) : null}
              <p className="mt-3 text-xs text-gray-500 dark:text-gray-400">
                Can&apos;t scan? Add an account by hand with this key:
              </p>
              <p className="mt-1 break-all rounded-lg bg-gray-50 px-3 py-2 font-mono text-sm tracking-wider text-gray-800 dark:bg-gray-900 dark:text-white/90">
                {setup.secret.replace(/(.{4})/g, "$1 ").trim()}
              </p>

              {setup.needs_password ? (
                <>
                  <p className="mt-6 text-sm font-medium text-gray-800 dark:text-white/90">
                    2. Choose your password
                  </p>
                  <label className="mt-2 block text-sm text-gray-700 dark:text-gray-300">
                    Password (at least {MIN_PASSWORD_LENGTH} characters)
                    <input
                      type="password"
                      required
                      autoComplete="new-password"
                      value={password}
                      onChange={(event) => setPassword(event.target.value)}
                      className={input}
                    />
                  </label>
                  <label className="mt-3 block text-sm text-gray-700 dark:text-gray-300">
                    Confirm password
                    <input
                      type="password"
                      required
                      autoComplete="new-password"
                      value={confirm}
                      onChange={(event) => setConfirm(event.target.value)}
                      className={input}
                    />
                  </label>
                </>
              ) : null}

              <p className="mt-6 text-sm font-medium text-gray-800 dark:text-white/90">
                {setup.needs_password ? "3" : "2"}. Enter the 6-digit code the app shows
              </p>
              <input
                type="text"
                required
                inputMode="numeric"
                autoComplete="one-time-code"
                placeholder="123456"
                maxLength={6}
                value={code}
                onChange={(event) => setCode(event.target.value.replace(/\D/g, ""))}
                aria-label="6-digit code from your authenticator app"
                className={`${input} text-center text-lg tracking-[0.4em]`}
              />

              {error ? (
                <p className="mt-4 text-sm text-error-500" role="alert">
                  {error}
                </p>
              ) : null}

              <button
                type="submit"
                disabled={submitting || code.length !== 6}
                className="mt-6 w-full rounded-lg bg-brand-500 px-4 py-2.5 text-sm font-medium text-white hover:bg-brand-600 disabled:opacity-50"
              >
                {submitting ? "Checking…" : "Turn on two-step sign-in"}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
