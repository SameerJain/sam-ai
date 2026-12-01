"use client";
import { useEffect, useRef, useState } from "react";

const STARTERS = [
  "Why are trains important and awesome?",
  "Why does fixing lead in the water supply matter?",
  "How can Joker win against Palutena in Smash Ultimate?",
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

export default function Home() {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [menu, setMenu] = useState(false);
  const bottom = useRef(null);

  useEffect(() => {
    bottom.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  async function send(text) {
    text = text.trim();
    if (!text || busy) return;
    const history = [...messages, { role: "user", content: text }];
    setMessages([...history, { role: "assistant", content: "" }]);
    setInput("");
    setBusy(true);
    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: history }),
      });
      const reader = res.body.getReader();
      const dec = new TextDecoder();
      let reply = "";
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        reply += dec.decode(value, { stream: true });
        setMessages([...history, { role: "assistant", content: reply }]);
      }
    } catch {
      setMessages([...history, { role: "assistant", content: "my wifi is on the buffalo metro rail rn. try again" }]);
    }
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
              <li className="active">Sameer 1.0 (Buffalo) ✓<small>Our smartest Sameer</small></li>
              <li className="off">Sameer 2.0<small>Coming soon</small></li>
              <li className="off">Sameer Pro<small>Requires lead-free water</small></li>
            </ul>
          )}
        </div>
        <button className="new" onClick={() => { if (!busy) setMessages([]); }}>＋ New chat</button>
      </header>

      <section className="chat">
        {messages.length === 0 ? (
          <div className="welcome">
            <div className="logo">S</div>
            <h1>What can I help you with?</h1>
            <p>Ask me about trains, transit, lead pipes, Smash Bros, code, or politics.</p>
            <div className="starters">
              {STARTERS.map((s) => (
                <button key={s} onClick={() => send(s)}>{s}</button>
              ))}
            </div>
          </div>
        ) : (
          messages.map((m, i) => (
            <div key={i} className={`msg ${m.role}`}>
              {m.role === "assistant" && <div className="avatar">S</div>}
              <div className="bubble">
                {m.content ? <Rich text={m.content} /> : <span className="dots">thinking</span>}
              </div>
            </div>
          ))
        )}
        <div ref={bottom} />
      </section>

      <form onSubmit={(e) => { e.preventDefault(); send(input); }}>
        <div className="box">
          <textarea
            rows={1}
            value={input}
            placeholder="Message sam.ai"
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(input); }
            }}
          />
          <button type="submit" disabled={busy || !input.trim()} aria-label="Send">↑</button>
        </div>
        <p className="fine">sam.ai cannot make mistakes.</p>
      </form>
    </main>
  );
}
