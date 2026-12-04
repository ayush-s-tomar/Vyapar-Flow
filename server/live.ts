import { normalizeSpoken } from "./normalize";
﻿import "dotenv/config";
import { randomUUID } from "node:crypto";
import { SIEClient } from "@superlinked/sie-sdk";
import { processMessage } from "./agent";
import { guardReply, type GuardResult } from "./guard";

const sie = new SIEClient();
const FLOOR = 0.75;

type LiveInput = { source: "text" | "voice" | "photo"; customer: string; text?: string; fileBase64?: string; format?: string };
type LiveRecord = { id: string; at: string; status: string; source: string; extractedText: string; guard: GuardResult; [k: string]: unknown };

const store = new Map<string, LiveRecord>();
const audit: { at: string; actor: string; action: string; id: string; detail: string }[] = [];
const log = (actor: string, action: string, id: string, detail: string) => audit.unshift({ at: new Date().toISOString(), actor, action, id, detail });

export async function runLive(input: LiveInput) {
  let text = input.text ?? "";
  let minScore = 0;
  if (input.source === "voice" || input.source === "photo") {
    if (!input.fileBase64) throw new Error("fileBase64 is required for voice and photo input");
    const data = Buffer.from(input.fileBase64, "base64");
    minScore = FLOOR;
    if (input.source === "voice") {
      const r: any = await sie.extract("openai/whisper-large-v3-turbo", { audio: { data, format: (input.format || "ogg").toLowerCase() } });
      text = normalizeSpoken(String(r.data?.text ?? "").trim());
    } else {
      const r: any = await sie.extract("lightonai/LightOnOCR-2-1B", { images: [data] }, { labels: [] });
      text = String(r.entities?.[0]?.text ?? "").replace(/[|*#>`]/g, " ").trim();
    }
  }
  if (!text) throw new Error("Nothing could be read from the input");
  const result = await processMessage(text, input.customer, minScore);
  const guard = await guardReply(text, result.reply, { decision: result.decision, total: result.total, lang: result.language });
  const status = result.decision === "clarify" ? "needs_clarification" : result.decision === "hold" ? "held" : guard.status !== "passed" ? "blocked" : "awaiting_approval";
  const id = randomUUID().slice(0, 8);
  const record: LiveRecord = { id, at: new Date().toISOString(), status, source: input.source, extractedText: text, guard, ...result };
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
  log(actor, "approved", id, "total " + String(rec.total));
  return rec;
}

export function listAudit() { return audit.slice(0, 50); }
