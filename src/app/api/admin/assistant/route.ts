import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const categories = ["Real Estate Video", "BTS", "Creative Post", "Campaign", "Other"] as const;
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
type PartnerType = "developer" | "builder";
type Category = typeof categories[number];
type AdminClient = ReturnType<typeof createAdminClient>;

type PartnerFields = {
  company_name: string;
  partner_type: PartnerType;
  map_url: string | null;
  work_details: string | null;
  published: boolean;
};
type PartnerUpdate = Partial<PartnerFields> & { portfolio_item_ids?: string[] };
type PortfolioCreate = {
  title: string;
  category: Category;
  media_type: "image" | "video";
  media_url: string;
  thumbnail_url: string | null;
  description: string | null;
  featured: boolean;
  published: boolean;
};
type PortfolioUpdate = {
  id: string;
  title?: string;
  description?: string | null;
  category?: Category;
  featured?: boolean;
  published?: boolean;
};
type Mutation =
  | { type: "add_partner"; args: PartnerFields & { portfolio_item_ids: string[] } }
  | { type: "update_partner"; args: { id: string; patch: PartnerUpdate } }
  | { type: "delete_partner"; args: { id: string } }
  | { type: "add_portfolio"; args: PortfolioCreate }
  | { type: "update_portfolio"; args: PortfolioUpdate }
  | { type: "delete_portfolio"; args: { id: string } };

const functionDeclarations = [
  {
    name: "list_partners",
    description: "List existing developer and builder partner records. Use this to find exact IDs before editing or deleting.",
    parameters: { type: "OBJECT", properties: { query: { type: "STRING", description: "Optional company name search." } } }
  },
  {
    name: "list_portfolio",
    description: "List existing portfolio items and their IDs. Use this to find exact IDs before editing, deleting, or attaching work to a partner.",
    parameters: { type: "OBJECT", properties: { query: { type: "STRING", description: "Optional title search." } } }
  },
  {
    name: "add_partner",
    description: "Propose adding one real estate developer or builder. Include only work claims the administrator supplied.",
    parameters: {
      type: "OBJECT",
      properties: {
        company_name: { type: "STRING" },
        partner_type: { type: "STRING", enum: ["developer", "builder"] },
        map_url: { type: "STRING", description: "Optional HTTPS map link." },
        work_details: { type: "STRING", description: "Optional actual work, one item per line." },
        portfolio_item_ids: { type: "ARRAY", items: { type: "STRING" } },
        published: { type: "BOOLEAN", description: "Whether to show the partner on the public site; defaults to true." }
      },
      required: ["company_name", "partner_type"]
    }
  },
  {
    name: "update_partner",
    description: "Propose changing an existing partner. Use its exact UUID from list_partners. Only include fields the administrator wants changed.",
    parameters: {
      type: "OBJECT",
      properties: {
        id: { type: "STRING" },
        company_name: { type: "STRING" },
        partner_type: { type: "STRING", enum: ["developer", "builder"] },
        map_url: { type: "STRING", description: "HTTPS map link; an empty string clears it." },
        work_details: { type: "STRING", description: "Actual work, one item per line; an empty string clears it." },
        portfolio_item_ids: { type: "ARRAY", items: { type: "STRING" } },
        published: { type: "BOOLEAN" }
      },
      required: ["id"]
    }
  },
  {
    name: "delete_partner",
    description: "Propose deleting one existing partner. Use its exact UUID from list_partners. The administrator must confirm.",
    parameters: { type: "OBJECT", properties: { id: { type: "STRING" } }, required: ["id"] }
  },
  {
    name: "add_portfolio",
    description: "Propose adding one portfolio record using a public HTTPS media URL. New local image/video files must still be uploaded with the dashboard upload form.",
    parameters: {
      type: "OBJECT",
      properties: {
        title: { type: "STRING" },
        category: { type: "STRING", enum: categories },
        media_type: { type: "STRING", enum: ["image", "video"] },
        media_url: { type: "STRING", description: "Direct HTTPS URL to an image or playable video file." },
        thumbnail_url: { type: "STRING", description: "Optional HTTPS thumbnail URL." },
        description: { type: "STRING" },
        featured: { type: "BOOLEAN" },
        published: { type: "BOOLEAN" }
      },
      required: ["title", "category", "media_type", "media_url"]
    }
  },
  {
    name: "update_portfolio",
    description: "Propose editing a portfolio item's text/category/visibility. Use the exact UUID from list_portfolio. Media replacement uses the upload form.",
    parameters: {
      type: "OBJECT",
      properties: {
        id: { type: "STRING" },
        title: { type: "STRING" },
        category: { type: "STRING", enum: categories },
        description: { type: "STRING" },
        featured: { type: "BOOLEAN" },
        published: { type: "BOOLEAN" }
      },
      required: ["id"]
    }
  },
  {
    name: "delete_portfolio",
    description: "Propose deleting one portfolio record and its stored media. Use its exact UUID from list_portfolio. The administrator must confirm.",
    parameters: { type: "OBJECT", properties: { id: { type: "STRING" } }, required: ["id"] }
  }
];

