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

// --- icons (inline: the repo's SVG imports do not take a className) ---------

type IconProps = { className?: string };

function Svg({ className, children }: IconProps & { children: React.ReactNode }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden
    >
      {children}
    </svg>
  );
}

const BoltIcon = (p: IconProps) => (
  <Svg {...p}>
    <path d="M13 2 4 14h7l-1 8 9-12h-7l1-8z" />
  </Svg>
);
const CrownIcon = (p: IconProps) => (
  <Svg {...p}>
    <path d="m3 7 4.5 4L12 4l4.5 7L21 7l-2 11H5L3 7z" />
    <path d="M5 21h14" />
  </Svg>
);
const PhoneIcon = (p: IconProps) => (
  <Svg {...p}>
    <path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2z" />
  </Svg>
);
const CheckIcon = (p: IconProps) => (
  <Svg {...p}>
    <path d="m5 12 5 5L20 7" />
  </Svg>
);
const ArrowIcon = (p: IconProps) => (
  <Svg {...p}>
    <path d="M5 12h14M13 6l6 6-6 6" />
  </Svg>
);
const ShieldIcon = (p: IconProps) => (
  <Svg {...p}>
    <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
    <path d="m9 12 2 2 4-4" />
  </Svg>
);
const HeadsetIcon = (p: IconProps) => (
  <Svg {...p}>
    <path d="M3 18v-6a9 9 0 0 1 18 0v6" />
    <path d="M21 19a2 2 0 0 1-2 2h-1v-6h3v4zM3 19a2 2 0 0 0 2 2h1v-6H3v4z" />
  </Svg>
);
const CalendarIcon = (p: IconProps) => (
  <Svg {...p}>
    <rect x="3" y="4" width="18" height="18" rx="2" />
    <path d="M16 2v4M8 2v4M3 10h18" />
  </Svg>
);

/** A plan's picture: AI plans get a phone (or a crown when featured). */
function PlanIcon({ plan, featured }: { plan: Plan; featured: boolean }) {
  const ai = plan.code !== "early_bird";
  const Icon = featured ? CrownIcon : ai ? PhoneIcon : BoltIcon;
  return (
    <span
      className={`inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-xl ${
        featured
          ? "bg-success-500/20 text-success-300 ring-1 ring-success-400/40"
          : ai
            ? "bg-success-50 text-success-600 dark:bg-success-500/15 dark:text-success-400"
            : "bg-brand-50 text-brand-500 dark:bg-brand-500/15 dark:text-brand-400"
      }`}
    >
      <Icon className="h-6 w-6" />
    </span>
  );
}

function period(days: number): string {
  if (days === 30) return "/month";
  if (days === 90) return "/ 3 months";
  return `/ ${days} days`;
}

// The access length has its own pill on the card, so it is not repeated as a
// feature line.
const isAccessLine = (feature: string) => /days of access$/i.test(feature);

