import { useState, useCallback } from "react";
import { useLogs, useFlagged, useStats } from "./hooks/useData";
import { sendLoginAttempt, clearLogs } from "./api/client";
import { SCENARIOS } from "./utils/simulator";

// ─────────────────────────────────────────────
// DESIGN SYSTEM
// ─────────────────────────────────────────────
const DS = {
  bg: "#07080d",
  surface: "#0e1018",
  surfaceHover: "#13151f",
  border: "rgba(255,255,255,0.07)",
  borderAccent: "rgba(255,255,255,0.13)",
  text: "#d4d8e8",
  textMuted: "#4a5068",
  textDim: "#2a2f44",
  red: "#f03e5a",
  orange: "#f5822a",
  yellow: "#f0c040",
  green: "#2ecc8a",
  blue: "#3d9bff",
  purple: "#9b6dff",
  fontMono: "'JetBrains Mono', 'Fira Code', 'Courier New', monospace",
  fontDisplay: "'Syne', 'Chakra Petch', system-ui, sans-serif",
};

const SEVERITY = {
  critical: { color: DS.red, label: "CRITICAL" },
  high: { color: DS.orange, label: "HIGH" },
  medium: { color: DS.yellow, label: "MED" },
  low: { color: DS.green, label: "LOW" },
};

const THREAT_META = {
  brute_force: { icon: "⚡", label: "Brute Force" },
  credential_stuffing: { icon: "🗝", label: "Credential Stuffing" },
  port_scan: { icon: "📡", label: "Port Scan" },
  unknown: { icon: "◌", label: "Unknown" },
};

// ─────────────────────────────────────────────
// SMALL COMPONENTS
// ─────────────────────────────────────────────

function Dot({ color, pulse }) {
  return (
    <span style={{
      display: "inline-block", width: 7, height: 7,
      borderRadius: "50%", background: color,
      flexShrink: 0,
      animation: pulse ? "pulse 1.8s ease-in-out infinite" : "none",
    }} />
  );
}

function Badge({ severity }) {
  const s = SEVERITY[severity] || SEVERITY.low;
  return (
    <span style={{
      fontFamily: DS.fontMono, fontSize: 9, fontWeight: 700,
      letterSpacing: 2, padding: "2px 7px",
      border: `1px solid ${s.color}50`,
      color: s.color, borderRadius: 3,
      background: `${s.color}10`,
      display: "inline-flex", alignItems: "center", gap: 5,
    }}>
      {(severity === "critical" || severity === "high") &&
        <Dot color={s.color} pulse />}
      {s.label}
    </span>
  );
}

function StatCard({ icon, label, value, color, sub }) {
  return (
    <div style={{
      flex: 1, minWidth: 130,
      background: DS.surface,
      border: `1px solid ${DS.border}`,
      borderRadius: 10,
      padding: "18px 20px",
      position: "relative",
      overflow: "hidden",
    }}>
      <div style={{
        position: "absolute", inset: 0,
        background: `radial-gradient(ellipse at top left, ${color}08 0%, transparent 65%)`,
        pointerEvents: "none",
      }} />
      <div style={{ fontSize: 18, marginBottom: 8 }}>{icon}</div>
      <div style={{
        fontFamily: DS.fontMono, fontSize: 30, fontWeight: 800,
        color, lineHeight: 1, letterSpacing: -1,
      }}>{value ?? "—"}</div>
      <div style={{ fontSize: 10, color: DS.textMuted, marginTop: 5, textTransform: "uppercase", letterSpacing: 1.5 }}>
        {label}
      </div>
      {sub && <div style={{ fontSize: 10, color: `${color}99`, marginTop: 3 }}>{sub}</div>}
    </div>
  );
}

function SectionLabel({ children }) {
  return (
    <div style={{
      fontSize: 9, fontFamily: DS.fontMono,
      color: DS.textDim, letterSpacing: 3,
      textTransform: "uppercase", marginBottom: 12,
      display: "flex", alignItems: "center", gap: 10,
    }}>
      <span>{children}</span>
      <span style={{ flex: 1, borderBottom: `1px solid ${DS.border}` }} />
    </div>
  );
}

