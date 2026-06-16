import time

from flask import Flask, request, jsonify
from flask_cors import CORS
import sqlite3
from pathlib import Path

app = Flask(__name__)
CORS(app)

ROOT = Path(__file__).parent.parent / "questions"


@app.get("/questions")
def questions():
    result = []

    # Iterate through the questions directory
    for q in sorted(ROOT.iterdir()):
        if q.is_dir():
            desc_file = q / "question.md"
            description = ""
            
            # Read question.md if it exists
            if desc_file.exists():
                description = desc_file.read_text(encoding="utf-8")

            result.append({
                "id": q.name,
                "title": q.name,
                "description": description  # Added description string here
            })

    return jsonify(result)


PROGRESS_DB = Path("progress.db")  # sits next to your app.py
 
# ─── Init ─────────────────────────────────────────────────────────────────────
def init_progress_db():
    conn = sqlite3.connect(PROGRESS_DB)
    conn.execute("""
        CREATE TABLE IF NOT EXISTS attempts (
            id          INTEGER PRIMARY KEY AUTOINCREMENT,
            question_id TEXT    NOT NULL,
            title       TEXT    NOT NULL DEFAULT '',
            status      TEXT    NOT NULL CHECK(status IN ('passed', 'failed', 'error')),
            error_msg   TEXT,           -- NULL on pass/fail, SQL error string on error
            sql_written TEXT    NOT NULL DEFAULT '',
            attempted_at INTEGER NOT NULL  -- unix timestamp
        )
    """)
    # One row per question tracking personal best
    conn.execute("""
        CREATE TABLE IF NOT EXISTS best (
            question_id TEXT PRIMARY KEY,
            title       TEXT NOT NULL DEFAULT '',
            status      TEXT NOT NULL,
            solved_at   INTEGER         -- NULL until first pass
        )
    """)
    conn.commit()
    conn.close()
 
init_progress_db()
 
 
# ─── POST /progress  (called from /run automatically — see updated /run below) ─
def record_attempt(question_id: str, title: str, status: str, error_msg: str | None, sql: str):
    conn = sqlite3.connect(PROGRESS_DB)
    now  = int(time.time())
 
    conn.execute(
        "INSERT INTO attempts (question_id, title, status, error_msg, sql_written, attempted_at) VALUES (?,?,?,?,?,?)",
        (question_id, title, status, error_msg, sql, now),
    )
 
    # Upsert best: once passed, never downgrade
    existing = conn.execute(
        "SELECT status FROM best WHERE question_id = ?", (question_id,)
    ).fetchone()
 
    if existing is None:
        conn.execute(
            "INSERT INTO best (question_id, title, status, solved_at) VALUES (?,?,?,?)",
            (question_id, title, status, now if status == "passed" else None),
        )
    elif existing[0] != "passed" and status == "passed":
        conn.execute(
            "UPDATE best SET status = 'passed', solved_at = ? WHERE question_id = ?",
            (now, question_id),
        )
    elif existing[0] == "failed" and status == "error":
        pass  # don't downgrade failed → error
    elif existing[0] != "passed":
        conn.execute(
            "UPDATE best SET status = ?, title = ? WHERE question_id = ?",
            (status, title, question_id),
        )
 
    conn.commit()
    conn.close()
 
 
# ─── GET /progress ─────────────────────────────────────────────────────────────
# Returns a summary list (one entry per question) + totals.
@app.get("/progress")
def get_progress():
    conn = sqlite3.connect(PROGRESS_DB)
    conn.row_factory = sqlite3.Row
 
    best_rows = conn.execute(
        "SELECT question_id, title, status, solved_at FROM best ORDER BY question_id"
    ).fetchall()
 
    # Attempt counts per question
    counts = conn.execute(
        "SELECT question_id, COUNT(*) as total, SUM(status='passed') as passes FROM attempts GROUP BY question_id"
    ).fetchall()
    count_map = { r["question_id"]: dict(r) for r in counts }
 
    summary = []
    for r in best_rows:
        qid = r["question_id"]
        c   = count_map.get(qid, { "total": 0, "passes": 0 })
        summary.append({
            "question_id":   qid,
            "title":         r["title"],
            "status":        r["status"],
            "solved_at":     r["solved_at"],
            "total_attempts": c["total"],
            "total_passes":  c["passes"],
        })
 
    totals = {
        "solved":   sum(1 for r in best_rows if r["status"] == "passed"),
        "attempted": len(best_rows),
    }
 
    conn.close()
    return jsonify({ "summary": summary, "totals": totals })
 
 
# ─── GET /progress/<qid> ───────────────────────────────────────────────────────
# Returns the full attempt history for one question (most recent first).
@app.get("/progress/<qid>")
def get_question_progress(qid):
    conn = sqlite3.connect(PROGRESS_DB)
    conn.row_factory = sqlite3.Row
 
    rows = conn.execute(
        "SELECT id, status, error_msg, sql_written, attempted_at FROM attempts "
        "WHERE question_id = ? ORDER BY attempted_at DESC LIMIT 50",
        (qid,),
    ).fetchall()
 
    best = conn.execute(
        "SELECT status, solved_at FROM best WHERE question_id = ?", (qid,)
    ).fetchone()
 
    conn.close()
    return jsonify({
        "question_id": qid,
        "best":        dict(best) if best else None,
        "attempts":    [dict(r) for r in rows],
    })
 
 
# ─── Updated /run — record every attempt automatically ────────────────────────
@app.post("/run")
def run():
    data = request.json
    qid  = data["question"]
    sql  = data["sql"]
 
    folder       = ROOT / qid
    setup_sql    = (folder / "setup.sql").read_text()
    expected_sql = (folder / "expected.sql").read_text()
 
    # Read title from question.md for storage (graceful fallback)
    title = qid
    md_path = folder / "question.md"
    if md_path.exists():
        for line in md_path.read_text().splitlines():
            if line.startswith("# "):
                title = line[2:].strip()
                break
 
    conn = sqlite3.connect(":memory:")
    cur  = conn.cursor()
    cur.executescript(setup_sql)
 
    cur.execute(expected_sql)
    expected_rows = cur.fetchall()
    columns = [d[0] for d in cur.description]
 
    status    = "passed"
    error_msg = None
    actual_rows = []
 
    try:
        cur.execute(sql)
        actual_rows = cur.fetchall()
        if expected_rows == actual_rows:
            status = "passed"
        else:
            status = "failed"
    except Exception as e:
        status    = "error"
        error_msg = str(e)
 
    # Persist to progress DB
    record_attempt(qid, title, status, error_msg, sql)
 
    return jsonify({
        "passed":   status == "passed",
        "status":   status,
        "columns":  columns,
        "expected": [list(r) for r in expected_rows],
        "actual":   [list(r) for r in actual_rows],
        "error":    error_msg,
    })

@app.get("/schema/<qid>")
def schema(qid):
    folder = ROOT / qid
    setup_sql = (folder / "setup.sql").read_text()

    return jsonify({
        "sql": setup_sql
    })

@app.get("/question/<qid>")
def question_detail(qid):
    folder = ROOT / qid
    md_path = folder / "question.md"
 
    if not md_path.exists():
        return jsonify({"description": "", "title": qid}), 200
 
    text = md_path.read_text()
 
    # Extract title from first # heading (optional convenience for the frontend)
    title = ""
    for line in text.splitlines():
        if line.startswith("# "):
            title = line[2:].strip()
            break
 
    return jsonify({
        "title":       title,
        "description": text,   # full markdown, untouched
    })
 

if __name__ == "__main__":
    app.run(debug=True)