import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { encryptChatApiKey } from "@/lib/chatbot-settings";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

async function authorizeAdmin() {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError && authError.message !== "Auth session missing!") throw authError;
  if (!user) return false;

  const { data: profile, error } = await supabase.from("admin_users").select("user_id").eq("user_id", user.id).maybeSingle();
  if (error) throw error;
  return Boolean(profile);
}

export async function GET() {
  try {
    if (!await authorizeAdmin()) return NextResponse.json({ error: "Admin access required." }, { status: 401 });

    const admin = createAdminClient();
    const { data, error } = await admin.from("chatbot_settings").select("instructions,api_key_encrypted").eq("id", true).maybeSingle();
    if (error) throw error;

    return NextResponse.json({
      instructions: data?.instructions || "",
      hasApiKey: Boolean(data?.api_key_encrypted || process.env.OPENAI_API_KEY),
      keySource: data?.api_key_encrypted ? "admin" : process.env.OPENAI_API_KEY ? "server" : "none"
    });
  } catch (error) {
    console.error("Could not load chatbot settings:", error);
    return NextResponse.json({ error: "Could not load chatbot settings. Apply the chatbot settings migration and try again." }, { status: 500 });
  }
}

export async function PUT(request: Request) {
  try {
    if (!await authorizeAdmin()) return NextResponse.json({ error: "Admin access required." }, { status: 401 });

    const body: unknown = await request.json();
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return NextResponse.json({ error: "Invalid chatbot settings." }, { status: 400 });
    }

    const { instructions, apiKey, clearApiKey } = body as {
      instructions?: unknown;
      apiKey?: unknown;
      clearApiKey?: unknown;
    };
    if (typeof instructions !== "string" || instructions.length > 10000) {
      return NextResponse.json({ error: "Instructions must be 10,000 characters or fewer." }, { status: 400 });
    }
    if (apiKey !== undefined && (typeof apiKey !== "string" || apiKey.trim().length > 500)) {
      return NextResponse.json({ error: "API key must be 500 characters or fewer." }, { status: 400 });
    }
    if (clearApiKey !== undefined && typeof clearApiKey !== "boolean") {
      return NextResponse.json({ error: "Invalid API key setting." }, { status: 400 });
    }

    const admin = createAdminClient();
    const { data: existing, error: readError } = await admin.from("chatbot_settings").select("api_key_encrypted").eq("id", true).maybeSingle();
    if (readError) throw readError;

    let apiKeyEncrypted = existing?.api_key_encrypted || null;
    if (clearApiKey) apiKeyEncrypted = null;
    if (typeof apiKey === "string" && apiKey.trim()) apiKeyEncrypted = encryptChatApiKey(apiKey.trim());

    const { error } = await admin.from("chatbot_settings").upsert({
      id: true,
      instructions: instructions.trim(),
      api_key_encrypted: apiKeyEncrypted,
      updated_at: new Date().toISOString()
    }, { onConflict: "id" });
    if (error) throw error;

    return NextResponse.json({
      success: true,
      hasApiKey: Boolean(apiKeyEncrypted || process.env.OPENAI_API_KEY),
      keySource: apiKeyEncrypted ? "admin" : process.env.OPENAI_API_KEY ? "server" : "none"
    });
  } catch (error) {
    console.error("Could not save chatbot settings:", error);
    const message = error instanceof Error ? error.message : "";
    if (message.includes("CHAT_SETTINGS_ENCRYPTION_KEY")) {
      return NextResponse.json({ error: "Set a base64-encoded 32-byte CHAT_SETTINGS_ENCRYPTION_KEY on the server before saving an API key." }, { status: 503 });
    }
    return NextResponse.json({ error: "Could not save chatbot settings." }, { status: 500 });
  }
}
