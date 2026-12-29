import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function POST(req:Request){
  try{
    const body=await req.json();
    const name=String(body.name||"").trim(),business=String(body.business||"").trim(),email=String(body.email||"").trim(),phone=String(body.phone||"").trim();
    if(!name||!business||!email||!phone) return NextResponse.json({error:"Please complete the required fields."},{status:400});
    if(name.length>100||business.length>120||email.length>180||phone.length>30) return NextResponse.json({error:"One or more fields are too long."},{status:400});
    const supabase=await createClient();
    const {error}=await supabase.from("enquiries").insert({name,business,email,phone,service:String(body.service||"Meta Ads").slice(0,80),message:String(body.message||"").slice(0,2000)});
    if(error) throw error;
    return NextResponse.json({ok:true});
  }catch{
    return NextResponse.json({error:"Your enquiry could not be saved. Please try again later."},{status:500});
  }
}
