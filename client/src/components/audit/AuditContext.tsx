"use client";

import { createContext, useContext, useMemo, useState, type ReactNode } from "react";
import type { AuditRecord } from "@/lib/auditApi";

export interface ContactDetails {
  name: string;
  email: string;
  businessName: string;
}

interface AuditContextValue {
  audits: AuditRecord[];
  setAudits: (audits: AuditRecord[]) => void;
  contact: ContactDetails;
  setContact: (contact: ContactDetails) => void;
}

const AuditContext = createContext<AuditContextValue | null>(null);

/** Lets the form in the hero and the full-width results section below it share state. */
export function AuditProvider({ children }: { children: ReactNode }) {
  const [audits, setAudits] = useState<AuditRecord[]>([]);
  const [contact, setContact] = useState<ContactDetails>({ name: "", email: "", businessName: "" });
  const value = useMemo(() => ({ audits, setAudits, contact, setContact }), [audits, contact]);
  return <AuditContext.Provider value={value}>{children}</AuditContext.Provider>;
}

export function useAuditState(): AuditContextValue {
  const value = useContext(AuditContext);
  if (!value) throw new Error("useAuditState must be used inside AuditProvider");
  return value;
}
