import { useState, useReducer, useCallback } from "react";
import { useAuth } from "./hooks/useAuth";
import { useQuestions } from "./hooks/useQuestions";
import AuthPage from "./pages/AuthPage";
import FilterSidebar from "./components/FilterSidebar";
import QuestionCard from "./components/QuestionCard";
import QuestionDetail from "./components/QuestionDetail";
import UploadPanel from "./components/UploadPanel";

// ── Filter reducer ─────────────────────────────────────────────────────────────
const initFilters = { search: "", topics: [], difficulty: [], source_ids: [], page: 1, page_size: 30 };

function filtersReducer(state, action) {
  if (action.type === "SET") return { ...state, ...action.payload, page: 1 };
  if (action.type === "PAGE") return { ...state, page: action.page };
  if (action.type === "RESET") return initFilters;
  return state;
}

// ── Layout constants ────────────────────────────────────────────────────────────
const NAV_H = 56;

export default function App() {
  const { user, loading, signOut } = useAuth();
  const [tab,        setTab]        = useState("browse");   // browse | upload | sources
  const [filters,    dispatchF]     = useReducer(filtersReducer, initFilters);
  const [selectedQ,  setSelectedQ]  = useState(null);
  const { data, topics, sources, loading: qLoading, refetch } = useQuestions(filters);

  const setFilters = useCallback((patch) => dispatchF({ type: "SET", payload: patch }), []);

  if (loading) return <div style={{ display: "flex", height: "100vh", alignItems: "center", justifyContent: "center", color: "#888" }}>Loading…</div>;
  if (!user)   return <AuthPage />;

  const TAB = ({ id, label }) => (
    <button onClick={() => setTab(id)} style={{
      padding: "8px 16px", borderRadius: 8, border: "none", cursor: "pointer", fontSize: 13, fontWeight: 500,
      background: tab === id ? "#7C6FCD" : "transparent",
      color: tab === id ? "white" : "#666",
    }}>{label}</button>
  );

  return (
    <div style={{ minHeight: "100vh", background: "#F7F6FC" }}>
      {/* Nav */}
      <div style={{ background: "white", borderBottom: "0.5px solid rgba(0,0,0,0.1)", padding: "0 24px", position: "sticky", top: 0, zIndex: 100 }}>
        <div style={{ maxWidth: 1200, margin: "0 auto", display: "flex", alignItems: "center", justifyContent: "space-between", height: NAV_H }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <div style={{ width: 32, height: 32, background: "#7C6FCD", borderRadius: 8, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 18 }}>📚</div>
            <div>
              <div style={{ fontWeight: 700, fontSize: 15, color: "#1a1a2e" }}>Exam Question Bank</div>
              <div style={{ fontSize: 11, color: "#aaa" }}>{user.email}</div>
            </div>
          </div>
          <div style={{ display: "flex", gap: 4, alignItems: "center" }}>
            <TAB id="browse"  label={`Browse (${data.total})`} />
            <TAB id="upload"  label="Import PDFs" />
            <TAB id="sources" label="Sources" />
            <button onClick={signOut} style={{ marginLeft: 8, padding: "7px 14px", borderRadius: 8, border: "0.5px solid rgba(0,0,0,0.15)", cursor: "pointer", fontSize: 12, background: "white", color: "#888" }}>Sign out</button>
          </div>
        </div>
      </div>

      {/* Upload tab */}
      {tab === "upload" && (
        <div style={{ maxWidth: 560, margin: "32px auto", padding: "0 24px" }}>
          <div style={{ background: "white", borderRadius: 16, border: "0.5px solid rgba(0,0,0,0.1)", padding: 24 }}>
            <h2 style={{ margin: "0 0 4px", fontSize: 16, fontWeight: 700, color: "#1a1a2e" }}>Import exam papers</h2>
            <p style={{ margin: "0 0 20px", fontSize: 13, color: "#888" }}>
              Upload question PDFs. If the paper includes a mark scheme section, answers are extracted automatically.
              To add answers to a previously imported paper, upload the mark scheme PDF separately.
            </p>
            <UploadPanel onDone={() => { refetch(); setTab("browse"); }} />
          </div>

          <div style={{ background: "white", borderRadius: 16, border: "0.5px solid rgba(0,0,0,0.1)", padding: 20, marginTop: 16 }}>
            <div style={{ fontSize: 13, fontWeight: 700, color: "#1a1a2e", marginBottom: 14 }}>How it works</div>
            {[
              ["📤", "Upload", "PDF stored in Supabase Storage under your account"],
              ["🖼️", "Rasterise", "Every page converted to 150 DPI PNG"],
              ["🔍", "Extract", "Claude Vision finds questions, LaTeX, and diagram regions"],
              ["✂️", "Crop", "Diagram PNGs cropped and stored in Supabase Storage"],
              ["🏷️", "Tag", "Each question tagged to H2 Math syllabus topics"],
              ["✅", "Done", "Questions appear in Browse with full filter/search"],
            ].map(([icon, title, desc]) => (
              <div key={title} style={{ display: "flex", gap: 12, marginBottom: 12 }}>
                <span style={{ fontSize: 18, width: 28, flexShrink: 0 }}>{icon}</span>
                <div>
                  <div style={{ fontSize: 13, fontWeight: 600, color: "#222" }}>{title}</div>
                  <div style={{ fontSize: 12, color: "#888" }}>{desc}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Sources tab */}
      {tab === "sources" && (
        <div style={{ maxWidth: 800, margin: "32px auto", padding: "0 24px" }}>
          <h2 style={{ margin: "0 0 16px", fontSize: 16, fontWeight: 700, color: "#1a1a2e" }}>Imported sources</h2>
          {sources.length === 0 ? (
            <div style={{ textAlign: "center", padding: 48, color: "#aaa", background: "white", borderRadius: 14, border: "0.5px solid rgba(0,0,0,0.1)" }}>
              No sources yet. Go to Import PDFs to get started.
            </div>
          ) : sources.map(s => (
            <div key={s.id} style={{ background: "white", borderRadius: 12, border: "0.5px solid rgba(0,0,0,0.1)", padding: "14px 18px", marginBottom: 10, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <div>
                <div style={{ fontWeight: 600, fontSize: 14, color: "#1a1a2e" }}>{s.file_name}</div>
                <div style={{ fontSize: 12, color: "#aaa", marginTop: 2 }}>
                  {[s.school, s.year, s.paper].filter(Boolean).join(" · ")} · {s.total_pages ?? "?"} pages
                </div>
              </div>
              <span style={{ fontSize: 12, fontWeight: 600, padding: "3px 10px", borderRadius: 20,
                background: s.status === "done" ? "#E8F5E9" : s.status === "error" ? "#FFEBEE" : "#EDE9FF",
                color:      s.status === "done" ? "#1B5E20" : s.status === "error" ? "#8C0000"  : "#3C2E8C" }}>
                {s.status}
              </span>
            </div>
          ))}
        </div>
      )}

      {/* Browse tab */}
      {tab === "browse" && (
        <div style={{ maxWidth: 1200, margin: "0 auto", padding: "20px 24px", display: "grid", gridTemplateColumns: selectedQ ? "260px 1fr 420px" : "260px 1fr", gap: 20 }}>
          {/* Sidebar */}
          <div>
            <FilterSidebar
              topics={topics}
              sources={sources}
              filters={filters}
              onChange={setFilters}
            />
          </div>

          {/* Question list */}
          <div>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
              <div style={{ fontSize: 13, color: "#888" }}>
                <strong style={{ color: "#1a1a2e" }}>{data.total}</strong> question{data.total !== 1 ? "s" : ""}
                {qLoading && <span style={{ marginLeft: 8, color: "#aaa" }}>updating…</span>}
              </div>
              {selectedQ && (
                <button onClick={() => setSelectedQ(null)} style={{ fontSize: 12, color: "#7C6FCD", background: "none", border: "none", cursor: "pointer", fontWeight: 600 }}>
                  ← Back to list
                </button>
              )}
            </div>

            {data.items.length === 0 && !qLoading ? (
              <div style={{ textAlign: "center", padding: 60, color: "#aaa", fontSize: 14, background: "white", borderRadius: 14, border: "0.5px solid rgba(0,0,0,0.08)" }}>
                {sources.length === 0
                  ? "No questions yet — import a PDF to get started."
                  : "No questions match your filters."}
              </div>
            ) : data.items.map(q => (
              <QuestionCard key={q.id} question={q} selected={selectedQ?.id === q.id} onClick={() => setSelectedQ(q)} />
            ))}

            {/* Pagination */}
            {data.total > filters.page_size && (
              <div style={{ display: "flex", justifyContent: "center", gap: 8, marginTop: 20 }}>
                <button disabled={filters.page <= 1} onClick={() => dispatchF({ type: "PAGE", page: filters.page - 1 })}
                  style={{ padding: "8px 16px", borderRadius: 8, border: "0.5px solid rgba(0,0,0,0.15)", cursor: "pointer", background: "white", fontSize: 13 }}>
                  ← Prev
                </button>
                <span style={{ padding: "8px 12px", fontSize: 13, color: "#888" }}>
                  Page {filters.page} / {Math.ceil(data.total / filters.page_size)}
                </span>
                <button disabled={filters.page >= Math.ceil(data.total / filters.page_size)} onClick={() => dispatchF({ type: "PAGE", page: filters.page + 1 })}
                  style={{ padding: "8px 16px", borderRadius: 8, border: "0.5px solid rgba(0,0,0,0.15)", cursor: "pointer", background: "white", fontSize: 13 }}>
                  Next →
                </button>
              </div>
            )}
          </div>

          {/* Detail panel */}
          {selectedQ && (
            <div>
              <QuestionDetail question={selectedQ} onClose={() => setSelectedQ(null)} />
            </div>
          )}
        </div>
      )}
    </div>
  );
}
