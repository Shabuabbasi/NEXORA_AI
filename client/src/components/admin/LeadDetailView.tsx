"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { AdminShell } from "@/components/admin/AdminShell";
import { useAdminSession } from "@/components/admin/AdminSession";
import { AuditSummaryPanel } from "@/components/admin/AuditSummaryPanel";
import {
  ErrorNotice,
  Panel,
  Spinner,
  StatusBadge,
  SuccessNotice,
  dangerButton,
  formatDateTime,
  inputClass,
  labelClass,
  primaryButton,
} from "@/components/admin/ui";
import { useAdminData } from "@/components/admin/useAdminData";
import {
  adminRequest,
  jsonBody,
  leadStatusOptions,
  type LeadDetail,
  type LeadStatus,
  type Proposal,
  type TeamMember,
} from "@/lib/adminApi";
import { getFindingImpact, prepareFindings } from "@/lib/auditPresentation";

export function LeadDetailView() {
  const params = useParams<{ id: string }>();
  const id = params.id;
  const { data, error, loading, setData } = useAdminData<LeadDetail>(`/admin/leads/${id}`);

  return (
    <AdminShell backHref="/admin" backLabel="Back to dashboard">
      {loading && !data ? (
        <Spinner label="Loading lead…" />
      ) : !data ? (
        <ErrorNotice message={error || "This lead could not be loaded."} />
      ) : (
        <LeadContent detail={data} onChange={setData} />
      )}
    </AdminShell>
  );
}

