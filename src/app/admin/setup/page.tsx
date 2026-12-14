import { Suspense } from "react";
import AdminSetupClient from "@/components/platform-admin/AdminSetupClient";

export default function AdminSetupPage() {
  // useSearchParams needs a Suspense boundary for the static build.
  return (
    <Suspense fallback={null}>
      <AdminSetupClient />
    </Suspense>
  );
}
