"use client";

import type { ReactNode } from "react";
import { useSyncExternalStore } from "react";
import Image from "next/image";
import { getStoredUser, subscribeStoredUser } from "@/lib/auth";

/**
 * The banner at the top of Home: "Good morning, Krishna" on a soft violet sky
 * with a photo-style apartment building on the right, and the page's controls
 * laid over it.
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
    <section className="relative mb-4 overflow-hidden rounded-2xl border border-violet-100 bg-[#f3e7fd] dark:border-white/10 dark:bg-gradient-to-r dark:from-[#1c1733] dark:to-[#251d45]">
      {/* The picture's left side is plain sky, the same colour as the banner, so
          it sits at full height with no visible seam. On wide screens, where the
          buttons move to the right, it shifts left of them and its right edge
          fades into the banner. In dark mode the light sky would show as a pale
          box, so only the building is kept: a soft oval around it fades out. */}
      <Image
        src="/images/home/greeting-building.webp"
        alt=""
        aria-hidden="true"
        width={2000}
        height={667}
        priority
        className="pointer-events-none absolute inset-y-0 right-0 hidden h-full w-auto max-w-none select-none sm:block [mask-image:linear-gradient(to_right,transparent,black_35%)] lg:right-[330px] lg:[mask-image:linear-gradient(to_right,transparent,black_35%,black_78%,transparent)] dark:opacity-55 dark:brightness-90 dark:saturate-125 dark:[mask-image:radial-gradient(ellipse_38%_80%_at_80%_60%,black_45%,transparent_100%)] dark:lg:[mask-image:radial-gradient(ellipse_31%_85%_at_68%_60%,black_40%,transparent_100%)]"
      />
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
