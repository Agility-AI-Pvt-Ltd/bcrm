"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ApiError } from "@/lib/api";
import { type AdminListItem, getAdminToken, listAdmins } from "@/lib/adminApi";
import AdminNav from "./AdminNav";

function when(value?: string | null): string {
  if (!value) return "never";
  return new Date(value).toLocaleString("en-IN", {
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
  });
}

/** One status word per admin, from the facts the API gives. */
function status(admin: AdminListItem): { label: string; tone: string } {
  if (!admin.is_active) {
    return { label: "Switched off", tone: "bg-gray-100 text-gray-600 dark:bg-white/10 dark:text-gray-300" };
  }
  if (admin.locked_until) {
    return { label: "Locked", tone: "bg-error-50 text-error-700 dark:bg-error-500/15 dark:text-error-400" };
  }
  if (admin.mfa_enabled) {
    return { label: "Active", tone: "bg-success-50 text-success-700 dark:bg-success-500/15 dark:text-success-500" };
  }
  if (admin.setup_pending) {
    return { label: "Setup link sent", tone: "bg-warning-50 text-warning-700 dark:bg-warning-500/15 dark:text-warning-400" };
  }
  return { label: "Setup not finished", tone: "bg-warning-50 text-warning-700 dark:bg-warning-500/15 dark:text-warning-400" };
}

const COMMAND = "docker exec bcrm-api python -m app.modules.platform_admin.setup_link";

/**
 * Who can open this console. Read-only on purpose.
 *
 * Adding, resetting and switching admins off is done only on the server, so a
 * stolen or hacked admin session cannot create an admin for an attacker or lock
 * the real admins out. This page shows who has access and whether anything
 * looks wrong (a locked account, an admin you don't recognise, a sign-in you
 * didn't expect).
 */
export default function AdminAdminsClient() {
  const router = useRouter();
  const [admins, setAdmins] = useState<AdminListItem[] | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!getAdminToken()) {
      router.replace("/admin/login");
      return;
    }
    let alive = true;
    listAdmins()
      .then((items) => {
        if (alive) setAdmins(items);
      })
      .catch((err) => {
        if (!alive) return;
        if (err instanceof ApiError && err.status === 401) {
          router.replace("/admin/login");
          return;
        }
        setError(err instanceof ApiError ? err.message : "Could not load admins.");
      });
    return () => {
      alive = false;
    };
  }, [router]);

  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <AdminNav />
      <header className="mb-5">
        <p className="text-xs font-semibold uppercase tracking-wide text-brand-500">
          EstateFlow operator
        </p>
        <h1 className="mt-1 text-2xl font-semibold text-gray-900 dark:text-white/90">Admins</h1>
        <p className="mt-1 max-w-3xl text-sm text-gray-500 dark:text-gray-400">
          Everyone who can open this console. If you see an admin you don&apos;t recognise, or a
          sign-in you didn&apos;t expect, switch them off on the server straight away.
        </p>
      </header>

      {error ? (
        <p className="mb-4 text-sm text-error-500" role="alert">
          {error}
        </p>
      ) : null}

      <div className="overflow-x-auto rounded-2xl border border-gray-200 bg-white dark:border-gray-800 dark:bg-white/[0.03]">
        <table className="w-full min-w-[640px] text-left text-sm">
          <thead className="border-b border-gray-200 text-xs uppercase tracking-wide text-gray-500 dark:border-gray-800 dark:text-gray-400">
            <tr>
              <th className="px-4 py-3 font-medium">Admin</th>
              <th className="px-4 py-3 font-medium">Status</th>
              <th className="px-4 py-3 font-medium">Recovery codes</th>
              <th className="px-4 py-3 font-medium">Last sign-in</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
            {admins === null && !error ? (
              <tr>
                <td colSpan={4} className="px-4 py-6 text-gray-500">
                  Loading…
                </td>
              </tr>
            ) : null}
            {(admins || []).map((admin) => {
              const badge = status(admin);
              return (
                <tr key={admin.id} className={admin.is_active ? "" : "opacity-60"}>
                  <td className="px-4 py-3">
                    <p className="font-medium text-gray-800 dark:text-white/90">
                      {admin.name || admin.email}
                      {admin.is_you ? (
                        <span className="ml-2 text-xs font-normal text-gray-500">(you)</span>
                      ) : null}
                    </p>
                    {admin.name ? <p className="text-xs text-gray-500">{admin.email}</p> : null}
                  </td>
                  <td className="px-4 py-3">
                    <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${badge.tone}`}>
                      {badge.label}
                    </span>
                    {admin.setup_pending && admin.setup_expires_at ? (
                      <p className="mt-1 text-xs text-gray-500">
                        Link expires {when(admin.setup_expires_at)}
                      </p>
                    ) : null}
                    {admin.locked_until ? (
                      <p className="mt-1 text-xs text-gray-500">Until {when(admin.locked_until)}</p>
                    ) : null}
                  </td>
                  <td className="px-4 py-3 text-gray-600 dark:text-gray-300">
                    {admin.mfa_enabled ? `${admin.recovery_codes_left} left` : "—"}
                  </td>
                  <td className="px-4 py-3 text-gray-600 dark:text-gray-300">
                    {when(admin.last_login_at)}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <section className="mt-6 rounded-2xl border border-gray-200 bg-white p-5 text-sm dark:border-gray-800 dark:bg-white/[0.03]">
        <p className="font-medium text-gray-800 dark:text-white/90">
          Adding or changing admins happens on the server only
        </p>
        <p className="mt-1 max-w-3xl text-gray-600 dark:text-gray-300">
          So that a stolen or hacked admin sign-in can never create a new admin or lock the
          real admins out. It needs access to the server <em>and</em> the new admin&apos;s real
          inbox. Every change is emailed to all admins.
        </p>
        <dl className="mt-4 space-y-3">
          {[
            ["Add an admin (setup link goes to their email)", `${COMMAND} their@email.com --name "Their Name"`],
            ["Lost phone: reset two-step sign-in", `${COMMAND} their@email.com --reset`],
            ["Switch an admin off (signed out at once)", `${COMMAND} their@email.com --deactivate`],
            ["Switch an admin back on", `${COMMAND} their@email.com --reactivate`],
            ["List admins", `${COMMAND} --list`],
          ].map(([label, command]) => (
            <div key={label}>
              <dt className="text-gray-600 dark:text-gray-300">{label}</dt>
              <dd className="mt-1 overflow-x-auto rounded-lg bg-gray-50 px-3 py-2 font-mono text-xs text-gray-800 dark:bg-gray-900 dark:text-white/90">
                {command}
              </dd>
            </div>
          ))}
        </dl>
      </section>
    </div>
  );
}
