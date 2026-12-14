"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ApiError,
  fetchMe,
  fetchSubscription,
  getAccessToken,
  listPlans,
  requestPlan,
  type AuthUser,
  type PaymentMethod,
  type Plan,
  type Subscription,
} from "@/lib/auth";

const PAYMENT_METHODS: { value: PaymentMethod; label: string }[] = [
  { value: "upi", label: "UPI" },
  { value: "bank_transfer", label: "Bank transfer / NEFT / IMPS" },
  { value: "cash", label: "Cash" },
  { value: "cheque", label: "Cheque" },
  { value: "other", label: "Other" },
];

function FeatureList({ features }: { features: string[] }) {
  if (!features.length) return null;
  return (
    <ul className="mt-5 space-y-2.5 text-left">
      {features.map((feature) => (
        <li key={feature} className="flex gap-2.5 text-sm text-gray-700 dark:text-gray-300">
          <span
            className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-success-50 text-success-600 dark:bg-success-500/15 dark:text-success-400"
            aria-hidden
          >
            ✓
          </span>
          <span>{feature}</span>
        </li>
      ))}
    </ul>
  );
}

/** The plan cards, used to choose a first plan and to switch from an active one. */
function PlanGrid({
  plans,
  currentCode,
  onChoose,
}: {
  plans: Plan[];
  /** The plan the account is on now: marked, and not offered again. */
  currentCode?: string;
  onChoose: (plan: Plan) => void;
}) {
  return (
    <div
      className={`mx-auto grid grid-cols-1 gap-5 ${
        plans.length === 2 ? "max-w-4xl md:grid-cols-2" : "md:grid-cols-3"
      }`}
    >
      {plans.map((plan) => (
        <div
          key={plan.code}
          // A column, so the button can sit at the bottom: every card in a row is
          // as tall as the longest, and the buttons line up whatever the text.
          className={`flex flex-col rounded-2xl border p-6 dark:bg-white/[0.03] ${
            plan.popular
              ? "border-brand-500 bg-brand-50/40 dark:border-brand-500"
              : "border-gray-200 bg-white dark:border-gray-800"
          }`}
        >
          {/* The label's line is kept on every card so the names and prices line up. */}
          <p
            className={`mb-2 h-4 text-xs font-semibold uppercase leading-4 tracking-wide text-brand-500 ${
              plan.popular ? "" : "invisible"
            }`}
            aria-hidden={!plan.popular}
          >
            Popular
          </p>
          <h2 className="text-xl font-semibold text-gray-900 dark:text-white/90">
            {plan.name}
          </h2>
          <p className="mt-2 text-3xl font-semibold text-gray-900 dark:text-white">
            ₹{plan.price_inr.toLocaleString("en-IN")}
            <span className="text-base font-normal text-gray-500">
              {plan.duration_days === 30
                ? " / month"
                : plan.duration_days === 90
                  ? " / 3 months"
                  : ` / ${plan.duration_days} days`}
            </span>
          </p>
          {plan.price_breakdown ? (
            <p className="mt-1 text-xs text-gray-600 dark:text-gray-400">{plan.price_breakdown}</p>
          ) : null}
          <p className="mt-1 text-xs text-gray-500">{plan.duration_days} days of access</p>
          <p className="mt-4 text-sm text-gray-600 dark:text-gray-400">
            {plan.description}
          </p>
          <FeatureList features={plan.features || []} />
          <div className="mt-auto pt-6">
            {plan.code === currentCode ? (
              <p className="rounded-lg bg-success-50 px-4 py-2.5 text-center text-sm font-medium text-success-700 dark:bg-success-500/15 dark:text-success-400">
                Your current plan
              </p>
            ) : (
              <button
                type="button"
                onClick={() => onChoose(plan)}
                className="inline-flex w-full items-center justify-center rounded-lg bg-brand-500 px-4 py-2.5 text-sm font-medium text-white hover:bg-brand-600"
              >
                {currentCode ? "Switch to this plan" : "Choose this plan"}
              </button>
            )}
          </div>
        </div>
      ))}
    </div>
  );
}

