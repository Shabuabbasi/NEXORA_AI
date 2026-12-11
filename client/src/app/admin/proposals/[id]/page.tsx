import { Suspense } from "react";
import { ProposalEditorView } from "@/components/admin/ProposalEditorView";

export default function AdminProposalPage() {
  return (
    <Suspense fallback={<div role="status" className="p-8 text-sm text-ink-2">Loading…</div>}>
      <ProposalEditorView />
    </Suspense>
  );
}
