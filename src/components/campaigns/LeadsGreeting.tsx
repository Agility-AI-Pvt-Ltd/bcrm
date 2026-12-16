"use client";

import type { ReactNode } from "react";
import { useSyncExternalStore } from "react";
import { getStoredUser, subscribeStoredUser } from "@/lib/auth";

/**
 * The banner at the top of Home: "Good morning, Krishna" on a soft violet sky
 * with an apartment block on the right, and the page's controls laid over it.
 *
 * The greeting follows the viewer's own clock and the name follows their
 * profile. Both are read only in the browser, so the server renders a neutral
 * "Welcome back" and the real line replaces it on load instead of the server
 * guessing a time zone.
 */

function subscribeMinute(onChange: () => void) {
  const timer = window.setInterval(onChange, 60_000);
  return () => window.clearInterval(timer);
}

const currentHour = () => new Date().getHours();
const noHour = () => null;
const noUser = () => null;

export function greetingFor(hour: number | null): string {
  if (hour === null) return "Welcome back";
  if (hour < 5) return "Good evening"; // still up after midnight
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

export default function LeadsGreeting({
  subtitle = "Here's what's happening with your leads today.",
  topRight,
  bottomRight,
}: {
  subtitle?: string;
  topRight?: ReactNode;
  bottomRight?: ReactNode;
}) {
  const hour = useSyncExternalStore(subscribeMinute, currentHour, noHour);
  const user = useSyncExternalStore(subscribeStoredUser, getStoredUser, noUser);
  const name = user?.first_name?.trim();

  return (
    <section className="relative mb-4 overflow-hidden rounded-2xl border border-violet-100 bg-gradient-to-r from-violet-100 via-violet-50 to-violet-100 dark:border-gray-800 dark:from-violet-950/40 dark:via-gray-900 dark:to-violet-950/40">
      <SkyAndBuilding />
      <div className="relative flex min-h-[170px] flex-col gap-4 p-5 sm:p-6 lg:flex-row lg:items-stretch lg:justify-between">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold text-gray-900 sm:text-3xl dark:text-white/90">
            {greetingFor(hour)}
            {name ? `, ${name}` : ""}{" "}
            <span aria-hidden="true">👋</span>
          </h1>
          <p className="mt-1.5 text-sm text-gray-600 sm:text-base dark:text-gray-300">{subtitle}</p>
        </div>
        {topRight || bottomRight ? (
          <div className="flex flex-col items-start gap-3 lg:items-end lg:justify-between">
            {topRight ? <div className="flex flex-wrap items-center gap-2">{topRight}</div> : null}
            {bottomRight ? (
              <div className="flex flex-wrap items-center gap-2 lg:justify-end">{bottomRight}</div>
            ) : null}
          </div>
        ) : null}
      </div>
    </section>
  );
}

/**
 * Soft clouds and a modern apartment block: a white front face with glass
 * balconies, a shaded side face for depth, and a lower wing behind it. It sits
 * between the greeting and the controls, fading into the sky on both sides.
 */
function SkyAndBuilding() {
  const floors = [0, 1, 2, 3, 4];
  const warm = new Set(["1-0", "3-2", "0-1"]);
  return (
    <svg
      aria-hidden="true"
      className="pointer-events-none absolute bottom-0 right-0 hidden h-full w-auto sm:block lg:right-[300px] dark:opacity-40"
      viewBox="0 0 460 200"
      preserveAspectRatio="xMaxYMax meet"
    >
      <defs>
        <linearGradient id="lg-fade" x1="0" x2="1" y1="0" y2="0">
          <stop offset="0" stopColor="#fff" stopOpacity="0" />
          <stop offset="0.3" stopColor="#fff" stopOpacity="1" />
          <stop offset="0.85" stopColor="#fff" stopOpacity="1" />
          <stop offset="1" stopColor="#fff" stopOpacity="0.15" />
        </linearGradient>
        <mask id="lg-mask">
          <rect width="460" height="200" fill="url(#lg-fade)" />
        </mask>
        <linearGradient id="lg-glass" x1="0" x2="1" y1="0" y2="1">
          <stop offset="0" stopColor="#ddd6fe" />
          <stop offset="0.6" stopColor="#a78bfa" />
          <stop offset="1" stopColor="#7c3aed" stopOpacity="0.8" />
        </linearGradient>
        <linearGradient id="lg-warm" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="#fef3c7" />
          <stop offset="1" stopColor="#fbbf24" />
        </linearGradient>
        <linearGradient id="lg-side" x1="0" x2="1" y1="0" y2="0">
          <stop offset="0" stopColor="#e9e5ff" />
          <stop offset="1" stopColor="#c4b5fd" />
        </linearGradient>
        <linearGradient id="lg-mist" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="#f5f3ff" stopOpacity="0" />
          <stop offset="1" stopColor="#f5f3ff" stopOpacity="0.95" />
        </linearGradient>
      </defs>
      <g mask="url(#lg-mask)">
        <g fill="#fff" opacity="0.75">
          <ellipse cx="70" cy="150" rx="70" ry="18" />
          <ellipse cx="110" cy="136" rx="40" ry="18" />
          <ellipse cx="400" cy="52" rx="46" ry="11" />
        </g>

        {/* lower wing, behind */}
        <g transform="translate(110 92)">
          <polygon points="0,0 96,0 96,108 0,108" fill="#faf7ff" stroke="#ddd6fe" />
          {[0, 1, 2].map((f) => (
            <g key={f} transform={`translate(8 ${10 + f * 32})`}>
              <rect width="36" height="20" fill="url(#lg-glass)" opacity="0.75" />
              <rect x="44" width="36" height="20" fill={f === 1 ? "url(#lg-warm)" : "url(#lg-glass)"} opacity="0.75" />
              <rect x="-8" y="22" width="96" height="3" fill="#ede9fe" />
            </g>
          ))}
        </g>

        {/* main tower: side face then front face */}
        <polygon points="350,28 390,40 390,200 350,200" fill="url(#lg-side)" />
        {floors.map((f) => (
          <polygon
            key={f}
            points={`356,${50 + f * 31} 384,${58 + f * 31} 384,${74 + f * 31} 356,${70 + f * 31}`}
            fill="#8b5cf6"
            opacity="0.45"
          />
        ))}
        <rect x="190" y="28" width="160" height="172" fill="#ffffff" stroke="#ddd6fe" />
        <rect x="186" y="22" width="168" height="8" rx="1.5" fill="#ede9fe" stroke="#ddd6fe" />
        {floors.map((f) => (
          <g key={f} transform={`translate(190 ${40 + f * 31})`}>
            {[0, 1, 2].map((c) => (
              <g key={c} transform={`translate(${8 + c * 51} 0)`}>
                <rect width="45" height="22" fill={warm.has(`${f}-${c}`) ? "url(#lg-warm)" : "url(#lg-glass)"} />
                <line x1="22.5" y1="0" x2="22.5" y2="22" stroke="#fff" strokeOpacity="0.7" strokeWidth="1" />
              </g>
            ))}
            {/* balcony slab with a glass rail */}
            <rect x="-4" y="23" width="168" height="4" rx="1" fill="#f5f3ff" stroke="#c4b5fd" strokeWidth="0.6" />
            <rect x="2" y="14" width="156" height="9" fill="#ffffff" fillOpacity="0.35" stroke="#a78bfa" strokeOpacity="0.6" strokeWidth="0.6" />
          </g>
        ))}

        <rect x="0" y="160" width="460" height="40" fill="url(#lg-mist)" />
      </g>
    </svg>
  );
}
