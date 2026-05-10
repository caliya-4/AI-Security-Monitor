// ============================================================
// API CLIENT — All backend communication lives here.
// Change BASE_URL to your deployed backend when going live.
// ============================================================

const BASE_URL = import.meta.env.VITE_API_URL || "http://localhost:8000";

async function request(path, options = {}) {
  const res = await fetch(`${BASE_URL}${path}`, {
    headers: { "Content-Type": "application/json" },
    ...options,
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: "Unknown error" }));
    throw new Error(err.detail || `HTTP ${res.status}`);
  }

  return res.json();
}

// ── Logs ───────────────────────────────────────────────────
export const getLogs = (limit = 100) =>
  request(`/logs?limit=${limit}`);

export const getFlagged = () =>
  request("/flagged");

export const getStats = () =>
  request("/stats");

// ── Ingest ─────────────────────────────────────────────────
export const sendLoginAttempt = (ip, status) =>
  request("/log", {
    method: "POST",
    body: JSON.stringify({
      ip,
      status,
      timestamp: new Date().toISOString(),
    }),
  });

// ── Analysis ───────────────────────────────────────────────
export const analyzeIP = (ip) =>
  request("/analyze", {
    method: "POST",
    body: JSON.stringify({ ip }),
  });

// ── Clear (dev only) ───────────────────────────────────────
export const clearLogs = () =>
  request("/clear", { method: "DELETE" });