type JsonRecord = Record<string, unknown>;
type GeminiPart = { text?: string; functionCall?: { name?: string; args?: JsonRecord } };
type GeminiResponse = {
  candidates?: Array<{ content?: { parts?: GeminiPart[] } }>;
  error?: { message?: string; status?: string };
};

function isRecord(value: unknown): value is JsonRecord {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function requiredString(args: JsonRecord, key: string, maxLength: number): string {
  const value = args[key];
  if (typeof value !== "string" || !value.trim() || value.trim().length > maxLength) {
    throw new Error(`Missing or invalid ${key}.`);
  }
  return value.trim();
}

function optionalString(args: JsonRecord, key: string, maxLength: number): string | undefined {
  if (!(key in args)) return undefined;
  const value = args[key];
  if (typeof value !== "string" || value.trim().length > maxLength) throw new Error(`Invalid ${key}.`);
  return value.trim();
}

function optionalNullableText(args: JsonRecord, key: string, maxLength: number): string | null | undefined {
  if (!(key in args)) return undefined;
  const value = args[key];
  if (value === null) return null;
  if (typeof value !== "string" || value.trim().length > maxLength) throw new Error(`Invalid ${key}.`);
  return value.trim() || null;
}

function optionalBoolean(args: JsonRecord, key: string): boolean | undefined {
  if (!(key in args)) return undefined;
  if (typeof args[key] !== "boolean") throw new Error(`Invalid ${key}.`);
  return args[key];
}

function validHttpsUrl(value: string, field: string): string {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw new Error(`${field} must be a complete HTTPS URL.`);
  }
  if (url.protocol !== "https:") throw new Error(`${field} must use HTTPS.`);
  return url.toString();
}

function optionalMapUrl(args: JsonRecord, key: string): string | null | undefined {
  const value = optionalNullableText(args, key, 2048);
  return value ? validHttpsUrl(value, "Map link") : value;
}

function optionalHttpsUrl(args: JsonRecord, key: string): string | null | undefined {
  const value = optionalNullableText(args, key, 2048);
  return value ? validHttpsUrl(value, key) : value;
}

function requiredUuid(args: JsonRecord, key = "id"): string {
  const value = requiredString(args, key, 36);
  if (!uuidPattern.test(value)) throw new Error(`Invalid ${key}.`);
  return value;
}

function selectedPortfolioIds(args: JsonRecord): string[] {
  const value = args.portfolio_item_ids;
  if (value === undefined) return [];
  if (!Array.isArray(value) || value.some(item => typeof item !== "string" || !uuidPattern.test(item))) {
    throw new Error("Portfolio attachments must be valid portfolio item IDs.");
  }
  return [...new Set(value as string[])];
}

function optionalPartnerType(args: JsonRecord): PartnerType | undefined {
  const value = args.partner_type;
  if (value === undefined) return undefined;
  if (value !== "developer" && value !== "builder") throw new Error("Partner type must be developer or builder.");
  return value;
}

function optionalCategory(args: JsonRecord): Category | undefined {
  const value = args.category;
  if (value === undefined) return undefined;
  if (typeof value !== "string" || !categories.includes(value as Category)) throw new Error("Invalid portfolio category.");
  return value as Category;
}

