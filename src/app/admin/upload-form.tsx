"use client";
import { useState } from "react";

const categories=["Real Estate Video","BTS","Creative Post","Campaign","Other"];
function slugify(s:string){return s.toLowerCase().trim().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"")||"work"}
export default function UploadForm(){
 const [busy,setBusy]=useState(false),[message,setMessage]=useState("");
 async function submit(e:React.FormEvent<HTMLFormElement>){
  e.preventDefault();setBusy(true);setMessage("");
  const form=e.currentTarget,fd=new FormData(form),file=fd.get("media") as File;
  try{
   if(!file||!file.size)throw new Error("Choose a video or image file.");
   const max=file.type.startsWith("video/")?250*1024*1024:15*1024*1024;
   if(file.size>max)throw new Error(file.type.startsWith("video/")?"Video must be 250 MB or smaller.":"Image must be 15 MB or smaller.");
   const res=await fetch("/api/admin/portfolio",{method:"POST",body:fd});
   const data=await res.json();if(!res.ok)throw new Error(data.error||"Upload failed.");
   setMessage("Upload complete. Portfolio updated.");form.reset();window.location.reload();
  }catch(err){setMessage(err instanceof Error?err.message:"Upload failed.");}
  finally{setBusy(false);}
 }
 return <form className="admin-form" onSubmit={submit}>
  <label>Project title<input name="title" required maxLength={120}/></label>
  <label>Category<select name="category">{categories.map(c=><option key={c}>{c}</option>)}</select></label>
  <label className="full">Description<textarea name="description" rows={3} maxLength={1500}/></label>
  <label className="full">Main media (image or video)<input name="media" type="file" accept="image/*,video/*" required/></label>
  <label className="full">Optional video thumbnail<input name="thumbnail" type="file" accept="image/*"/></label>
  <label><span><input type="checkbox" name="featured"/> Feature this project</span></label>
  <label><span><input type="checkbox" name="published" defaultChecked/> Publish immediately</span></label>
  {message&&<p className="full" style={{color:message.includes("complete")?"#52704e":"#a04436"}}>{message}</p>}
  <div className="full"><button className="btn" disabled={busy}>{busy?"Uploading…":"Upload to portfolio"}</button></div>
  <p className="full" style={{fontSize:11,color:"var(--muted)"}}>Recommended: compress videos before upload. Maximum video size is 250 MB; images and thumbnails up to 15 MB. Storage limits and bandwidth depend on your Supabase plan.</p>
 </form>;
}
