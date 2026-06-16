import { useEffect, useState } from "react";
import {
  PanelLeftClose,
  PanelLeftOpen
} from "lucide-react";

export default function QuestionList({
  onSelect,
  activeId,
  sidebarOpen,
  toggleSidebar
}) {
  const [questions, setQuestions] = useState([]);

  useEffect(() => {
    fetch("http://localhost:5000/questions")
      .then((r) => r.json())
      .then((data) => {
        data.sort((a, b) => {
          const numA = parseInt(
            a.id.split(".")[0],
            10
          );

          const numB = parseInt(
            b.id.split(".")[0],
            10
          );

          return numA - numB;
        });

        setQuestions(data);
      })
      .catch(console.error);
  }, []);

  return (
    <div className="question-list-wrapper">

      <div className="sidebar-title-row">

        <div className="sidebar-title">
          Challenges
        </div>

        <button
          className="drawer-btn"
          onClick={toggleSidebar}
        >
          {sidebarOpen ? (
            <PanelLeftClose size={16} />
          ) : (
            <PanelLeftOpen size={16} />
          )}
        </button>

      </div>

      <div className="list-container">
        {questions.map((q) => (
          <button
            key={q.id}
            onClick={() => onSelect(q)}
            className={`question-item ${
              activeId === q.id
                ? "active"
                : ""
            }`}
          >
            <span className="q-badge">
              {q.id.split(".")[0]}
            </span>

            <span className="q-title-text">
              {q.title}
            </span>
          </button>
        ))}
      </div>

    </div>
  );
}