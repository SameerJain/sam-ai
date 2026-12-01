"use client";
import { useState } from "react";

// Tiny user-agent parser: enough to tell people apart (browser / os / mobile).
function device(ua = "") {
  const u = ua.toLowerCase();
  const mobile = /mobi|android|iphone|ipad|ipod/.test(u);
  let os = "unknown os";
  if (/windows nt/.test(u)) os = "Windows";
  else if (/iphone|ipad|ipod/.test(u)) os = "iOS";
  else if (/android/.test(u)) os = "Android";
  else if (/mac os x/.test(u)) os = "macOS";
  else if (/cros/.test(u)) os = "ChromeOS";
  else if (/linux/.test(u)) os = "Linux";
  let browser = "unknown browser";
  if (/edg\//.test(u)) browser = "Edge";
  else if (/opr\/|opera/.test(u)) browser = "Opera";
  else if (/crios/.test(u)) browser = "Chrome (iOS)";
  else if (/fxios/.test(u)) browser = "Firefox (iOS)";
  else if (/firefox\//.test(u)) browser = "Firefox";
  else if (/chrome\//.test(u)) browser = "Chrome";
  else if (/safari\//.test(u)) browser = "Safari";
  else if (/discord/.test(u)) browser = "Discord";
  return `${browser} · ${os} · ${mobile ? "mobile" : "desktop"}`;
}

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
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 45000);
    try {
      const res = await fetch("/api/admin/logs?limit=200", {
        headers: { Authorization: `Bearer ${pw}` },
        signal: ctrl.signal,
      });
      if (!res.ok) {
        const text = await res.text();
        throw new Error(`${res.status}: ${text || "server error"}`);
      }
      const { rows } = await res.json();
      setRows(rows);
    } catch (ex) {
      setErr(ex.name === "AbortError" ? "timed out waiting for the database (it may be waking up). try again" : ex.message);
    } finally {
      clearTimeout(t);
      setBusy(false);
    }
  }

  async function del(id) {
    if (!confirm("Delete this session's logs forever?")) return;
    try {
      const res = await fetch(`/api/admin/logs?session=${encodeURIComponent(id)}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${pw}` },
      });
      if (!res.ok) throw new Error(await res.text());
      setRows(rows.filter((r) => r.session_id !== id));
    } catch (ex) {
      setErr(`delete failed: ${ex.message}`);
    }
  };

  const sessions = {};
  for (const r of rows ?? []) {
    (sessions[r.session_id] ??= []).push(r);
  }
  const ids = Object.keys(sessions).sort(
    (a, b) => new Date(sessions[b][0].created_at) - new Date(sessions[a].created_at)
  );

  return (
    <div className="admin" style={{ maxWidth: 900, margin: "0 auto", padding: 20, paddingBottom: 60, fontFamily: "system-ui, sans-serif" }}>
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
          <button disabled={busy || !pw} style={{ padding: "10px 16px" }}>{busy ? "loading…" : "view"}</button>
        </form>
      ) : (
        <p>{rows.length} turns across {ids.length} sessions.{" "}
          <button onClick={() => load()} disabled={busy}>{busy ? "loading…" : "refresh"}</button>
        </p>
      )}
      {err && <p style={{ color: "crimson" }}>{err}</p>}
      {ids.map((id) => {
        const turns = sessions[id];
        const first = turns[turns.length - 1];
        const geo = [first.city, first.region, first.country].filter(Boolean).join(", ");
        return (
          <div key={id} style={{ border: "1px solid #ccc", borderRadius: 10, margin: "12px 0", overflow: "hidden" }}>
            <div
              onClick={() => setOpen((o) => ({ ...o, [id]: !o[id] }))}
              style={{ width: "100%", textAlign: "left", padding: 12, background: "#eef6fb", cursor: "pointer" }}
            >
              <span style={{ float: "right" }}>
                <button
                  onClick={(e) => { e.stopPropagation(); del(id); }}
                  style={{ fontSize: 12, padding: "4px 10px", borderRadius: 6, border: "1px solid #c00", background: "#fff", color: "#c00" }}
                >
                  delete
                </button>
              </span>
              <b>{id.slice(0, 8)}</b> · {turns.length} turns · {first.ip ?? "?"} · {geo || "unknown geo"} ·{" "}
              {new Date(first.created_at).toLocaleString()}
              <br />
              <span style={{ fontSize: 12, color: "#555" }}>📱 {device(first.user_agent)}</span>
            </div>
            {open[id] && (
              <div style={{ padding: 12 }}>
                {[...turns].reverse().map((t) => (
                  <div key={t.id} style={{ marginBottom: 16, borderTop: "1px solid #eee", paddingTop: 8 }}>
                    <div style={{ fontSize: 12, color: "#555" }}>
                      #{t.id} · {new Date(t.created_at).toLocaleString()} · {t.model} · {device(t.user_agent)}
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
    </div>
  );
}
