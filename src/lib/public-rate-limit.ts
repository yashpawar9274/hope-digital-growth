import { createHmac } from "node:crypto";
import { createAdminClient } from "@/lib/supabase/admin";

export async function checkPublicRateLimit(
  request: Request,
  endpoint: "chat" | "enquiry",
  limit: number,
  windowSeconds: number
): Promise<boolean> {
  const ip = request.headers.get("x-real-ip")?.trim()
    || (process.env.NODE_ENV === "development"
      ? request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local-dev"
      : "");
  if (!ip) throw new Error("Trusted client IP is unavailable for public API rate limiting.");

  const hmacKey = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!hmacKey) throw new Error("Supabase service key is unavailable for public API rate limiting.");

  const keyHash = createHmac("sha256", hmacKey).update(`${endpoint}:${ip}`).digest("hex");
  const { data, error } = await createAdminClient().rpc("consume_public_api_limit", {
    p_key_hash: keyHash,
    p_limit: limit,
    p_window_seconds: windowSeconds
  });
  if (error) throw error;
  if (typeof data !== "boolean") throw new Error("Public API rate limiter returned an invalid response.");
  return data;
}
