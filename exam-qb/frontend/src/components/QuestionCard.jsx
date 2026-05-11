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

export default function QuestionCard({ question: q, selected, onClick }) {
  const dc = DIFF_COLORS[q.difficulty] ?? { bg: "#F5F5F5", text: "#555" };
  const preview = q.text.length > 140 ? q.text.slice(0, 140) + "…" : q.text;

  return (
    <div onClick={onClick} style={{
      background: selected ? "#F5F3FF" : "white",
      border: selected ? "1.5px solid #7C6FCD" : "0.5px solid rgba(0,0,0,0.1)",
      borderRadius: 12, padding: "14px 16px", cursor: "pointer",
      boxShadow: selected ? "0 0 0 3px rgba(124,111,205,0.12)" : "none",
      transition: "box-shadow 0.15s", marginBottom: 10,
    }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 6 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <span style={{ fontWeight: 700, fontSize: 13, color: "#3C2E8C" }}>Q{q.question_number}</span>
          {q.marks && <span style={{ fontSize: 12, color: "#aaa" }}>[{q.marks}m]</span>}
        </div>
        {q.difficulty && <Badge label={q.difficulty} bg={dc.bg} color={dc.text} />}
      </div>

      <p style={{ fontSize: 13, color: "#333", margin: "0 0 10px", lineHeight: 1.6 }}>
        <MathRenderer text={preview} />
      </p>

      {q.has_image && (
        <div style={{ background: "#F8F6FF", border: "0.5px dashed #C4B8F0", borderRadius: 8,
          padding: "5px 10px", marginBottom: 8, fontSize: 12, color: "#6254AE" }}>
          📐 Contains diagram
        </div>
      )}

      <div style={{ display: "flex", flexWrap: "wrap" }}>
        {(q.topics ?? []).map(t => <Badge key={t} label={t} />)}
      </div>

      <div style={{ fontSize: 11, color: "#bbb", marginTop: 8 }}>
        {[q.school, q.year, q.paper].filter(Boolean).join(" · ")}
      </div>
    </div>
  );
}
