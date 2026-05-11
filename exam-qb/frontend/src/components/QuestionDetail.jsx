import { useState } from "react";
import MathRenderer from "./MathRenderer";

const DIFF_COLORS = {
  Easy:   { bg: "#E8F5E9", text: "#1B5E20" },
  Medium: { bg: "#FFF8E1", text: "#6D4C00" },
  Hard:   { bg: "#FFEBEE", text: "#8C0000" },
};

function Badge({ label, bg, color }) {
  return (
    <span style={{ background: bg || "#EDE9FF", color: color || "#3C2E8C", fontSize: 11, fontWeight: 500,
      padding: "2px 8px", borderRadius: 20, display: "inline-block", marginRight: 4, marginBottom: 4 }}>
      {label}
    </span>
  );
}

export default function QuestionDetail({ question: q, onClose }) {
  const [showAnswer, setShowAnswer] = useState(false);
  if (!q) return null;
  const dc = DIFF_COLORS[q.difficulty] ?? { bg: "#F5F5F5", text: "#555" };

  return (
    <div style={{ background: "white", border: "0.5px solid rgba(0,0,0,0.1)", borderRadius: 16, padding: 24, overflowY: "auto", maxHeight: "calc(100vh - 120px)", position: "sticky", top: 20 }}>
      {/* Header */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 16 }}>
        <div>
          <div style={{ fontSize: 11, color: "#aaa", marginBottom: 4 }}>
            {[q.school, q.year, q.paper, q.source_name].filter(Boolean).join(" · ")}
          </div>
          <h2 style={{ margin: 0, fontSize: 18, fontWeight: 700, color: "#1a1a2e" }}>
            Question {q.question_number}
          </h2>
        </div>
        <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
          {q.difficulty && <Badge label={q.difficulty} bg={dc.bg} color={dc.text} />}
          {q.marks && <span style={{ fontSize: 13, color: "#888", fontWeight: 500 }}>[{q.marks}m]</span>}
          <button onClick={onClose} style={{ background: "none", border: "none", cursor: "pointer", fontSize: 20, color: "#ccc", lineHeight: 1 }}>✕</button>
        </div>
      </div>

      {/* Question text */}
      <div style={{ background: "#FAFAFA", borderRadius: 10, padding: 16, marginBottom: 16, fontSize: 14, lineHeight: 1.9, color: "#222" }}>
        <MathRenderer text={q.text} />
      </div>

      {/* Diagram */}
      {q.has_image && q.image_url && (
        <div style={{ marginBottom: 16, borderRadius: 10, overflow: "hidden", border: "0.5px solid rgba(0,0,0,0.08)" }}>
          <img src={q.image_url} alt="Question diagram" style={{ width: "100%", display: "block" }} />
        </div>
      )}
      {q.has_image && !q.image_url && (
        <div style={{ background: "#F5F3FF", border: "1px dashed #C4B8F0", borderRadius: 10, padding: 16, marginBottom: 16, textAlign: "center" }}>
          <div style={{ fontSize: 32, marginBottom: 4 }}>📐</div>
          <div style={{ fontSize: 12, color: "#888" }}>Diagram image loading…</div>
        </div>
      )}

      {/* Topics */}
      {q.topics?.length > 0 && (
        <div style={{ marginBottom: 16 }}>
          <div style={{ fontSize: 11, fontWeight: 700, color: "#aaa", textTransform: "uppercase", letterSpacing: 1, marginBottom: 8 }}>Topics</div>
          <div>{(q.topics ?? []).map(t => <Badge key={t} label={t} />)}</div>
        </div>
      )}

      {/* Answer toggle */}
      <button onClick={() => setShowAnswer(v => !v)} style={{
        width: "100%", padding: "11px 16px", borderRadius: 10, cursor: "pointer",
        background: showAnswer ? "#F5F3FF" : "#7C6FCD", color: showAnswer ? "#3C2E8C" : "white",
        border: showAnswer ? "1px solid #C4B8F0" : "none", fontSize: 14, fontWeight: 600,
        transition: "all 0.2s", marginBottom: showAnswer ? 14 : 0,
      }}>
        {showAnswer ? "Hide worked answer" : "Show worked answer"}
      </button>

      {showAnswer && q.answer && (
        <div style={{ background: "#FAFFF8", border: "0.5px solid #A5D6A7", borderRadius: 10, padding: 16 }}>
          {q.answer.answer_text && (
            <div style={{ fontWeight: 600, fontSize: 14, color: "#1B5E20", marginBottom: 14 }}>
              Answer: <MathRenderer text={q.answer.answer_text} />
            </div>
          )}

          {q.answer.answer_steps?.length > 0 && (
            <>
              <div style={{ fontSize: 11, fontWeight: 700, color: "#aaa", textTransform: "uppercase", letterSpacing: 1, marginBottom: 8 }}>Worked steps</div>
              {q.answer.answer_steps.map((step, i) => (
                <div key={i} style={{ display: "flex", gap: 10, marginBottom: 10, fontSize: 13, lineHeight: 1.7, color: "#333" }}>
                  <span style={{ minWidth: 22, height: 22, background: "#C8E6C9", color: "#1B5E20", borderRadius: "50%",
                    display: "flex", alignItems: "center", justifyContent: "center", fontSize: 11, fontWeight: 700, flexShrink: 0, marginTop: 2 }}>
                    {i + 1}
                  </span>
                  <MathRenderer text={step} />
                </div>
              ))}
            </>
          )}

          {q.answer.answer_has_image && q.answer.answer_image_url && (
            <div style={{ marginTop: 12, borderRadius: 8, overflow: "hidden", border: "0.5px solid rgba(0,0,0,0.08)" }}>
              <img src={q.answer.answer_image_url} alt="Answer diagram" style={{ width: "100%", display: "block" }} />
            </div>
          )}
        </div>
      )}

      {showAnswer && !q.answer && (
        <div style={{ background: "#FFF8E1", border: "0.5px solid #FFD54F", borderRadius: 10, padding: 14, fontSize: 13, color: "#6D4C00" }}>
          No worked answer extracted for this question. Upload the mark scheme PDF to add one.
        </div>
      )}
    </div>
  );
}
