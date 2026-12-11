import { Suspense } from "react";
import { ProposalEditorView } from "@/components/admin/ProposalEditorView";

export default function AdminProposalPage() {
  return (
    <Suspense fallback={<div role="status" className="p-8 text-sm text-slate-400">Loading…</div>}>
      <ProposalEditorView />
    </Suspense>
  );
}
