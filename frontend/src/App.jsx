import { useEffect, useState } from "react";
import { PanelLeftClose, PanelLeftOpen } from "lucide-react";

import QuestionList     from "./components/QuestionList";
import SqlEditor        from "./components/SqlEditor";
import ResultPanel      from "./components/ResultPanel";
import ResizablePanels  from "./components/ResizablePanels";
import DescriptionPanel from "./components/DescriptionPanel";

import "./App.css";

function App() {
  const [selectedQuestion, setSelectedQuestion] = useState(null);
  // description = full markdown from question.md (fetched fresh per question)
  const [description, setDescription] = useState("");
  // schemaDDL = raw setup.sql (CREATE TABLE + INSERT — used by editor LSP and schema visual)
  const [schemaDDL, setSchemaDDL]     = useState("");
  const [sql, setSql]         = useState("");
  const [result, setResult]   = useState(null);
  const [loading, setLoading] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(true);

  useEffect(() => {
    if (!selectedQuestion) return;
    setResult(null);
    setDescription("");
    setSchemaDDL("");

    // Fetch human-readable description from question.md
    fetch(`http://localhost:5000/question/${selectedQuestion.id}`)
      .then((r) => r.json())
      .then((data) => setDescription(data.description || ""))
      .catch(console.error);

    // Fetch DDL for LSP (SqlEditor) + schema visual (DescriptionPanel)
    fetch(`http://localhost:5000/schema/${selectedQuestion.id}`)
      .then((r) => r.json())
      .then((data) => setSchemaDDL(data.sql || ""))
      .catch(console.error);

  }, [selectedQuestion]);

  async function run() {
    if (!selectedQuestion) return;
    setLoading(true);
    try {
      const res = await fetch("http://localhost:5000/run", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question: selectedQuestion.id, sql }),
      });
      const data = await res.json();
      setResult(data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }

  const descriptionPanel = selectedQuestion ? (
   <DescriptionPanel
    description={description}
    schemaDDL={schemaDDL}
    questionId={selectedQuestion?.id}   // ← add this
  />
  ) : (
    <div className="empty-state">
      <div className="empty-icon">📂</div>
      <h3>No Challenge Selected</h3>
      <p>Pick a SQL challenge from the sidebar.</p>
    </div>
  );

  const editorPanel = (
    <SqlEditor value={sql} onChange={setSql} questionId={selectedQuestion?.id} />
  );

  const resultsPanel = <ResultPanel result={result} />;

  return (
    <div className="app-container">
      <header className="navbar">
        <div className="logo-section" style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <button
            className="collapse-btn"
            onClick={() => setSidebarOpen((v) => !v)}
            title={sidebarOpen ? "Hide sidebar" : "Show sidebar"}
            style={{ marginRight: 4 }}
          >
            {sidebarOpen ? <PanelLeftClose size={16} /> : <PanelLeftOpen size={16} />}
          </button>
          <h2>SQL Playground</h2>
        </div>

        <button
          className={`run-btn ${loading ? "loading" : ""}`}
          onClick={run}
          disabled={!selectedQuestion || loading}
        >
          {loading ? (
            <span className="spinner" />
          ) : (
            <>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
                <path d="M8 5v14l11-7z" />
              </svg>
              Run Query
            </>
          )}
        </button>
      </header>

      <div className="workspace">
        {sidebarOpen && (
          <aside className="sidebar">
            <QuestionList
              onSelect={setSelectedQuestion}
              activeId={selectedQuestion?.id}
              sidebarOpen={sidebarOpen}
              toggleSidebar={() => setSidebarOpen(!sidebarOpen)}
            />
          </aside>
        )}

        <div className="resizable-area">
          <ResizablePanels
            left={descriptionPanel}
            center={editorPanel}
            right={resultsPanel}
            leftLabel="Problem"
            centerLabel="SQL Editor"
            rightLabel="Results"
            defaultSizes={[28, 44, 28]}
          />
        </div>
      </div>
    </div>
  );
}

export default App;