/** One plan, as a card. `featured` is the dark, highlighted one. */
function PlanCard({
  plan,
  featured,
  current,
  currentUntil,
  switching,
  onChoose,
}: {
  plan: Plan;
  featured: boolean;
  current: boolean;
  currentUntil?: string;
  switching: boolean;
  onChoose: (plan: Plan) => void;
}) {
  const features = (plan.features || []).filter((feature) => !isAccessLine(feature));
  const muted = featured ? "text-white/75" : "text-gray-500 dark:text-gray-400";
  return (
    <div
      // A column, so the button sits at the bottom: every card in the row is as
      // tall as the tallest, and the buttons line up whatever the text.
      className={`relative flex flex-col rounded-3xl p-6 sm:p-7 ${
        featured
          ? "bg-gradient-to-b from-[#0f3b2c] to-[#0a2a1f] text-white shadow-2xl shadow-success-900/30 ring-2 ring-success-400/60 md:-my-3 md:py-9"
          : "border border-gray-200/80 bg-white/90 shadow-lg shadow-gray-200/50 backdrop-blur dark:border-gray-800 dark:bg-white/[0.04] dark:shadow-none"
      }`}
    >
      {featured ? (
        <span className="absolute -top-3.5 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-amber-100 px-4 py-1 text-xs font-semibold text-amber-800 shadow-sm ring-1 ring-amber-200">
          🔥 Most Popular
        </span>
      ) : null}

      <div className="flex items-start gap-4">
        <PlanIcon plan={plan} featured={featured} />
        <div className="min-w-0">
          <h2
            className={`text-xl font-semibold ${
              featured ? "text-white" : "text-gray-900 dark:text-white/90"
            }`}
          >
            {plan.name}
          </h2>
          <p className={`mt-1 text-sm leading-snug ${muted}`}>{plan.description}</p>
        </div>
      </div>

      <p className={`mt-6 text-4xl font-bold tracking-tight ${featured ? "text-white" : "text-gray-900 dark:text-white"}`}>
        ₹{plan.price_inr.toLocaleString("en-IN")}
        <span className={`ml-1 text-lg font-medium ${muted}`}>{period(plan.duration_days)}</span>
      </p>
      {plan.price_breakdown ? (
        <p className={`mt-1.5 text-sm ${featured ? "text-white/80" : "text-gray-600 dark:text-gray-400"}`}>
          {plan.price_breakdown}
        </p>
      ) : null}
      <span
        className={`mt-3 inline-flex w-fit rounded-full px-3 py-1 text-xs font-medium ${
          featured ? "bg-white/10 text-white/90" : "bg-gray-100 text-gray-700 dark:bg-white/[0.06] dark:text-gray-300"
        }`}
      >
        {plan.duration_days} days of access
      </span>

      <ul
        className={`mt-6 space-y-3 ${
          featured ? "rounded-2xl border border-white/10 bg-white/[0.04] p-4" : ""
        }`}
      >
        {features.map((feature) => (
          <li key={feature} className="flex gap-3 text-sm">
            <span
              className={`mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full ${
                featured
                  ? "bg-success-400 text-[#0a2a1f]"
                  : "bg-success-50 text-success-600 dark:bg-success-500/15 dark:text-success-400"
              }`}
            >
              <CheckIcon className="h-3 w-3" />
            </span>
            <span className={featured ? "text-white/90" : "text-gray-700 dark:text-gray-300"}>
              {feature}
            </span>
          </li>
        ))}
      </ul>

      <div className="mt-auto pt-7">
        {current ? (
          <>
            <p
              className={`flex items-center justify-center gap-2 rounded-xl border px-4 py-3 text-sm font-semibold ${
                featured
                  ? "border-success-400/60 bg-success-400/10 text-success-300"
                  : "border-success-300 bg-success-50/60 text-success-700 dark:border-success-500/40 dark:bg-success-500/10 dark:text-success-400"
              }`}
            >
              <CheckIcon className="h-4 w-4" />
              Your current plan
            </p>
            {currentUntil ? (
              <p className={`mt-2 text-center text-xs ${muted}`}>Active until {currentUntil}</p>
            ) : null}
          </>
        ) : (
          <button
            type="button"
            onClick={() => onChoose(plan)}
            className={`group inline-flex w-full items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-semibold transition ${
              featured
                ? "bg-gradient-to-r from-success-300 to-success-400 text-[#0a2a1f] shadow-lg shadow-success-500/30 hover:from-success-200 hover:to-success-300"
                : "border border-gray-300 bg-white text-gray-900 hover:border-gray-400 hover:bg-gray-50 dark:border-gray-700 dark:bg-transparent dark:text-white dark:hover:bg-white/[0.04]"
            }`}
          >
            {switching ? "Switch to this plan" : "Choose this plan"}
            <ArrowIcon className="h-4 w-4 transition group-hover:translate-x-0.5" />
          </button>
        )}
      </div>
    </div>
  );
}

