import { useState } from "react";
import { useAuth } from "../hooks/useAuth";

export default function AuthPage() {
  const { signIn, signUp } = useAuth();
  const [mode,     setMode]     = useState("signin"); // signin | signup
  const [email,    setEmail]    = useState("");
  const [password, setPassword] = useState("");
  const [error,    setError]    = useState("");
  const [info,     setInfo]     = useState("");
  const [loading,  setLoading]  = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError(""); setInfo(""); setLoading(true);
    try {
      if (mode === "signin") {
        const { error: err } = await signIn(email, password);
        if (err) setError(err.message);
      } else {
        const { error: err } = await signUp(email, password);
        if (err) setError(err.message);
        else setInfo("Check your email for a confirmation link.");
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <div style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", background: "#F7F6FC" }}>
      <div style={{ background: "white", borderRadius: 16, border: "0.5px solid rgba(0,0,0,0.1)", padding: "36px 40px", width: 380 }}>
        <div style={{ textAlign: "center", marginBottom: 28 }}>
          <div style={{ fontSize: 32, marginBottom: 8 }}>📚</div>
          <h1 style={{ margin: 0, fontSize: 20, fontWeight: 700, color: "#1a1a2e" }}>Exam Question Bank</h1>
          <p style={{ margin: "6px 0 0", fontSize: 13, color: "#888" }}>AI-powered exam paper extraction</p>
        </div>

        <div style={{ display: "flex", gap: 0, marginBottom: 24, border: "0.5px solid rgba(0,0,0,0.12)", borderRadius: 8, overflow: "hidden" }}>
          {["signin", "signup"].map((m) => (
            <button key={m} onClick={() => setMode(m)}
              style={{ flex: 1, padding: "9px 0", border: "none", cursor: "pointer", fontSize: 13, fontWeight: 500,
                background: mode === m ? "#7C6FCD" : "white", color: mode === m ? "white" : "#666" }}>
              {m === "signin" ? "Sign in" : "Sign up"}
            </button>
          ))}
        </div>

        <form onSubmit={handleSubmit}>
          <div style={{ marginBottom: 14 }}>
            <label style={{ display: "block", fontSize: 12, fontWeight: 600, color: "#555", marginBottom: 5 }}>Email</label>
            <input type="email" required value={email} onChange={e => setEmail(e.target.value)}
              style={{ width: "100%", padding: "10px 12px", borderRadius: 8, border: "0.5px solid rgba(0,0,0,0.2)", fontSize: 14, boxSizing: "border-box", outline: "none" }} />
          </div>
          <div style={{ marginBottom: 20 }}>
            <label style={{ display: "block", fontSize: 12, fontWeight: 600, color: "#555", marginBottom: 5 }}>Password</label>
            <input type="password" required value={password} onChange={e => setPassword(e.target.value)}
              style={{ width: "100%", padding: "10px 12px", borderRadius: 8, border: "0.5px solid rgba(0,0,0,0.2)", fontSize: 14, boxSizing: "border-box", outline: "none" }} />
          </div>
          {error && <p style={{ color: "#C62828", fontSize: 13, margin: "0 0 14px", background: "#FFEBEE", padding: "8px 12px", borderRadius: 6 }}>{error}</p>}
          {info  && <p style={{ color: "#1B5E20", fontSize: 13, margin: "0 0 14px", background: "#E8F5E9", padding: "8px 12px", borderRadius: 6 }}>{info}</p>}
          <button type="submit" disabled={loading}
            style={{ width: "100%", padding: "11px", borderRadius: 8, border: "none", background: "#7C6FCD", color: "white", fontSize: 14, fontWeight: 600, cursor: loading ? "not-allowed" : "pointer", opacity: loading ? 0.7 : 1 }}>
            {loading ? "…" : mode === "signin" ? "Sign in" : "Create account"}
          </button>
        </form>
      </div>
    </div>
  );
}
