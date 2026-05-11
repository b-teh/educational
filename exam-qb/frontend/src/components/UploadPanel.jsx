import { useRef, useState, useCallback } from "react";
import { uploadPdf, pollSourceStatus } from "../lib/api";

const POLL_INTERVAL = 3000;

export default function UploadPanel({ onDone }) {
  const fileRef  = useRef();
  const [jobs,   setJobs]   = useState([]);   // { id, name, pct, status, error }
  const [drag,   setDrag]   = useState(false);

  const addJob = useCallback((name) => {
    const id = Math.random().toString(36).slice(2);
    setJobs(j => [...j, { id, name, pct: 0, status: "uploading", error: null }]);
    return id;
  }, []);

  const updateJob = useCallback((id, patch) => {
    setJobs(j => j.map(job => job.id === id ? { ...job, ...patch } : job));
  }, []);

  const processFile = useCallback(async (file) => {
    if (!file.name.toLowerCase().endsWith(".pdf")) return;
    const jid = addJob(file.name);
    try {
      // Upload with XHR progress
      const result = await uploadPdf(file, (pct) => {
        updateJob(jid, { pct: Math.round(pct * 60) }); // 0–60% = upload
      });
      updateJob(jid, { pct: 60, status: "extracting", sourceId: result.source_id });

      // Poll for extraction completion
      const poll = setInterval(async () => {
        try {
          const s = await pollSourceStatus(result.source_id);
          if (s.status === "done") {
            clearInterval(poll);
            updateJob(jid, { pct: 100, status: "done" });
            onDone?.();
          } else if (s.status === "error") {
            clearInterval(poll);
            updateJob(jid, { status: "error", error: s.message });
          } else {
            updateJob(jid, { pct: Math.min(95, (updateJob._prev ?? 60) + 5) });
          }
        } catch { clearInterval(poll); }
      }, POLL_INTERVAL);

      setTimeout(() => clearInterval(poll), 5 * 60 * 1000); // safety timeout 5 min
    } catch (e) {
      updateJob(jid, { status: "error", error: e.message });
    }
  }, [addJob, updateJob, onDone]);

  const handleFiles = (files) => [...files].forEach(processFile);

  const statusColor = { uploading: "#7C6FCD", extracting: "#0288D1", done: "#388E3C", error: "#C62828" };
  const statusLabel = { uploading: "Uploading…", extracting: "Claude extracting…", done: "Done", error: "Error" };

  return (
    <div>
      {/* Drop zone */}
      <div
        onDragOver={e => { e.preventDefault(); setDrag(true); }}
        onDragLeave={() => setDrag(false)}
        onDrop={e => { e.preventDefault(); setDrag(false); handleFiles(e.dataTransfer.files); }}
        onClick={() => fileRef.current?.click()}
        style={{
          border: `2px dashed ${drag ? "#7C6FCD" : "rgba(0,0,0,0.15)"}`,
          borderRadius: 14, padding: "28px 20px", textAlign: "center", cursor: "pointer",
          background: drag ? "#F5F3FF" : "#FAFAFA", transition: "all 0.2s", marginBottom: 16,
        }}
      >
        <div style={{ fontSize: 32, marginBottom: 8 }}>📂</div>
        <div style={{ fontWeight: 600, fontSize: 14, color: "#3C2E8C", marginBottom: 4 }}>Drop exam PDFs here</div>
        <div style={{ fontSize: 12, color: "#aaa" }}>or click to browse — multiple files supported</div>
        <input ref={fileRef} type="file" accept=".pdf" multiple style={{ display: "none" }}
          onChange={e => { handleFiles(e.target.files); e.target.value = ""; }} />
      </div>

      {/* Job list */}
      {jobs.map(job => (
        <div key={job.id} style={{ marginBottom: 10, background: "white", border: "0.5px solid rgba(0,0,0,0.1)", borderRadius: 10, padding: "12px 14px" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 6 }}>
            <span style={{ fontSize: 13, fontWeight: 500, color: "#222", maxWidth: 220, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{job.name}</span>
            <span style={{ fontSize: 11, fontWeight: 600, color: statusColor[job.status] }}>{statusLabel[job.status]}</span>
          </div>
          <div style={{ height: 4, background: "#F0EEF8", borderRadius: 4, overflow: "hidden" }}>
            <div style={{ width: `${job.pct}%`, height: "100%", background: statusColor[job.status], borderRadius: 4, transition: "width 0.5s" }} />
          </div>
          {job.error && <p style={{ margin: "6px 0 0", fontSize: 12, color: "#C62828" }}>{job.error}</p>}
        </div>
      ))}
    </div>
  );
}