/** What is true of every plan, in one strip under the cards. */
const PROMISES = [
  { icon: ShieldIcon, title: "Official WhatsApp API", text: "Runs on Meta's WhatsApp Business platform" },
  { icon: BoltIcon, title: "Opened within a day", text: "We confirm your payment and open the account" },
  { icon: HeadsetIcon, title: "AI calling available", text: "Calls quiet enquiries for you" },
  { icon: CalendarIcon, title: "Flexible plans", text: "Switch anytime, no paid day lost" },
];

function PromiseStrip() {
  return (
    <div className="mx-auto mt-12 grid max-w-5xl grid-cols-1 gap-y-5 rounded-2xl border border-gray-200/80 bg-white/80 px-6 py-5 shadow-sm backdrop-blur sm:grid-cols-2 lg:grid-cols-4 lg:divide-x lg:divide-gray-200 dark:border-gray-800 dark:bg-white/[0.03] dark:lg:divide-gray-800">
      {PROMISES.map(({ icon: Icon, title, text }) => (
        <div key={title} className="flex items-center gap-3 lg:px-5 lg:first:pl-0">
          <Icon className="h-7 w-7 shrink-0 text-success-600 dark:text-success-400" />
          <div>
            <p className="text-sm font-semibold text-gray-900 dark:text-white/90">{title}</p>
            <p className="text-xs text-gray-500 dark:text-gray-400">{text}</p>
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

  // --- the plans: choose a first one, or switch from the one you are on --------
  const active = Boolean(user?.is_enabled && subscription?.status === "active");
  const currentCode = active ? subscription?.plan_code : undefined;
  const currentUntil =
    active && subscription ? new Date(subscription.ends_at).toLocaleDateString() : undefined;
  const nameOf = (code: string) =>
    plans.find((plan) => plan.code === code)?.name || code.replaceAll("_", " ");
  const upcoming = active ? subscription?.upcoming : null;
  const pendingChange = active ? subscription?.pending_change : null;
  // A plan no longer offered still has to be visible to the account on it.
  const currentOffered = currentCode ? plans.some((plan) => plan.code === currentCode) : true;
  const featuredCode = plans.find((plan) => plan.popular)?.code;

  return (
    // Cancels the app layout's padding (p-4 md:p-6) so the background runs edge
    // to edge, right under the header, instead of leaving a plain band around it.
    <div className="relative -m-4 min-h-[calc(100vh-4rem)] overflow-hidden md:-m-6">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(60rem_30rem_at_15%_-10%,rgba(70,95,255,0.10),transparent),radial-gradient(50rem_30rem_at_90%_0%,rgba(18,183,106,0.12),transparent)]"
      />
      <div className="mx-auto max-w-6xl px-4 py-10 sm:py-14">
        <div className="mb-12 text-center">
          {active ? (
            <span className="inline-flex items-center gap-2 rounded-full bg-success-50 px-4 py-1.5 text-sm font-medium text-success-700 ring-1 ring-success-200 dark:bg-success-500/15 dark:text-success-400 dark:ring-success-500/30">
              <span className="inline-flex h-4 w-4 items-center justify-center rounded-full bg-success-500 text-white">
                <CheckIcon className="h-3 w-3" />
              </span>
              Account enabled
            </span>
          ) : wasRejected ? (
            <span className="inline-flex rounded-full bg-error-50 px-4 py-1.5 text-sm font-medium text-error-600 ring-1 ring-error-200 dark:bg-error-500/15 dark:text-error-400">
              Previous payment not verified
            </span>
          ) : (
            <span className="inline-flex rounded-full bg-brand-50 px-4 py-1.5 text-sm font-medium text-brand-600 ring-1 ring-brand-200 dark:bg-brand-500/15 dark:text-brand-400">
              Early-bird pricing for our first agencies
            </span>
          )}
          <h1 className="mt-5 text-4xl font-bold tracking-tight text-gray-900 sm:text-5xl dark:text-white/90">
            Choose Your Plan
          </h1>
          <p className="mx-auto mt-3 max-w-2xl text-base text-gray-600 dark:text-gray-400">
            Run your real estate business on WhatsApp with AI conversations and calls.
          </p>
          {wasRejected ? (
            <p className="mx-auto mt-2 max-w-xl text-sm text-error-600 dark:text-error-400">
              {subscription?.review_note
                ? `Our team noted: “${subscription.review_note}”`
                : "Our team could not match the reference you gave."}{" "}
              Check the details and submit again.
            </p>
          ) : active ? (
            <p className="mx-auto mt-2 max-w-2xl text-sm text-gray-500 dark:text-gray-400">
              Switching keeps your current plan running. The new plan&apos;s features switch on
              once we confirm the payment, and its days start when your current plan ends.
            </p>
          ) : (
            <p className="mx-auto mt-2 max-w-2xl text-sm text-gray-500 dark:text-gray-400">
              Pick a plan and tell us how you paid. We confirm the payment and open your account
              — usually within a working day.
            </p>
          )}
          {active && !currentOffered && currentCode ? (
            <p className="mx-auto mt-3 text-sm text-gray-600 dark:text-gray-400">
              You&apos;re on <strong>{nameOf(currentCode)}</strong>, active until {currentUntil}.
            </p>
          ) : null}
        </div>

        {pendingChange || upcoming ? (
          <div className="mx-auto mb-10 max-w-3xl space-y-3">
            {pendingChange ? (
              <div className="rounded-xl border border-warning-200 bg-warning-50/70 p-4 text-sm dark:border-warning-500/30 dark:bg-warning-500/10">
                <p className="font-medium text-warning-700 dark:text-warning-400">
                  Change to {nameOf(pendingChange.plan_code)} requested — we&apos;re confirming
                  your payment
                </p>
                <p className="mt-1 text-gray-600 dark:text-gray-400">
                  Reference {pendingChange.payment_reference || "—"}. Once confirmed, its
                  features switch on straight away and its days start when your current plan
                  ends.
                </p>
              </div>
            ) : null}
            {upcoming ? (
              <div className="rounded-xl border border-brand-200 bg-brand-50/60 p-4 text-sm dark:border-brand-500/30 dark:bg-brand-500/10">
                <p className="font-medium text-gray-800 dark:text-white/90">
                  Next: {nameOf(upcoming.plan_code)}
                </p>
                <p className="mt-1 text-gray-600 dark:text-gray-400">
                  Starts {new Date(upcoming.starts_at).toLocaleDateString()}, runs to{" "}
                  {new Date(upcoming.ends_at).toLocaleDateString()}. Its features are already on.
                </p>
              </div>
            ) : null}
          </div>
        ) : null}

        <div
          className={`mx-auto grid grid-cols-1 items-stretch gap-6 ${
            plans.length === 2 ? "max-w-4xl md:grid-cols-2" : "md:grid-cols-3"
          }`}
        >
          {plans.map((plan) => (
            <PlanCard
              key={plan.code}
              plan={plan}
              featured={plan.code === featuredCode}
              current={plan.code === currentCode}
              currentUntil={plan.code === currentCode ? currentUntil : undefined}
              switching={active}
              onChoose={(picked) => {
                setChosen(picked);
                setError("");
              }}
            />
          ))}
        </div>

        <PromiseStrip />

        {error ? <p className="mt-6 text-center text-sm text-error-500">{error}</p> : null}
        {active ? (
          <p className="mt-8 text-center">
            <Link href="/leads" className="text-sm font-medium text-brand-600 hover:underline dark:text-brand-400">
              ← Back to home
            </Link>
          </p>
        ) : null}
      </div>
    </div>
  );
}
