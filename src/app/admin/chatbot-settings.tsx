"use client";

import { useEffect, useState, type FormEvent } from "react";
import { Check, KeyRound, Save, Trash2 } from "lucide-react";

type SettingsResponse = {
  instructions?: string;
  hasApiKey?: boolean;
  keySource?: "admin" | "server" | "none";
  error?: string;
};

export default function ChatbotSettings() {
  const [instructions, setInstructions] = useState("");
  const [apiKey, setApiKey] = useState("");
  const [hasApiKey, setHasApiKey] = useState(false);
  const [keySource, setKeySource] = useState<SettingsResponse["keySource"]>("none");
  const [clearApiKey, setClearApiKey] = useState(false);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    fetch("/api/admin/chat-settings")
      .then(async response => {
        const data = await response.json() as SettingsResponse;
        if (!response.ok) throw new Error(data.error || "Could not load settings.");
        setInstructions(data.instructions || "");
        setHasApiKey(Boolean(data.hasApiKey));
        setKeySource(data.keySource || "none");
      })
      .catch(cause => setError(cause instanceof Error ? cause.message : "Could not load settings."))
      .finally(() => setBusy(false));
  }, []);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch("/api/admin/chat-settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ instructions, apiKey: apiKey || undefined, clearApiKey })
      });
      const data = await response.json() as SettingsResponse;
      if (!response.ok) throw new Error(data.error || "Could not save settings.");
      setHasApiKey(Boolean(data.hasApiKey));
      setKeySource(data.keySource || "none");
      setApiKey("");
      setClearApiKey(false);
      setNotice("Chatbot settings saved.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not save settings.");
    } finally {
      setBusy(false);
    }
  }

  return <section className="chatbot-settings">
    <div className="chatbot-settings-heading">
      <div><h2>Website chatbot settings</h2><p>Set the voice and behavior the public HOPE chatbot should follow.</p></div>
    </div>
    <form onSubmit={save}>
      <label className="chatbot-instructions-label">Custom instructions
        <textarea value={instructions} onChange={event => setInstructions(event.target.value)} maxLength={10000} rows={6} disabled={busy} placeholder="Example: Reply in Hindi by default, ask about the client's monthly ad budget, and keep answers friendly and brief."/>
      </label>
      <label className="chatbot-api-label"><span><KeyRound size={14}/>OpenAI API key</span>
        <input type="password" autoComplete="new-password" value={apiKey} onChange={event => setApiKey(event.target.value)} maxLength={500} disabled={busy} placeholder={hasApiKey ? "Saved key is hidden; leave blank to keep it" : "Paste the OpenAI API key"}/>
      </label>
      <div className="chatbot-settings-actions">
        <button className="btn" type="submit" disabled={busy}><Save size={15}/>{busy ? "Saving…" : "Save settings"}</button>
        {hasApiKey && keySource === "admin" && <button className="outline-btn danger" type="button" disabled={busy} onClick={() => setClearApiKey(value => !value)}><Trash2 size={14}/>{clearApiKey ? "Keep saved key" : "Remove saved key"}</button>}
      </div>
      <p className="chatbot-key-status">{hasApiKey ? keySource === "admin" ? "An admin-managed key is encrypted on the server." : "Using the server OPENAI_API_KEY." : "No API key is configured; the chatbot cannot answer until one is added."}</p>
      {error && <p className="gemini-assistant-error" role="alert">{error}</p>}
      {notice && <p className="chatbot-settings-success" role="status"><Check size={14}/>{notice}</p>}
    </form>
  </section>;
}
