// Meal prep planner: server-side Gemini calls for household members only.
// Needs the GEMINI_API_KEY secret. SUPABASE_URL and SUPABASE_ANON_KEY are provided by Supabase.
// Deployed as the `mp-ai` Edge Function with JWT verification on.
import { createClient } from "npm:@supabase/supabase-js@2";

const MODEL = "gemini-3.6-flash";
const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

const SYSTEM =
  "You are the assistant inside a household meal prep planning app. Follow the format instructions in the user's message exactly. When asked for JSON, reply with only the JSON value and no other text.";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ code: "invalid_request", message: "POST only" }, 405);

  const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, {
    global: { headers: { Authorization: req.headers.get("Authorization") ?? "" } },
  });
  const { data: { user } } = await sb.auth.getUser();
  if (!user) return json({ code: "session_expired", message: "Sign in again" }, 401);
  const { data: member } = await sb.from("mp_members").select("household_id").eq("user_id", user.id).maybeSingle();
  if (!member) return json({ code: "not_granted", message: "Join a household first" }, 403);

  const key = Deno.env.get("GEMINI_API_KEY");
  if (!key) return json({ code: "sampling_disabled", message: "GEMINI_API_KEY is not set on the server" }, 503);

  let body: { messages?: unknown; json?: boolean };
  try { body = await req.json(); } catch { return json({ code: "invalid_request", message: "Bad JSON" }, 400); }

  // Validate, merge consecutive same-role turns; must start and end with a user turn.
  const raw = Array.isArray(body.messages) ? body.messages : [];
  const turns: { role: "user" | "model"; text: string }[] = [];
  let size = 0;
  for (const m of raw as { role?: string; content?: unknown }[]) {
    if ((m?.role !== "user" && m?.role !== "assistant") || typeof m.content !== "string" || !m.content.trim()) {
      return json({ code: "invalid_request", message: "Each message needs role user/assistant and text content" }, 400);
    }
    size += m.content.length;
    const role = m.role === "assistant" ? "model" : "user";
    const last = turns[turns.length - 1];
    if (last && last.role === role) last.text += "\n\n" + m.content;
    else turns.push({ role, text: m.content });
  }
  while (turns.length && turns[0].role !== "user") turns.shift();
  if (!turns.length || turns[turns.length - 1].role !== "user") {
    return json({ code: "invalid_request", message: "Conversation must start and end with a user message" }, 400);
  }
  if (size > 400_000) return json({ code: "prompt_too_large", message: "Too much text" }, 413);

  const payload = {
    systemInstruction: { parts: [{ text: SYSTEM }] },
    contents: turns.map((t) => ({ role: t.role, parts: [{ text: t.text }] })),
    generationConfig: { maxOutputTokens: 32000, ...(body.json ? { responseMimeType: "application/json" } : {}) },
  };

  let res: Response;
  try {
    res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": key },
      body: JSON.stringify(payload),
    });
  } catch {
    return json({ code: "upstream_error", message: "Couldn't reach Gemini" }, 502);
  }
  const out = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg = String(out?.error?.message ?? res.statusText).slice(0, 300);
    if (res.status === 429) return json({ code: "rate_limited", message: msg }, 429);
    if (res.status === 401 || res.status === 403) return json({ code: "sampling_disabled", message: "Gemini key rejected: " + msg }, 503);
    if (res.status === 400) return json({ code: "invalid_request", message: msg }, 400);
    return json({ code: "upstream_error", message: msg }, 502);
  }
  if (out?.promptFeedback?.blockReason) return json({ code: "refused", message: "Blocked: " + out.promptFeedback.blockReason }, 422);
  const cand = out?.candidates?.[0];
  if (cand?.finishReason === "SAFETY" || cand?.finishReason === "PROHIBITED_CONTENT") return json({ code: "refused", message: "Blocked by safety filters" }, 422);
  const text = (cand?.content?.parts ?? []).filter((p: any) => !p.thought).map((p: any) => p.text ?? "").join("");
  if (!text.trim()) return json({ code: "empty_completion", message: "No answer" }, 502);
  return json({ text, truncated: cand?.finishReason === "MAX_TOKENS" });
});
