"use client";

import { useParams } from "next/navigation";
import { AdminShell } from "@/components/admin/AdminShell";
import { AuditSummaryPanel } from "@/components/admin/AuditSummaryPanel";
import { ErrorNotice, Spinner } from "@/components/admin/ui";
import { useAdminData } from "@/components/admin/useAdminData";
import type { AdminAudit } from "@/lib/adminApi";

export function AuditDetailView() {
  const params = useParams<{ id: string }>();
  const { data, error, loading } = useAdminData<AdminAudit>(`/admin/audits/${params.id}`);

  return (
    <AdminShell backHref="/admin" backLabel="Back to dashboard">
      <h1 className="mb-5 text-2xl font-semibold text-white">Audit</h1>
      {loading && !data ? (
        <Spinner label="Loading audit…" />
      ) : !data ? (
        <ErrorNotice message={error || "This audit could not be loaded."} />
      ) : (
        <AuditSummaryPanel audit={data} />
      )}
    </AdminShell>
  );
}
