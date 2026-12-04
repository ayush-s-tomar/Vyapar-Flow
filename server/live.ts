import fs from "node:fs";
import { normalizeSpoken } from "./normalize";
﻿import "dotenv/config";
import { randomUUID } from "node:crypto";
import { SIEClient } from "@superlinked/sie-sdk";
import { processMessage, CATALOGUE, CUSTOMERS } from "./agent";
import { guardReply, type GuardResult } from "./guard";

let sie: SIEClient | null = null;
function getSie() {
  if (sie) return sie;
  const baseUrl = process.env.SIE_BASE_URL;
  const apiKey = process.env.SIE_API_KEY;
  if (!baseUrl || !apiKey) throw new Error("SIE is not configured. Copy .env.example to .env and set SIE_API_KEY.");
  sie = new SIEClient(baseUrl, { apiKey });
  return sie;
}
const FLOOR = 0.75;

type LiveInput = { source: "text" | "voice" | "photo"; customer: string; text?: string; fileBase64?: string; format?: string };
type LiveRecord = { id: string; at: string; status: string; source: string; extractedText: string; guard: GuardResult; [k: string]: unknown };

const store = new Map<string, LiveRecord>();
const audit: { at: string; actor: string; action: string; id: string; detail: string }[] = [];
const DB_FILE = "data/store.json";
try { const d = JSON.parse(fs.readFileSync(DB_FILE, "utf8")); for (const r of d.records ?? []) store.set(r.id, r); audit.push(...(d.audit ?? [])); } catch { /* first run */ }
function save() { try { fs.mkdirSync("data", { recursive: true }); fs.writeFileSync(DB_FILE, JSON.stringify({ records: [...store.values()], audit }), "utf8"); } catch { /* ignore */ } }
const log = (actor: string, action: string, id: string, detail: string) => { audit.unshift({ at: new Date().toISOString(), actor, action, id, detail }); save(); };

function buildOrder(id: string, at: string, status: string, source: string, text: string, guard: GuardResult, result: any) {
  const customer = CUSTOMERS.find((c) => c.code === result.customer);
  const lines = (result.items ?? []).map((it: any) => {
    const p = CATALOGUE.find((x) => x.sku === it.sku);
    const qty = it.qty ?? 0;
    const matched = it.status === "matched" && result.decision !== "clarify";
    const fill = matched && p ? Math.min(qty, p.stock) : 0;
    const price = p ? p.price : 0;
    return {
      raw_text: it.raw,
      sku: matched ? it.sku : null,
      name: matched && p ? p.name : null,
      match_status: it.status,
      match_score: it.score,
      match_margin: it.margin,
      requested_qty: qty,
      proposed_fill_qty: fill,
      unit_price_inr: price,
      line_total_inr: fill * price,
    };
  });
  return {
    order_id: "VF-" + id,
    created_at: at,
    source_format: source,
    language: result.language,
    customer: customer ? { code: customer.code, name: customer.name, credit_limit_inr: customer.creditLimit, outstanding_inr: customer.outstanding, on_time_rate: customer.onTimeRate } : null,
    lines,
    total_inr: result.total,
    decision: result.decision,
    status,
    requires_human_approval: result.needsHumanApproval,
    review_flags: result.flags ?? [],
    reasons: result.reasons,
    extracted_text: text,
    reply_to_customer: result.reply,
    guard: { status: guard.status, safety: guard.safety, checks: guard.checks },
    approved_by: null as string | null,
    approved_at: null as string | null,
  };
}

export async function runLive(input: LiveInput) {
  let text = input.text ?? "";
  let minScore = 0;
  if (input.source === "voice" || input.source === "photo") {
    if (!input.fileBase64) throw new Error("fileBase64 is required for voice and photo input");
    const data = Buffer.from(input.fileBase64, "base64");
    minScore = FLOOR;
    if (input.source === "voice") {
      const r: any = await getSie().extract("openai/whisper-large-v3-turbo", { audio: { data, format: (input.format || "ogg").toLowerCase() } });
      text = normalizeSpoken(String(r.data?.text ?? "").trim());
    } else {
      const r: any = await getSie().extract("lightonai/LightOnOCR-2-1B", { images: [data] }, { labels: [] });
      text = String(r.entities?.[0]?.text ?? "").replace(/[|*#>`]/g, " ").trim();
    }
  }
  if (!text) throw new Error("Nothing could be read from the input");
  const result = await processMessage(text, input.customer, minScore);
  const guard = await guardReply(text, result.reply, { decision: result.decision, total: result.total, lang: result.language });
  const status = result.decision === "clarify" ? "needs_clarification" : result.decision === "hold" ? "held" : guard.status !== "passed" ? "blocked" : "awaiting_approval";
  const id = randomUUID().slice(0, 8);
  const at = new Date().toISOString();
  const record: LiveRecord = { id, at, status, source: input.source, extractedText: text, guard, ...result, order: buildOrder(id, at, status, input.source, text, guard, result) };
  store.set(id, record);
  log("agent", "processed", id, input.source + " -> " + result.decision + " / guard " + guard.status);
  return record;
}

export function approveLive(id: string, actor = "operator") {
  const rec = store.get(id);
  if (!rec) throw new Error("Unknown record");
  if (rec.status !== "awaiting_approval") {
    log(actor, "approval_refused", id, "status was " + rec.status);
    throw new Error("Cannot approve: this order is " + rec.status);
  }
  rec.status = "approved";
  const o: any = (rec as any).order;
  if (o) { o.status = "approved"; o.approved_by = actor; o.approved_at = new Date().toISOString(); }
  log(actor, "approved", id, "total " + String(rec.total));
  return rec;
}

export function listAudit() { return audit.slice(0, 50); }