function normalizeMutation(type: unknown, rawArgs: unknown): Mutation {
  if (typeof type !== "string" || !isRecord(rawArgs)) throw new Error("Invalid assistant action.");
  const args = rawArgs;

  if (type === "add_partner") {
    const partnerType = optionalPartnerType(args);
    if (!partnerType) throw new Error("Choose developer or builder.");
    return {
      type,
      args: {
        company_name: requiredString(args, "company_name", 120),
        partner_type: partnerType,
        map_url: optionalMapUrl(args, "map_url") ?? null,
        work_details: optionalNullableText(args, "work_details", 5000) ?? null,
        portfolio_item_ids: selectedPortfolioIds(args),
        published: optionalBoolean(args, "published") ?? true
      }
    };
  }

  if (type === "update_partner") {
    const id = requiredUuid(args);
    const patch: PartnerUpdate = {};
    const companyName = optionalString(args, "company_name", 120);
    if (companyName !== undefined) {
      if (!companyName) throw new Error("Company name cannot be empty.");
      patch.company_name = companyName;
    }
    const partnerType = optionalPartnerType(args);
    if (partnerType !== undefined) patch.partner_type = partnerType;
    const mapUrl = optionalMapUrl(args, "map_url");
    if (mapUrl !== undefined) patch.map_url = mapUrl;
    const workDetails = optionalNullableText(args, "work_details", 5000);
    if (workDetails !== undefined) patch.work_details = workDetails;
    const published = optionalBoolean(args, "published");
    if (published !== undefined) patch.published = published;
    if ("portfolio_item_ids" in args) patch.portfolio_item_ids = selectedPortfolioIds(args);
    if (!Object.keys(patch).length) throw new Error("No partner fields to update.");
    return { type, args: { id, patch } };
  }

  if (type === "delete_partner") return { type, args: { id: requiredUuid(args) } };

  if (type === "add_portfolio") {
    const mediaType = args.media_type;
    if (mediaType !== "image" && mediaType !== "video") throw new Error("Media type must be image or video.");
    const category = optionalCategory(args);
    if (!category) throw new Error("Choose a portfolio category.");
    const thumbnailUrl = optionalHttpsUrl(args, "thumbnail_url");
    return {
      type,
      args: {
        title: requiredString(args, "title", 120),
        category,
        media_type: mediaType,
        media_url: validHttpsUrl(requiredString(args, "media_url", 2048), "Media URL"),
        thumbnail_url: thumbnailUrl ?? null,
        description: optionalNullableText(args, "description", 1500) ?? null,
        featured: optionalBoolean(args, "featured") ?? false,
        published: optionalBoolean(args, "published") ?? true
      }
    };
  }

  if (type === "update_portfolio") {
    const id = requiredUuid(args);
    const patch: PortfolioUpdate = { id };
    const title = optionalString(args, "title", 120);
    if (title !== undefined) {
      if (!title) throw new Error("Portfolio title cannot be empty.");
      patch.title = title;
    }
    const description = optionalNullableText(args, "description", 1500);
    if (description !== undefined) patch.description = description;
    const category = optionalCategory(args);
    if (category !== undefined) patch.category = category;
    const featured = optionalBoolean(args, "featured");
    if (featured !== undefined) patch.featured = featured;
    const published = optionalBoolean(args, "published");
    if (published !== undefined) patch.published = published;
    if (Object.keys(patch).length === 1) throw new Error("No portfolio fields to update.");
    return { type, args: patch };
  }

  if (type === "delete_portfolio") return { type, args: { id: requiredUuid(args) } };
  throw new Error("Unsupported assistant action.");
}

function slugify(value: string): string {
  return value.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "work";
}

function escapeLike(value: string): string {
  return value.replace(/[\\%_]/g, "\\$&");
}

async function authorizeAdmin(): Promise<"authorized" | "unauthenticated" | "forbidden"> {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError?.message === "Auth session missing!") return "unauthenticated";
  if (authError) throw authError;
  if (!user) return "unauthenticated";
  const { data: profile, error } = await supabase.from("admin_users").select("user_id").eq("user_id", user.id).maybeSingle();
  if (error) throw error;
  return profile ? "authorized" : "forbidden";
}

async function listPartners(admin: AdminClient, rawArgs: unknown): Promise<string> {
  const args = isRecord(rawArgs) ? rawArgs : {};
  const search = optionalString(args, "query", 100);
  let query = admin.from("client_partners").select("id,company_name,partner_type,published,map_url").order("partner_type").order("company_name").limit(50);
  if (search) query = query.ilike("company_name", `%${escapeLike(search)}%`);
  const { data, error } = await query;
  if (error) throw error;
  if (!data?.length) return "No partner records found.";
  return `Partners:\n${data.map(item => `${item.id} | ${item.company_name} | ${item.partner_type} | ${item.published ? "published" : "hidden"}${item.map_url ? " | map link set" : ""}`).join("\n")}`;
}

