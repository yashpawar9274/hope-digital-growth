"use client";
import { useRef, useState } from "react";
import { track } from "@vercel/analytics";
export default function LeadForm() {
  const [sent,setSent]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState("");
  const started=useRef(false);
  function markStarted(){
    if(started.current)return;
    started.current=true;
    track("lead_form_start");
  }
  async function submit(e:React.FormEvent<HTMLFormElement>){
    e.preventDefault();setBusy(true);setError("");
    const formElement=e.currentTarget;
    const form=new FormData(formElement);
    const payload=Object.fromEntries(form.entries());
    track("lead_form_submit",{service:String(payload.service||"Meta Ads")});
    let errorStatus="network";
    try{
      const r=await fetch("/api/enquiry",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(payload)});
      const d=await r.json();if(!r.ok){errorStatus=String(r.status);throw new Error(d.error||"Unable to submit enquiry.");}
      track("lead_form_success");
      setSent(true);formElement.reset();
    }catch(err){track("lead_form_error",{status:errorStatus});setError(err instanceof Error?err.message:"Something went wrong.");}
    finally{setBusy(false);}
  }
  if(sent)return <div className="notice" role="status" aria-live="polite">Thank you — your enquiry has been received. The HOPE team will follow up.</div>;
  return <form className="admin-form" onSubmit={submit} onFocusCapture={markStarted}>
    <label>Name<input name="name" required maxLength={100}/></label>
    <label>Business name<input name="business" required maxLength={120}/></label>
    <label>Email<input name="email" type="email" required maxLength={180}/></label>
    <label>Phone<input name="phone" required maxLength={30}/></label>
    <label className="full">What do you need?
      <select name="service" defaultValue="Meta Ads"><option>Meta Ads</option><option>Campaign consultation</option><option>Other enquiry</option></select>
    </label>
    <label className="full">Tell us about your goal<textarea name="message" rows={4} maxLength={2000}/></label>
    <p className="full privacy-note">Your details and message will be sent to HOPE so the team can respond. Please don’t include sensitive information. <a href="/privacy">Privacy notice</a></p>
    {error&&<p className="full" role="alert" style={{color:"#a04436"}}>{error}</p>}
    <div className="full"><button className="btn" disabled={busy}>{busy?"Sending…":"Send enquiry"}</button></div>
  </form>;
}
