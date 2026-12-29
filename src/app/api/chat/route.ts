import OpenAI from "openai";
import { NextResponse } from "next/server";
import { agencyContext } from "@/lib/content";

export const runtime = "nodejs";
export async function POST(req: Request) {
  try {
    const apiKey=process.env.OPENAI_API_KEY;
    if(!apiKey) return NextResponse.json({error:"Chat assistant is not configured yet."},{status:503});
    const body=await req.json();
    const messages=Array.isArray(body.messages)?body.messages.slice(-10):[];
    const safe=messages.filter((m:any)=>["user","assistant"].includes(m.role)&&typeof m.content==="string").map((m:any)=>({role:m.role,content:m.content.slice(0,1200)}));
    if(!safe.length) return NextResponse.json({error:"Please enter a message."},{status:400});
    const client=new OpenAI({apiKey});
    const response=await client.chat.completions.create({
      model:process.env.OPENAI_MODEL||"gpt-4.1-mini",
      messages:[{role:"system",content:agencyContext},...safe],
      temperature:0.4,max_tokens:350
    });
    return NextResponse.json({reply:response.choices[0]?.message?.content||"Please tell me a little more about what you need."});
  } catch {
    return NextResponse.json({error:"Unable to process chat right now."},{status:500});
  }
}