function LeadContent({ detail, onChange }: { detail: LeadDetail; onChange: (detail: LeadDetail) => void }) {
  const { lead, audit } = detail;
  const { user } = useAdminSession();
  const router = useRouter();
  const team = useAdminData<TeamMember[]>("/admin/team");
  const [actionError, setActionError] = useState("");
  const [saved, setSaved] = useState("");
  const [saving, setSaving] = useState(false);
  const [note, setNote] = useState("");
  const [noteSaving, setNoteSaving] = useState(false);

  async function update(body: { status?: LeadStatus; assignedTo?: string | null }, message: string) {
    setActionError("");
    setSaved("");
    setSaving(true);
    try {
      const next = await adminRequest<LeadDetail>(`/admin/leads/${lead._id}`, {
        method: "PATCH",
        ...jsonBody(body),
      });
      onChange(next);
      setSaved(message);
    } catch (caught) {
      setActionError(caught instanceof Error ? caught.message : "Could not save the change.");
    } finally {
      setSaving(false);
    }
  }

  async function addNote(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!note.trim()) return;
    setActionError("");
    setNoteSaving(true);
    try {
      const next = await adminRequest<LeadDetail>(`/admin/leads/${lead._id}/notes`, {
        method: "POST",
        ...jsonBody({ body: note.trim() }),
      });
      onChange(next);
      setNote("");
    } catch (caught) {
      setActionError(caught instanceof Error ? caught.message : "Could not add the note.");
    } finally {
      setNoteSaving(false);
    }
  }

  async function removeLead() {
    if (!window.confirm("Delete this lead and its proposals? This cannot be undone.")) return;
    setActionError("");
    try {
      await adminRequest(`/admin/leads/${lead._id}`, { method: "DELETE" });
      router.replace("/admin");
    } catch (caught) {
      setActionError(caught instanceof Error ? caught.message : "Could not delete the lead.");
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-white">{lead.businessName || lead.name || lead.email}</h1>
          <p className="mt-1 text-sm text-slate-400">Received {formatDateTime(lead.createdAt)}</p>
        </div>
        <StatusBadge status={lead.status} />
      </div>

      <ErrorNotice message={actionError} />

      <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
        <div className="space-y-6">
          <Panel title="Contact" id="contact-heading">
            <dl className="grid gap-4 text-sm sm:grid-cols-2">
              <div>
                <dt className="text-xs text-slate-400">Name</dt>
                <dd className="text-slate-100">{lead.name || "Not provided"}</dd>
              </div>
              <div>
                <dt className="text-xs text-slate-400">Email</dt>
                <dd>
                  <a
                    href={`mailto:${lead.email}`}
                    className="rounded text-cyan-200 underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300"
                  >
                    {lead.email}
                  </a>
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-400">Business</dt>
                <dd className="text-slate-100">{lead.businessName || "Not provided"}</dd>
              </div>
              <div>
                <dt className="text-xs text-slate-400">Website</dt>
                <dd className="break-all text-slate-100">{lead.websiteUrl || "Not provided"}</dd>
              </div>
              {lead.message && (
                <div className="sm:col-span-2">
                  <dt className="text-xs text-slate-400">Message from visitor</dt>
                  <dd className="whitespace-pre-line text-slate-100">{lead.message}</dd>
                </div>
              )}
            </dl>
            <p className="mt-4 text-xs text-slate-500">
              The visitor agreed to be contacted about this audit on {formatDateTime(lead.consentAt)}.
            </p>
          </Panel>

          {audit ? (
            <AuditSummaryPanel audit={audit} />
          ) : (
            <Panel title="Audit summary" id="audit-summary-heading">
              <p className="text-sm text-slate-400">This lead is not linked to an audit.</p>
            </Panel>
          )}

          <ProposalsPanel detail={detail} />
        </div>

        <div className="space-y-6">
          <Panel title="Manage" id="manage-heading">
            <div className="space-y-4">
              <div>
                <label htmlFor="lead-status" className={labelClass}>
                  Status
                </label>
                <select
                  id="lead-status"
                  value={lead.status}
                  disabled={saving}
                  onChange={(event) => void update({ status: event.target.value as LeadStatus }, "Status updated.")}
                  className={inputClass}
                >
                  {leadStatusOptions.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="lead-assignee" className={labelClass}>
                  Assigned to
                </label>
                <select
                  id="lead-assignee"
                  value={lead.assignedTo?._id ?? ""}
                  disabled={saving || !team.data}
                  onChange={(event) =>
                    void update({ assignedTo: event.target.value || null }, "Assignment updated.")
                  }
                  className={inputClass}
                >
                  <option value="">Unassigned</option>
                  {team.data?.map((member) => (
                    <option key={member._id} value={member._id}>
                      {member.name}
                    </option>
                  ))}
                </select>
              </div>
              <SuccessNotice message={saved} />
              {user?.role === "admin" && (
                <button type="button" onClick={() => void removeLead()} className={dangerButton}>
                  Delete lead
                </button>
              )}
            </div>
          </Panel>

          <Panel title="Internal notes" id="notes-heading">
            <form onSubmit={addNote} className="space-y-3">
              <div>
                <label htmlFor="new-note" className="sr-only">
                  Add a note
                </label>
                <textarea
                  id="new-note"
                  rows={3}
                  maxLength={4000}
                  value={note}
                  onChange={(event) => setNote(event.target.value)}
                  placeholder="Add an internal note (not visible to the visitor)"
                  className={inputClass}
                />
              </div>
              <button type="submit" disabled={noteSaving || !note.trim()} className={primaryButton}>
                {noteSaving ? "Saving…" : "Add note"}
              </button>
            </form>
            {lead.notes.length === 0 ? (
              <p className="mt-4 text-sm text-slate-500">No notes yet.</p>
            ) : (
              <ul className="mt-4 space-y-3">
                {[...lead.notes].reverse().map((entry) => (
                  <li key={entry._id} className="rounded-lg border border-white/[0.08] bg-white/[0.02] p-3">
                    <p className="whitespace-pre-line text-sm text-slate-100">{entry.body}</p>
                    <p className="mt-2 text-xs text-slate-500">
                      {entry.authorName} · {formatDateTime(entry.createdAt)}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </div>
      </div>
    </div>
  );
}

function ProposalsPanel({ detail }: { detail: LeadDetail }) {
  const { lead, audit, proposals } = detail;
  const router = useRouter();
  const [selected, setSelected] = useState<string[]>([]);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState("");

  const groups = audit?.status === "completed" ? prepareFindings(audit.findings, audit.scores).groups : [];

  function toggle(title: string) {
    setSelected((current) =>
      current.includes(title) ? current.filter((value) => value !== title) : [...current, title]
    );
  }

  async function createDraft() {
    setError("");
    setCreating(true);
    try {
      const proposal = await adminRequest<Proposal>(`/admin/leads/${lead._id}/proposals`, {
        method: "POST",
        ...jsonBody({ findingTitles: selected }),
      });
      router.push(`/admin/proposals/${proposal._id}`);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not create the proposal.");
      setCreating(false);
    }
  }

  return (
    <Panel title="Proposals" id="proposals-heading">
      {proposals.length > 0 && (
        <ul className="mb-6 divide-y divide-white/[0.06] rounded-lg border border-white/[0.08]">
          {proposals.map((proposal) => (
            <li key={proposal._id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3">
              <div>
                <p className="text-sm font-medium text-white">{proposal.title}</p>
                <p className="text-xs text-slate-500">Updated {formatDateTime(proposal.updatedAt)}</p>
              </div>
              <Link
                href={`/admin/proposals/${proposal._id}`}
                className="rounded text-sm text-cyan-200 underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300"
              >
                Open and edit
              </Link>
            </li>
          ))}
        </ul>
      )}

      <h3 className="text-sm font-semibold text-white">Create a draft proposal</h3>
      {groups.length === 0 ? (
        <p className="mt-2 text-sm text-slate-400">
          {audit?.status === "completed"
            ? "This audit has no findings to base a proposal on. You can still start a blank draft."
            : "Link a completed audit to select findings. You can still start a blank draft."}
        </p>
      ) : (
        <fieldset className="mt-3">
          <legend className="text-sm text-slate-400">
            Select the audit findings this proposal should address ({selected.length} selected).
          </legend>
          <div className="mt-3 max-h-80 space-y-4 overflow-y-auto pr-1">
            {groups.map((group) => (
              <div key={group.category}>
                <p className="mb-2 text-xs font-semibold tracking-wide text-slate-400 uppercase">{group.category}</p>
                <ul className="space-y-2">
                  {group.findings.map((finding) => {
                    const checkboxId = `finding-${finding.title.replace(/[^a-z0-9]+/gi, "-")}`;
                    return (
                      <li key={finding.title}>
                        <label
                          htmlFor={checkboxId}
                          className="flex cursor-pointer items-start gap-3 rounded-lg border border-white/[0.08] px-3 py-2.5 text-sm hover:bg-white/[0.03]"
                        >
                          <input
                            id={checkboxId}
                            type="checkbox"
                            checked={selected.includes(finding.title)}
                            onChange={() => toggle(finding.title)}
                            className="mt-1 size-4 accent-violet-500"
                          />
                          <span>
                            <span className="text-slate-100">{finding.title}</span>
                            <span className="ml-2 text-xs text-slate-500">
                              {getFindingImpact(finding, audit?.scores ?? {})?.label} priority
                            </span>
                          </span>
                        </label>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </div>
        </fieldset>
      )}

      <div className="mt-4 space-y-3">
        <ErrorNotice message={error} />
        <button type="button" onClick={() => void createDraft()} disabled={creating} className={primaryButton}>
          {creating ? "Creating draft…" : selected.length > 0 ? "Create proposal from selection" : "Create blank draft"}
        </button>
        <p className="text-xs text-slate-500">
          Drafts are generated from the findings you select, using planning heuristics. Prices and timelines are
          estimates you can edit before generating the PDF.
        </p>
      </div>
    </Panel>
  );
}
