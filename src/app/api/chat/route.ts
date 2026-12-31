import OpenAI from "openai";
import { NextResponse } from "next/server";
import { agencyContext } from "@/lib/content";
import { decryptChatApiKey } from "@/lib/chatbot-settings";
import { createAdminClient } from "@/lib/supabase/admin";
import { checkPublicRateLimit } from "@/lib/public-rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type ChatMessage = { role: "user" | "assistant"; content: string };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function termsFor(text: string): string[] {
  const stopWords = new Set(["about", "after", "also", "and", "are", "can", "for", "from", "have", "help", "how", "into", "our", "the", "this", "what", "when", "where", "with", "you", "your", "hai", "hain", "kya", "kaise", "ke", "ki", "ko", "ka", "mein", "mujhe", "aur", "hai", "chahiye"]);
  return [...new Set((text.toLowerCase().match(/[a-z0-9\u0900-\u097f]{2,}/g) || []).filter(term => !stopWords.has(term)))];
}

async function retrievePublishedContent(question: string): Promise<string> {
  const admin = createAdminClient();
  const [portfolio, partners] = await Promise.all([
    admin.from("portfolio_items").select("title,description,category").eq("published", true).order("created_at", { ascending: false }).limit(150),
    admin.from("client_partners").select("company_name,partner_type,work_details").eq("published", true).order("company_name").limit(100)
  ]);
  if (portfolio.error) throw portfolio.error;
  if (partners.error) throw partners.error;

  const terms = termsFor(question);
  const documents = [
    ...(portfolio.data || []).map(item => ({
      title: item.title,
      content: `Portfolio: ${item.title}; category: ${item.category}; details: ${item.description || "No description published."}`
    })),
    ...(partners.data || []).map(partner => ({
      title: partner.company_name,
      content: `Partner: ${partner.company_name}; type: ${partner.partner_type}; work details: ${partner.work_details || "No work details published."}`
    }))
  ];

  return documents.map(document => ({
    ...document,
    score: terms.reduce((score, term) => score + (document.title.toLowerCase().includes(term) ? 3 : 0) + (document.content.toLowerCase().includes(term) ? 1 : 0), 0)
  }))
    .filter(document => document.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 5)
    .map(document => document.content)
    .join("\n");
}

export async function POST(request: Request) {
  try {
    const body: unknown = await request.json();
    if (!isRecord(body) || !Array.isArray(body.messages)) {
      return NextResponse.json({ error: "Please send a valid chat message." }, { status: 400 });
    }

    const rawMessages = body.messages.slice(-10);
    const messages: ChatMessage[] = [];
    for (const message of rawMessages) {
      if (!isRecord(message) || (message.role !== "user" && message.role !== "assistant") || typeof message.content !== "string" || message.content.length > 1200) {
        return NextResponse.json({ error: "Chat messages must have valid roles and be 1,200 characters or fewer." }, { status: 400 });
      }
      messages.push({ role: message.role, content: message.content });
    }
    if (!messages.some(message => message.role === "user" && message.content.trim())) {
      return NextResponse.json({ error: "Please enter a message." }, { status: 400 });
    }
    if (!await checkPublicRateLimit(request, "chat", 12, 900)) {
      return NextResponse.json({ error: "Too many chat messages. Please wait a little before trying again." }, { status: 429, headers: { "Retry-After": "900" } });
    }

    const admin = createAdminClient();
    const { data: settings, error: settingsError } = await admin.from("chatbot_settings").select("instructions,api_key_encrypted").eq("id", true).maybeSingle();
    if (settingsError) throw settingsError;

    const apiKey = settings?.api_key_encrypted ? decryptChatApiKey(settings.api_key_encrypted) : process.env.OPENAI_API_KEY;
    if (!apiKey) return NextResponse.json({ error: "The website chatbot is not configured yet. Please contact the HOPE team." }, { status: 503 });

    const retrievedContent = await retrievePublishedContent(messages.filter(message => message.role === "user").map(message => message.content).join("\n"));
    const instructions = settings?.instructions?.trim();
    const systemPrompt = [
      agencyContext,
      instructions ? `Additional instructions from the HOPE administrator:\n${instructions}` : "",
      retrievedContent ? `Relevant published website information retrieved for this conversation:\n${retrievedContent}\nUse these records as the source of truth. If nothing relevant was retrieved, do not invent client names, work, or results.` : "No matching published client or portfolio records were found. Do not invent client names, work, or results."
    ].filter(Boolean).join("\n\n");

    const client = new OpenAI({ apiKey });
    const response = await client.chat.completions.create({
      model: process.env.OPENAI_MODEL || "gpt-4.1-mini",
      messages: [{ role: "system", content: systemPrompt }, ...messages],
      temperature: 0.4,
      max_tokens: 350
    });
    const reply = response.choices[0]?.message?.content?.trim();
    if (!reply) throw new Error("OpenAI returned an empty chat response.");
    return NextResponse.json({ reply });
  } catch (error) {
    console.error("Website chat request failed:", error);
    return NextResponse.json({ error: "Sorry, the chatbot could not respond right now. Please try again or use the enquiry form." }, { status: 500 });
  }
}
