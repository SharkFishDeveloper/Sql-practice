import Editor from "@monaco-editor/react";
import { useRef, useEffect } from "react";

// ─── Schema Parser ────────────────────────────────────────────────────────────
// Returns { tableName: [{ name, type }] } — keys kept as-is (lowercase preserved)
function parseSchema(ddl = "") {
  const tables = {};
  const tableRegex =
    /CREATE\s+TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?[`"']?(\w+)[`"']?\s*\(([\s\S]*?)\);?/gi;
  let m;
  while ((m = tableRegex.exec(ddl)) !== null) {
    const tbl  = m[1];
    const cols = [];
    m[2].split(",").forEach((line) => {
      const t = line.trim();
      if (/^(PRIMARY|FOREIGN|UNIQUE|KEY|INDEX|CHECK|CONSTRAINT)/i.test(t)) return;
      const parts = t.split(/\s+/);
      if (parts.length >= 2) {
        const colName = parts[0].replace(/[`"']/g, "");
        const colType = parts[1].replace(/[`"']/g, "");
        if (colName) cols.push({ name: colName, type: colType });
      }
    });
    tables[tbl] = cols;
  }
  return tables;
}

// ─── Case-insensitive table/column lookup ─────────────────────────────────────
// Returns { canonical, columns } or null — lets users type in any case.
function findTable(tables, token) {
  const lower = token.toLowerCase();
  for (const [tbl, cols] of Object.entries(tables)) {
    if (tbl.toLowerCase() === lower) return { canonical: tbl, columns: cols };
  }
  return null;
}

function findColumn(tables, token) {
  const lower = token.toLowerCase();
  for (const [tbl, cols] of Object.entries(tables)) {
    const col = cols.find((c) => c.name.toLowerCase() === lower);
    if (col) return { table: tbl, col };
  }
  return null;
}

// ─── SQL Keywords (upper + lower variants registered) ─────────────────────────
const SQL_KEYWORDS_UPPER = [
  "SELECT", "FROM", "WHERE", "JOIN", "LEFT JOIN", "RIGHT JOIN", "INNER JOIN",
  "FULL OUTER JOIN", "CROSS JOIN", "ON", "GROUP BY", "ORDER BY", "HAVING",
  "LIMIT", "OFFSET", "INSERT INTO", "VALUES", "UPDATE", "SET", "DELETE FROM",
  "CREATE TABLE", "DROP TABLE", "ALTER TABLE", "ADD COLUMN", "AS", "DISTINCT",
  "COUNT", "SUM", "AVG", "MIN", "MAX", "CASE", "WHEN", "THEN", "ELSE", "END",
  "IN", "NOT IN", "EXISTS", "NOT EXISTS", "BETWEEN", "LIKE", "ILIKE",
  "IS NULL", "IS NOT NULL", "AND", "OR", "NOT", "UNION", "UNION ALL",
  "INTERSECT", "EXCEPT", "WITH", "COALESCE", "NULLIF", "CAST", "CONVERT",
  "SUBSTRING", "LENGTH", "TRIM", "UPPER", "LOWER", "NOW()", "CURRENT_DATE",
  "CURRENT_TIMESTAMP", "DATE_FORMAT", "STR_TO_DATE", "DATEDIFF", "IFNULL",
  "IF", "CONCAT", "ROUND", "FLOOR", "CEIL", "ROW_NUMBER", "RANK",
  "DENSE_RANK", "OVER", "PARTITION BY", "LEAD", "LAG", "FIRST_VALUE",
  "LAST_VALUE", "NTILE",
];

// Build a Set of lowercase keyword strings for fast hover lookup
const KW_SET = new Set(SQL_KEYWORDS_UPPER.map((k) => k.toLowerCase()));

// ─── SQL Linter ───────────────────────────────────────────────────────────────
function lintSql(sql, monaco) {
  const markers = [];
  const lines   = sql.split("\n");

  function lineMarker(li, message, severity = monaco.MarkerSeverity.Error) {
    return {
      startLineNumber: li + 1, endLineNumber: li + 1,
      startColumn: 1, endColumn: lines[li].length + 1,
      message, severity,
    };
  }

  const trimmed = sql.trim();
  if (!trimmed) return markers;

  // 1. Unmatched parentheses
  let depth = 0, lastOpenLine = 0;
  for (let i = 0; i < lines.length; i++) {
    for (const ch of lines[i]) {
      if (ch === "(") { depth++; lastOpenLine = i; }
      if (ch === ")") depth--;
    }
  }
  if (depth > 0) markers.push(lineMarker(lastOpenLine, "Unmatched opening parenthesis '('"));
  else if (depth < 0) markers.push(lineMarker(lines.length - 1, "Unmatched closing parenthesis ')'"));

  // 2. SELECT without FROM (skip literal selects like SELECT 1)
  const hasSelect       = /\bSELECT\b/i.test(trimmed);
  const hasFrom         = /\bFROM\b/i.test(trimmed);
  const isLiteralSelect = /^SELECT\s+[\d'"`]/i.test(trimmed);
  if (hasSelect && !hasFrom && !isLiteralSelect) {
    const li = lines.findIndex((l) => /\bSELECT\b/i.test(l));
    if (li >= 0) markers.push(lineMarker(li, "SELECT without FROM clause", monaco.MarkerSeverity.Warning));
  }

  // 3. FROM without SELECT
  if (hasFrom && !hasSelect) {
    const li = lines.findIndex((l) => /\bFROM\b/i.test(l));
    if (li >= 0) markers.push(lineMarker(li, "FROM without SELECT clause", monaco.MarkerSeverity.Warning));
  }

  // 4. JOIN without ON
  const joinCount = (trimmed.match(/\b(?:LEFT|RIGHT|INNER|FULL|CROSS)?\s*JOIN\b/gi) || []).length;
  const onCount   = (trimmed.match(/\bON\b/gi) || []).length;
  if (joinCount > onCount) {
    const li = lines.findIndex((l) => /\bJOIN\b/i.test(l));
    if (li >= 0) markers.push(lineMarker(li, "JOIN without ON clause", monaco.MarkerSeverity.Warning));
  }

  // 5. GROUP BY without aggregate
  if (/\bGROUP\s+BY\b/i.test(trimmed) && !/\b(COUNT|SUM|AVG|MIN|MAX)\s*\(/i.test(trimmed)) {
    const li = lines.findIndex((l) => /\bGROUP\s+BY\b/i.test(l));
    if (li >= 0) markers.push(lineMarker(li, "GROUP BY without aggregate function", monaco.MarkerSeverity.Warning));
  }

  // 6. Trailing comma before clause keyword
  lines.forEach((line, i) => {
    if (/,\s*(FROM|WHERE|GROUP|ORDER|HAVING|LIMIT)\b/i.test(line))
      markers.push(lineMarker(i, "Trailing comma before keyword"));
  });

  // 7. Double-quoted string literals
  lines.forEach((line, i) => {
    const commentStart = line.indexOf("--");
    const searchPart   = commentStart >= 0 ? line.slice(0, commentStart) : line;
    if (/"[^"]*"/.test(searchPart)) {
      markers.push({
        startLineNumber: i + 1, endLineNumber: i + 1,
        startColumn: searchPart.indexOf('"') + 1,
        endColumn: searchPart.lastIndexOf('"') + 2,
        message: "Use single quotes for string literals",
        severity: monaco.MarkerSeverity.Warning,
      });
    }
  });

  return markers;
}

// ─── Provider Registration ────────────────────────────────────────────────────
const disposables = [];
function clearDisposables() {
  disposables.forEach((d) => d?.dispose());
  disposables.length = 0;
}

function registerProviders(monaco, tables) {
  clearDisposables();

  // ── Completion Provider ─────────────────────────────────────────────────────
  // Offers UPPER and lower variants of keywords + schema items (case-insensitive match)
  disposables.push(
    monaco.languages.registerCompletionItemProvider("sql", {
      triggerCharacters: [" ", ".", "\n"],
      provideCompletionItems(model, position) {
        const word  = model.getWordUntilPosition(position);
        const typed = word.word;                // what user has typed so far
        const range = {
          startLineNumber: position.lineNumber, endLineNumber: position.lineNumber,
          startColumn: word.startColumn, endColumn: word.endColumn,
        };

        // Detect if user is typing in lowercase to match their style
        const preferLower = typed === typed.toLowerCase() && typed.length > 0;

        const suggestions = [];

        // Keywords — offer both cases, Monaco will filter by typed prefix
        SQL_KEYWORDS_UPPER.forEach((kw) => {
          const insertUpper = kw;
          const insertLower = kw.toLowerCase();
          // Primary suggestion (matches user's casing preference)
          suggestions.push({
            label: preferLower ? insertLower : insertUpper,
            kind: monaco.languages.CompletionItemKind.Keyword,
            insertText: preferLower ? insertLower : insertUpper,
            filterText: insertLower, // always match against lowercase
            range,
            detail: "keyword",
            sortText: "z" + kw,
          });
          // Secondary suggestion in opposite case
          suggestions.push({
            label: preferLower ? insertUpper : insertLower,
            kind: monaco.languages.CompletionItemKind.Keyword,
            insertText: preferLower ? insertUpper : insertLower,
            filterText: insertLower,
            range,
            detail: "keyword",
            sortText: "zz" + kw,
          });
        });

        // Tables
        Object.keys(tables).forEach((tbl) => {
          suggestions.push({
            label: tbl,
            kind: monaco.languages.CompletionItemKind.Class,
            insertText: tbl,
            filterText: tbl.toLowerCase(),
            range,
            detail: `table · ${tables[tbl].length} col(s)`,
            documentation: {
              value:
                `**${tbl}**\n\n` +
                tables[tbl].map((c) => `- \`${c.name}\` *${c.type}*`).join("\n"),
            },
            sortText: "a" + tbl,
          });
        });

        // Columns
        Object.entries(tables).forEach(([tbl, cols]) => {
          cols.forEach((col) => {
            suggestions.push({
              label: col.name,
              kind: monaco.languages.CompletionItemKind.Field,
              insertText: col.name,
              filterText: col.name.toLowerCase(),
              range,
              detail: `${tbl}.${col.name} · ${col.type}`,
              documentation: {
                value: `**${col.name}** (*${col.type}*)\nFrom table \`${tbl}\``,
              },
              sortText: "b" + col.name,
            });
          });
        });

        return { suggestions };
      },
    })
  );

  // ── Hover Provider ──────────────────────────────────────────────────────────
  // Case-insensitive: users can hover "users", "USERS", "Users" — all work
  disposables.push(
    monaco.languages.registerHoverProvider("sql", {
      provideHover(model, position) {
        const wordObj = model.getWordAtPosition(position);
        if (!wordObj) return null;
        const token = wordObj.word;

        // Table?
        const tblMatch = findTable(tables, token);
        if (tblMatch) {
          return {
            contents: [
              { value: `**Table: \`${tblMatch.canonical}\`**` },
              { value: tblMatch.columns.map((c) => `- \`${c.name}\`  *${c.type}*`).join("\n") },
            ],
          };
        }

        // Column?
        const colMatch = findColumn(tables, token);
        if (colMatch) {
          return {
            contents: [
              { value: `**Column: \`${colMatch.col.name}\`**` },
              { value: `Type: \`${colMatch.col.type}\`\nTable: \`${colMatch.table}\`` },
            ],
          };
        }

        // SQL keyword? (case-insensitive)
        if (KW_SET.has(token.toLowerCase())) {
          return {
            contents: [{ value: `**SQL Keyword**: \`${token.toUpperCase()}\`` }],
          };
        }

        return null;
      },
    })
  );
}

// ─── Component ────────────────────────────────────────────────────────────────
export default function SqlEditor({ value, onChange, questionId }) {
  const monacoRef = useRef(null);
  const editorRef = useRef(null);
  const schemaRef = useRef({});
  const lintTimer = useRef(null);

  useEffect(() => {
    if (!questionId) return;
    fetch(`http://localhost:5000/schema/${questionId}`)
      .then((r) => r.json())
      .then((data) => {
        const tables = parseSchema(data.sql);
        schemaRef.current = tables;
        if (monacoRef.current) {
          registerProviders(monacoRef.current, tables);
          runLint();
        }
      })
      .catch((err) => console.error("Schema fetch error:", err));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [questionId]);

  function runLint() {
    if (!monacoRef.current || !editorRef.current) return;
    clearTimeout(lintTimer.current);
    lintTimer.current = setTimeout(() => {
      const model   = editorRef.current.getModel();
      const markers = lintSql(model.getValue(), monacoRef.current);
      monacoRef.current.editor.setModelMarkers(model, "sql-lsp", markers);
    }, 400);
  }

  function handleMount(editor, monaco) {
    editorRef.current  = editor;
    monacoRef.current  = monaco;
    monaco.editor.setModelLanguage(editor.getModel(), "sql");
    registerProviders(monaco, schemaRef.current);
    editor.onDidChangeModelContent(runLint);
  }

  useEffect(() => () => {
    clearDisposables();
    clearTimeout(lintTimer.current);
  }, []);

  return (
    <Editor
      height="100%"
      theme="vs-light"
      value={value}
      onChange={onChange}
      onMount={handleMount}
      options={{
        language: "sql",
        minimap: { enabled: false },
        fontSize: 14,
        automaticLayout: true,
        quickSuggestions: { other: true, comments: false, strings: false },
        suggestOnTriggerCharacters: true,
        wordBasedSuggestions: false,
        acceptSuggestionOnEnter: "on",
        matchBrackets: "always",
        autoClosingBrackets: "always",
        autoClosingQuotes: "always",
        formatOnType: true,
        formatOnPaste: true,
        hover: { enabled: true, delay: 300 },
        lineNumbers: "on",
        renderLineHighlight: "line",
        scrollBeyondLastLine: false,
        tabSize: 2,
        wordWrap:"on"
      }}
    />
  );
}