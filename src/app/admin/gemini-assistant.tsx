"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Check, KeyRound, Send, Sparkles, Trash2, X } from "lucide-react";

type Message = { role: "user" | "assistant"; text: string };
type PendingAction = { type: string; args: Record<string, unknown>; summary: string; destructive: boolean };
type AssistantResponse = { reply?: string; error?: string; pendingAction?: PendingAction };
const apiKeyStorageKey = "hope-gemini-api-key";

async function postAssistant(body:Record<string,unknown>):Promise<AssistantResponse>{
 const response=await fetch("/api/admin/assistant",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)});
 const data=await response.json() as AssistantResponse;
 if(!response.ok)throw new Error(data.error||"Gemini assistant request failed.");
 return data;
}

export default function GeminiAssistant(){
 const router=useRouter();
 const [messages,setMessages]=useState<Message[]>([{role:"assistant",text:"Namaste! Main partners aur portfolio content manage kar sakta hoon. Company ya work ke baare mein natural language mein batayein; har change pehle aapko review ke liye dikhega."}]);
 const [input,setInput]=useState("");
 const [apiKey,setApiKey]=useState("");
 const [apiKeyDraft,setApiKeyDraft]=useState("");
 const [keyLoaded,setKeyLoaded]=useState(false);
 const [pendingAction,setPendingAction]=useState<PendingAction|null>(null);
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState("");

 useEffect(()=>{
  const savedKey=sessionStorage.getItem(apiKeyStorageKey)||"";
  setApiKey(savedKey);
  setApiKeyDraft(savedKey);
  setKeyLoaded(true);
 },[]);

 function saveApiKey(){
  const key=apiKeyDraft.trim();
  if(!key){
   setError("Google AI Studio se Gemini API key paste karein.");
   return;
  }
  sessionStorage.setItem(apiKeyStorageKey,key);
  setApiKey(key);
  setApiKeyDraft(key);
  setError("");
 }

 function clearApiKey(){
  sessionStorage.removeItem(apiKeyStorageKey);
  setApiKey("");
  setApiKeyDraft("");
  setError("");
 }

 async function sendMessage(event:FormEvent<HTMLFormElement>){
  event.preventDefault();
  const text=input.trim();
  if(!text||busy||pendingAction)return;
  if(!apiKey){
   setError("Pehle upar Gemini API key add karke Save API key dabayein.");
   return;
  }
  const history=messages.slice(-12).map(message=>({role:message.role,content:message.text}));
  setMessages(current=>[...current,{role:"user",text}]);
  setInput("");
  setError("");
  setBusy(true);
  try{
   const result=await postAssistant({message:text,history,apiKey});
   setMessages(current=>[...current,{role:"assistant",text:result.reply||"Done."}]);
   setPendingAction(result.pendingAction||null);
  }catch(err){
   setError(err instanceof Error?err.message:"Assistant request failed.");
  }finally{
   setBusy(false);
  }
 }

 async function confirmAction(){
  if(!pendingAction||busy)return;
  setError("");
  setBusy(true);
  try{
   const result=await postAssistant({confirmAction:{type:pendingAction.type,args:pendingAction.args}});
   setMessages(current=>[...current,{role:"assistant",text:result.reply||"Change completed."}]);
   setPendingAction(null);
   router.refresh();
  }catch(err){
   setError(err instanceof Error?err.message:"Could not complete the change.");
  }finally{
   setBusy(false);
  }
 }

 function cancelAction(){
  setPendingAction(null);
  setMessages(current=>[...current,{role:"assistant",text:"Cancelled. Koi change nahi kiya gaya."}]);
 }

 return <section className="gemini-assistant">
  <div className="gemini-assistant-heading"><div className="gemini-assistant-icon"><Sparkles size={18}/></div><div><h2>Gemini Admin Assistant</h2><p>Partners aur portfolio ko chat se manage karein.</p></div></div>
  <div className="gemini-key-settings">
   <label><span><KeyRound size={14}/>Gemini API key</span><input type="password" autoComplete="off" value={apiKeyDraft} onChange={event=>setApiKeyDraft(event.target.value)} placeholder="Google AI Studio se API key paste karein" disabled={!keyLoaded}/></label>
   <div className="gemini-key-actions"><button type="button" className="outline-btn" onClick={saveApiKey} disabled={!keyLoaded||!apiKeyDraft.trim()}>Save API key</button>{apiKey&&<button type="button" className="outline-btn danger" onClick={clearApiKey}><Trash2 size={14}/>Clear key</button>}</div>
   <small>{apiKey?"API key saved for this browser tab session.":keyLoaded?"API key not set. Paste your key and save it here.":"Loading saved key…"}</small>
  </div>
  <div className="gemini-assistant-messages" aria-live="polite">
   {messages.map((message,index)=><div className={`gemini-message ${message.role}`} key={`${message.role}-${index}`}>{message.text}</div>)}
  </div>
  {pendingAction&&<div className="gemini-confirmation" role="group" aria-label="Confirm proposed change">
   <b>Change review</b><p>{pendingAction.summary}</p>
   <div className="gemini-confirm-actions"><button type="button" className={pendingAction.destructive?"outline-btn danger":"btn"} onClick={confirmAction} disabled={busy}><Check size={15}/>Confirm {pendingAction.destructive?"delete":"change"}</button><button type="button" className="outline-btn" onClick={cancelAction} disabled={busy}><X size={15}/>Cancel</button></div>
  </div>}
  {error&&<p className="gemini-assistant-error" role="alert">{error}</p>}
  <form className="gemini-assistant-form" onSubmit={sendMessage}>
   <textarea value={input} onChange={event=>setInput(event.target.value)} maxLength={1500} rows={2} placeholder={pendingAction?"Review or cancel the pending change first.":"Example: Add builder ABC Homes, with this map link and work details…"} disabled={busy||Boolean(pendingAction)} aria-label="Message Gemini admin assistant"/>
   <button className="btn" type="submit" disabled={busy||Boolean(pendingAction)||!input.trim()}>{busy?"Working…":<><Send size={15}/>Send</>}</button>
  </form>
  <small className="gemini-assistant-note">Gemini can add/edit/delete partner and portfolio records. Every change needs your confirmation. Your key stays in this browser tab session and is sent only to the authenticated admin endpoint. For new local image/video files, use the upload form below.</small>
 </section>;
}