// ─────────────────────────────────────────────
// THREAT CARD
// ─────────────────────────────────────────────
function ThreatCard({ entry, onAnalyze }) {
  const ai = entry.ai_analysis || {};
  const sev = SEVERITY[ai.severity] || SEVERITY.low;
  const threat = THREAT_META[ai.threat_type] || THREAT_META.unknown;
  const [expanded, setExpanded] = useState(false);

  return (
    <div
      style={{
        background: DS.surface,
        border: `1px solid ${sev.color}28`,
        borderLeft: `3px solid ${sev.color}`,
        borderRadius: 8,
        marginBottom: 8,
        overflow: "hidden",
        transition: "border-color 0.2s",
        cursor: "pointer",
      }}
      onClick={() => setExpanded((e) => !e)}
    >
      <div style={{ padding: "13px 16px", display: "flex", alignItems: "center", gap: 12 }}>
        <span style={{ fontSize: 18 }}>{threat.icon}</span>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
            <code style={{ fontFamily: DS.fontMono, fontSize: 13, color: DS.text, fontWeight: 700 }}>
              {entry.ip}
            </code>
            <Badge severity={ai.severity} />
            <span style={{ fontSize: 10, color: DS.textMuted, fontFamily: DS.fontMono }}>
              {threat.label}
            </span>
          </div>
          <div style={{ fontSize: 10, color: DS.textMuted, marginTop: 3, fontFamily: DS.fontMono }}>
            {new Date(entry.timestamp).toLocaleString()}
          </div>
        </div>
        <span style={{ color: DS.textMuted, fontSize: 12, transform: expanded ? "rotate(180deg)" : "none", transition: "transform 0.2s" }}>▾</span>
      </div>

      {expanded && (
        <div style={{
          padding: "0 16px 14px 16px",
          borderTop: `1px solid ${DS.border}`,
          paddingTop: 12,
          animation: "fadeIn 0.2s ease",
        }}>
          {ai.recommendation ? (
            <div style={{
              background: `${sev.color}08`,
              border: `1px solid ${sev.color}20`,
              borderRadius: 6, padding: "10px 14px",
              fontSize: 12, color: DS.text, lineHeight: 1.6,
            }}>
              <span style={{ fontFamily: DS.fontMono, color: sev.color, fontWeight: 700, marginRight: 8 }}>▶ RECOMMENDED ACTION</span>
              {ai.recommendation}
            </div>
          ) : (
            <button
              onClick={(e) => { e.stopPropagation(); onAnalyze(entry.ip); }}
              style={{
                fontFamily: DS.fontMono, fontSize: 11, fontWeight: 700,
                background: `${DS.blue}15`, color: DS.blue,
                border: `1px solid ${DS.blue}40`, borderRadius: 5,
                padding: "6px 14px", cursor: "pointer",
                letterSpacing: 1,
              }}
            >
              ▷ RUN AI ANALYSIS
            </button>
          )}
        </div>
      )}
    </div>
  );
}

