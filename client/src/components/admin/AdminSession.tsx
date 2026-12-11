"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { useRouter } from "next/navigation";
import {
  SESSION_EXPIRED_EVENT,
  AdminApiError,
  adminRequest,
  clearToken,
  getStoredToken,
  loginRequest,
  storeToken,
  type AdminUser,
} from "@/lib/adminApi";

type SessionStatus = "loading" | "anonymous" | "authenticated";

interface SessionValue {
  status: SessionStatus;
  user: AdminUser | null;
  signIn: (email: string, password: string) => Promise<void>;
  signOut: () => void;
}

const SessionContext = createContext<SessionValue | null>(null);

export function AdminSessionProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<SessionStatus>("loading");
  const [user, setUser] = useState<AdminUser | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function restore() {
      if (!getStoredToken()) {
        setStatus("anonymous");
        return;
      }
      try {
        const data = await adminRequest<{ user: AdminUser }>("/auth/me");
        if (cancelled) return;
        setUser(data.user);
        setStatus("authenticated");
      } catch (error) {
        if (cancelled) return;
        // A network failure should not log the user out; anything else means the token is unusable.
        if (!(error instanceof AdminApiError) || error.status !== 0) clearToken();
        setUser(null);
        setStatus("anonymous");
      }
    }
    void restore();

    function handleExpired() {
      setUser(null);
      setStatus("anonymous");
    }
    window.addEventListener(SESSION_EXPIRED_EVENT, handleExpired);
    return () => {
      cancelled = true;
      window.removeEventListener(SESSION_EXPIRED_EVENT, handleExpired);
    };
  }, []);

  const signIn = useCallback(async (email: string, password: string) => {
    const session = await loginRequest(email, password);
    storeToken(session.token);
    setUser(session.user);
    setStatus("authenticated");
  }, []);

  const signOut = useCallback(() => {
    clearToken();
    setUser(null);
    setStatus("anonymous");
  }, []);

  const value = useMemo(() => ({ status, user, signIn, signOut }), [status, user, signIn, signOut]);
  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useAdminSession(): SessionValue {
  const value = useContext(SessionContext);
  if (!value) throw new Error("useAdminSession must be used inside AdminSessionProvider");
  return value;
}

/** Renders children only for a signed-in team member; everyone else is sent to the login page. */
export function RequireAdmin({ children }: { children: ReactNode }) {
  const { status } = useAdminSession();
  const router = useRouter();

  useEffect(() => {
    if (status === "anonymous") router.replace("/admin/login");
  }, [status, router]);

  if (status !== "authenticated") {
    return (
      <div role="status" aria-live="polite" className="grid min-h-[60vh] place-items-center text-sm text-slate-400">
        {status === "loading" ? "Checking your session…" : "Redirecting to sign in…"}
      </div>
    );
  }
  return <>{children}</>;
}