export default function PlansPageClient() {
  const router = useRouter();
  const [user, setUser] = useState<AuthUser | null>(null);
  const [subscription, setSubscription] = useState<Subscription | null>(null);
  const [plans, setPlans] = useState<Plan[]>([]);
  const [loading, setLoading] = useState(true);
  const [chosen, setChosen] = useState<Plan | null>(null);
  const [reference, setReference] = useState("");
  const [method, setMethod] = useState<PaymentMethod>("upi");
  const [note, setNote] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  // On the active-plan screen: are the other plans showing?
  const [showPlans, setShowPlans] = useState(false);

  useEffect(() => {
    if (!getAccessToken()) {
      router.replace("/signin");
      return;
    }
    void (async () => {
      try {
        const [me, catalog] = await Promise.all([fetchMe(), listPlans()]);
        setUser(me);
        setPlans(catalog);
        try {
          // Asked for unconditionally now: a disabled user may have a request
          // already waiting, and without this the page would invite them to pay
          // a second time.
          setSubscription(await fetchSubscription());
        } catch {
          setSubscription(null);
        }
      } catch (err) {
        setError(err instanceof ApiError ? err.message : "Could not load plans.");
      } finally {
        setLoading(false);
      }
    })();
  }, [router]);

  // While the request is outstanding, ask again every 15 seconds. The operator
  // approving it happens on their screen, not this one, and a customer watching
  // this page should not have to guess that a reload is what unlocks their
  // account. `fetchMe` refreshes the cached user too, so the sidebar and the
  // user menu unlock in the same tick.
  useEffect(() => {
    const waiting =
      subscription?.status === "pending_verification" || Boolean(subscription?.pending_change);
    if (!waiting) return;
    const timer = window.setInterval(() => {
      void (async () => {
        try {
          const [me, current] = await Promise.all([fetchMe(), fetchSubscription()]);
          setUser(me);
          setSubscription(current);
        } catch {
          // A failed poll is not worth an error message — the next one retries.
        }
      })();
    }, 15_000);
    return () => window.clearInterval(timer);
  }, [subscription?.status, subscription?.pending_change]);

  const submitRequest = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!chosen) return;
    setSubmitting(true);
    setError("");
    try {
      const result = await requestPlan({
        plan_code: chosen.code,
        payment_reference: reference,
        payment_method: method,
        payment_note: note.trim() || null,
      });
      setUser(result.user);
      // An account already on a plan stays on it; the request comes back as
      // `pending_change` on the plan in effect, so ask for that view.
      let current = result.subscription;
      try {
        current = (await fetchSubscription()) || result.subscription;
      } catch {
        // keep the request itself
      }
      setSubscription(current);
      setShowPlans(false);
      setChosen(null);
      setReference("");
      setNote("");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not submit the request.");
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-10">
        <p className="text-center text-sm text-gray-500">Loading…</p>
      </div>
    );
  }

  // --- enabled: the plan they are on -------------------------------------
  if (user?.is_enabled && subscription?.status === "active" && !chosen) {
    const activePlan = plans.find((plan) => plan.code === subscription.plan_code) || null;
    const starts = new Date(subscription.starts_at).toLocaleDateString();
    const ends = new Date(subscription.ends_at).toLocaleDateString();
    const nameOf = (code: string) =>
      plans.find((plan) => plan.code === code)?.name || code.replaceAll("_", " ");
    const upcoming = subscription.upcoming;
    const pendingChange = subscription.pending_change;

    return (
      // One width for the page whether or not the plans are open: only the plan
      // grid below uses the full width, so the card above never jumps.
      <div className="mx-auto max-w-5xl px-4 py-10">
        <div className="mx-auto max-w-3xl">
          <div className="mb-8 text-center">
            <p className="mb-2 text-sm font-medium text-success-600 dark:text-success-400">
              Account enabled
            </p>
            <h1 className="text-3xl font-semibold text-gray-900 dark:text-white/90">
              Your active plan
            </h1>
          </div>

          {pendingChange ? (
            <div className="mb-4 rounded-xl border border-warning-200 bg-warning-50/50 p-4 text-sm dark:border-warning-500/30 dark:bg-warning-500/10">
              <p className="font-medium text-warning-700 dark:text-warning-400">
                Change to {nameOf(pendingChange.plan_code)} requested — we&apos;re confirming your
                payment
              </p>
              <p className="mt-1 text-gray-600 dark:text-gray-400">
                Reference {pendingChange.payment_reference || "—"}. Once confirmed, its features
                switch on straight away and its days start when your current plan ends.
              </p>
            </div>
          ) : null}
          {upcoming ? (
            <div className="mb-4 rounded-xl border border-brand-200 bg-brand-50/40 p-4 text-sm dark:border-brand-500/30 dark:bg-brand-500/10">
              <p className="font-medium text-gray-800 dark:text-white/90">
                Next: {nameOf(upcoming.plan_code)}
              </p>
              <p className="mt-1 text-gray-600 dark:text-gray-400">
                Starts {new Date(upcoming.starts_at).toLocaleDateString()}, runs to{" "}
                {new Date(upcoming.ends_at).toLocaleDateString()}. Its features are already on.
              </p>
            </div>
          ) : null}

          <div className="rounded-2xl border border-success-200 bg-white p-6 dark:border-success-500/30 dark:bg-white/[0.03] sm:p-8">
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-gray-100 pb-5 dark:border-gray-800">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-brand-500">
                  Current plan
                </p>
                <h2 className="mt-1 text-2xl font-semibold text-gray-900 dark:text-white/90">
                  {activePlan?.name || subscription.plan_code.replaceAll("_", " ")}
                </h2>
                {activePlan ? (
                  <p className="mt-2 text-sm text-gray-600 dark:text-gray-400">
                    {activePlan.description}
                  </p>
                ) : null}
              </div>
              <div className="text-right">
                <p className="rounded-full bg-success-50 px-3 py-1 text-xs font-medium text-success-700 dark:bg-success-500/15 dark:text-success-400">
                  Verified
                </p>
                {activePlan ? (
                  <p className="mt-3 text-2xl font-semibold text-gray-900 dark:text-white">
                    ₹{activePlan.price_inr.toLocaleString("en-IN")}
                  </p>
                ) : null}
                <p className="mt-1 text-xs text-gray-500">
                  {starts} – {ends}
                </p>
              </div>
            </div>

            <div className="pt-5">
              <h3 className="text-sm font-semibold text-gray-800 dark:text-white/90">
                Included features
              </h3>
              <FeatureList features={activePlan?.features || []} />
            </div>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link
                href="/leads"
                className="inline-flex items-center justify-center rounded-lg bg-brand-500 px-4 py-2.5 text-sm font-medium text-white hover:bg-brand-600"
              >
                Go to home
              </Link>
              <button
                type="button"
                onClick={() => setShowPlans((open) => !open)}
                aria-expanded={showPlans}
                className="inline-flex min-w-[11rem] items-center justify-center rounded-lg border border-gray-300 px-4 py-2.5 text-sm font-medium text-gray-700 hover:bg-gray-50 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-white/[0.03]"
              >
                {showPlans ? "Hide other plans" : "See other plans"}
              </button>
            </div>
          </div>
        </div>

        {showPlans ? (
          <div className="mt-10">
            <h2 className="mb-1 text-center text-xl font-semibold text-gray-900 dark:text-white/90">
              All plans
            </h2>
            <p className="mb-5 text-center text-sm text-gray-500 dark:text-gray-400">
              Switching keeps your current plan running. The new plan&apos;s features switch on
              once we confirm the payment, and its days start when your current plan ends.
            </p>
            <PlanGrid
              plans={plans}
              currentCode={subscription.plan_code}
              onChoose={(plan) => {
                setChosen(plan);
                setError("");
              }}
            />
          </div>
        ) : null}
      </div>
    );
  }

  // --- waiting on an operator --------------------------------------------
  if (subscription?.status === "pending_verification") {
    const plan = plans.find((item) => item.code === subscription.plan_code);
    return (
      <div className="mx-auto max-w-2xl px-4 py-10">
        <div className="rounded-2xl border border-warning-200 bg-warning-50/40 p-8 text-center dark:border-warning-500/30 dark:bg-warning-500/10">
          <p className="text-sm font-medium text-warning-700 dark:text-warning-400">
            Awaiting verification
          </p>
          <h1 className="mt-2 text-2xl font-semibold text-gray-900 dark:text-white/90">
            We&apos;re confirming your payment
          </h1>
          <p className="mt-3 text-sm text-gray-600 dark:text-gray-400">
            Your account opens as soon as our team matches this payment. You&apos;ll be able
            to sign straight in — nothing else is needed from you.
          </p>

          <dl className="mt-6 grid grid-cols-1 gap-4 rounded-xl bg-white p-5 text-left text-sm dark:bg-white/[0.05] sm:grid-cols-2">
            <div>
              <dt className="text-xs text-gray-500">Plan</dt>
              <dd className="mt-0.5 font-medium text-gray-900 dark:text-white/90">
                {plan?.name || subscription.plan_code.replaceAll("_", " ")}
                {plan ? ` · ₹${plan.price_inr.toLocaleString("en-IN")}` : ""}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-gray-500">Reference given</dt>
              <dd className="mt-0.5 font-mono text-gray-900 dark:text-white/90">
                {subscription.payment_reference || "—"}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-gray-500">Submitted</dt>
              <dd className="mt-0.5 text-gray-900 dark:text-white/90">
                {subscription.requested_at
                  ? new Date(subscription.requested_at).toLocaleString()
                  : "—"}
              </dd>
            </div>
          </dl>

          <button
            type="button"
            onClick={() => {
              setSubscription(null);
              setChosen(plan || null);
              setReference(subscription.payment_reference || "");
            }}
            className="mt-6 text-sm text-brand-500 underline"
          >
            Correct the payment details
          </button>
        </div>
      </div>
    );
  }

  // --- rejected -----------------------------------------------------------
  const wasRejected = subscription?.status === "rejected";

  // --- choose a plan ------------------------------------------------------
  if (chosen) {
    return (
      <div className="mx-auto max-w-lg px-4 py-10">
        <button
          type="button"
          onClick={() => setChosen(null)}
          className="mb-4 text-sm text-gray-500 underline"
        >
          ← Choose a different plan
        </button>

        <form
          onSubmit={submitRequest}
          className="rounded-2xl border border-gray-200 bg-white p-6 dark:border-gray-800 dark:bg-white/[0.03]"
        >
          <h1 className="text-xl font-semibold text-gray-900 dark:text-white/90">
            {chosen.name} · ₹{chosen.price_inr.toLocaleString("en-IN")}
          </h1>
          <p className="mt-2 text-sm text-gray-500 dark:text-gray-400">
            {subscription?.status === "active"
              ? "Pay by your usual method, then tell us how to find it. Your current plan keeps running; once our team confirms the payment, this plan's features switch on and its days start when your current plan ends."
              : "Pay by your usual method, then tell us how to find it. Our team confirms the payment and opens your account."}
          </p>

          <label className="mt-6 block text-sm font-medium text-gray-700 dark:text-gray-300">
            How did you pay?
            <select
              value={method}
              onChange={(event) => setMethod(event.target.value as PaymentMethod)}
              className="mt-1.5 w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm outline-none focus:border-brand-500 dark:border-gray-700 dark:bg-gray-900 dark:text-white"
            >
              {PAYMENT_METHODS.map((item) => (
                <option key={item.value} value={item.value}>
                  {item.label}
                </option>
              ))}
            </select>
          </label>

          <label className="mt-4 block text-sm font-medium text-gray-700 dark:text-gray-300">
            Payment reference
            <input
              type="text"
              required
              minLength={3}
              maxLength={120}
              value={reference}
              onChange={(event) => setReference(event.target.value)}
              placeholder="UTR / transaction ID / cheque number"
              className="mt-1.5 w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm outline-none focus:border-brand-500 dark:border-gray-700 dark:bg-gray-900 dark:text-white"
            />
            <span className="mt-1 block text-xs text-gray-500">
              This is what we match against our bank statement, so please copy it exactly.
            </span>
          </label>

          <label className="mt-4 block text-sm font-medium text-gray-700 dark:text-gray-300">
            Anything else we should know? <span className="text-gray-400">(optional)</span>
            <textarea
              rows={3}
              maxLength={1000}
              value={note}
              onChange={(event) => setNote(event.target.value)}
              placeholder="Paid from the company account, name may differ…"
              className="mt-1.5 w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm outline-none focus:border-brand-500 dark:border-gray-700 dark:bg-gray-900 dark:text-white"
            />
          </label>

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
            {submitting ? "Submitting…" : "Submit for verification"}
          </button>
        </form>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-10">
      <div className="mb-8 text-center">
        {wasRejected ? (
          <>
            <p className="mb-2 text-sm font-medium text-error-500">
              Previous request not verified
            </p>
            <h1 className="text-3xl font-semibold text-gray-900 dark:text-white/90">
              We couldn&apos;t confirm that payment
            </h1>
            <p className="mx-auto mt-2 max-w-xl text-sm text-gray-500 dark:text-gray-400">
              {subscription?.review_note
                ? `Our team noted: “${subscription.review_note}”`
                : "Our team could not match the reference you gave."}{" "}
              Check the details and submit again.
            </p>
          </>
        ) : (
          <>
            <p className="mb-2 text-sm font-medium text-brand-500">Account disabled</p>
            <h1 className="text-3xl font-semibold text-gray-900 dark:text-white/90">
              Choose a plan to enable your account
            </h1>
            <p className="mt-2 text-sm text-gray-500 dark:text-gray-400">
              Pick a plan and tell us how you paid. Our team confirms the payment and
              opens your account — usually within a working day.
            </p>
          </>
        )}
      </div>

      <p className="mb-4 text-center text-sm font-medium text-brand-600 dark:text-brand-400">
        Early-bird pricing for our first agencies
      </p>
      <PlanGrid
        plans={plans}
        onChoose={(plan) => {
          setChosen(plan);
          setError("");
        }}
      />
      {error ? <p className="mt-6 text-center text-sm text-error-500">{error}</p> : null}
    </div>
  );
}
