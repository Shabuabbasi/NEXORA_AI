import { Suspense } from "react";
import { LeadDetailView } from "@/components/admin/LeadDetailView";

export default function AdminLeadPage() {
  return (
    <Suspense fallback={<div role="status" className="p-8 text-sm text-slate-400">Loading…</div>}>
      <LeadDetailView />
    </Suspense>
  );
}
