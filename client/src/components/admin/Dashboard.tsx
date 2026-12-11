"use client";

import Link from "next/link";
import { useState, type FormEvent, type ReactNode } from "react";
import { AdminShell } from "@/components/admin/AdminShell";
import { useAdminSession } from "@/components/admin/AdminSession";
import {
  ErrorNotice,
  Panel,
  Spinner,
  StatusBadge,
  SuccessNotice,
  formatDate,
  inputClass,
  labelClass,
  primaryButton,
  scoreColor,
  secondaryButton,
} from "@/components/admin/ui";
import { useAdminData } from "@/components/admin/useAdminData";
import {
  adminRequest,
  jsonBody,
  leadStatusOptions,
  type AuditListItem,
  type DashboardStats,
  type LeadStatus,
  type LeadSummary,
  type Paged,
  type TeamMember,
  type UserRole,
} from "@/lib/adminApi";

type Tab = "leads" | "audits" | "team";

const tabs: Array<{ id: Tab; label: string }> = [
  { id: "leads", label: "Leads" },
  { id: "audits", label: "Audits" },
  { id: "team", label: "Team" },
];

export function Dashboard() {
  const [tab, setTab] = useState<Tab>("leads");

  return (
    <AdminShell>
      <h1 className="text-2xl font-medium text-ink">Dashboard</h1>
      <StatsSection />

      <div role="tablist" aria-label="Workspace sections" className="mt-8 flex gap-1 border-b border-line">
        {tabs.map((item) => (
          <button
            key={item.id}
            id={`tab-${item.id}`}
            role="tab"
            type="button"
            aria-selected={tab === item.id}
            aria-controls={`panel-${item.id}`}
            onClick={() => setTab(item.id)}
            className={`-mb-px rounded-t-lg border-b-2 px-4 py-2.5 text-sm font-medium transition ${
              tab === item.id
                ? "border-accent text-ink"
                : "border-transparent text-ink-2 hover:text-ink"
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      <div role="tabpanel" id={`panel-${tab}`} aria-labelledby={`tab-${tab}`} className="mt-6">
        {tab === "leads" && <LeadsTab />}
        {tab === "audits" && <AuditsTab />}
        {tab === "team" && <TeamTab />}
      </div>
    </AdminShell>
  );
}

function StatCard({ label, value, hint }: { label: string; value: ReactNode; hint?: string }) {
  return (
    <div className="rounded-xl border border-line bg-card p-5">
      <p className="text-sm text-ink-2">{label}</p>
      <p className="mt-2 text-3xl font-medium tabular-nums text-ink">{value}</p>
      {hint && <p className="mt-1 text-xs text-ink-3">{hint}</p>}
    </div>
  );
}

function StatsSection() {
  const { data, error, loading } = useAdminData<DashboardStats>("/admin/stats");

  if (loading && !data) return <Spinner label="Loading statistics…" />;
  if (error && !data) return <div className="mt-5"><ErrorNotice message={error} /></div>;
  if (!data) return null;

  return (
    <div className="mt-5 space-y-4">
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="Total audits" value={data.totalAudits} hint={`${data.auditsLast7Days} in the last 7 days`} />
        <StatCard label="Total leads" value={data.totalLeads} hint={`${data.leadsLast7Days} in the last 7 days`} />
        <StatCard label="New leads" value={data.newLeads} hint="Waiting for first contact" />
        <StatCard
          label="Completed audits"
          value={data.completedAudits}
          hint={`${data.failedAudits} failed`}
        />
      </div>
      <section aria-label="Leads by status" className="rounded-xl border border-line bg-card p-5">
        <h2 className="text-sm font-medium text-ink">Leads by status</h2>
        <div
          aria-hidden="true"
          className="mt-4 flex h-2 gap-0.5 overflow-hidden rounded-full bg-raised"
        >
          {leadStatusOptions.map((option, index) => {
            const count = data.leadsByStatus[option.value];
            if (!count) return null;
            const shades = ["bg-accent", "bg-ink-2", "bg-ink-3", "bg-good", "bg-line-strong"];
            return <span key={option.value} className={shades[index] ?? "bg-ink-3"} style={{ flexGrow: count }} />;
          })}
        </div>
        <ul className="mt-4 grid grid-cols-2 gap-x-6 gap-y-3 sm:grid-cols-5">
          {leadStatusOptions.map((option, index) => {
            const dots = ["bg-accent", "bg-ink-2", "bg-ink-3", "bg-good", "bg-line-strong"];
            return (
              <li key={option.value}>
                <p className="flex items-center gap-2 text-sm text-ink-2">
                  <span aria-hidden="true" className={`size-2 rounded-full ${dots[index] ?? "bg-ink-3"}`} />
                  {option.label}
                </p>
                <p className="mt-1 text-xl font-medium tabular-nums text-ink">{data.leadsByStatus[option.value]}</p>
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}

function Pager({
  page,
  limit,
  total,
  onChange,
}: {
  page: number;
  limit: number;
  total: number;
  onChange: (page: number) => void;
}) {
  const pages = Math.max(1, Math.ceil(total / limit));
  return (
    <nav aria-label="Pagination" className="mt-4 flex items-center justify-between gap-3 text-sm text-ink-2">
      <span>
        {total} {total === 1 ? "result" : "results"} · page {page} of {pages}
      </span>
      <span className="flex gap-2">
        <button type="button" className={secondaryButton} disabled={page <= 1} onClick={() => onChange(page - 1)}>
          Previous
        </button>
        <button type="button" className={secondaryButton} disabled={page >= pages} onClick={() => onChange(page + 1)}>
          Next
        </button>
      </span>
    </nav>
  );
}

function tableHead(columns: string[]) {
  return (
    <thead>
      <tr className="border-b border-line text-left text-xs text-ink-2">
        {columns.map((column) => (
          <th key={column} scope="col" className="px-3 py-3 font-medium">
            {column}
          </th>
        ))}
      </tr>
    </thead>
  );
}

function hostname(url: string): string {
  try {
    return new URL(url).hostname;
  } catch {
    return url;
  }
}

function LeadsTab() {
  const [status, setStatus] = useState<LeadStatus | "">("");
  const [search, setSearch] = useState("");
  const [submittedSearch, setSubmittedSearch] = useState("");
  const [page, setPage] = useState(1);
  const limit = 15;

  const params = new URLSearchParams({ page: String(page), limit: String(limit) });
  if (status) params.set("status", status);
  if (submittedSearch) params.set("search", submittedSearch);
  const { data, error, loading } = useAdminData<Paged<LeadSummary>>(`/admin/leads?${params.toString()}`);

  function handleSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPage(1);
    setSubmittedSearch(search.trim());
  }

  return (
    <Panel title="Leads" id="leads-heading">
      <form onSubmit={handleSearch} className="mb-4 grid gap-3 sm:grid-cols-[1fr_200px_auto] sm:items-end">
        <div>
          <label htmlFor="lead-search" className={labelClass}>
            Search
          </label>
          <input
            id="lead-search"
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Email, name, business or website"
            className={inputClass}
          />
        </div>
        <div>
          <label htmlFor="lead-status-filter" className={labelClass}>
            Status
          </label>
          <select
            id="lead-status-filter"
            value={status}
            onChange={(event) => {
              setStatus(event.target.value as LeadStatus | "");
              setPage(1);
            }}
            className={inputClass}
          >
            <option value="">All statuses</option>
            {leadStatusOptions.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </div>
        <button type="submit" className={secondaryButton}>
          Search
        </button>
      </form>

      <ErrorNotice message={error} />
      {loading && !data ? (
        <Spinner label="Loading leads…" />
      ) : data && data.items.length === 0 ? (
        <p className="py-8 text-center text-sm text-ink-2">
          No leads yet. They appear here when a visitor requests a follow-up after an audit.
        </p>
      ) : (
        data && (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[720px] text-sm">
                <caption className="sr-only">Leads, newest first</caption>
                {tableHead(["Contact", "Website", "Status", "Assigned to", "Received"])}
                <tbody>
                  {data.items.map((lead) => (
                    <tr key={lead._id} className="border-b border-line hover:bg-deep">
                      <td className="px-3 py-3">
                        <Link
                          href={`/admin/leads/${lead._id}`}
                          className="rounded font-medium text-accent underline-offset-4 hover:underline"
                        >
                          {lead.businessName || lead.name || lead.email}
                        </Link>
                        <p className="text-xs text-ink-2">
                          {lead.name && lead.businessName ? `${lead.name} · ` : ""}
                          {lead.email}
                        </p>
                      </td>
                      <td className="px-3 py-3 text-ink-2">{lead.websiteUrl ? hostname(lead.websiteUrl) : "—"}</td>
                      <td className="px-3 py-3">
                        <StatusBadge status={lead.status} />
                      </td>
                      <td className="px-3 py-3 text-ink-2">{lead.assignedTo?.name ?? "Unassigned"}</td>
                      <td className="px-3 py-3 whitespace-nowrap text-ink-2">{formatDate(lead.createdAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pager page={data.page} limit={data.limit} total={data.total} onChange={setPage} />
          </>
        )
      )}
    </Panel>
  );
}

function AuditsTab() {
  const [search, setSearch] = useState("");
  const [submittedSearch, setSubmittedSearch] = useState("");
  const [page, setPage] = useState(1);
  const limit = 15;

  const params = new URLSearchParams({ page: String(page), limit: String(limit) });
  if (submittedSearch) params.set("search", submittedSearch);
  const { data, error, loading } = useAdminData<Paged<AuditListItem>>(`/admin/audits?${params.toString()}`);

  function handleSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPage(1);
    setSubmittedSearch(search.trim());
  }

  return (
    <Panel title="Audits" id="audits-heading">
      <form onSubmit={handleSearch} className="mb-4 grid gap-3 sm:grid-cols-[1fr_auto] sm:items-end">
        <div>
          <label htmlFor="audit-search" className={labelClass}>
            Search by website
          </label>
          <input
            id="audit-search"
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="example.com"
            className={inputClass}
          />
        </div>
        <button type="submit" className={secondaryButton}>
          Search
        </button>
      </form>

      <ErrorNotice message={error} />
      {loading && !data ? (
        <Spinner label="Loading audits…" />
      ) : data && data.items.length === 0 ? (
        <p className="py-8 text-center text-sm text-ink-2">No audits match.</p>
      ) : (
        data && (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[820px] text-sm">
                <caption className="sr-only">Submitted audits, newest first</caption>
                {tableHead(["Website", "Device", "Status", "Perf", "A11y", "BP", "SEO", "Lead", "Date"])}
                <tbody>
                  {data.items.map((audit) => (
                    <tr key={audit._id} className="border-b border-line hover:bg-deep">
                      <td className="px-3 py-3">
                        <Link
                          href={`/admin/audits/${audit._id}`}
                          className="break-all rounded font-medium text-accent underline-offset-4 hover:underline"
                        >
                          {hostname(audit.websiteUrl)}
                        </Link>
                      </td>
                      <td className="px-3 py-3 capitalize text-ink-2">{audit.device}</td>
                      <td className="px-3 py-3 capitalize text-ink-2">{audit.status.replace("_", " ")}</td>
                      {["performance", "accessibility", "best-practices", "seo"].map((key) => (
                        <td key={key} className={`px-3 py-3 font-medium ${scoreColor(audit.scores[key])}`}>
                          {typeof audit.scores[key] === "number" ? audit.scores[key] : "—"}
                        </td>
                      ))}
                      <td className="px-3 py-3">
                        {audit.lead ? (
                          <Link
                            href={`/admin/leads/${audit.lead._id}`}
                            className="rounded text-accent underline-offset-4 hover:underline"
                          >
                            {audit.lead.email}
                          </Link>
                        ) : (
                          <span className="text-ink-3">None</span>
                        )}
                      </td>
                      <td className="px-3 py-3 whitespace-nowrap text-ink-2">{formatDate(audit.createdAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pager page={data.page} limit={data.limit} total={data.total} onChange={setPage} />
          </>
        )
      )}
    </Panel>
  );
}

function TeamTab() {
  const { user } = useAdminSession();
  const { data, error, loading, reload } = useAdminData<TeamMember[]>("/admin/team");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<UserRole>("staff");
  const [formError, setFormError] = useState("");
  const [created, setCreated] = useState("");
  const [saving, setSaving] = useState(false);

  async function handleCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError("");
    setCreated("");
    if (password.length < 12) {
      setFormError("Use a password of at least 12 characters.");
      return;
    }
    setSaving(true);
    try {
      await adminRequest("/admin/team", { method: "POST", ...jsonBody({ name, email, password, role }) });
      setCreated(`${name} can now sign in.`);
      setName("");
      setEmail("");
      setPassword("");
      setRole("staff");
      reload();
    } catch (caught) {
      setFormError(caught instanceof Error ? caught.message : "Could not create the account.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
      <Panel title="Team members" id="team-heading">
        <ErrorNotice message={error} />
        {loading && !data ? (
          <Spinner label="Loading team…" />
        ) : (
          data && (
            <ul className="divide-y divide-line">
              {data.map((member) => (
                <li key={member._id} className="flex items-center justify-between gap-3 py-3">
                  <div>
                    <p className="text-sm font-medium text-ink">{member.name}</p>
                    <p className="text-xs text-ink-2">{member.email}</p>
                  </div>
                  <span className="rounded-full border border-line-strong px-2.5 py-1 text-xs capitalize text-ink-2">
                    {member.role}
                  </span>
                </li>
              ))}
            </ul>
          )
        )}
      </Panel>

      <Panel title="Add a team member" id="team-add-heading">
        {user?.role !== "admin" ? (
          <p className="text-sm text-ink-2">Only administrators can add team members.</p>
        ) : (
          <form noValidate onSubmit={handleCreate} className="space-y-4">
            <div>
              <label htmlFor="member-name" className={labelClass}>Name</label>
              <input id="member-name" value={name} onChange={(event) => setName(event.target.value)} required className={inputClass} />
            </div>
            <div>
              <label htmlFor="member-email" className={labelClass}>Email</label>
              <input id="member-email" type="email" value={email} onChange={(event) => setEmail(event.target.value)} required className={inputClass} />
            </div>
            <div>
              <label htmlFor="member-password" className={labelClass}>Temporary password</label>
              <input id="member-password" type="password" autoComplete="new-password" value={password} onChange={(event) => setPassword(event.target.value)} required className={inputClass} aria-describedby="member-password-hint" />
              <p id="member-password-hint" className="mt-1 text-xs text-ink-3">At least 12 characters.</p>
            </div>
            <div>
              <label htmlFor="member-role" className={labelClass}>Role</label>
              <select id="member-role" value={role} onChange={(event) => setRole(event.target.value === "admin" ? "admin" : "staff")} className={inputClass}>
                <option value="staff">Staff - leads, audits and proposals</option>
                <option value="admin">Admin - everything, plus team and deletions</option>
              </select>
            </div>
            <ErrorNotice message={formError} />
            <SuccessNotice message={created} />
            <button type="submit" disabled={saving} className={primaryButton}>
              {saving ? "Creating…" : "Create account"}
            </button>
          </form>
        )}
      </Panel>
    </div>
  );
}
