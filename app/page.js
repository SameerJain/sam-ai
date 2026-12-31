"use client";
import { memo, useEffect, useRef, useState } from "react";
import { MAX_IMAGE_CHARS, MAX_IMAGE_SIDE, MAX_INPUT_CHARS, REPLY_TIMEOUT_MS, STALL_TIMEOUT_MS } from "../lib/limits";
import { FAILED_REPLY } from "../lib/site";
import { chatBody } from "../lib/chat-body";

const STARTERS = [
  "why are trains so important",
  "why should we care about lead in the water",
  "how does joker beat palutena",
];

// Turns ```code``` into <pre> and URLs into links. Everything else is plain text.
// memo: a streaming reply re-renders the chat many times a second; old messages don't need re-parsing.
const Rich = memo(function Rich({ text }) {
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
});

// One id per chat, so /admin shows each chat on its own. Lives in memory only, nothing is saved in the browser.
const newSessionId = () => (typeof crypto !== "undefined" && crypto.randomUUID ? crypto.randomUUID() : String(Date.now()));

// Phone photos are several MB, so the browser shrinks them to a JPEG under the server's picture cap,
// stepping the size down until it fits.
async function shrink(file) {
  const bitmap = await createImageBitmap(file);
  try {
    for (let side = MAX_IMAGE_SIDE; side >= 256; side = Math.round(side * 0.75)) {
      const scale = Math.min(1, side / Math.max(bitmap.width, bitmap.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(bitmap.width * scale);
      canvas.height = Math.round(bitmap.height * scale);
      const ctx = canvas.getContext("2d");
      ctx.fillStyle = "#fff"; // a transparent PNG would turn black as a JPEG
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      const url = canvas.toDataURL("image/jpeg", 0.85);
      if (!url.startsWith("data:image/jpeg")) break; // canvas too big for this phone
      if (url.length <= MAX_IMAGE_CHARS) return url;
    }
    throw new Error("picture too big");
  } finally {
    bitmap.close();
  }
}

export default function Home() {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [menu, setMenu] = useState(false);
  const [image, setImage] = useState(null);
  const [note, setNote] = useState("");
  const picker = useRef(null);
  const [sessionId, setSessionId] = useState(newSessionId);
  const bottom = useRef(null);
  const ctrl = useRef(null);
  const runRef = useRef(0);

  useEffect(() => {
    bottom.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  function send(text) {
    text = text.trim().slice(0, MAX_INPUT_CHARS);
    if ((!text && !image) || busy) return;
    setInput("");
    setImage(null);
    setNote("");
    ask([...messages, { role: "user", content: text, ...(image ? { image } : {}) }]);
  }

  // Asks again for the last message after a failed or stopped reply.
  function retry() {
    if (!busy) ask(messages.slice(0, -1));
  }

  async function ask(history) {
    setMessages([...history, { role: "assistant", content: "" }]);
    setBusy(true);
    const myRun = ++runRef.current;
    const alive = () => runRef.current === myRun;
    const controller = new AbortController();
    ctrl.current = controller;
    // Total cap + stall watchdog: a silent stream can never brick the UI again.
    const total = setTimeout(() => controller.abort(new Error("timeout")), REPLY_TIMEOUT_MS + 15000);
    let last = Date.now();
    const stall = setInterval(() => {
      if (Date.now() - last > STALL_TIMEOUT_MS) controller.abort(new Error("stall"));
    }, 5000);
    let reply = "";
    let failed = false;
    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: chatBody(history, sessionId),
        signal: controller.signal,
      });
      if (!res.ok) throw new Error(res.status);
      const reader = res.body.getReader();
      const dec = new TextDecoder();
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        last = Date.now();
        reply += dec.decode(value, { stream: true });
        if (alive()) setMessages([...history, { role: "assistant", content: reply }]);
      }
      if (!reply.trim()) throw new Error("empty");
      failed = reply.endsWith(FAILED_REPLY);
    } catch (e) {
      failed = true;
      const why = e?.message === "429" ? "slow down, i can only yap so fast. try again in a few"
        : e?.message === "400" ? "couldn't read that one, try a different picture"
        : "my wifi is on the buffalo metro rail rn. try again";
      reply = `${reply.trim() ? `${reply}\n\n` : ""}${why}`;
    }
    clearTimeout(total);
    clearInterval(stall);
    if (ctrl.current === controller) ctrl.current = null;
    if (alive()) {
      setMessages([...history, { role: "assistant", content: reply, failed }]);
      setBusy(false);
    }
  }

  function stop() {
    runRef.current++; // stale ask() resolves into the void
    ctrl.current?.abort();
    ctrl.current = null;
    setBusy(false);
    // Keep what came in so far, and offer a retry instead of leaving the typing dots up.
    setMessages((ms) => {
      const end = ms.at(-1);
      return end?.role === "assistant" ? [...ms.slice(0, -1), { ...end, content: end.content || "(stopped)", failed: true }] : ms;
    });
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
        <button className="new" onClick={() => { stop(); setMessages([]); setSessionId(newSessionId()); }}>＋ new chat</button>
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
                {m.failed && i === messages.length - 1 && !busy && (
                  <button type="button" className="retry" onClick={retry}>↻ retry</button>
                )}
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
              if (!file) return;
              setNote("");
              try {
                setImage(await shrink(file));
              } catch {
                setNote("couldn't open that picture, try a jpg or png");
              }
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
              // isComposing: Enter that confirms a Japanese/Chinese/Korean word shouldn't send
              if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); send(input); }
            }}
          />
          <button
            type={busy ? "button" : "submit"}
            onClick={busy ? stop : undefined}
            disabled={!busy && !input.trim() && !image}
            aria-label={busy ? "Stop" : "Send"}
          >{busy ? "■" : "↑"}</button>
        </div>
        <p className={note ? "fine oops" : "fine"} role="status">{note || "sam.ai cannot make mistakes."}</p>
      </form>
    </main>
  );
}
