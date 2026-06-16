import { useState, useEffect } from "react";
import ReactMarkdown from "react-markdown";

// ─── Difficulty Badge ─────────────────────────────────────────────────────────
const DIFF_STYLES = {
  easy:   { background: "#dcfce7", color: "#15803d", border: "#bbf7d0" },
  medium: { background: "#fef9c3", color: "#a16207", border: "#fde68a" },
  hard:   { background: "#fee2e2", color: "#b91c1c", border: "#fecaca" },
};

function DifficultyBadge({ text }) {
  const key   = text?.trim().toLowerCase();
  const style = DIFF_STYLES[key] || { background: "#f3f4f6", color: "#374151", border: "#e5e7eb" };
  return (
    <span style={{
      display: "inline-block", padding: "3px 12px", borderRadius: "999px",
      fontSize: "12px", fontWeight: 700, letterSpacing: "0.05em",
      textTransform: "capitalize", background: style.background,
      color: style.color, border: `1px solid ${style.border}`, marginBottom: "14px",
    }}>
      {text}
    </span>
  );
}

// ─── Schema Parser ────────────────────────────────────────────────────────────
function parseSchemaDDL(ddl = "") {
  const tables = [];
  const tableRe = /CREATE\s+TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?[`"']?(\w+)[`"']?\s*\(([\s\S]*?)\)\s*;/gi;
  let m;
  while ((m = tableRe.exec(ddl)) !== null) {
    const cols = [];
    m[2].split(",").forEach((line) => {
      const t = line.trim();
      if (/^(PRIMARY|FOREIGN|UNIQUE|KEY|INDEX|CHECK|CONSTRAINT)/i.test(t)) return;
      const parts = t.split(/\s+/);
      if (parts.length >= 2) {
        const name = parts[0].replace(/[`"']/g, "");
        const type = parts[1].replace(/[`"']/g, "").toUpperCase();
        if (name) cols.push({ name, type });
      }
    });
    tables.push({ tableName: m[1], columns: cols });
  }
  return tables;
}

function SchemaTable({ tableName, columns }) {
  return (
    <div style={{ marginBottom: 12 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 6 }}>
        <span style={{ fontSize: 10, fontWeight: 700, textTransform: "uppercase",
          letterSpacing: "0.08em", color: "#6366f1" }}>Table</span>
        <code style={{ fontSize: 13, fontWeight: 700, color: "#111827",
          background: "#f3f4f6", padding: "1px 8px", borderRadius: 5 }}>{tableName}</code>
      </div>
      <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13,
        border: "1px solid #e5e7eb", borderRadius: 6, overflow: "hidden" }}>
        <thead>
          <tr>
            {["Column", "Type"].map((h) => (
              <th key={h} style={{ textAlign: "left", padding: "6px 12px",
                background: "#f9fafb", borderBottom: "1px solid #e5e7eb",
                color: "#6b7280", fontWeight: 600, fontSize: 11,
                textTransform: "uppercase", letterSpacing: "0.06em" }}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {columns.map((col, i) => (
            <tr key={i} style={{ background: i % 2 === 0 ? "#fff" : "#f9fafb" }}>
              <td style={{ padding: "6px 12px", borderBottom: "1px solid #f3f4f6",
                fontFamily: "monospace", fontSize: 13, color: "#111827" }}>{col.name}</td>
              <td style={{ padding: "6px 12px", borderBottom: "1px solid #f3f4f6" }}>
                <span style={{ background: "#eff6ff", color: "#1d4ed8",
                  padding: "1px 7px", borderRadius: 4, fontSize: 11,
                  fontWeight: 600, fontFamily: "monospace" }}>{col.type}</span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// ─── Markdown Cleaners ────────────────────────────────────────────────────────
function stripDifficultyLine(md) {
  return md.replace(/^\s*\*?\*?Difficulty\s*:\s*\w+\*?\*?\s*$/im, "").trim();
}
function stripTableRefLines(md) {
  return md.replace(/^\s*[-*]?\s*Table\s*:\s*\w+\s*$/im, "").trim();
}
function stripColumnBullets(md) {
  return md
    .replace(/^\s*[-*]\s+\w+\s+(INTEGER|TEXT|VARCHAR|FLOAT|BOOLEAN|DATE|TIMESTAMP|NUMERIC|REAL|BIGINT|SMALLINT|DOUBLE)\s*$/gim, "")
    .trim();
}
function extractReturnColumns(md) {
  const m = md.match(/Return columns?:?\s*((?:[-*]\s*.+\n?)+)/i);
  if (!m) return [];
  return m[1].split("\n").map((l) => l.replace(/^[-*]\s*/, "").trim()).filter(Boolean);
}
function stripReturnColumns(md) {
  return md.replace(/Return columns?:?\s*((?:[-*]\s*.+\n?)+)/i, "").trim();
}

function ReturnColumns({ columns }) {
  if (!columns.length) return null;
  return (
    <div style={{ marginTop: 16 }}>
      <div style={{ fontSize: 11, fontWeight: 700, textTransform: "uppercase",
        letterSpacing: "0.08em", color: "#6b7280", marginBottom: 8 }}>Expected Output</div>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
        {columns.map((col, i) => (
          <code key={i} style={{ background: "#f3f4f6", color: "#374151",
            padding: "3px 10px", borderRadius: 5, fontSize: 12,
            fontFamily: "monospace", border: "1px solid #e5e7eb" }}>{col}</code>
        ))}
      </div>
    </div>
  );
}

// ─── Submissions History ──────────────────────────────────────────────────────
const STATUS_STYLE = {
  passed: { color: "#15803d", bg: "#dcfce7", border: "#bbf7d0", label: "Passed" },
  failed: { color: "#a16207", bg: "#fef9c3", border: "#fde68a", label: "Failed" },
  error:  { color: "#b91c1c", bg: "#fee2e2", border: "#fecaca", label: "Error"  },
};

function StatusChip({ status }) {
  const s = STATUS_STYLE[status] || STATUS_STYLE.error;
  return (
    <span style={{
      fontSize: 11, fontWeight: 700, padding: "2px 8px", borderRadius: 999,
      background: s.bg, color: s.color, border: `1px solid ${s.border}`,
      textTransform: "capitalize", whiteSpace: "nowrap",
    }}>{s.label}</span>
  );
}

function formatTime(ts) {
  if (!ts) return "—";
  const d = new Date(ts * 1000);
  return d.toLocaleString(undefined, {
    month: "short", day: "numeric",
    hour: "2-digit", minute: "2-digit",
  });
}

function SubmissionsPanel({ questionId }) {
  const [attempts, setAttempts] = useState([]);
  const [loading,  setLoading]  = useState(true);
  const [expanded, setExpanded] = useState(null); // index of expanded SQL row

  useEffect(() => {
    if (!questionId) return;
    setLoading(true);
    setExpanded(null);
    fetch(`http://localhost:5000/progress/${questionId}`)
      .then((r) => r.json())
      .then((d) => setAttempts(d.attempts || []))
      .catch(() => setAttempts([]))
      .finally(() => setLoading(false));
  }, [questionId]);

  if (loading) {
    return (
      <div style={{ padding: "20px 0", textAlign: "center", color: "#9ca3af", fontSize: 13 }}>
        Loading…
      </div>
    );
  }

  if (!attempts.length) {
    return (
      <div style={{ padding: "20px 0", textAlign: "center", color: "#9ca3af", fontSize: 13 }}>
        No submissions yet for this question.
      </div>
    );
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 1 }}>
      {attempts.map((a, i) => (
        <div key={a.id} style={{
          border: "1px solid #e5e7eb", borderRadius: 7, overflow: "hidden",
          background: "#fff",
        }}>
          {/* Row header — always visible */}
          <div
            onClick={() => setExpanded(expanded === i ? null : i)}
            style={{
              display: "flex", alignItems: "center", gap: 10,
              padding: "8px 12px", cursor: "pointer",
              background: expanded === i ? "#f9fafb" : "#fff",
              userSelect: "none",
            }}
          >
            <StatusChip status={a.status} />
            <span style={{ flex: 1, fontSize: 12, color: "#6b7280" }}>
              {formatTime(a.attempted_at)}
            </span>
            {/* Error preview inline */}
            {a.status === "error" && a.error_msg && (
              <span style={{ fontSize: 11, color: "#b91c1c", maxWidth: 160,
                overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                {a.error_msg}
              </span>
            )}
            <span style={{ fontSize: 11, color: "#9ca3af" }}>{expanded === i ? "▲" : "▼"}</span>
          </div>

          {/* Expanded: show SQL + error */}
          {expanded === i && (
            <div style={{ borderTop: "1px solid #f3f4f6", padding: "10px 12px",
              background: "#f9fafb" }}>
              {a.error_msg && (
                <div style={{ marginBottom: 8, padding: "6px 10px",
                  background: "#fff1f2", border: "1px solid #fecaca", borderRadius: 5 }}>
                  <span style={{ fontSize: 11, fontWeight: 700, color: "#b91c1c",
                    display: "block", marginBottom: 2 }}>Error</span>
                  <code style={{ fontSize: 11, color: "#7f1d1d", whiteSpace: "pre-wrap",
                    wordBreak: "break-word" }}>{a.error_msg}</code>
                </div>
              )}
              <div style={{ fontSize: 11, fontWeight: 700, color: "#6b7280",
                textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: 4 }}>
                SQL
              </div>
              <pre style={{ margin: 0, fontSize: 12, fontFamily: "monospace",
                color: "#111827", background: "#fff", border: "1px solid #e5e7eb",
                borderRadius: 5, padding: "8px 10px", overflowX: "auto",
                whiteSpace: "pre-wrap", wordBreak: "break-word" }}>
                {a.sql_written || "—"}
              </pre>
            </div>
          )}
        </div>
      ))}
    </div>
  );
}

// ─── Tab Bar ──────────────────────────────────────────────────────────────────
function TabBar({ active, onChange }) {
  const tabs = [
    { id: "description", label: "Description" },
    { id: "submissions", label: "Submissions" },
  ];
  return (
    <div style={{ display: "flex", borderBottom: "1px solid #e5e7eb",
      background: "#f9fafb", flexShrink: 0 }}>
      {tabs.map((t) => (
        <button
          key={t.id}
          onClick={() => onChange(t.id)}
          style={{
            padding: "9px 18px", fontSize: 13, fontWeight: 600,
            border: "none", background: "none", cursor: "pointer",
            borderBottom: active === t.id ? "2px solid #6366f1" : "2px solid transparent",
            color: active === t.id ? "#6366f1" : "#6b7280",
            transition: "color 0.15s",
          }}
        >
          {t.label}
        </button>
      ))}
    </div>
  );
}

// ─── Main Export ──────────────────────────────────────────────────────────────
export default function DescriptionPanel({ description = "", schemaDDL = "", questionId = null }) {
  const [tab, setTab] = useState("description");

  // Reset to description tab when question changes
  useEffect(() => { setTab("description"); }, [questionId]);

  const diffMatch    = description.match(/Difficulty\s*:\s*(\w+)/i);
  const difficulty   = diffMatch ? diffMatch[1] : null;
  const schemaTables = parseSchemaDDL(schemaDDL);
  const returnCols   = extractReturnColumns(description);

  let prose = description;
  prose = stripDifficultyLine(prose);
  prose = stripTableRefLines(prose);
  prose = stripColumnBullets(prose);
  prose = stripReturnColumns(prose);

  return (
    <div style={{ display: "flex", flexDirection: "column", height: "100%", overflow: "hidden" }}>
      <TabBar active={tab} onChange={setTab} />

      <div style={{ flex: 1, overflowY: "auto", padding: "18px 16px", boxSizing: "border-box" }}>
        {tab === "description" ? (
          <>
            {difficulty && <DifficultyBadge text={difficulty} />}
            <div className="question-text">
              <ReactMarkdown>{prose}</ReactMarkdown>
            </div>
            <hr style={{ border: "none", borderTop: "1px solid #e5e7eb", margin: "16px 0" }} />
            {schemaTables.length > 0 && (
              <div style={{ marginBottom: 4 }}>
                <div style={{ fontSize: 11, fontWeight: 700, textTransform: "uppercase",
                  letterSpacing: "0.08em", color: "#6b7280", marginBottom: 10 }}>Schema</div>
                {schemaTables.map((t, i) => <SchemaTable key={i} {...t} />)}
              </div>
            )}
            <ReturnColumns columns={returnCols} />
          </>
        ) : (
          <SubmissionsPanel questionId={questionId} />
        )}
      </div>
    </div>
  );
}