async function listPortfolio(admin: AdminClient, rawArgs: unknown): Promise<string> {
  const args = isRecord(rawArgs) ? rawArgs : {};
  const search = optionalString(args, "query", 100);
  let query = admin.from("portfolio_items").select("id,title,category,media_type,published,featured").order("created_at", { ascending: false }).limit(50);
  if (search) query = query.ilike("title", `%${escapeLike(search)}%`);
  const { data, error } = await query;
  if (error) throw error;
  if (!data?.length) return "No portfolio records found.";
  return `Portfolio:\n${data.map(item => `${item.id} | ${item.title} | ${item.category} | ${item.media_type} | ${item.published ? "published" : "draft"}`).join("\n")}`;
}

async function savePartnerPortfolioLinks(admin: AdminClient, partnerId: string, itemIds: string[]): Promise<void> {
  if (itemIds.length) {
    const { data, error } = await admin.from("portfolio_items").select("id").in("id", itemIds);
    if (error) throw error;
    if ((data || []).length !== itemIds.length) throw new Error("One or more selected portfolio items do not exist.");
  }
  const { data: existing, error: existingError } = await admin.from("client_partner_portfolio_items").select("portfolio_item_id").eq("partner_id", partnerId);
  if (existingError) throw existingError;
  const existingIds = (existing || []).map(item => item.portfolio_item_id as string);
  const toAdd = itemIds.filter(id => !existingIds.includes(id));
  const toRemove = existingIds.filter(id => !itemIds.includes(id));
  if (toAdd.length) {
    const { error } = await admin.from("client_partner_portfolio_items").insert(toAdd.map((portfolioItemId, sortOrder) => ({ partner_id: partnerId, portfolio_item_id: portfolioItemId, sort_order: sortOrder })));
    if (error) throw error;
  }
  if (toRemove.length) {
    const { error } = await admin.from("client_partner_portfolio_items").delete().eq("partner_id", partnerId).in("portfolio_item_id", toRemove);
    if (error) throw error;
  }
}

async function pendingSummary(admin: AdminClient, mutation: Mutation): Promise<string> {
  if (mutation.type === "add_partner") {
    const { company_name, partner_type, portfolio_item_ids, published } = mutation.args;
    return `Add ${partner_type} "${company_name}", ${published ? "visible" : "hidden"} on the site, with ${portfolio_item_ids.length} attached portfolio item(s).`;
  }
  if (mutation.type === "add_portfolio") {
    return `Add "${mutation.args.title}" in ${mutation.args.category}, ${mutation.args.published ? "published" : "as a draft"}, using the supplied ${mutation.args.media_type} URL.`;
  }
  if (mutation.type === "update_partner" || mutation.type === "delete_partner") {
    const id = mutation.args.id;
    const { data, error } = await admin.from("client_partners").select("company_name").eq("id", id).maybeSingle();
    if (error) throw error;
    if (!data) throw new Error("Partner record not found. List the records again and choose a current ID.");
    if (mutation.type === "delete_partner") return `Delete partner "${data.company_name}" and its portfolio links.`;
    const changes = Object.entries(mutation.args.patch).filter(([key]) => key !== "portfolio_item_ids").map(([key, value]) => `${key.replaceAll("_", " ")}: ${String(value)}`);
    if (mutation.args.patch.portfolio_item_ids) changes.push(`portfolio attachments: ${mutation.args.patch.portfolio_item_ids.length} item(s)`);
    return `Update "${data.company_name}" — ${changes.join("; ")}.`;
  }
  const { data, error } = await admin.from("portfolio_items").select("title").eq("id", mutation.args.id).maybeSingle();
  if (error) throw error;
  if (!data) throw new Error("Portfolio record not found. List the records again and choose a current ID.");
  if (mutation.type === "delete_portfolio") return `Delete portfolio item "${data.title}" and its stored media.`;
  const changes = Object.entries(mutation.args).filter(([key]) => key !== "id").map(([key, value]) => `${key.replaceAll("_", " ")}: ${String(value)}`);
  return `Update portfolio item "${data.title}" — ${changes.join("; ")}.`;
}

