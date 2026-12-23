"use client";

import React, { useState } from "react";
import Link, { useLinkStatus } from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Dropdown } from "../ui/dropdown/Dropdown";
import { logoutAccount } from "@/lib/auth";
import { useStoredUser } from "@/hooks/useStoredUser";
import { isAllowedWhenDisabled, isAwaitingVerification } from "@/lib/access";

const MENU_ITEMS = [
  { href: "/profile", label: "Edit profile" },
  { href: "/profile/availability", label: "Availability" },
  { href: "/profile/work-locations", label: "Work locations" },
  { href: "/profile/api-management", label: "API management" },
  { href: "/profile/change-password", label: "Change password" },
  { href: "/plans", label: "Plans" },
] as const;

/** Turns while the clicked page is still on its way, so a slow click shows. */
function OpeningSpinner() {
  const { pending } = useLinkStatus();
  if (!pending) return null;
  return (
    <span
      role="status"
      aria-label="Opening"
      className="ml-auto h-4 w-4 animate-spin rounded-full border-2 border-gray-300 border-t-brand-500 dark:border-gray-600 dark:border-t-brand-400"
    />
  );
}

export default function UserDropdown() {
  const router = useRouter();
  const pathname = usePathname();
  const [isOpen, setIsOpen] = useState(false);
  // The menu stays open, with a spinner, until the clicked page appears.
  const [openedOn, setOpenedOn] = useState(pathname);
  if (openedOn !== pathname) {
    setOpenedOn(pathname);
    setIsOpen(false);
  }
  // Subscribed, not read once on mount: renaming yourself on /profile has to
  // change this header immediately, without a reload.
  const user = useStoredUser();
  // An unverified account can only open two of these. Showing the rest would be
  // offering a door that bounces them straight back to /plans.
  const menuItems = isAwaitingVerification(user)
    ? MENU_ITEMS.filter((item) => isAllowedWhenDisabled(item.href))
    : MENU_ITEMS;

  function toggleDropdown(e: React.MouseEvent<HTMLButtonElement, MouseEvent>) {
    e.stopPropagation();
    setIsOpen((prev) => !prev);
  }

  function closeDropdown() {
    setIsOpen(false);
  }

  const onSignOut = async () => {
    closeDropdown();
    await logoutAccount();
    router.push("/signin");
  };

  const displayName = user
    ? `${user.first_name} ${user.last_name}`.trim() || user.email
    : "Account";
  // Initials instead of a picture: first and last name ("Raj Kumar" -> "RK"),
  // one letter when there is only one name, the email's first letter otherwise.
  const initials = user
    ? ([user.first_name, user.last_name]
        .map((part) => part?.trim().charAt(0) ?? "")
        .join("")
        .toUpperCase() || user.email.charAt(0).toUpperCase())
    : "";

  return (
    <div className="relative">
      <button
        onClick={toggleDropdown}
        className="dropdown-toggle flex items-center text-gray-700 dark:text-gray-400"
      >
        <span
          aria-hidden="true"
          className="mr-3 flex h-11 w-11 items-center justify-center rounded-full bg-brand-500 text-base font-semibold text-white"
        >
          {initials}
        </span>
        <span className="text-theme-sm mr-1 block font-medium">{displayName}</span>
        <svg
          className={`stroke-gray-500 transition-transform duration-200 dark:stroke-gray-400 ${
            isOpen ? "rotate-180" : ""
          }`}
          width="18"
          height="20"
          viewBox="0 0 18 20"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <path
            d="M4.3125 8.65625L9 13.3437L13.6875 8.65625"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </button>

      <Dropdown
        isOpen={isOpen}
        onClose={closeDropdown}
        className="absolute right-0 mt-[17px] flex w-[280px] flex-col rounded-2xl border border-gray-200 bg-white p-3 shadow-theme-lg dark:border-gray-800 dark:bg-gray-dark"
      >
        <div>
          <span className="text-theme-sm block font-medium text-gray-700 dark:text-gray-400">
            {displayName}
          </span>
          <span className="text-theme-xs mt-0.5 block text-gray-500 dark:text-gray-400">
            {user?.email || "Not signed in"}
          </span>
        </div>

        <ul className="flex flex-col gap-1 border-b border-gray-200 pt-4 pb-3 dark:border-gray-800">
          {menuItems.map((item) => (
            <li key={item.href}>
              {/* A real link: Next.js fetches the page as soon as the menu
                  opens, so the click itself has nothing to wait for. */}
              <Link
                href={item.href}
                onClick={() => {
                  if (item.href === pathname) closeDropdown();
                }}
                className="group text-theme-sm flex items-center gap-3 rounded-lg px-3 py-2 font-medium text-gray-700 hover:bg-gray-100 hover:text-gray-700 dark:text-gray-400 dark:hover:bg-white/5 dark:hover:text-gray-300"
              >
                {item.label}
                <OpeningSpinner />
              </Link>
            </li>
          ))}
        </ul>
        <button
          type="button"
          onClick={() => void onSignOut()}
          className="group text-theme-sm flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left font-medium text-gray-700 hover:bg-gray-100 hover:text-gray-700 dark:text-gray-400 dark:hover:bg-white/5 dark:hover:text-gray-300"
        >
          Sign out
        </button>
      </Dropdown>
    </div>
  );
}
