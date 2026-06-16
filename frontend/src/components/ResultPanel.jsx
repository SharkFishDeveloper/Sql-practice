// ─── Result Table ─────────────────────────────────────────────────────────────
// Renders rows as a proper table with column headers.
// Highlights rows that differ between expected and actual (when in diff mode).
function ResultTable({ columns, rows, diffRows = null, variant = "neutral" }) {
  const COLORS = {
    expected: { header: "#dcfce7", accent: "#15803d", stripe: "#f0fdf4", border: "#bbf7d0" },
    actual:   { header: "#fee2e2", accent: "#b91c1c", stripe: "#fff1f2", border: "#fecaca" },
    neutral:  { header: "#f3f4f6", accent: "#374151", stripe: "#f9fafb", border: "#e5e7eb" },
  };
  const c = COLORS[variant];

  if (!rows || rows.length === 0) {
    return (
      <div style={{ padding: "12px 16px", color: "#9ca3af", fontSize: 13, fontStyle: "italic" }}>
        No rows returned.
      </div>
    );
  }

  // Which row indices differ vs the other side (for diff highlighting)
  const diffSet = diffRows ? new Set(diffRows) : null;

  return (
    <div style={{ overflowX: "auto" }}>
      <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
        <thead>
          <tr>
            {columns.map((col, i) => (
              <th key={i} style={{
                textAlign:     "left",
                padding:       "7px 12px",
                background:    c.header,
                borderBottom:  `2px solid ${c.border}`,
                color:         c.accent,
                fontWeight:    700,
                fontSize:      11,
                textTransform: "uppercase",
                letterSpacing: "0.06em",
                whiteSpace:    "nowrap",
              }}>{col}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, ri) => {
            const isDiff = diffSet && diffSet.has(ri);
            return (
              <tr key={ri} style={{
                background: isDiff
                  ? (variant === "expected" ? "#dcfce7" : "#fee2e2")
                  : ri % 2 === 0 ? "#fff" : c.stripe,
              }}>
                {row.map((cell, ci) => (
                  <td key={ci} style={{
                    padding:      "6px 12px",
                    borderBottom: "1px solid #f3f4f6",
                    fontFamily:   "monospace",
                    fontSize:     13,
                    color:        isDiff
                      ? (variant === "expected" ? "#15803d" : "#b91c1c")
                      : "#111827",
                    fontWeight:   isDiff ? 600 : 400,
                  }}>
                    {cell === null ? <span style={{ color: "#9ca3af", fontStyle: "italic" }}>NULL</span> : String(cell)}
                  </td>
                ))}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

// ─── Row diff: find which row indices are "extra" or "missing" ────────────────
// Returns { missingInActual: Set<number>, extraInActual: Set<number> }
// Simple approach: stringify rows and compare sorted lists.
function computeDiff(expected, actual) {
  // Rows in expected but not in actual (by value)
  const actualStrs   = actual.map((r) => JSON.stringify(r));
  const expectedStrs = expected.map((r) => JSON.stringify(r));

  const missingInActual = new Set();
  const extraInActual   = new Set();

  const actualCounts = {};
  actualStrs.forEach((s) => { actualCounts[s] = (actualCounts[s] || 0) + 1; });

  const remainingCounts = { ...actualCounts };

  expectedStrs.forEach((s, i) => {
    if (remainingCounts[s] > 0) {
      remainingCounts[s]--;
    } else {
      missingInActual.add(i);
    }
  });

  const expectedCounts = {};
  expectedStrs.forEach((s) => { expectedCounts[s] = (expectedCounts[s] || 0) + 1; });
  const remainingActual = { ...expectedCounts };

  actualStrs.forEach((s, i) => {
    if (remainingActual[s] > 0) {
      remainingActual[s]--;
    } else {
      extraInActual.add(i);
    }
  });

  return { missingInActual, extraInActual };
}

// ─── Stats row ────────────────────────────────────────────────────────────────
function Stats({ label, count, color }) {
  return (
    <span style={{
      fontSize:     12,
      color,
      fontWeight:   600,
      background:   color + "18",
      padding:      "2px 8px",
      borderRadius: 5,
    }}>
      {count} {count === 1 ? "row" : "rows"} {label}
    </span>
  );
}

// ─── Main Component ───────────────────────────────────────────────────────────
export default function ResultPanel({ result }) {
  if (!result) {
    return (
      <div style={{
        display:        "flex",
        flexDirection:  "column",
        alignItems:     "center",
        justifyContent: "center",
        height:         "100%",
        gap:            8,
        color:          "#9ca3af",
      }}>
        <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
          <path d="M5 12h14M12 5l7 7-7 7"/>
        </svg>
        <p style={{ fontSize: 13, margin: 0 }}>Run your query to see results</p>
      </div>
    );
  }

  const { passed, columns = [], expected = [], actual = [], error } = result;

  // ── SQL syntax / runtime error ─────────────────────────────────────────────
  if (error) {
    return (
      <div style={{ padding: 16 }}>
        <div style={{
          display:      "flex",
          alignItems:   "flex-start",
          gap:          12,
          background:   "#fff1f2",
          border:       "1px solid #fecaca",
          borderRadius: 8,
          padding:      "12px 16px",
          marginBottom: 16,
        }}>
          <span style={{ fontSize: 18, lineHeight: 1, marginTop: 1 }}>✕</span>
          <div>
            <div style={{ fontWeight: 700, color: "#b91c1c", marginBottom: 4 }}>SQL Error</div>
            <code style={{ fontSize: 12, color: "#7f1d1d", whiteSpace: "pre-wrap", wordBreak: "break-word" }}>
              {error}
            </code>
          </div>
        </div>
      </div>
    );
  }

  // ── Passed ─────────────────────────────────────────────────────────────────
  if (passed) {
    return (
      <div style={{ padding: 16 }}>
        <div style={{
          display:      "flex",
          alignItems:   "center",
          gap:          12,
          background:   "#f0fdf4",
          border:       "1px solid #bbf7d0",
          borderRadius: 8,
          padding:      "12px 16px",
          marginBottom: 16,
        }}>
          <span style={{ fontSize: 20, color: "#15803d" }}>✓</span>
          <div>
            <div style={{ fontWeight: 700, color: "#15803d" }}>All tests passed</div>
            <div style={{ fontSize: 12, color: "#166534", marginTop: 2 }}>
              {expected.length} {expected.length === 1 ? "row" : "rows"} matched exactly
            </div>
          </div>
        </div>
        <div style={{ fontSize: 11, fontWeight: 700, textTransform: "uppercase",
          letterSpacing: "0.07em", color: "#6b7280", marginBottom: 8 }}>Output</div>
        <ResultTable columns={columns} rows={actual} variant="neutral" />
      </div>
    );
  }

  // ── Failed — show diff ─────────────────────────────────────────────────────
  const { missingInActual, extraInActual } = computeDiff(expected, actual);

  return (
    <div style={{ padding: 16, display: "flex", flexDirection: "column", gap: 16 }}>
      {/* Failure banner */}
      <div style={{
        display:      "flex",
        alignItems:   "center",
        gap:          12,
        background:   "#fff1f2",
        border:       "1px solid #fecaca",
        borderRadius: 8,
        padding:      "12px 16px",
      }}>
        <span style={{ fontSize: 20, color: "#b91c1c" }}>✕</span>
        <div style={{ flex: 1 }}>
          <div style={{ fontWeight: 700, color: "#b91c1c", marginBottom: 4 }}>Output mismatch</div>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            {missingInActual.size > 0 && (
              <Stats label="missing" count={missingInActual.size} color="#15803d" />
            )}
            {extraInActual.size > 0 && (
              <Stats label="extra" count={extraInActual.size} color="#b91c1c" />
            )}
            {actual.length === 0 && (
              <span style={{ fontSize: 12, color: "#b91c1c", fontWeight: 600 }}>
                Your query returned no rows
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Side-by-side diff tables */}
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
        {/* Expected */}
        <div>
          <div style={{ fontSize: 11, fontWeight: 700, textTransform: "uppercase",
            letterSpacing: "0.07em", color: "#15803d", marginBottom: 6,
            display: "flex", alignItems: "center", gap: 6 }}>
            <span>Expected</span>
            <span style={{ fontWeight: 400, color: "#6b7280", textTransform: "none",
              fontSize: 11, letterSpacing: 0 }}>({expected.length} rows)</span>
          </div>
          <div style={{ border: "1px solid #bbf7d0", borderRadius: 6, overflow: "hidden" }}>
            <ResultTable
              columns={columns}
              rows={expected}
              diffRows={[...missingInActual]}
              variant="expected"
            />
          </div>
        </div>

        {/* Your output */}
        <div>
          <div style={{ fontSize: 11, fontWeight: 700, textTransform: "uppercase",
            letterSpacing: "0.07em", color: "#b91c1c", marginBottom: 6,
            display: "flex", alignItems: "center", gap: 6 }}>
            <span>Your Output</span>
            <span style={{ fontWeight: 400, color: "#6b7280", textTransform: "none",
              fontSize: 11, letterSpacing: 0 }}>({actual.length} rows)</span>
          </div>
          <div style={{ border: "1px solid #fecaca", borderRadius: 6, overflow: "hidden" }}>
            <ResultTable
              columns={columns}
              rows={actual}
              diffRows={[...extraInActual]}
              variant="actual"
            />
          </div>
        </div>
      </div>
    </div>
  );
}