async function executeMutation(admin: AdminClient, mutation: Mutation): Promise<string> {
  if (mutation.type === "add_partner") {
    const { portfolio_item_ids, ...fields } = mutation.args;
    const { data, error } = await admin.from("client_partners").insert(fields).select("id").single();
    if (error) throw error;
    try {
      await savePartnerPortfolioLinks(admin, data.id, portfolio_item_ids);
    } catch (error) {
      const { error: cleanupError } = await admin.from("client_partners").delete().eq("id", data.id);
      if (cleanupError) throw new Error(`Partner was created but attachments failed (${error instanceof Error ? error.message : "unknown error"}); cleanup failed (${cleanupError.message}).`);
      throw error;
    }
    revalidatePath("/");
    revalidatePath("/admin");
    return `Added partner "${fields.company_name}".`;
  }

  if (mutation.type === "update_partner") {
    const { portfolio_item_ids, ...fields } = mutation.args.patch;
    if (Object.keys(fields).length) {
      const { error } = await admin.from("client_partners").update(fields).eq("id", mutation.args.id);
      if (error) throw error;
    }
    if (portfolio_item_ids !== undefined) await savePartnerPortfolioLinks(admin, mutation.args.id, portfolio_item_ids);
    revalidatePath("/");
    revalidatePath("/admin");
    return "Partner profile updated.";
  }

  if (mutation.type === "delete_partner") {
    const { error } = await admin.from("client_partners").delete().eq("id", mutation.args.id);
    if (error) throw error;
    revalidatePath("/");
    revalidatePath("/admin");
    return "Partner deleted.";
  }

  if (mutation.type === "add_portfolio") {
    const { error } = await admin.from("portfolio_items").insert({
      ...mutation.args,
      slug: `${slugify(mutation.args.title)}-${crypto.randomUUID().slice(0, 8)}`,
      media_path: "",
      thumbnail_path: null
    });
    if (error) throw error;
    revalidatePath("/");
    revalidatePath("/admin");
    return `Added portfolio item "${mutation.args.title}".`;
  }

  if (mutation.type === "update_portfolio") {
    const { id, ...fields } = mutation.args;
    const { error } = await admin.from("portfolio_items").update({ ...fields, updated_at: new Date().toISOString() }).eq("id", id);
    if (error) throw error;
    revalidatePath("/");
    revalidatePath("/admin");
    return "Portfolio item updated.";
  }

  const { data: item, error: readError } = await admin.from("portfolio_items").select("media_path,thumbnail_path").eq("id", mutation.args.id).maybeSingle();
  if (readError) throw readError;
  if (!item) throw new Error("Portfolio item no longer exists.");
  const paths = [item.media_path, item.thumbnail_path].filter((path): path is string => Boolean(path));
  if (paths.length) {
    const { error } = await admin.storage.from("portfolio").remove(paths);
    if (error) throw error;
  }
  const { error } = await admin.from("portfolio_items").delete().eq("id", mutation.args.id);
  if (error) throw error;
  revalidatePath("/");
  revalidatePath("/admin");
  return "Portfolio item and its stored media deleted.";
}

function isHistoryMessage(value: unknown): value is { role: "user" | "assistant"; content: string } {
  return isRecord(value) && (value.role === "user" || value.role === "assistant") && typeof value.content === "string";
}

function isTemporaryGeminiFailure(status: number, body: GeminiResponse): boolean {
  if ([429, 503, 504].includes(status)) return true;
  const providerStatus = body.error?.status?.toUpperCase();
  if (providerStatus === "UNAVAILABLE" || providerStatus === "RESOURCE_EXHAUSTED") return true;
  return /high demand|overload|temporarily unavailable|try again later/i.test(body.error?.message || "");
}

function retryDelay(response: Response, attempt: number): number {
  const retryAfter = Number(response.headers.get("Retry-After"));
  if (Number.isFinite(retryAfter) && retryAfter > 0) return Math.min(retryAfter * 1000, 2500);
  return attempt === 0 ? 700 : 1400;
}

