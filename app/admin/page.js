"use client";
import { useState } from "react";

export default function Admin() {
  const [pw, setPw] = useState("");
  const [rows, setRows] = useState(null);
  const [err, setErr] = useState("");
  const [open, setOpen] = useState({});
  const [busy, setBusy] = useState(false);

  async function load(e) {
    e?.preventDefault();
    setBusy(true);
    setErr("");
    try {
      const res = await fetch("/api/admin/logs?limit=200", {
        headers: { Authorization: `Bearer ${pw}` },
      });
      if (!res.ok) {
        const t = await res.text();
        throw new Error(`${res.status}: ${t || "server error"}`);
      }
      const { rows } = await res.json();
      setRows(rows);
    } catch (ex) {
      setErr(ex.message);
    }
    setBusy(false);
  }

  const sessions = {};
  for (const r of rows ?? []) {
    (sessions[r.session_id] ??= []).push(r);
  }
  const ids = Object.keys(sessions).sort(
    (a, b) => new Date(sessions[b][0].created_at) - new Date(sessions[a][0].created_at)
  );

  return (
    <main style={{ maxWidth: 900, margin: "0 auto", padding: 20, fontFamily: "system-ui, sans-serif" }}>
      <h1>sam.ai admin</h1>
      {!rows ? (
        <form onSubmit={load} style={{ display: "flex", gap: 8 }}>
          <input
            type="password"
            placeholder="admin password"
            value={pw}
            onChange={(e) => setPw(e.target.value)}
            style={{ flex: 1, padding: 10, borderRadius: 8, border: "1px solid #888" }}
          />
          <button disabled={busy || !pw} style={{ padding: "10px 16px" }}>{busy ? "..." : "view"}</button>
        </form>
      ) : (
        <p>{rows.length} turns across {ids.length} sessions.{" "}
          <button onClick={() => load()}>refresh</button>{" "}
          <button onClick={() => { setRows(null); setPw(""); }}>lock</button>
        </p>
      )}
      {err && <p style={{ color: "crimson" }}>{err}</p>}
      {ids.map((id) => {
        const turns = sessions[id];
        const first = turns[turns.length - 1];
        const geo = [first.city, first.region, first.country].filter(Boolean).join(", ");
        return (
          <div key={id} style={{ border: "1px solid #ccc", borderRadius: 10, margin: "12px 0", overflow: "hidden" }}>
            <button
              onClick={() => setOpen((o) => ({ ...o, [id]: !o[id] }))}
              style={{ width: "100%", textAlign: "left", padding: 12, background: "#eef6fb", border: 0 }}
            >
              <b>{id.slice(0, 8)}</b> · {turns.length} turns · {first.ip ?? "?"} · {geo || "unknown geo"} ·{" "}
              {new Date(first.created_at).toLocaleString()}
            </button>
            {open[id] && (
              <div style={{ padding: 12 }}>
                {[...turns].reverse().map((t) => (
                  <div key={t.id} style={{ marginBottom: 16, borderTop: "1px solid #eee", paddingTop: 8 }}>
                    <div style={{ fontSize: 12, color: "#555" }}>
                      #{t.id} · {new Date(t.created_at).toLocaleString()} · {t.model}
                    </div>
                    <div style={{ background: "#0a6681", color: "#fff", padding: 8, borderRadius: 8, margin: "6px 0", whiteSpace: "pre-wrap" }}>
                      {t.question}
                    </div>
                    <div style={{ background: "#f2f7fa", padding: 8, borderRadius: 8, whiteSpace: "pre-wrap" }}>
                      {t.answer}
                    </div>
                    <div style={{ fontSize: 11, color: "#777", marginTop: 4 }}>{t.user_agent}</div>
                  </div>
                ))}
              </div>
            )}
          </div>
        );
      })}
    </main>
  );
}
