"use client";
import { useState } from "react";
export default function LeadForm() {
  const [sent,setSent]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState("");
  async function submit(e:React.FormEvent<HTMLFormElement>){
    e.preventDefault();setBusy(true);setError("");
    const form=new FormData(e.currentTarget);
    const payload=Object.fromEntries(form.entries());
    try{
      const r=await fetch("/api/enquiry",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(payload)});
      const d=await r.json();if(!r.ok)throw new Error(d.error||"Unable to submit enquiry.");
      setSent(true);(e.currentTarget as HTMLFormElement).reset();
    }catch(err){setError(err instanceof Error?err.message:"Something went wrong.");}
    finally{setBusy(false);}
  }
  if(sent)return <div className="notice">Thank you — your enquiry has been received. The HOPE team will follow up.</div>;
  return <form className="admin-form" onSubmit={submit}>
    <label>Name<input name="name" required maxLength={100}/></label>
    <label>Business name<input name="business" required maxLength={120}/></label>
    <label>Email<input name="email" type="email" required maxLength={180}/></label>
    <label>Phone<input name="phone" required maxLength={30}/></label>
    <label className="full">What do you need?
      <select name="service" defaultValue="Meta Ads"><option>Meta Ads</option><option>Campaign consultation</option><option>Other enquiry</option></select>
    </label>
    <label className="full">Tell us about your goal<textarea name="message" rows={4} maxLength={2000}/></label>
    {error&&<p className="full" style={{color:"#a04436"}}>{error}</p>}
    <div className="full"><button className="btn" disabled={busy}>{busy?"Sending…":"Send enquiry"}</button></div>
  </form>;
}