// ─────────────────────────────────────────────
// LOGS TABLE
// ─────────────────────────────────────────────
function LogsTable({ logs, loading }) {
  const [filter, setFilter] = useState("all");
  const [search, setSearch] = useState("");

  const filtered = (logs || []).filter((l) => {
    if (filter === "failed" && l.status !== "failed") return false;
    if (filter === "flagged" && !l.flagged) return false;
    if (search && !l.ip.includes(search)) return false;
    return true;
  });

  return (
    <div>
      {/* Toolbar */}
      <div style={{ display: "flex", gap: 10, marginBottom: 16, flexWrap: "wrap", alignItems: "center" }}>
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Filter by IP..."
          style={{
            fontFamily: DS.fontMono, fontSize: 12,
            background: DS.surface, border: `1px solid ${DS.border}`,
            borderRadius: 6, padding: "7px 12px", color: DS.text,
            outline: "none", width: 200,
          }}
        />
        {["all", "failed", "flagged"].map((f) => (
          <button key={f}
            onClick={() => setFilter(f)}
            style={{
              fontFamily: DS.fontMono, fontSize: 10, letterSpacing: 1.5,
              textTransform: "uppercase",
              background: filter === f ? `${DS.blue}20` : DS.surface,
              color: filter === f ? DS.blue : DS.textMuted,
              border: `1px solid ${filter === f ? DS.blue + "50" : DS.border}`,
              borderRadius: 5, padding: "6px 12px", cursor: "pointer",
            }}
          >{f}</button>
        ))}
        <span style={{ marginLeft: "auto", fontFamily: DS.fontMono, fontSize: 10, color: DS.textMuted }}>
          {filtered.length} entries
        </span>
      </div>

      {/* Table */}
      <div style={{
        background: DS.surface, border: `1px solid ${DS.border}`,
        borderRadius: 10, overflow: "hidden",
      }}>
        <table style={{ width: "100%", borderCollapse: "collapse" }}>
          <thead>
            <tr style={{ borderBottom: `1px solid ${DS.border}` }}>
              {["IP Address", "Status", "Timestamp", "Flag"].map((h) => (
                <th key={h} style={{
                  padding: "10px 14px", textAlign: "left",
                  fontSize: 9, color: DS.textMuted,
                  textTransform: "uppercase", letterSpacing: 2,
                  fontFamily: DS.fontMono, fontWeight: 600,
                }}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {loading && (
              <tr><td colSpan={4} style={{ padding: 32, textAlign: "center", color: DS.textMuted, fontSize: 12 }}>
                Loading...
              </td></tr>
            )}
            {!loading && filtered.length === 0 && (
              <tr><td colSpan={4} style={{ padding: 32, textAlign: "center", color: DS.textDim, fontSize: 12, fontFamily: DS.fontMono }}>
                NO LOGS FOUND
              </td></tr>
            )}
            {filtered.slice(0, 100).map((log, i) => (
              <tr key={i} style={{
                borderBottom: `1px solid ${DS.border}`,
                background: log.flagged ? `${DS.red}06` : "transparent",
                transition: "background 0.15s",
              }}
                onMouseEnter={(e) => e.currentTarget.style.background = DS.surfaceHover}
                onMouseLeave={(e) => e.currentTarget.style.background = log.flagged ? `${DS.red}06` : "transparent"}
              >
                <td style={{ padding: "9px 14px", fontFamily: DS.fontMono, fontSize: 12, color: DS.text }}>
                  {log.ip}
                </td>
                <td style={{ padding: "9px 14px" }}>
                  <span style={{
                    fontFamily: DS.fontMono, fontSize: 10, fontWeight: 700,
                    color: log.status === "failed" ? DS.red : DS.green,
                    letterSpacing: 1,
                  }}>
                    {log.status === "failed" ? "✕ FAILED" : "✓ SUCCESS"}
                  </span>
                </td>
                <td style={{ padding: "9px 14px", fontSize: 11, color: DS.textMuted, fontFamily: DS.fontMono }}>
                  {new Date(log.timestamp).toLocaleString()}
                </td>
                <td style={{ padding: "9px 14px" }}>
                  {log.flagged
                    ? <span style={{ color: DS.red, fontSize: 10, fontFamily: DS.fontMono }}>🚨 FLAGGED</span>
                    : <span style={{ color: DS.textDim, fontSize: 12 }}>—</span>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────
// SIMULATOR PANEL (Week 3)
// ─────────────────────────────────────────────
function SimulatorPanel({ onRefresh }) {
  const [running, setRunning] = useState(null);
  const [progress, setProgress] = useState("");
  const [manualIp, setManualIp] = useState("10.0.0.1");
  const [manualStatus, setManualStatus] = useState("failed");
  const [manualBurst, setManualBurst] = useState(false);
  const [log, setLog] = useState([]);

  const addLog = (msg, color = DS.textMuted) =>
    setLog((l) => [...l.slice(-12), { msg, color, t: new Date().toLocaleTimeString() }]);

  const runScenario = async (scenario) => {
    setRunning(scenario.id);
    setProgress("");
    addLog(`▶ Starting: ${scenario.label}`, scenario.color);
    try {
      await scenario.run((msg) => {
        setProgress(msg);
        addLog(msg, DS.textMuted);
      });
      addLog(`✓ Completed: ${scenario.label}`, DS.green);
    } catch (err) {
      addLog(`✗ Error: ${err.message}`, DS.red);
    }
    setRunning(null);
    setProgress("");
    onRefresh?.();
  };

  const sendManual = async () => {
    const count = manualBurst ? 6 : 1;
    setRunning("manual");
    for (let i = 0; i < count; i++) {
      await sendLoginAttempt(manualIp, manualStatus);
      addLog(`Sent ${manualStatus} from ${manualIp}`, manualStatus === "failed" ? DS.orange : DS.green);
      await new Promise((r) => setTimeout(r, 200));
    }
    setRunning(null);
    onRefresh?.();
  };

  return (
    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 20 }}>
      {/* Scenarios */}
      <div>
        <SectionLabel>Attack Scenarios</SectionLabel>
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          {SCENARIOS.map((s) => (
            <div key={s.id} style={{
              background: DS.surface,
              border: `1px solid ${running === s.id ? s.color + "50" : DS.border}`,
              borderRadius: 8, padding: "14px 16px",
              transition: "border-color 0.2s",
            }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
                <div>
                  <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 4 }}>
                    <span style={{ fontSize: 16 }}>{s.icon}</span>
                    <span style={{ fontWeight: 700, fontSize: 13, color: DS.text }}>{s.label}</span>
                  </div>
                  <div style={{ fontSize: 11, color: DS.textMuted, lineHeight: 1.5 }}>{s.description}</div>
                </div>
                <button
                  onClick={() => runScenario(s)}
                  disabled={!!running}
                  style={{
                    fontFamily: DS.fontMono, fontSize: 10, fontWeight: 700,
                    letterSpacing: 1, padding: "6px 14px",
                    background: running === s.id ? `${s.color}20` : `${s.color}15`,
                    color: s.color,
                    border: `1px solid ${s.color}40`,
                    borderRadius: 5, cursor: running ? "not-allowed" : "pointer",
                    opacity: running && running !== s.id ? 0.4 : 1,
                    flexShrink: 0, marginLeft: 12,
                    transition: "all 0.2s",
                  }}
                >
                  {running === s.id ? "RUNNING" : "RUN"}
                </button>
              </div>
              {running === s.id && progress && (
                <div style={{
                  marginTop: 10, fontFamily: DS.fontMono, fontSize: 10,
                  color: s.color, background: `${s.color}08`,
                  border: `1px solid ${s.color}20`,
                  borderRadius: 4, padding: "6px 10px",
                }}>{progress}</div>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Manual + Console */}
      <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
        <div>
          <SectionLabel>Manual Attempt</SectionLabel>
          <div style={{
            background: DS.surface, border: `1px solid ${DS.border}`,
            borderRadius: 8, padding: 16,
          }}>
            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              <input
                value={manualIp}
                onChange={(e) => setManualIp(e.target.value)}
                placeholder="IP Address"
                style={{
                  fontFamily: DS.fontMono, fontSize: 12,
                  background: "#0a0b10", border: `1px solid ${DS.border}`,
                  borderRadius: 5, padding: "8px 12px", color: DS.text, outline: "none",
                }}
              />
              <div style={{ display: "flex", gap: 8 }}>
                {["failed", "success"].map((s) => (
                  <button key={s}
                    onClick={() => setManualStatus(s)}
                    style={{
                      flex: 1, fontFamily: DS.fontMono, fontSize: 10,
                      fontWeight: 700, letterSpacing: 1, textTransform: "uppercase",
                      padding: "7px 0",
                      background: manualStatus === s
                        ? `${s === "failed" ? DS.red : DS.green}20`
                        : DS.surfaceHover,
                      color: manualStatus === s
                        ? (s === "failed" ? DS.red : DS.green)
                        : DS.textMuted,
                      border: `1px solid ${manualStatus === s
                        ? (s === "failed" ? DS.red : DS.green) + "40"
                        : DS.border}`,
                      borderRadius: 5, cursor: "pointer",
                    }}
                  >{s}</button>
                ))}
              </div>
              <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 11, color: DS.textMuted, cursor: "pointer" }}>
                <input
                  type="checkbox"
                  checked={manualBurst}
                  onChange={(e) => setManualBurst(e.target.checked)}
                  style={{ accentColor: DS.red }}
                />
                Burst mode (send ×6 — triggers flag)
              </label>
              <button
                onClick={sendManual}
                disabled={!!running}
                style={{
                  fontFamily: DS.fontMono, fontSize: 11, fontWeight: 700,
                  letterSpacing: 1.5, padding: "9px 0",
                  background: `${DS.blue}18`, color: DS.blue,
                  border: `1px solid ${DS.blue}40`,
                  borderRadius: 5, cursor: running ? "not-allowed" : "pointer",
                  opacity: running ? 0.5 : 1, transition: "all 0.2s",
                }}
              >▷ SEND</button>
            </div>
          </div>
        </div>

        {/* Console */}
        <div style={{ flex: 1 }}>
          <SectionLabel>Console</SectionLabel>
          <div style={{
            background: "#060709",
            border: `1px solid ${DS.border}`,
            borderRadius: 8, padding: "12px 14px",
            fontFamily: DS.fontMono, fontSize: 10,
            minHeight: 180, maxHeight: 220,
            overflowY: "auto",
          }}>
            {log.length === 0
              ? <span style={{ color: DS.textDim }}>// Run a scenario to see output</span>
              : log.map((entry, i) => (
                <div key={i} style={{ color: entry.color, lineHeight: 1.8 }}>
                  <span style={{ color: DS.textDim }}>[{entry.t}]</span>{" "}{entry.msg}
                </div>
              ))}
          </div>
        </div>
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────
// MAIN APP
// ─────────────────────────────────────────────
export default function App() {
  const { data: logs, loading: logsLoading, refetch: refetchLogs } = useLogs();
  const { data: flagged, loading: flaggedLoading, refetch: refetchFlagged } = useFlagged();
  const { data: stats } = useStats();

  const [tab, setTab] = useState("overview");
  const [toast, setToast] = useState(null);

  const showToast = useCallback((msg, color = DS.green) => {
    setToast({ msg, color });
    setTimeout(() => setToast(null), 4000);
  }, []);

  const handleAnalyze = useCallback(async (ip) => {
    try {
      showToast(`Analyzing ${ip}...`, DS.blue);
      const { analyzeIP } = await import("./api/client");
      await analyzeIP(ip);
      refetchFlagged();
      showToast(`AI analysis complete for ${ip}`, DS.green);
    } catch (e) {
      showToast(`Analysis failed: ${e.message}`, DS.red);
    }
  }, [refetchFlagged, showToast]);

  const handleClear = useCallback(async () => {
    if (!confirm("Clear all logs? This cannot be undone.")) return;
    try {
      await clearLogs();
      refetchLogs();
      refetchFlagged();
      showToast("All logs cleared", DS.yellow);
    } catch (e) {
      showToast("Clear failed — is backend running?", DS.red);
    }
  }, [refetchLogs, refetchFlagged, showToast]);

  const refetchAll = useCallback(() => {
    refetchLogs();
    refetchFlagged();
  }, [refetchLogs, refetchFlagged]);

  const allLogs = logs || [];
  const allFlagged = flagged || [];
  const totalFailed = allLogs.filter((l) => l.status === "failed").length;
  const uniqueIPs = new Set(allLogs.map((l) => l.ip)).size;

  const TABS = [
    { id: "overview", label: "Overview" },
    { id: "threats", label: "Threats", badge: allFlagged.length },
    { id: "logs", label: "Logs" },
    { id: "simulator", label: "Simulator" },
  ];

  return (
    <div style={{
      minHeight: "100vh",
      background: DS.bg,
      color: DS.text,
      fontFamily: DS.fontDisplay,
    }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Syne:wght@400;700;800&family=JetBrains+Mono:wght@400;700&display=swap');
        * { box-sizing: border-box; margin: 0; padding: 0; }
        @keyframes pulse { 0%,100%{opacity:1;transform:scale(1)} 50%{opacity:0.4;transform:scale(0.85)} }
        @keyframes fadeIn { from{opacity:0;transform:translateY(8px)} to{opacity:1;transform:translateY(0)} }
        @keyframes slideDown { from{opacity:0;transform:translateY(-12px)} to{opacity:1;transform:translateY(0)} }
        @keyframes scan {
          0%{transform:translateY(-100%)} 100%{transform:translateY(100vh)}
        }
        ::-webkit-scrollbar{width:3px;height:3px}
        ::-webkit-scrollbar-track{background:transparent}
        ::-webkit-scrollbar-thumb{background:#1e2235;border-radius:2px}
        ::placeholder{color:#2a2f44}
        select option{background:#0e1018}
      `}</style>

      {/* Ambient glow background */}
      <div style={{
        position: "fixed", inset: 0, pointerEvents: "none", zIndex: 0,
        background: `
          radial-gradient(ellipse 60% 40% at 10% 0%, ${DS.red}06 0%, transparent 55%),
          radial-gradient(ellipse 50% 30% at 90% 100%, ${DS.blue}05 0%, transparent 55%)
        `,
      }} />

      {/* Header */}
      <header style={{
        position: "sticky", top: 0, zIndex: 100,
        background: "rgba(7,8,13,0.85)",
        backdropFilter: "blur(16px)",
        borderBottom: `1px solid ${DS.border}`,
        padding: "0 28px",
        display: "flex", alignItems: "center", height: 58,
        gap: 20,
      }}>
        {/* Logo */}
        <div style={{ display: "flex", alignItems: "center", gap: 10, marginRight: 8 }}>
          <div style={{
            width: 30, height: 30, borderRadius: 7,
            background: `linear-gradient(135deg, ${DS.red}, ${DS.orange})`,
            display: "flex", alignItems: "center", justifyContent: "center",
            fontSize: 14, boxShadow: `0 0 16px ${DS.red}40`,
          }}>🛡</div>
          <div>
            <div style={{ fontWeight: 800, fontSize: 13, letterSpacing: 1, color: "#fff" }}>AI-SEC</div>
            <div style={{ fontSize: 8, color: DS.textMuted, letterSpacing: 3, marginTop: -1 }}>MONITOR</div>
          </div>
        </div>

        {/* Tabs */}
        <nav style={{ display: "flex", gap: 2, flex: 1 }}>
          {TABS.map((t) => (
            <button key={t.id}
              onClick={() => setTab(t.id)}
              style={{
                background: "none", border: "none",
                fontFamily: DS.fontDisplay,
                fontSize: 11, fontWeight: tab === t.id ? 700 : 400,
                color: tab === t.id ? "#fff" : DS.textMuted,
                padding: "6px 14px", cursor: "pointer",
                borderRadius: 5,
                background: tab === t.id ? "rgba(255,255,255,0.07)" : "transparent",
                transition: "all 0.15s",
                position: "relative",
                display: "flex", alignItems: "center", gap: 7,
              }}
            >
              {t.label}
              {t.badge > 0 && (
                <span style={{
                  background: DS.red, color: "#fff",
                  fontFamily: DS.fontMono, fontSize: 8, fontWeight: 700,
                  padding: "1px 5px", borderRadius: 10, lineHeight: "16px",
                  animation: "pulse 2s ease-in-out infinite",
                }}>{t.badge}</span>
              )}
            </button>
          ))}
        </nav>

        {/* Status + Actions */}
        <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 10, color: DS.textMuted, fontFamily: DS.fontMono }}>
            <Dot color={DS.green} pulse />
            LIVE
          </div>
          <button
            onClick={handleClear}
            style={{
              fontFamily: DS.fontMono, fontSize: 9, letterSpacing: 1.5,
              background: "none", color: DS.textMuted,
              border: `1px solid ${DS.border}`,
              borderRadius: 4, padding: "5px 10px", cursor: "pointer",
              transition: "all 0.2s",
            }}
            onMouseEnter={(e) => { e.target.style.color = DS.red; e.target.style.borderColor = DS.red + "50"; }}
            onMouseLeave={(e) => { e.target.style.color = DS.textMuted; e.target.style.borderColor = DS.border; }}
          >CLEAR LOGS</button>
        </div>
      </header>

      {/* Toast */}
      {toast && (
        <div style={{
          position: "fixed", top: 70, right: 24, zIndex: 200,
          background: DS.surface, border: `1px solid ${toast.color}50`,
          borderLeft: `3px solid ${toast.color}`,
          borderRadius: 7, padding: "10px 16px",
          fontFamily: DS.fontMono, fontSize: 11, color: toast.color,
          animation: "slideDown 0.25s ease",
          boxShadow: `0 8px 30px rgba(0,0,0,0.4)`,
          maxWidth: 360,
        }}>
          {toast.msg}
        </div>
      )}

      {/* Main Content */}
      <main style={{ padding: "28px 28px", position: "relative", zIndex: 1, maxWidth: 1280, margin: "0 auto" }}>

        {/* OVERVIEW TAB */}
        {tab === "overview" && (
          <div style={{ animation: "fadeIn 0.25s ease" }}>
            {/* Stats */}
            <div style={{ display: "flex", gap: 12, marginBottom: 28, flexWrap: "wrap" }}>
              <StatCard icon="📥" label="Total Logs" value={allLogs.length} color={DS.blue}
                sub={stats?.logs_today ? `${stats.logs_today} today` : null} />
              <StatCard icon="✕" label="Failed Attempts" value={totalFailed} color={DS.orange} />
              <StatCard icon="🚨" label="Flagged IPs" value={allFlagged.length} color={DS.red}
                sub={allFlagged.length > 0 ? "Requires attention" : "All clear"} />
              <StatCard icon="◎" label="Unique IPs" value={uniqueIPs} color={DS.purple} />
            </div>

            {/* Two-col layout */}
            <div style={{ display: "grid", gridTemplateColumns: "1.2fr 1fr", gap: 20 }}>
              {/* Recent activity */}
              <div>
                <SectionLabel>Recent Activity</SectionLabel>
                <div style={{
                  background: DS.surface, border: `1px solid ${DS.border}`,
                  borderRadius: 10, overflow: "hidden",
                }}>
                  {allLogs.length === 0 ? (
                    <div style={{ padding: 40, textAlign: "center", color: DS.textDim, fontSize: 12, fontFamily: DS.fontMono }}>
                      NO ACTIVITY YET<br />
                      <span style={{ fontSize: 10, marginTop: 6, display: "block" }}>
                        Go to Simulator → send some login attempts
                      </span>
                    </div>
                  ) : allLogs.slice(0, 12).map((log, i) => (
                    <div key={i} style={{
                      padding: "10px 16px",
                      borderBottom: `1px solid ${DS.border}`,
                      display: "flex", alignItems: "center", gap: 12,
                      background: log.flagged ? `${DS.red}05` : "transparent",
                    }}>
                      <Dot color={log.status === "failed" ? DS.red : DS.green} />
                      <code style={{ fontFamily: DS.fontMono, fontSize: 12, color: DS.text, flex: 1 }}>{log.ip}</code>
                      {log.flagged && <span style={{ fontSize: 10, color: DS.red }}>🚨</span>}
                      <span style={{ fontSize: 10, color: DS.textMuted, fontFamily: DS.fontMono }}>
                        {new Date(log.timestamp).toLocaleTimeString()}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Active threats */}
              <div>
                <SectionLabel>Active Threats</SectionLabel>
                {allFlagged.length === 0 ? (
                  <div style={{
                    background: `${DS.green}08`,
                    border: `1px solid ${DS.green}18`,
                    borderRadius: 10, padding: 40,
                    textAlign: "center", color: `${DS.green}88`, fontSize: 12,
                  }}>
                    <div style={{ fontSize: 32, marginBottom: 10 }}>✓</div>
                    No threats detected
                  </div>
                ) : allFlagged.slice(0, 5).map((f, i) => (
                  <ThreatCard key={i} entry={f} onAnalyze={handleAnalyze} />
                ))}
                {allFlagged.length > 5 && (
                  <button
                    onClick={() => setTab("threats")}
                    style={{
                      width: "100%", fontFamily: DS.fontMono, fontSize: 10,
                      color: DS.textMuted, background: "none",
                      border: `1px solid ${DS.border}`, borderRadius: 6,
                      padding: "8px 0", cursor: "pointer", marginTop: 8,
                    }}
                  >
                    +{allFlagged.length - 5} more → View all threats
                  </button>
                )}
              </div>
            </div>
          </div>
        )}

        {/* THREATS TAB */}
        {tab === "threats" && (
          <div style={{ animation: "fadeIn 0.25s ease", maxWidth: 760 }}>
            <SectionLabel>Flagged IPs — AI Analysis</SectionLabel>
            {flaggedLoading && <div style={{ color: DS.textMuted, fontFamily: DS.fontMono, fontSize: 12 }}>Loading...</div>}
            {!flaggedLoading && allFlagged.length === 0 && (
              <div style={{
                background: `${DS.green}08`, border: `1px solid ${DS.green}18`,
                borderRadius: 10, padding: 60, textAlign: "center", color: `${DS.green}88`,
              }}>
                <div style={{ fontSize: 40, marginBottom: 12 }}>✓</div>
                <div style={{ fontFamily: DS.fontMono, fontSize: 12 }}>NO THREATS DETECTED</div>
              </div>
            )}
            {allFlagged.map((f, i) => (
              <ThreatCard key={i} entry={f} onAnalyze={handleAnalyze} />
            ))}
          </div>
        )}

        {/* LOGS TAB */}
        {tab === "logs" && (
          <div style={{ animation: "fadeIn 0.25s ease" }}>
            <SectionLabel>All Login Logs</SectionLabel>
            <LogsTable logs={allLogs} loading={logsLoading} />
          </div>
        )}

        {/* SIMULATOR TAB */}
        {tab === "simulator" && (
          <div style={{ animation: "fadeIn 0.25s ease" }}>
            <SectionLabel>Attack Simulator — Week 3 Test Suite</SectionLabel>
            <SimulatorPanel onRefresh={refetchAll} />
          </div>
        )}
      </main>
    </div>
  );
}