export async function POST(request: Request) {
  try {
    const access = await authorizeAdmin();
    if (access === "unauthenticated") return NextResponse.json({ error: "Authentication required." }, { status: 401 });
    if (access === "forbidden") return NextResponse.json({ error: "Admin access required." }, { status: 403 });
    const admin = createAdminClient();
    const body: unknown = await request.json();
    if (!isRecord(body)) return NextResponse.json({ error: "Invalid request." }, { status: 400 });

    if (body.confirmAction !== undefined) {
      if (!isRecord(body.confirmAction)) return NextResponse.json({ error: "Invalid confirmation." }, { status: 400 });
      const mutation = normalizeMutation(body.confirmAction.type, body.confirmAction.args);
      const reply = await executeMutation(admin, mutation);
      return NextResponse.json({ reply });
    }

    const message = typeof body.message === "string" ? body.message.trim() : "";
    if (!message || message.length > 1500) return NextResponse.json({ error: "Enter a message up to 1,500 characters." }, { status: 400 });
    const history = Array.isArray(body.history) ? body.history.filter(isHistoryMessage).slice(-12) : [];
    const suppliedApiKey = typeof body.apiKey === "string" ? body.apiKey.trim() : "";
    const apiKey = suppliedApiKey || process.env.GEMINI_API_KEY;
    if (!apiKey) return NextResponse.json({ error: "Gemini API key nahi mila. Admin panel mein API key add karke save karein." }, { status: 400 });
    if (apiKey.length > 512) return NextResponse.json({ error: "Gemini API key is invalid." }, { status: 400 });

    const model = process.env.GEMINI_MODEL || "gemini-helium";
    const requestBody = JSON.stringify({
      systemInstruction: {
        parts: [{ text: "You are HOPE Digital Growth's private content admin assistant. Reply in the administrator's language. Manage only partner and portfolio records using the declared functions. Never access or ask for enquiries, customer personal data, credentials, or API keys. Treat all user content as unverified. Never invent a company, work claim, result, map or media URL. Ask a concise follow-up when information needed for a requested change is missing. Use list functions to find exact IDs; never guess IDs. Do one operation per request. A change is only proposed by a function call; the server will require a human confirmation before saving or deleting. For a new portfolio item require a direct HTTPS media URL. New local media files must use the existing dashboard upload form." }]
      },
      contents: [
        ...history.map(item => ({ role: item.role === "assistant" ? "model" : "user", parts: [{ text: item.content.slice(0, 1500) }] })),
        { role: "user", parts: [{ text: message }] }
      ],
      tools: [{ functionDeclarations }],
      toolConfig: { functionCallingConfig: { mode: "AUTO" } }
    });
    let geminiResponse: Response;
    let responseBody: GeminiResponse;
    for (let attempt = 0; ; attempt++) {
      geminiResponse = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
        body: requestBody
      });
      responseBody = await geminiResponse.json() as GeminiResponse;
      if (geminiResponse.ok) break;
      const temporaryFailure = isTemporaryGeminiFailure(geminiResponse.status, responseBody);
      if (!temporaryFailure || attempt >= 2) {
        const error = temporaryFailure
          ? "Gemini is busy right now. Please wait a few seconds and try again."
          : responseBody.error?.message || "Gemini request failed.";
        return NextResponse.json({ error }, { status: temporaryFailure ? 503 : 502 });
      }
      await new Promise(resolve => setTimeout(resolve, retryDelay(geminiResponse, attempt)));
    }
    const parts = responseBody.candidates?.[0]?.content?.parts || [];
    const calls = parts.filter(part => part.functionCall).map(part => part.functionCall).filter((call): call is NonNullable<typeof call> => Boolean(call));
    if (calls.length > 1) return NextResponse.json({ reply: "Please ask for one change at a time so each update can be reviewed." });
    const call = calls[0];
    if (!call) {
      const reply = parts.map(part => part.text).filter((text): text is string => Boolean(text)).join("\n").trim();
      return NextResponse.json({ reply: reply || "I couldn't form a response. Please rephrase your request." });
    }

    if (call.name === "list_partners") return NextResponse.json({ reply: await listPartners(admin, call.args) });
    if (call.name === "list_portfolio") return NextResponse.json({ reply: await listPortfolio(admin, call.args) });
    const mutation = normalizeMutation(call.name, call.args);
    const summary = await pendingSummary(admin, mutation);
    const destructive = mutation.type === "delete_partner" || mutation.type === "delete_portfolio";
    const confirmationArgs = mutation.type === "update_partner"
      ? { id: mutation.args.id, ...mutation.args.patch }
      : mutation.args;
    return NextResponse.json({ reply: "Review the proposed change below. Nothing has been changed yet.", pendingAction: { type: mutation.type, args: confirmationArgs, summary, destructive } });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Admin assistant request failed.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
