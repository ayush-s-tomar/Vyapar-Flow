import { demoCases, type TransactionCase } from "../shared/transactions";
import { runSieCapability, type SieTrace } from "./sie";

export type ApprovalRecord = {
  caseId: string;
  status: "approved";
  actor: string;
  approvedAt: string;
};

const approvals = new Map<string, ApprovalRecord>();

export async function getDemoCases() {
  return demoCases;
}

export function evaluateOutboundGuard(transaction: TransactionCase) {
  const message = transaction.reply;
  const checks = [
    { label: "language_present", pass: message.trim().length > 0 },
    { label: "total_consistent", pass: transaction.decision === "clarify" || message.includes("₹") },
    { label: "no_unsupported_confirmation", pass: transaction.decision !== "hold" || !/(confirmed|confirm|पक्की|राखून ठेवली)/i.test(message) },
    { label: "uncertainty_disclosed", pass: transaction.decision !== "clarify" || /(unclear|confirm|कन्फर्म|साफ़|मात्रा)/i.test(message) },
    { label: "shortfall_disclosed", pass: transaction.decision !== "partial" || /(remaining|pending|short|बाकी)/i.test(message) },
  ];
  const blocked = checks.some(check => !check.pass);
  return {
    status: blocked ? (transaction.decision === "hold" ? "needs_review" : "blocked") : "passed",
    checks: checks.map(check => `${check.pass ? "pass" : "fail"}:${check.label}`),
    detail: blocked ? "Message cannot be sent until the failed guard checks are resolved." : "Message passed deterministic demo guard checks.",
  } as const;
}

export function getApproval(caseId: string) {
  return approvals.get(caseId);
}

export function approveTransaction(caseId: string, actor = "operator") {
  const transaction = demoCases.find(item => item.id === caseId);
  if (!transaction) throw new Error("Transaction case not found");
  if (transaction.decision === "hold" || transaction.decision === "clarify") {
    throw new Error("This transaction cannot be approved before its blocking condition is resolved");
  }
  const guard = evaluateOutboundGuard(transaction);
  if (guard.status !== "passed") throw new Error("Outbound guard must pass before approval");
  const existing = approvals.get(caseId);
  if (existing) return existing;
  const record: ApprovalRecord = { caseId, status: "approved", actor, approvedAt: new Date().toISOString() };
  approvals.set(caseId, record);
  return record;
}

export function resolveCatalogueReference(rawReference: string) {
  const normalized = rawReference.trim().toLowerCase();
  const item = demoCases.flatMap(transaction => transaction.items).find(line => line.rawReference.trim().toLowerCase() === normalized);
  if (!item || !item.sku || item.match.confidence < 0.8) {
    return { sku: null, status: "no_match" as const, confidence: 0, reason: "No catalogue entry cleared the confidence threshold." };
  }
  return { sku: item.sku, status: "matched" as const, confidence: item.match.confidence, reason: item.match.evidence };
}

export async function processDemoCase(caseId: string): Promise<{ transaction: TransactionCase; traces: SieTrace[]; guard: ReturnType<typeof evaluateOutboundGuard>; approval: ApprovalRecord | null }> {
  const transaction = demoCases.find(item => item.id === caseId);
  if (!transaction) throw new Error("Transaction case not found");

  const traces: SieTrace[] = [];
  const capabilities = transaction.inputFormat === "voice"
    ? ["transcribe", "extract", "embed_rerank", "decide", "translate", "guard"] as const
    : transaction.inputFormat === "photo" || transaction.inputFormat === "pdf"
      ? ["document_to_markdown", "extract", "embed_rerank", "decide", "translate", "guard"] as const
      : ["extract", "embed_rerank", "decide", "translate", "guard"] as const;

  const catalogueItems = transaction.items.map(item => ({ id: item.sku || item.rawReference, text: `${item.rawReference} ${item.name}` }));
  for (const capability of capabilities) {
    const input = capability === "embed_rerank"
      ? { query: transaction.sourcePreview, items: catalogueItems }
      : { caseId, source: transaction.sourceName, text: transaction.sourcePreview, message: transaction.reply, language: transaction.languageCode };
    const result = await runSieCapability(capability, input, () => ({ ok: true }));
    traces.push(result.trace);
  }

  const transactionWithEvidence: TransactionCase = {
    ...transaction,
    json: {
      ...transaction.json,
      sie_live: traces.filter(trace => trace.provider === "SIE").map(trace => ({ capability: trace.capability, model: trace.model, confidence: trace.confidence, note: trace.note })),
    },
  };
  return { transaction: transactionWithEvidence, traces, guard: evaluateOutboundGuard(transactionWithEvidence), approval: getApproval(caseId) ?? null };
}
