"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { adminRequest } from "@/lib/adminApi";

interface DataState<T> {
  data: T | null;
  error: string;
  loading: boolean;
  reload: () => void;
  setData: (value: T) => void;
}

/** Loads a protected GET endpoint and exposes reload/setData for optimistic updates. */
export function useAdminData<T>(path: string | null): DataState<T> {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(path !== null);
  const [reloadKey, setReloadKey] = useState(0);
  const latest = useRef(0);

  useEffect(() => {
    if (path === null) return;
    const requestId = ++latest.current;
    let active = true;

    void (async () => {
      try {
        const result = await adminRequest<T>(path);
        if (!active || requestId !== latest.current) return;
        setData(result);
        setError("");
      } catch (caught) {
        if (!active || requestId !== latest.current) return;
        setError(caught instanceof Error ? caught.message : "Could not load this data.");
      } finally {
        if (active && requestId === latest.current) setLoading(false);
      }
    })();

    return () => {
      active = false;
    };
  }, [path, reloadKey]);

  const reload = useCallback(() => {
    setLoading(true);
    setReloadKey((key) => key + 1);
  }, []);

  return { data, error, loading, reload, setData };
}
