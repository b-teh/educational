const DIFF_COLORS = {
  Easy:   { bg: "#E8F5E9", text: "#1B5E20" },
  Medium: { bg: "#FFF8E1", text: "#6D4C00" },
  Hard:   { bg: "#FFEBEE", text: "#8C0000" },
};

function Chip({ label, active, bg, color, onClick }) {
  return (
    <button onClick={onClick} style={{
      padding: "4px 10px", borderRadius: 20, border: `0.5px solid ${active ? color : "rgba(0,0,0,0.12)"}`,
      cursor: "pointer", fontSize: 11, fontWeight: 500,
      background: active ? bg : "white", color: active ? color : "#888",
      transition: "all 0.15s",
    }}>{label}</button>
  );
}

export default function FilterSidebar({ topics, sources, filters, onChange }) {
  const toggle = (key, val) => {
    const cur = filters[key] ?? [];
    onChange({ ...filters, [key]: cur.includes(val) ? cur.filter(v => v !== val) : [...cur, val] });
  };
  const hasActive = (filters.topics?.length || filters.difficulty?.length || filters.source_ids?.length || filters.search);

  return (
    <div style={{ background: "white", borderRadius: 14, border: "0.5px solid rgba(0,0,0,0.1)", padding: 18, position: "sticky", top: 20 }}>
      <div style={{ fontWeight: 700, fontSize: 13, color: "#1a1a2e", marginBottom: 14 }}>Filters</div>

      <input
        placeholder="Search questions…"
        value={filters.search ?? ""}
        onChange={e => onChange({ ...filters, search: e.target.value, page: 1 })}
        style={{ width: "100%", padding: "9px 12px", borderRadius: 8, border: "0.5px solid rgba(0,0,0,0.15)", fontSize: 13, boxSizing: "border-box", marginBottom: 16, outline: "none", color: "#222" }}
      />

      <SectionLabel>Difficulty</SectionLabel>
      <div style={{ display: "flex", gap: 6, marginBottom: 16 }}>
        {["Easy", "Medium", "Hard"].map(d => {
          const c = DIFF_COLORS[d];
          return <Chip key={d} label={d} active={(filters.difficulty ?? []).includes(d)} bg={c.bg} color={c.text} onClick={() => toggle("difficulty", d)} />;
        })}
      </div>

      {topics.length > 0 && <>
        <SectionLabel>Topics</SectionLabel>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 5, marginBottom: 16 }}>
          {topics.map(t => (
            <Chip key={t} label={t} active={(filters.topics ?? []).includes(t)} bg="#EDE9FF" color="#3C2E8C" onClick={() => toggle("topics", t)} />
          ))}
        </div>
      </>}

      {sources.length > 1 && <>
        <SectionLabel>Source</SectionLabel>
        <div style={{ display: "flex", flexDirection: "column", gap: 5, marginBottom: 16 }}>
          {sources.map(s => (
            <Chip key={s.id} label={s.file_name} active={(filters.source_ids ?? []).includes(s.id)} bg="#EDE9FF" color="#3C2E8C"
              onClick={() => toggle("source_ids", s.id)} />
          ))}
        </div>
      </>}

      {hasActive && (
        <button onClick={() => onChange({ page: 1 })}
          style={{ width: "100%", padding: "8px", borderRadius: 8, border: "0.5px solid rgba(0,0,0,0.15)", cursor: "pointer", fontSize: 12, background: "white", color: "#888" }}>
          Clear all
        </button>
      )}
    </div>
  );
}

function SectionLabel({ children }) {
  return <div style={{ fontSize: 11, fontWeight: 700, color: "#aaa", textTransform: "uppercase", letterSpacing: 1, marginBottom: 8 }}>{children}</div>;
}
