import { getApiBaseUrl } from "@/lib/config";
import type { AuditFinding, AuditMetric, AuditRecommendation } from "@/lib/auditApi";

// The token lives in sessionStorage: it is cleared when the tab closes and is never
// sent to third parties. The server re-checks the user and role on every request.
const TOKEN_KEY = "nexora_admin_token";
export const SESSION_EXPIRED_EVENT = "nexora:session-expired";

export type UserRole = "admin" | "staff";
export type LeadStatus = "new" | "contacted" | "proposal_sent" | "won" | "closed";

export const leadStatusOptions: Array<{ value: LeadStatus; label: string }> = [
  { value: "new", label: "New" },
  { value: "contacted", label: "Contacted" },
  { value: "proposal_sent", label: "Proposal Sent" },
  { value: "won", label: "Won" },
  { value: "closed", label: "Closed" },
];

export function leadStatusLabel(status: LeadStatus): string {
  return leadStatusOptions.find((option) => option.value === status)?.label ?? status;
}

export interface AdminUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
}

export interface DashboardStats {
  totalAudits: number;
  completedAudits: number;
  failedAudits: number;
  auditsLast7Days: number;
  totalLeads: number;
  newLeads: number;
  leadsLast7Days: number;
  leadsByStatus: Record<LeadStatus, number>;
}

export interface Assignee {
  _id: string;
  name: string;
  email: string;
}

export interface LeadSummary {
  _id: string;
  email: string;
  name: string;
  businessName: string;
  websiteUrl: string;
  status: LeadStatus;
  audit: string | null;
  assignedTo: Assignee | null;
  createdAt: string;
}

export interface LeadNote {
  _id: string;
  body: string;
  authorName: string;
  createdAt: string;
}

export interface LeadFull extends LeadSummary {
  message: string;
  notes: LeadNote[];
  consentAt: string;
}

export interface AdminAudit {
  _id: string;
  websiteUrl: string;
  device: "desktop" | "mobile";
  status: "pending" | "in_progress" | "completed" | "failed";
  scores: Record<string, number | null>;
  metrics: Record<string, AuditMetric>;
  findings: AuditFinding[];
  recommendationsStatus: "not_requested" | "completed" | "failed";
  aiSummary: string | null;
  recommendations: AuditRecommendation[];
  failureReason: string | null;
  createdAt: string;
}

export interface AuditListItem {
  _id: string;
  websiteUrl: string;
  device: "desktop" | "mobile";
  status: AdminAudit["status"];
  scores: Record<string, number | null>;
  recommendationsStatus: AdminAudit["recommendationsStatus"];
  createdAt: string;
  lead: { _id: string; email: string; name: string; status: LeadStatus } | null;
}

export interface ProposalSummary {
  _id: string;
  title: string;
  updatedAt: string;
}

export interface LeadDetail {
  lead: LeadFull;
  audit: AdminAudit | null;
  proposals: ProposalSummary[];
}

export interface Paged<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
}

export interface TeamMember {
  _id: string;
  name: string;
  email: string;
  role: UserRole;
}

export interface ProposalService {
  name: string;
  description: string;
  estimatedCost: number;
}

export interface Proposal {
  _id: string;
  lead: string;
  audit: string | null;
  title: string;
  clientName: string;
  businessName: string;
  websiteUrl: string;
  selectedFindings: Array<{ title: string; category: string; impact: string; summary: string }>;
  objectives: string[];
  services: ProposalService[];
  deliverables: string[];
  timeline: string;
  currency: "USD" | "EUR" | "GBP" | "PKR";
  assumptions: string;
  totalEstimate: number;
  updatedAt: string;
}

export type ProposalInput = Omit<
  Proposal,
  "_id" | "lead" | "audit" | "selectedFindings" | "totalEstimate" | "updatedAt"
>;

export class AdminApiError extends Error {
  constructor(
    message: string,
    public readonly status: number,
    public readonly code: string | null
  ) {
    super(message);
    this.name = "AdminApiError";
  }
}

export function getStoredToken(): string | null {
  if (typeof window === "undefined") return null;
  return window.sessionStorage.getItem(TOKEN_KEY);
}

export function storeToken(token: string): void {
  window.sessionStorage.setItem(TOKEN_KEY, token);
}

export function clearToken(): void {
  window.sessionStorage.removeItem(TOKEN_KEY);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function friendlyMessage(status: number, code: string | null, serverMessage: string | null): string {
  if (code === "INVALID_CREDENTIALS") return "Incorrect email or password.";
  if (code === "LOGIN_RATE_LIMITED") return "Too many sign-in attempts. Please wait a few minutes.";
  if (code === "AUTH_NOT_CONFIGURED") return "Admin sign-in is not configured on the server yet.";
  if (status === 401) return "Your session has ended. Please sign in again.";
  if (status === 403) return "You do not have permission to do that.";
  if (status === 404) return serverMessage ?? "That record could not be found.";
  if (status === 409) return serverMessage ?? "That change conflicts with existing data.";
  if (status === 400) return "Some of the information was not accepted. Please check it and try again.";
  if (status === 429) return "Too many requests. Please slow down and try again shortly.";
  return "Something went wrong on the server. Please try again.";
}

async function send(path: string, init: RequestInit & { auth?: boolean } = {}): Promise<Response> {
  const headers = new Headers(init.headers);
  if (init.body !== undefined && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }
  const token = getStoredToken();
  if (init.auth !== false && token) headers.set("Authorization", `Bearer ${token}`);

  let response: Response;
  try {
    response = await fetch(`${getApiBaseUrl()}/api${path}`, { ...init, headers });
  } catch {
    throw new AdminApiError(
      "Could not reach the server. Check your connection and try again.",
      0,
      "NETWORK_ERROR"
    );
  }

  if (response.status === 401 && init.auth !== false) {
    clearToken();
    window.dispatchEvent(new Event(SESSION_EXPIRED_EVENT));
  }
  return response;
}

async function readError(response: Response): Promise<AdminApiError> {
  let code: string | null = null;
  let message: string | null = null;
  try {
    const payload: unknown = await response.json();
    if (isRecord(payload)) {
      code = typeof payload.code === "string" ? payload.code : null;
      message = typeof payload.message === "string" ? payload.message : null;
    }
  } catch {
    // Non-JSON error body; fall back to the generic message.
  }
  return new AdminApiError(friendlyMessage(response.status, code, message), response.status, code);
}

export async function adminRequest<T>(
  path: string,
  init: RequestInit & { auth?: boolean } = {}
): Promise<T> {
  const response = await send(path, init);
  if (!response.ok) throw await readError(response);

  const payload: unknown = await response.json().catch(() => null);
  if (!isRecord(payload) || payload.success !== true) {
    throw new AdminApiError("The server returned an unexpected response.", response.status, null);
  }
  return payload.data as T;
}

export function jsonBody(value: unknown): RequestInit {
  return { body: JSON.stringify(value) };
}

/** Fetches a protected PDF with the session token and saves it through the browser. */
export async function downloadPdf(path: string, fallbackName: string): Promise<void> {
  const response = await send(path);
  if (!response.ok) throw await readError(response);

  const disposition = response.headers.get("Content-Disposition") ?? "";
  const match = /filename="([^"]+)"/.exec(disposition);
  const blob = await response.blob();
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = match?.[1] ?? fallbackName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

export async function loginRequest(email: string, password: string) {
  return adminRequest<{ token: string; user: AdminUser }>("/auth/login", {
    method: "POST",
    auth: false,
    ...jsonBody({ email, password }),
  });
}
