"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";
import PageSkeleton from "@/components/common/PageSkeleton";
import { clearPendingPage, usePendingPage } from "@/lib/pendingPage";

/** The current page, or a loading view as soon as another one has been clicked. */
export default function PageArea({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const loading = usePendingPage(pathname)?.slow ?? false;

  useEffect(() => clearPendingPage(), [pathname]);

  return (
    <>
      {loading ? <PageSkeleton /> : null}
      {/* Hidden rather than removed: if the new page never comes, this one
          returns with whatever was typed into it. */}
      <div hidden={loading}>{children}</div>
    </>
  );
}
