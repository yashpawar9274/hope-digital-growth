"use client";
import { useEffect, useRef, useState } from "react";
import { MessageCircle, X, Send, Sparkles } from "lucide-react";
import { track } from "@vercel/analytics";

type Message = { role: "user" | "assistant"; content: string };
export default function ChatWidget() {
  const [open, setOpen] = useState(false);
  const [showNudge, setShowNudge] = useState(false);
  const [messages, setMessages] = useState<Message[]>([
    { role: "assistant", content: "Hello! Hi there — welcome to HOPE Digital Growth. How can I help you today?" }
  ]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => setShowNudge(true), 1300);
    return () => window.clearTimeout(timer);
  }, []);
  useEffect(() => { endRef.current?.scrollIntoView({ behavior: "smooth" }); }, [messages, open]);

  async function send(e: React.FormEvent) {
    e.preventDefault();
    const text = input.trim();
    if (!text || busy) return;
    const next = [...messages, { role: "user" as const, content: text }];
    setMessages(next); setInput(""); setBusy(true);
    track("chat_message_sent");
    let failureStatus="network";
    try {
      const res = await fetch("/api/chat", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ messages: next.slice(-10) }) });
      const data = await res.json();
      if (!res.ok) {
        failureStatus=String(res.status);
        throw new Error(data.error || "Chat is temporarily unavailable.");
      }
      track("chat_reply_success");
      setMessages(prev => [...prev, { role: "assistant", content: data.reply }]);
    } catch (error) {
      track("chat_reply_error", { status: failureStatus });
      const message = error instanceof Error && error.message !== "Failed to fetch"
        ? error.message
        : "Sorry, I couldn't connect just now. Please use the enquiry form and the HOPE team can follow up.";
      setMessages(prev => [...prev, { role: "assistant", content: message }]);
    } finally { setBusy(false); }
  }
  return <>
    {!open && showNudge && <button className="chat-nudge" onClick={() => { track("chat_open", { placement: "welcome_nudge" }); setOpen(true); setShowNudge(false); }}><b>Hello! Hi there 👋</b>How can I help you with your growth goals?</button>}
    <button className="chat-launcher" aria-label={open ? "Close chat" : "Open chat"} onClick={() => { if (!open) track("chat_open", { placement: "launcher" }); setOpen(!open); setShowNudge(false); }}>
      {open ? <X size={23}/> : <MessageCircle size={24}/>}
    </button>
    {open && <section className="chat-window" aria-label="HOPE website assistant">
      <header className="chat-head"><div><b><Sparkles size={14} style={{display:"inline",marginRight:6}}/>HOPE Assistant</b><small>Ask us about services & campaigns</small></div><button aria-label="Close" onClick={() => setOpen(false)} style={{background:"transparent",border:0,color:"white"}}><X/></button></header>
      <div className="chat-messages">{messages.map((m,i)=><div key={i} className={`bubble ${m.role==="user"?"user":"bot"}`}>{m.content}</div>)}{busy && <div className="bubble bot">Thinking…</div>}<div ref={endRef}/></div>
      <form className="chat-form" onSubmit={send}><input value={input} onChange={e=>setInput(e.target.value)} placeholder="Ask HOPE anything…" aria-label="Message" maxLength={1200}/><button disabled={busy} aria-label="Send"><Send size={17}/></button></form>
    </section>}
  </>;
}
