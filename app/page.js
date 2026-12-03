"use client";
import { useEffect, useRef, useState } from "react";
import { MAX_ANSWER_CHARS, MAX_HISTORY_MESSAGES, MAX_IMAGE_CHARS, MAX_IMAGE_SIDE, MAX_INPUT_CHARS } from "../lib/limits";

const STARTERS = [
  "why are trains so important",
  "why should we care about lead in the water",
  "how does joker beat palutena",
];

// Turns ```code``` into <pre> and URLs into links. Everything else is plain text.
function Rich({ text }) {
  return text.split(/```\w*\n?/).map((part, i) =>
    i % 2 ? (
      <pre key={i}><code>{part}</code></pre>
    ) : (
      <span key={i}>
        {part.split(/(https?:\/\/[^\s)]+)/).map((s, j) =>
          j % 2 ? <a key={j} href={s} target="_blank" rel="noreferrer">{s}</a> : s
        )}
      </span>
    )
  );
}

// Phone photos are several MB, so the browser shrinks them to a JPEG that fits the request cap.
async function shrink(file) {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, MAX_IMAGE_SIDE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#fff"; // a transparent PNG would turn black as a JPEG
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  const url = canvas.toDataURL("image/jpeg", 0.85);
  return url.length <= MAX_IMAGE_CHARS ? url : canvas.toDataURL("image/jpeg", 0.6);
}

// Only the newest message sends its picture. Older ones say there was one, so the chat still reads in order.
function toRequest(history) {
  return history.map((m, i) =>
    !m.image ? { role: m.role, content: m.content }
    : i === history.length - 1 ? { role: m.role, content: m.content, image: { type: "base64", media_type: "image/jpeg", data: m.image.split(",")[1] } }
    : { role: m.role, content: `[sent a picture] ${m.content}` }
  );
}

export default function Home() {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [menu, setMenu] = useState(false);
  const [image, setImage] = useState(null);
  const picker = useRef(null);
  const [sessionId] = useState(() =>
    typeof crypto !== "undefined" && crypto.randomUUID ? crypto.randomUUID() : String(Date.now())
  );
  const bottom = useRef(null);
  const ctrl = useRef(null);
  const runRef = useRef(0);

  useEffect(() => {
    bottom.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  async function send(text) {
    text = text.trim().slice(0, MAX_INPUT_CHARS);
    if ((!text && !image) || busy) return;
    const history = [...messages, { role: "user", content: text, ...(image ? { image } : {}) }].slice(-MAX_HISTORY_MESSAGES);
    setMessages([...history, { role: "assistant", content: "" }]);
    setInput("");
    setImage(null);
    setBusy(true);
    const myRun = ++runRef.current;
    const alive = () => runRef.current === myRun;
    const controller = new AbortController();
    ctrl.current = controller;
    // Total cap + stall watchdog: a silent stream can never brick the UI again.
    const total = setTimeout(() => controller.abort(new Error("timeout")), 120000);
    let last = Date.now();
    const stall = setInterval(() => {
      if (Date.now() - last > 30000) controller.abort(new Error("stall"));
    }, 5000);
    const done = () => { clearTimeout(total); clearInterval(stall); if (ctrl.current === controller) ctrl.current = null; };
    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: toRequest(history), sessionId }),
        signal: controller.signal,
      });
      if (!res.ok) throw new Error(res.status);
      const reader = res.body.getReader();
      const dec = new TextDecoder();
      let reply = "";
      for (;;) {
        const { done: end, value } = await reader.read();
        if (end) break;
        last = Date.now();
        reply = (reply + dec.decode(value, { stream: true })).slice(0, MAX_ANSWER_CHARS);
        if (alive()) setMessages([...history, { role: "assistant", content: reply }]);
      }
      if (!reply.trim()) throw new Error("empty");
    } catch {
      if (alive()) setMessages([...history, { role: "assistant", content: "my wifi is on the buffalo metro rail rn. try again" }]);
    }
    done();
    if (alive()) setBusy(false);
  }

  function stop() {
    runRef.current++; // stale send() resolves into the void
    ctrl.current?.abort();
    ctrl.current = null;
    setBusy(false);
  }

  return (
    <main>
      <header>
        <div className="picker">
          <button onClick={() => setMenu(!menu)}>
            sam.ai <span className="model">Sameer 1.0 (Buffalo)</span> ▾
          </button>
          {menu && (
            <ul onClick={() => setMenu(false)}>
              <li className="active">Sameer 1.0 (Buffalo) ✓<small>the only sameer</small></li>
              <li className="off">Sameer 2.0<small>after i become the singularity</small></li>
              <li className="off">Sameer Pro<small>needs lead free water first</small></li>
            </ul>
          )}
        </div>
        <button className="new" onClick={() => { stop(); setMessages([]); }}>＋ new chat</button>
      </header>

      <section className="chat">
        {messages.length === 0 ? (
          <div className="welcome">
            <img className="logo" src="/pfp.jpg" alt="Sameer" />
            <h1>I have become an AI now</h1>
            <p>type <b>anything</b> below and hit send</p>
            <p className="try">just ideas, not the whole menu ↓</p>
            <div className="starters">
              {STARTERS.map((s) => (
                <button key={s} onClick={() => send(s)}>{s}</button>
              ))}
            </div>
          </div>
        ) : (
          messages.map((m, i) => (
            <div key={i} className={`msg ${m.role}`}>
              {m.role === "assistant" && <img className="avatar" src="/pfp.jpg" alt="" />}
              <div className="bubble">
                {m.image && <img className="shot" src={m.image} alt="" />}
                {m.content ? <Rich text={m.content} /> : !m.image && <span className="typing"><i /><i /><i /></span>}
              </div>
            </div>
          ))
        )}
        <div ref={bottom} />
      </section>

      <form onSubmit={(e) => { e.preventDefault(); send(input); }}>
        {image && (
          <div className="attached">
            <img src={image} alt="Picture to send" />
            <button type="button" onClick={() => setImage(null)} aria-label="Remove picture">×</button>
          </div>
        )}
        <div className="box">
          <input
            ref={picker}
            type="file"
            accept="image/*"
            hidden
            onChange={async (e) => {
              const file = e.target.files?.[0];
              e.target.value = ""; // so picking the same photo again still fires
              if (file) setImage(await shrink(file).catch(() => null));
            }}
          />
          <button type="button" className="pic" onClick={() => picker.current?.click()} aria-label="Add a picture">＋</button>
          <textarea
            rows={1}
            enterKeyHint="send"
            value={input}
            placeholder="text sameer anything…"
            maxLength={MAX_INPUT_CHARS}
            onChange={(e) => setInput(e.target.value.slice(0, MAX_INPUT_CHARS))}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(input); }
            }}
          />
          <button
            type={busy ? "button" : "submit"}
            onClick={busy ? stop : undefined}
            disabled={!busy && !input.trim() && !image}
            aria-label={busy ? "Stop" : "Send"}
          >{busy ? "■" : "↑"}</button>
        </div>
        <p className="fine">sam.ai cannot make mistakes.</p>
      </form>
    </main>
  );
}
