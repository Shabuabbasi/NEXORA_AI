import { Suspense } from "react";
import { AuditDetailView } from "@/components/admin/AuditDetailView";

export default function AdminAuditPage() {
  return (
    <Suspense fallback={<div role="status" className="p-8 text-sm text-ink-2">Loading…</div>}>
      <AuditDetailView />
    </Suspense>
  );
}
