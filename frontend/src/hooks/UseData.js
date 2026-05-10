// ============================================================
// CUSTOM HOOKS — Encapsulates all data-fetching logic.
// Components stay clean; hooks own the data lifecycle.
// ============================================================

import { useState, useEffect, useCallback, useRef } from "react";
import { getLogs, getFlagged, getStats } from "../api/client";

// Generic polling hook
function usePolling(fetchFn, intervalMs = 5000) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const intervalRef = useRef(null);

  const fetch = useCallback(async () => {
    try {
      const result = await fetchFn();
      setData(result);
      setError(null);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [fetchFn]);

  useEffect(() => {
    fetch();
    intervalRef.current = setInterval(fetch, intervalMs);
    return () => clearInterval(intervalRef.current);
  }, [fetch, intervalMs]);

  return { data, loading, error, refetch: fetch };
}

// ── Public hooks ──────────────────────────────────────────

export function useLogs() {
  return usePolling(useCallback(() => getLogs(200), []), 4000);
}

export function useFlagged() {
  return usePolling(useCallback(() => getFlagged(), []), 4000);
}

export function useStats() {
  return usePolling(useCallback(() => getStats(), []), 6000);
}