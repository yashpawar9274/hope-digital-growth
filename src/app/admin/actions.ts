"use server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

async function requireAdmin(){
 const sb=await createClient();const {data:{user}}=await sb.auth.getUser();
 if(!user) redirect("/admin/login");
 const {data:profile}=await sb.from("admin_users").select("user_id").eq("user_id",user.id).maybeSingle();
 if(!profile) throw new Error("This account is not authorized as a HOPE administrator.");
 return user;
}

function readClientPartnerForm(formData:FormData){
 const companyName=String(formData.get("companyName")||"").trim();
 const partnerType=String(formData.get("partnerType")||"");
 const rawMapUrl=String(formData.get("mapUrl")||"").trim();
 const workDetails=String(formData.get("workDetails")||"").trim();
 if(companyName.length<2||companyName.length>120)throw new Error("Company name must be between 2 and 120 characters.");
 if(partnerType!=="developer"&&partnerType!=="builder")throw new Error("Choose a valid partner type.");
 if(workDetails.length>5000)throw new Error("Work details must be 5,000 characters or fewer.");
 let mapUrl:string|null=null;
 if(rawMapUrl){
  let parsed:URL;
  try{
   parsed=new URL(rawMapUrl);
  }catch{
   throw new Error("Enter a valid map URL.");
  }
  if(parsed.protocol!=="https:")throw new Error("Map links must use HTTPS.");
  mapUrl=parsed.toString();
 }
 const rawPortfolioIds=formData.getAll("portfolioItemIds");
 if(rawPortfolioIds.some(value=>typeof value!=="string"))throw new Error("Invalid portfolio selection.");
 const portfolioItemIds=[...new Set(rawPortfolioIds as string[])];
 if(portfolioItemIds.some(id=>! /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)))throw new Error("Invalid portfolio selection.");
 return {companyName,partnerType,mapUrl,workDetails:workDetails||null,portfolioItemIds};
}

async function saveClientPartnerWork(admin:ReturnType<typeof createAdminClient>,partnerId:string,portfolioItemIds:string[]){
 const {error:deleteError}=await admin.from("client_partner_portfolio_items").delete().eq("partner_id",partnerId);
 if(deleteError)throw deleteError;
 if(portfolioItemIds.length){
  const {error}=await admin.from("client_partner_portfolio_items").insert(portfolioItemIds.map((portfolioItemId,sortOrder)=>({partner_id:partnerId,portfolio_item_id:portfolioItemId,sort_order:sortOrder})));
  if(error)throw error;
 }
}

export async function signOut(){
 const sb=await createClient();await sb.auth.signOut();redirect("/admin/login");
}
export async function deletePortfolio(id:string){
 await requireAdmin();const admin=createAdminClient();
 const {data:item}=await admin.from("portfolio_items").select("media_path,thumbnail_path").eq("id",id).single();
 const paths=[item?.media_path,item?.thumbnail_path].filter(Boolean) as string[];
 if(paths.length) await admin.storage.from("portfolio").remove(paths);
 const {error}=await admin.from("portfolio_items").delete().eq("id",id);if(error)throw error;
 revalidatePath("/");revalidatePath("/admin");revalidatePath("/admin/portfolio");
}
export async function togglePublished(id:string,published:boolean){
 await requireAdmin();const admin=createAdminClient();
 const {error}=await admin.from("portfolio_items").update({published}).eq("id",id);if(error)throw error;
 revalidatePath("/");revalidatePath("/admin");revalidatePath("/admin/portfolio");
}

export async function updatePortfolio(id:string,formData:FormData){
 await requireAdmin();const admin=createAdminClient();
 const title=String(formData.get("title")||"").trim();
 const description=String(formData.get("description")||"").trim();
 const category=String(formData.get("category")||"Other");
 const featured=formData.get("featured")==="on";
 if(!title||title.length>120||!["Real Estate Video","BTS","Creative Post","Campaign","Other"].includes(category))throw new Error("Invalid portfolio details.");
 const {error}=await admin.from("portfolio_items").update({title,description,category,featured,updated_at:new Date().toISOString()}).eq("id",id);
 if(error)throw error;
 revalidatePath("/");revalidatePath("/admin");revalidatePath("/admin/portfolio");
}

export async function addClientPartner(formData:FormData){
 await requireAdmin();const admin=createAdminClient();
 const {companyName,partnerType,mapUrl,workDetails,portfolioItemIds}=readClientPartnerForm(formData);
 const {data:partner,error}=await admin.from("client_partners").insert({company_name:companyName,partner_type:partnerType,map_url:mapUrl,work_details:workDetails}).select("id").single();
 if(error)throw error;
 await saveClientPartnerWork(admin,partner.id,portfolioItemIds);
 revalidatePath("/");revalidatePath("/admin");revalidatePath("/admin/partners");
}

export async function updateClientPartner(id:string,formData:FormData){
 await requireAdmin();const admin=createAdminClient();
 const {companyName,partnerType,mapUrl,workDetails,portfolioItemIds}=readClientPartnerForm(formData);
 const {error}=await admin.from("client_partners").update({company_name:companyName,partner_type:partnerType,map_url:mapUrl,work_details:workDetails}).eq("id",id);
 if(error)throw error;
 await saveClientPartnerWork(admin,id,portfolioItemIds);
 revalidatePath("/");revalidatePath("/admin");revalidatePath("/admin/partners");
}

export async function setClientPartnerPublished(id:string,published:boolean){
 await requireAdmin();const admin=createAdminClient();
 const {error}=await admin.from("client_partners").update({published}).eq("id",id);
 if(error)throw error;
 revalidatePath("/");revalidatePath("/admin");revalidatePath("/admin/partners");
}

export async function deleteClientPartner(id:string){
 await requireAdmin();const admin=createAdminClient();
 const {error}=await admin.from("client_partners").delete().eq("id",id);
 if(error)throw error;
 revalidatePath("/");revalidatePath("/admin");revalidatePath("/admin/partners");
}

export async function updateEnquiryStatus(id:string,formData:FormData){
 await requireAdmin();const admin=createAdminClient();
 const status=String(formData.get("status")||"");
 if(!["new","contacted","qualified","closed"].includes(status))throw new Error("Choose a valid enquiry status.");
 const {error}=await admin.from("enquiries").update({status}).eq("id",id);
 if(error)throw error;
 revalidatePath("/admin");revalidatePath("/admin/enquiries");
}
