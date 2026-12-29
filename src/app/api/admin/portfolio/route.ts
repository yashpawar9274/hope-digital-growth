import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

export const runtime="nodejs";
const allowedCategories=["Real Estate Video","BTS","Creative Post","Campaign","Other"];
const allowedMime=["image/jpeg","image/png","image/webp","image/gif","video/mp4","video/webm","video/quicktime"];
const slugify=(s:string)=>s.toLowerCase().trim().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"")||"work";

async function authorize(){
 const sb=await createClient();
 const {data:{user}}=await sb.auth.getUser();
 if(!user)return {error:NextResponse.json({error:"Authentication required."},{status:401})} as const;
 const admin=createAdminClient();
 const {data}=await admin.from("admin_users").select("user_id").eq("user_id",user.id).maybeSingle();
 if(!data)return {error:NextResponse.json({error:"Administrator access required."},{status:403})} as const;
 return {admin,user} as const;
}
export async function POST(req:Request){
 const auth=await authorize();if("error" in auth)return auth.error;
 const {admin}=auth;
 let mediaPath:string|undefined,thumbPath:string|undefined;
 try{
  const fd=await req.formData();
  const title=String(fd.get("title")||"").trim(),description=String(fd.get("description")||"").trim();
  const category=String(fd.get("category")||"Other"),media=fd.get("media"),thumbnail=fd.get("thumbnail");
  if(!title||title.length>120||!allowedCategories.includes(category))return NextResponse.json({error:"Please provide a valid title and category."},{status:400});
  if(!(media instanceof File)||!media.size)return NextResponse.json({error:"Choose an image or video."},{status:400});
  if(!allowedMime.includes(media.type))return NextResponse.json({error:"This media format is not supported."},{status:415});
  const isVideo=media.type.startsWith("video/");
  if(media.size>(isVideo?250:15)*1024*1024)return NextResponse.json({error:"Media file exceeds the allowed size."},{status:413});
  const ext=media.name.split(".").pop()?.toLowerCase().replace(/[^a-z0-9]/g,"")||"bin";
  mediaPath=`${Date.now()}-${crypto.randomUUID()}.${ext}`;
  const upload=await admin.storage.from("portfolio").upload(mediaPath,media,{contentType:media.type,upsert:false});
  if(upload.error)throw upload.error;
  const mediaUrl=admin.storage.from("portfolio").getPublicUrl(mediaPath).data.publicUrl;
  let thumbnailUrl:string|null=null;
  if(thumbnail instanceof File&&thumbnail.size){
   if(!thumbnail.type.startsWith("image/")||thumbnail.size>15*1024*1024)throw new Error("Thumbnail must be an image up to 15 MB.");
   const te=thumbnail.name.split(".").pop()?.toLowerCase().replace(/[^a-z0-9]/g,"")||"jpg";
   thumbPath=`thumb-${Date.now()}-${crypto.randomUUID()}.${te}`;
   const tu=await admin.storage.from("portfolio").upload(thumbPath,thumbnail,{contentType:thumbnail.type,upsert:false});
   if(tu.error)throw tu.error;
   thumbnailUrl=admin.storage.from("portfolio").getPublicUrl(thumbPath).data.publicUrl;
  }
  const {error}=await admin.from("portfolio_items").insert({
   title,slug:`${slugify(title)}-${Date.now()}`,description,category,
   media_type:isVideo?"video":"image",media_url:mediaUrl,media_path:mediaPath,
   thumbnail_url:thumbnailUrl,thumbnail_path:thumbPath||null,
   featured:fd.get("featured")==="on",published:fd.get("published")==="on"
  });
  if(error)throw error;
  return NextResponse.json({ok:true});
 }catch(e){
  const paths=[mediaPath,thumbPath].filter(Boolean) as string[];
  if(paths.length)await admin.storage.from("portfolio").remove(paths);
  return NextResponse.json({error:e instanceof Error?e.message:"Upload failed."},{status:500});
 }
}
