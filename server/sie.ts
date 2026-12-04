export type SieCapability = "transcribe" | "document_to_markdown" | "extract" | "embed_rerank" | "translate" | "decide" | "guard";

export type SieTrace = {
  capability: SieCapability;
  provider: "SIE" | "synthetic-demo";
  model: string;
  confidence?: number;
  note: string;
};

type LiveCall = { value: unknown; model: string; note: string; confidence?: number };

const MODEL = {
  extract: "fastino/gliner2-large-v1",
  embed_rerank: "Qwen/Qwen3-Reranker-0.6B",
  guard: "Qwen/Qwen3Guard-Gen-4B",
  decide: "Qwen/Qwen3.5-4B",
  translate: "google/madlad400-3b-mt",
} as const;

function asText(input: unknown) {
  if (typeof input === "string") return input;
  if (input && typeof input === "object" && "text" in input && typeof input.text === "string") return input.text;
  return JSON.stringify(input);
}

function retryAfterMs(response: Response) {
  const value = response.headers.get("retry-after");
  const seconds = value ? Number(value) : NaN;
  return Number.isFinite(seconds) ? Math.min(seconds * 1000, 3_000) : 350;
}

async function postJson(baseUrl: string, apiKey: string, path: string, body: unknown) {
  let lastStatus = 0;
  for (let attempt = 0; attempt < 2; attempt += 1) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 18_000);
    try {
      const response = await fetch(`${baseUrl.replace(/\/$/, "")}${path}`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json", Authorization: `Bearer ${apiKey}` },
        body: JSON.stringify(body),
        signal: controller.signal,
      });
      lastStatus = response.status;
      if ((response.status === 429 || response.status === 503) && attempt === 0) {
        await new Promise(resolve => setTimeout(resolve, retryAfterMs(response)));
        continue;
      }
      if (!response.ok) throw new Error(`SIE returned ${response.status}`);
      return await response.json() as Record<string, unknown>;
    } finally {
      clearTimeout(timeout);
    }
  }
  throw new Error(`SIE returned ${lastStatus || "no response"}`);
}

async function liveCall(capability: SieCapability, input: unknown, baseUrl: string, apiKey: string): Promise<LiveCall> {
  const text = asText(input);
  if (capability === "extract") {
    const response = await postJson(baseUrl, apiKey, `/v1/extract/${MODEL.extract}`, {
      items: [{ id: "transaction-input", text }],
      params: { labels: ["customer", "product", "quantity", "weight", "date", "amount", "reference"] },
    });
    const entities = Array.isArray((response.items as Array<Record<string, unknown>> | undefined)?.[0]?.entities)
      ? (response.items as Array<Record<string, unknown>>)[0].entities as Array<Record<string, unknown>>
      : [];
    const confidence = entities.length ? entities.reduce((sum, entity) => sum + Number(entity.score || 0), 0) / entities.length : undefined;
    return { value: response, model: MODEL.extract, confidence, note: `Live GLiNER extraction: ${entities.length} entities` };
  }
  if (capability === "embed_rerank") {
    const source = input && typeof input === "object" ? input as { query?: string; items?: Array<{ id: string; text: string }> } : {};
    const items = source.items?.length ? source.items : [{ id: "transaction", text }];
    const response = await postJson(baseUrl, apiKey, `/v1/score/${MODEL.embed_rerank}`, {
      query: { text: source.query || text }, items,
    });
    const scores = Array.isArray(response.scores) ? response.scores as Array<Record<string, unknown>> : [];
    const topScore = scores.length ? Math.max(...scores.map(item => Number(item.score || 0))) : undefined;
    return { value: response, model: MODEL.embed_rerank, confidence: topScore, note: `Live rerank: ${scores.length} catalogue candidates scored` };
  }
  if (capability === "guard" || capability === "decide" || capability === "translate") {
    const model = MODEL[capability];
    const response = await postJson(baseUrl, apiKey, "/v1/chat/completions", {
      model,
      messages: [{ role: "user", content: text }],
      max_tokens: 160,
      temperature: 0,
    });
    return { value: response, model, note: `Live SIE chat response from ${model}` };
  }
  throw new Error(`No live route configured for ${capability}; media adapter remains fallback-only`);
}

export async function runSieCapability<T>(capability: SieCapability, input: unknown, fallback: () => T): Promise<{ value: T; trace: SieTrace }> {
  const baseUrl = process.env.SIE_BASE_URL;
  const apiKey = process.env.SIE_API_KEY;
  if (!baseUrl || !apiKey) {
    return { value: fallback(), trace: { capability, provider: "synthetic-demo", model: "deterministic-fixture", note: "SIE credentials unavailable; safe demo fallback used." } };
  }
  try {
    const result = await liveCall(capability, input, baseUrl, apiKey);
    return { value: result.value as T, trace: { capability, provider: "SIE", model: result.model, confidence: result.confidence, note: result.note } };
  } catch (error) {
    console.warn(`[SIE] ${capability} failed; using safe fallback`, error instanceof Error ? error.message : error);
    return { value: fallback(), trace: { capability, provider: "synthetic-demo", model: "deterministic-fixture", note: "Live SIE call failed or is media-incompatible; safe fallback used." } };
  }
}
