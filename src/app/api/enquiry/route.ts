import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { checkPublicRateLimit } from "@/lib/public-rate-limit";

function isRecord(value:unknown):value is Record<string,unknown>{
  return typeof value==="object"&&value!==null&&!Array.isArray(value);
}

export async function POST(req:Request){
  let body:unknown;
  try{
    body=await req.json();
  }catch{
    return NextResponse.json({error:"Submit a valid enquiry form."},{status:400});
  }
  if(!isRecord(body))return NextResponse.json({error:"Submit a valid enquiry form."},{status:400});

  const name=typeof body.name==="string"?body.name.trim():"";
  const business=typeof body.business==="string"?body.business.trim():"";
  const email=typeof body.email==="string"?body.email.trim():"";
  const phone=typeof body.phone==="string"?body.phone.trim():"";
  const service=body.service===undefined?"Meta Ads":body.service;
  const message=body.message===undefined?"":body.message;
  if(!name||!business||!email||!phone)return NextResponse.json({error:"Please complete the required fields."},{status:400});
  if(typeof service!=="string"||typeof message!=="string")return NextResponse.json({error:"One or more fields have an invalid format."},{status:400});
  if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))return NextResponse.json({error:"Enter a valid email address."},{status:400});
  if(name.length>100||business.length>120||email.length>180||phone.length>30||service.length>80||message.length>2000){
    return NextResponse.json({error:"One or more fields are too long."},{status:400});
  }
  if(!["Meta Ads","Campaign consultation","Other enquiry"].includes(service)){
    return NextResponse.json({error:"Choose a valid enquiry type."},{status:400});
  }

  try{
    if(!await checkPublicRateLimit(req,"enquiry",5,3600)){
      return NextResponse.json({error:"Too many enquiries from this connection. Please try again later."},{status:429,"headers":{"Retry-After":"3600"}});
    }
    const supabase=await createClient();
    const {error}=await supabase.from("enquiries").insert({name,business,email,phone,service,message:message||null});
    if(error)throw error;
    return NextResponse.json({ok:true});
  }catch(error){
    console.error("Could not save website enquiry:",error);
    return NextResponse.json({error:"Your enquiry could not be saved. Please try again later."},{status:500});
  }
}
