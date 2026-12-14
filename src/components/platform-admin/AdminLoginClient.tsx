"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ApiError } from "@/lib/api";
import { adminLogin, adminVerify, getAdminToken } from "@/lib/adminApi";

export default function AdminLoginClient() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  // Step two: the password was right, now the authenticator code.
  const [mfaToken, setMfaToken] = useState("");
  const [code, setCode] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    if (getAdminToken()) router.replace("/admin");
  }, [router]);

  const onSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setSubmitting(true);
    setError("");
    setNotice("");
    try {
      if (mfaToken) {
        await adminVerify(mfaToken, code.trim());
        router.replace("/admin");
        return;
      }
      const step = await adminLogin(email, password);
      if (step.status === "mfa_required" && step.mfa_token) {
        setMfaToken(step.mfa_token);
        setPassword("");
      } else {
        setNotice(step.message);
      }
      setSubmitting(false);
    } catch (err) {
      // The API answers "no such admin" and "wrong password" identically on
      // purpose; don't add a client-side hint that tells them apart.
      setError(err instanceof ApiError ? err.message : "Could not sign in.");
      // An expired step-two token means starting again from the password.
      if (mfaToken && err instanceof ApiError && /expired/i.test(err.message)) {
        setMfaToken("");
        setCode("");
      }
      setSubmitting(false);
    }
  };

  const startOver = () => {
    setMfaToken("");
    setCode("");
    setError("");
  };

  return (
    <div className="flex min-h-screen items-center justify-center px-4 py-12">
      <div className="w-full max-w-sm">
        <div className="mb-8 text-center">
          <p className="text-xs font-semibold uppercase tracking-wide text-brand-500">
            EstateFlow
          </p>
          <h1 className="mt-2 text-2xl font-semibold text-gray-900 dark:text-white/90">
            Operator sign in
          </h1>
          <p className="mt-2 text-sm text-gray-500 dark:text-gray-400">
            For platform staff who verify payments and open customer accounts.
          </p>
        </div>

        <form
          onSubmit={onSubmit}
          className="rounded-2xl border border-gray-200 bg-white p-6 dark:border-gray-800 dark:bg-white/[0.03]"
        >
          {mfaToken ? (
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
              Authenticator code
              <input
                type="text"
                required
                autoFocus
                inputMode="numeric"
                autoComplete="one-time-code"
                placeholder="123456"
                maxLength={20}
                value={code}
                onChange={(event) => setCode(event.target.value)}
                className="mt-1.5 w-full rounded-lg border border-gray-300 px-3 py-2.5 text-center text-lg tracking-[0.4em] text-gray-900 outline-none focus:border-brand-500 dark:border-gray-700 dark:bg-gray-900 dark:text-white"
              />
              <span className="mt-2 block text-xs font-normal text-gray-500 dark:text-gray-400">
                Open your authenticator app and enter the 6-digit code for EstateFlow Admin.
                Lost your phone? Enter one of your recovery codes instead.
              </span>
            </label>
          ) : (
          <>
          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
            Email
            <input
              type="email"
              required
              autoComplete="username"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              className="mt-1.5 w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm text-gray-900 outline-none focus:border-brand-500 dark:border-gray-700 dark:bg-gray-900 dark:text-white"
            />
          </label>

          <label className="mt-4 block text-sm font-medium text-gray-700 dark:text-gray-300">
            Password
            <input
              type="password"
              required
              autoComplete="current-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              className="mt-1.5 w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm text-gray-900 outline-none focus:border-brand-500 dark:border-gray-700 dark:bg-gray-900 dark:text-white"
            />
          </label>
          </>
          )}

          {notice ? (
            <p className="mt-4 text-sm text-success-600" role="status">
              {notice}
            </p>
          ) : null}

          {error ? (
            <p className="mt-4 text-sm text-error-500" role="alert">
              {error}
            </p>
          ) : null}

          <button
            type="submit"
            disabled={submitting}
            className="mt-6 w-full rounded-lg bg-brand-500 px-4 py-2.5 text-sm font-medium text-white hover:bg-brand-600 disabled:opacity-50"
          >
            {submitting ? (mfaToken ? "Checking…" : "Signing in…") : mfaToken ? "Verify" : "Sign in"}
          </button>
          {mfaToken ? (
            <button
              type="button"
              onClick={startOver}
              className="mt-3 w-full text-sm text-gray-500 hover:underline dark:text-gray-400"
            >
              Use a different account
            </button>
          ) : null}
        </form>

        <p className="mt-6 text-center text-xs text-gray-400">
          Agents sign in at <span className="font-medium">/signin</span>.
        </p>
      </div>
    </div>
  );
}
