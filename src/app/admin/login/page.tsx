"use client";
import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
export default function Login(){
 const [email,setEmail]=useState(""),[password,setPassword]=useState(""),[error,setError]=useState(""),[busy,setBusy]=useState(false);
 async function submit(e:React.FormEvent){e.preventDefault();setBusy(true);setError("");try{const sb=createClient();const {error}=await sb.auth.signInWithPassword({email,password});if(error)throw error;window.location.href="/admin";}catch(err){setError(err instanceof Error?err.message:"Login failed.");}finally{setBusy(false)}}
 return <main className="login-box"><a className="logo" href="/">HOPE <span>DIGITAL GROWTH</span></a><div className="admin-card" style={{marginTop:25}}><div className="eyebrow">Secure workspace</div><h1>Admin login</h1><p style={{color:"var(--muted)",fontSize:13}}>Sign in using an account created in Supabase Authentication.</p><form onSubmit={submit} className="admin-form" style={{gridTemplateColumns:"1fr"}}><label>Email<input type="email" value={email} onChange={e=>setEmail(e.target.value)} required/></label><label>Password<input type="password" value={password} onChange={e=>setPassword(e.target.value)} required/></label>{error&&<p style={{color:"#a04436"}}>{error}</p>}<button className="btn" disabled={busy}>{busy?"Signing in…":"Sign in"}</button></form><p style={{fontSize:11,color:"var(--muted)"}}>Admin users must be created by the project owner in Supabase. There is no public sign-up page.</p></div></main>
}
