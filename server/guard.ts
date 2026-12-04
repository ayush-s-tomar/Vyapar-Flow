import "dotenv/config";
import { SIEClient } from "@superlinked/sie-sdk";

let sie: SIEClient | null = null;
function getSie() {
  if (sie) return sie;
  const baseUrl = process.env.SIE_BASE_URL;
  const apiKey = process.env.SIE_API_KEY;
  if (!baseUrl || !apiKey) throw new Error("SIE is not configured. Copy .env.example to .env and set SIE_API_KEY.");
  sie = new SIEClient(baseUrl, { apiKey });
  return sie;
}

export type GuardResult = { status: "passed" | "needs_review" | "blocked"; safety: string; failed: string[]; checks: string[] };

export async function guardReply(customerText: string, reply: string, ctx: { decision: string; total: number; lang: string }): Promise<GuardResult> {
  const devanagari = /[\u0900-\u097F]/.test(reply);
  const wantsDevanagari = ctx.lang === "hi" || ctx.lang === "mr";
  const checks = [
    { label: "script_matches_language", pass: wantsDevanagari ? devanagari : !devanagari },
    { label: "total_in_message", pass: ctx.decision === "clarify" || ctx.decision === "hold" || reply.includes(String(ctx.total)) },
    { label: "no_premature_confirmation", pass: !(ctx.decision === "hold" || ctx.decision === "clarify") || !/confirmed|order accepted|dispatch/i.test(reply) },
    { label: "not_empty", pass: reply.trim().length > 0 },
  ];
  let safety = "Unavailable";
  try {
    const r: any = await getSie().chatCompletions({
      model: "Qwen/Qwen3Guard-Gen-4B",
      messages: [{ role: "user", content: customerText }, { role: "assistant", content: reply }],
      max_completion_tokens: 64,
      temperature: 0,
    });
    const t: string = r.choices?.[0]?.message?.content ?? "";
    safety = t.match(/Safety:\s*(\w+)/i)?.[1] ?? "Unknown";
  } catch { /* fail closed below */ }
  const failed = checks.filter(c => !c.pass).map(c => c.label);
  const status = failed.length || /^unsafe$/i.test(safety) ? "blocked" : /^safe$/i.test(safety) ? "passed" : "needs_review";
  return { status, safety, failed, checks: checks.map(c => `${c.pass ? "pass" : "fail"}:${c.label}`) };
}
