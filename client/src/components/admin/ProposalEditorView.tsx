"use client";

import { useParams, useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { AdminShell } from "@/components/admin/AdminShell";
import {
  ErrorNotice,
  Panel,
  Spinner,
  SuccessNotice,
  dangerButton,
  inputClass,
  labelClass,
  primaryButton,
  secondaryButton,
} from "@/components/admin/ui";
import { useAdminData } from "@/components/admin/useAdminData";
import {
  adminRequest,
  downloadPdf,
  jsonBody,
  type Proposal,
  type ProposalInput,
  type ProposalService,
} from "@/lib/adminApi";

export function ProposalEditorView() {
  const params = useParams<{ id: string }>();
  const { data, error, loading } = useAdminData<Proposal>(`/admin/proposals/${params.id}`);

  return (
    <AdminShell
      backHref={data ? `/admin/leads/${data.lead}` : "/admin"}
      backLabel={data ? "Back to lead" : "Back to dashboard"}
    >
      {loading && !data ? (
        <Spinner label="Loading proposal…" />
      ) : !data ? (
        <ErrorNotice message={error || "This proposal could not be loaded."} />
      ) : (
        <ProposalEditor key={data._id} initial={data} />
      )}
    </AdminShell>
  );
}

const currencySymbols: Record<string, string> = { USD: "$", EUR: "€", GBP: "£", PKR: "PKR " };

function money(amount: number, currency: string): string {
  return `${currencySymbols[currency] ?? ""}${amount.toLocaleString("en-US", { maximumFractionDigits: 2 })}`;
}

function toInput(proposal: Proposal): ProposalInput {
  return {
    title: proposal.title,
    clientName: proposal.clientName,
    businessName: proposal.businessName,
    websiteUrl: proposal.websiteUrl,
    objectives: proposal.objectives,
    services: proposal.services,
    deliverables: proposal.deliverables,
    timeline: proposal.timeline,
    currency: proposal.currency,
    assumptions: proposal.assumptions,
  };
}

function ProposalEditor({ initial }: { initial: Proposal }) {
  const router = useRouter();
  const [form, setForm] = useState<ProposalInput>(() => toInput(initial));
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const total = form.services.reduce((sum, service) => sum + (Number.isFinite(service.estimatedCost) ? service.estimatedCost : 0), 0);

  function patch(changes: Partial<ProposalInput>) {
    setForm((current) => ({ ...current, ...changes }));
    setDirty(true);
    setMessage("");
  }

  function validate(): string | null {
    if (!form.title.trim()) return "Give the proposal a title.";
    if (form.services.some((service) => !service.name.trim())) return "Every service needs a name.";
    if (form.services.some((service) => !Number.isFinite(service.estimatedCost) || service.estimatedCost < 0)) {
      return "Estimated costs must be zero or more.";
    }
    return null;
  }

  async function save(): Promise<boolean> {
    setError("");
    const problem = validate();
    if (problem) {
      setError(problem);
      return false;
    }
    setSaving(true);
    try {
      const payload: ProposalInput = {
        ...form,
        objectives: form.objectives.map((item) => item.trim()).filter(Boolean),
        deliverables: form.deliverables.map((item) => item.trim()).filter(Boolean),
      };
      const saved = await adminRequest<Proposal>(`/admin/proposals/${initial._id}`, {
        method: "PUT",
        ...jsonBody(payload),
      });
      setForm(toInput(saved));
      setDirty(false);
      setMessage("Proposal saved.");
      return true;
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not save the proposal.");
      return false;
    } finally {
      setSaving(false);
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    await save();
  }

  async function handleDownload() {
    if (dirty && !(await save())) return;
    setError("");
    setDownloading(true);
    try {
      await downloadPdf(`/admin/proposals/${initial._id}/pdf`, "nexora-proposal.pdf");
      setMessage("PDF downloaded.");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not generate the PDF.");
    } finally {
      setDownloading(false);
    }
  }

  async function handleDelete() {
    if (!window.confirm("Delete this proposal? This cannot be undone.")) return;
    try {
      await adminRequest(`/admin/proposals/${initial._id}`, { method: "DELETE" });
      router.replace(`/admin/leads/${initial.lead}`);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not delete the proposal.");
    }
  }

  function updateService(index: number, changes: Partial<ProposalService>) {
    patch({
      services: form.services.map((service, position) => (position === index ? { ...service, ...changes } : service)),
    });
  }

  return (
    <form noValidate onSubmit={handleSubmit} className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-white">Proposal builder</h1>
          <p className="mt-1 text-sm text-slate-400">
            Draft only. Prices and timelines are estimates, not commitments; edit anything before generating the PDF.
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          <button type="submit" disabled={saving || !dirty} className={primaryButton}>
            {saving ? "Saving…" : dirty ? "Save changes" : "Saved"}
          </button>
          <button type="button" onClick={() => void handleDownload()} disabled={downloading || saving} className={secondaryButton}>
            {downloading ? "Generating PDF…" : "Download branded PDF"}
          </button>
        </div>
      </div>

      <ErrorNotice message={error} />
      <SuccessNotice message={message} />

      <Panel title="Details" id="details-heading">
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label htmlFor="p-title" className={labelClass}>Proposal title</label>
            <input id="p-title" value={form.title} maxLength={200} onChange={(event) => patch({ title: event.target.value })} className={inputClass} />
          </div>
          <div>
            <label htmlFor="p-client" className={labelClass}>Client contact</label>
            <input id="p-client" value={form.clientName} maxLength={150} onChange={(event) => patch({ clientName: event.target.value })} className={inputClass} />
          </div>
          <div>
            <label htmlFor="p-business" className={labelClass}>Business</label>
            <input id="p-business" value={form.businessName} maxLength={150} onChange={(event) => patch({ businessName: event.target.value })} className={inputClass} />
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="p-url" className={labelClass}>Website</label>
            <input id="p-url" value={form.websiteUrl} maxLength={2048} onChange={(event) => patch({ websiteUrl: event.target.value })} className={inputClass} />
          </div>
        </div>
      </Panel>

      <Panel title="Audit findings addressed" id="findings-heading">
        {initial.selectedFindings.length === 0 ? (
          <p className="text-sm text-slate-400">No audit findings were selected for this draft.</p>
        ) : (
          <ul className="space-y-2">
            {initial.selectedFindings.map((finding) => (
              <li key={finding.title} className="rounded-lg border border-white/[0.08] px-3 py-2 text-sm">
                <span className="text-slate-100">{finding.title}</span>
                <span className="ml-2 text-xs text-slate-500">
                  {finding.category} · estimated {finding.impact} priority
                </span>
              </li>
            ))}
          </ul>
        )}
        <p className="mt-3 text-xs text-slate-500">
          Findings come from the measured Google PageSpeed Insights audit and are included in the PDF as selected.
        </p>
      </Panel>

      <ListEditor
        title="Objectives"
        id="objectives"
        items={form.objectives}
        addLabel="Add objective"
        onChange={(objectives) => patch({ objectives })}
      />

      <Panel title="Proposed services and estimated budget" id="services-heading">
        <div className="space-y-4">
          {form.services.length === 0 && <p className="text-sm text-slate-400">No services yet. Add the work you propose.</p>}
          {form.services.map((service, index) => (
            <div key={index} className="rounded-xl border border-white/[0.08] bg-white/[0.02] p-4">
              <div className="grid gap-3 sm:grid-cols-[1fr_180px]">
                <div>
                  <label htmlFor={`service-name-${index}`} className={labelClass}>Service</label>
                  <input id={`service-name-${index}`} value={service.name} maxLength={150} onChange={(event) => updateService(index, { name: event.target.value })} className={inputClass} />
                </div>
                <div>
                  <label htmlFor={`service-cost-${index}`} className={labelClass}>Estimated cost ({form.currency})</label>
                  <input
                    id={`service-cost-${index}`}
                    type="number"
                    min={0}
                    step="any"
                    inputMode="decimal"
                    value={Number.isFinite(service.estimatedCost) ? service.estimatedCost : ""}
                    onChange={(event) => updateService(index, { estimatedCost: event.target.value === "" ? Number.NaN : Number(event.target.value) })}
                    className={inputClass}
                  />
                </div>
                <div className="sm:col-span-2">
                  <label htmlFor={`service-desc-${index}`} className={labelClass}>Description</label>
                  <textarea id={`service-desc-${index}`} rows={3} maxLength={800} value={service.description} onChange={(event) => updateService(index, { description: event.target.value })} className={inputClass} />
                </div>
              </div>
              <button
                type="button"
                onClick={() => patch({ services: form.services.filter((_, position) => position !== index) })}
                className={`${dangerButton} mt-3`}
              >
                Remove service
              </button>
            </div>
          ))}
        </div>
        <div className="mt-4 flex flex-wrap items-end justify-between gap-4">
          <button
            type="button"
            onClick={() => patch({ services: [...form.services, { name: "", description: "", estimatedCost: 0 }] })}
            className={secondaryButton}
          >
            Add service
          </button>
          <div className="flex items-end gap-4">
            <div>
              <label htmlFor="p-currency" className={labelClass}>Currency</label>
              <select id="p-currency" value={form.currency} onChange={(event) => patch({ currency: event.target.value as ProposalInput["currency"] })} className={inputClass}>
                <option value="USD">USD</option>
                <option value="EUR">EUR</option>
                <option value="GBP">GBP</option>
                <option value="PKR">PKR</option>
              </select>
            </div>
            <p className="text-right" aria-live="polite">
              <span className="block text-xs text-slate-400">Total estimated budget</span>
              <span className="text-xl font-semibold text-white">{money(total, form.currency)}</span>
            </p>
          </div>
        </div>
      </Panel>

      <ListEditor
        title="Deliverables"
        id="deliverables"
        items={form.deliverables}
        addLabel="Add deliverable"
        onChange={(deliverables) => patch({ deliverables })}
      />

      <Panel title="Timeline and assumptions" id="timeline-heading">
        <div className="space-y-4">
          <div>
            <label htmlFor="p-timeline" className={labelClass}>Estimated timeline</label>
            <input id="p-timeline" value={form.timeline} maxLength={500} onChange={(event) => patch({ timeline: event.target.value })} className={inputClass} />
          </div>
          <div>
            <label htmlFor="p-assumptions" className={labelClass}>Assumptions and notes</label>
            <textarea id="p-assumptions" rows={4} maxLength={2000} value={form.assumptions} onChange={(event) => patch({ assumptions: event.target.value })} className={inputClass} />
          </div>
        </div>
      </Panel>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <button type="button" onClick={() => void handleDelete()} className={dangerButton}>
          Delete proposal
        </button>
        <div className="flex flex-wrap gap-3">
          <button type="submit" disabled={saving || !dirty} className={primaryButton}>
            {saving ? "Saving…" : dirty ? "Save changes" : "Saved"}
          </button>
          <button type="button" onClick={() => void handleDownload()} disabled={downloading || saving} className={secondaryButton}>
            {downloading ? "Generating PDF…" : "Download branded PDF"}
          </button>
        </div>
      </div>
    </form>
  );
}

function ListEditor({
  title,
  id,
  items,
  addLabel,
  onChange,
}: {
  title: string;
  id: string;
  items: string[];
  addLabel: string;
  onChange: (items: string[]) => void;
}) {
  return (
    <Panel title={title} id={`${id}-heading`}>
      <ul className="space-y-3">
        {items.length === 0 && <li className="text-sm text-slate-400">Nothing added yet.</li>}
        {items.map((item, index) => (
          <li key={index} className="flex items-start gap-2">
            <div className="flex-1">
              <label htmlFor={`${id}-${index}`} className="sr-only">
                {title} {index + 1}
              </label>
              <textarea
                id={`${id}-${index}`}
                rows={2}
                maxLength={500}
                value={item}
                onChange={(event) => onChange(items.map((value, position) => (position === index ? event.target.value : value)))}
                className={inputClass}
              />
            </div>
            <button
              type="button"
              aria-label={`Remove ${title.toLowerCase()} ${index + 1}`}
              onClick={() => onChange(items.filter((_, position) => position !== index))}
              className={dangerButton}
            >
              Remove
            </button>
          </li>
        ))}
      </ul>
      <button type="button" onClick={() => onChange([...items, ""])} className={`${secondaryButton} mt-3`}>
        {addLabel}
      </button>
    </Panel>
  );
}
