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
const EMBED = "BAAI/bge-m3";
const EXTRACT = "urchade/gliner_multi-v2.1";

// Tune these after the first run (scores are printed)
const MIN_MATCH = 0.60;     // below this: no match at all
export const CONFIDENT = 0.76;      // below this: uncertain -> ask
const MIN_MARGIN = 0.04;    // top-2 closer than this: ambiguous -> ask

export type Product = { sku: string; name: string; price: number; stock: number; aliases: string[] };
export type Customer = { code: string; name: string; creditLimit: number; outstanding: number; onTimeRate: number };

export const CATALOGUE: Product[] = [
  { sku: "MAG-12", name: "Maggi 12-pack case", price: 720, stock: 40, aliases: ["maggi 12 wala box", "maggi noodles case", "maggi barah wala box", "मॅगी बारा वाला बॉक्स", "मैगी 12 पैक डिब्बा"] },
  { sku: "AAT-05", name: "Aashirvaad Atta 5 kg", price: 245, stock: 25, aliases: ["atta 5kg", "aata 5 kilo", "gehu ka atta 5 kg", "आटा पाच किलो", "आटा 5 किलो"] },
  { sku: "AAT-10", name: "Aashirvaad Atta 10 kg", price: 480, stock: 12, aliases: ["atta 10kg", "aata 10 kilo", "gehu ka atta 10 kg", "आटा दहा किलो", "आटा 10 किलो"] },
  { sku: "OIL-1L", name: "Fortune Sunflower Oil 1 L", price: 142, stock: 60, aliases: ["tel 1 litre", "sunflower oil 1l", "fortune tel", "तेल 1 लिटर", "तेल एक लिटर"] },
  { sku: "SUG-1", name: "Sugar 1 kg", price: 45, stock: 60, aliases: ["sugar 1kg", "cheeni 1 kilo", "shakkar 1 kg", "साखर 1 किलो", "चीनी 1 किलो"] },
  { sku: "SOAP-4", name: "Lux Soap 4-pack", price: 168, stock: 30, aliases: ["lux sabun 4 pack", "lux soap", "sabun 4 ka pack", "साबण 4 पॅक", "साबुन 4 पैक"] },
];

export const CUSTOMERS: Customer[] = [
  { code: "CUS-042", name: "Kesar Stores", creditLimit: 50000, outstanding: 18400, onTimeRate: 0.94 },
  { code: "CUS-077", name: "Ganesh Wholesale", creditLimit: 50000, outstanding: 48000, onTimeRate: 0.61 },
];

// ---------- SIE helpers ----------
function cosine(a: ArrayLike<number>, b: ArrayLike<number>) {
  let dot = 0, na = 0, nb = 0;
  for (let i = 0; i < a.length; i++) { dot += a[i] * b[i]; na += a[i] * a[i]; nb += b[i] * b[i]; }
  return dot / (Math.sqrt(na) * Math.sqrt(nb) || 1);
}

let catalogueIndex: { sku: string; vec: ArrayLike<number> }[] | null = null;
async function getIndex() {
  if (catalogueIndex) return catalogueIndex;
  const docs = CATALOGUE.flatMap(p => [p.name, ...p.aliases].map(text => ({ sku: p.sku, text })));
  const out: any[] = await getSie().encode(EMBED, docs.map(d => ({ text: d.text }))) as any;
  catalogueIndex = docs.map((d, i) => ({ sku: d.sku, vec: out[i].dense }));
  return catalogueIndex;
}

const VARIANT: Record<string, { family: string; size: string }> = {
  "MAG-12": { family: "maggi", size: "12" },
  "AAT-05": { family: "atta", size: "5kg" },
  "AAT-10": { family: "atta", size: "10kg" },
  "OIL-1L": { family: "oil", size: "1l" },
  "SUG-1": { family: "sugar", size: "1kg" },
  "SOAP-4": { family: "soap", size: "4" },
};

const WORDNUM: Record<string, number> = {
  "\u092A\u093E\u091A": 5, "\u092A\u093E\u0902\u091A": 5, "\u092A\u093E\u0901\u091A": 5,
  "\u0926\u0939\u093E": 10, "\u0926\u0938": 10, "\u090F\u0915": 1,
  paanch: 5, panch: 5, paach: 5, das: 10, ek: 1,
};

const SIZE_RE = new RegExp(
  "(\\d+(?:\\.\\d+)?|" + Object.keys(WORDNUM).join("|") + ")\\s*(kgs?|kilos?|litre|liter|ltr|l|\\u0915\\u093F\\u0932\\u094B|\\u0932\\u093F\\u091F\\u0930)(?![a-z])",
  "i"
);

function sizeToken(seg: string): string | null {
  const m = seg.toLowerCase().match(SIZE_RE);
  if (!m) return null;
  const n = /^\d/.test(m[1]) ? Number(m[1]) : WORDNUM[m[1]];
  if (!n) return null;
  const unit = /^(l|litre|liter|ltr|\u0932\u093F\u091F\u0930)$/.test(m[2]) ? "l" : "kg";
  return `${n}${unit}`;
}

export async function matchSegment(segment: string) {
  const index = await getIndex();
  const size = sizeToken(segment);
  const q: any = await getSie().encode(EMBED, { text: segment });
  const best = new Map<string, number>();
  for (const d of index) best.set(d.sku, Math.max(best.get(d.sku) ?? -1, cosine(q.dense, d.vec)));
  const ranked = [...best.entries()].sort((a, b) => b[1] - a[1]);
  const family = VARIANT[ranked[0][0]]?.family;
  const sameFamily = ranked.filter(([s]) => VARIANT[s]?.family === family);
  let chosen = ranked[0];
  let sizeAmbiguous = false;
  if (sameFamily.length > 1) {
    const exact = size ? sameFamily.find(([s]) => VARIANT[s].size === size) : undefined;
    if (exact) chosen = exact; else sizeAmbiguous = true;
  }
  const other = ranked.find(([s]) => VARIANT[s]?.family !== family);
  const margin = chosen[1] - (other?.[1] ?? 0);
  const status = chosen[1] < MIN_MATCH ? "no_match" : (sizeAmbiguous || chosen[1] < CONFIDENT || margin < MIN_MARGIN) ? "uncertain" : "matched";
  const note = status === "no_match" ? "no catalogue item matches this line" : sizeAmbiguous ? `pack size ${size ?? "missing"} is not clear for ${family}` : chosen[1] < CONFIDENT ? "match score is below the confidence floor, so it needs confirming" : "";
  return { status, sku: chosen[0], score: chosen[1], margin, runnerUp: other?.[0] ?? null, note, sizeAmbiguous } as const;
}

const NUM_WORDS: Record<string, number> = { teen: 3, char: 4, paanch: 5, panch: 5, das: 10, तीन: 3, चार: 4, पाच: 5, पाँच: 5, पांच: 5, दहा: 10, दोन: 2 };

function parseQty(seg: string): number | null {
  const cleaned = seg.replace(new RegExp(SIZE_RE.source, "gi"), " ").replace(/\d+\s*(wala|walla|vala|pack|packs)\b/gi, " ");
  const m = cleaned.match(/\d+/);
  if (m) return Number(m[0]);
  for (const w of cleaned.toLowerCase().split(/\s+/)) if (NUM_WORDS[w]) return NUM_WORDS[w];
  return null;
}

async function sieQty(seg: string): Promise<number | null> {
  try {
    const r: any = await getSie().extract(EXTRACT, { text: seg }, { labels: ["quantity"] });
    for (const e of r.entities ?? []) { const q = parseQty(e.text); if (q) return q; }
  } catch { /* fall through to rule-based parse */ }
  return parseQty(seg);
}

// ---------- language + replies ----------
export type Lang = "en" | "hinglish" | "hi" | "mr";
export function detectLang(text: string): Lang {
  if (/[\u0900-\u097F]/.test(text)) return /(आणि|पाठवा|द्या|आहे|किलो ना)/.test(text) ? "mr" : "hi";
  if (/\b(bhai|bhej|bhejo|aur|chahiye|karo|wala|bhejna)\b/i.test(text)) return "hinglish";
  return "en";
}

type Ctx = { name: string; lines: string; total: number; short: string; ref: string };
const T: Record<Lang, Record<"approved" | "partial" | "clarify" | "hold", (c: Ctx) => string>> = {
  en: {
    approved: c => `Hello ${c.name}! We received: ${c.lines}. Total Rs ${c.total}. Stock is available. The order will be confirmed after our team approves it.`,
    partial: c => `Hello ${c.name}! We received: ${c.lines}. Total Rs ${c.total}. Short on stock: ${c.short}. The rest will go out after team approval.`,
    clarify: c => `Hello ${c.name}! We could not tell which item you meant by "${c.ref}". Please share the exact name or size.`,
    hold: c => `Hello ${c.name}! Your order is on hold because it would cross your credit limit. Please clear the pending dues; our team will contact you.`,
  },
  hinglish: {
    approved: c => `Namaste ${c.name}! Aapka order mila: ${c.lines}. Total Rs ${c.total}. Stock available hai. Hamari team ki approval ke baad order confirm hoga.`,
    partial: c => `Namaste ${c.name}! Aapka order mila: ${c.lines}. Total Rs ${c.total}. In items ka stock kam hai: ${c.short}. Baaki order approval ke baad bhejenge.`,
    clarify: c => `Namaste ${c.name}! "${c.ref}" se samajh nahi aaya kaunsa item chahiye. Kripya exact naam ya size batayein.`,
    hold: c => `Namaste ${c.name}! Credit limit cross ho rahi hai, isliye order abhi hold par hai. Kripya pending payment clear karein; hamari team sampark karegi.`,
  },
  hi: {
    approved: c => `नमस्ते ${c.name}! आपका ऑर्डर मिल गया: ${c.lines}. कुल ₹${c.total}. स्टॉक उपलब्ध है। हमारी टीम की मंज़ूरी के बाद ऑर्डर पक्का होगा।`,
    partial: c => `नमस्ते ${c.name}! आपका ऑर्डर मिल गया: ${c.lines}. कुल ₹${c.total}. इन आइटम का स्टॉक कम है: ${c.short}। बाकी ऑर्डर मंज़ूरी के बाद भेजा जाएगा।`,
    clarify: c => `नमस्ते ${c.name}! "${c.ref}" से समझ नहीं आया कि कौन सा आइटम चाहिए। कृपया सही नाम या साइज़ बताइए।`,
    hold: c => `नमस्ते ${c.name}! क्रेडिट सीमा पार हो रही है, इसलिए ऑर्डर अभी रोका गया है। कृपया बकाया भुगतान करें; हमारी टीम संपर्क करेगी।`,
  },
  mr: {
    approved: c => `नमस्कार ${c.name}! तुमची ऑर्डर मिळाली आहे: ${c.lines}. एकूण ₹${c.total}. स्टॉक उपलब्ध आहे. आमच्या टीमच्या मंजुरीनंतर ऑर्डर निश्चित होईल.`,
    partial: c => `नमस्कार ${c.name}! तुमची ऑर्डर मिळाली आहे: ${c.lines}. एकूण ₹${c.total}. या वस्तूंचा स्टॉक कमी आहे: ${c.short}. उर्वरित ऑर्डर मंजुरीनंतर पाठवली जाईल.`,
    clarify: c => `नमस्कार ${c.name}! "${c.ref}" यातून नेमकी कोणती वस्तू हवी ते समजले नाही. कृपया नाव किंवा साइज सांगा.`,
    hold: c => `नमस्कार ${c.name}! क्रेडिट मर्यादा ओलांडत असल्याने तुमची ऑर्डर सध्या थांबवली आहे. कृपया थकबाकी भरा; आमची टीम संपर्क करेल.`,
  },
};

// ---------- the agent ----------
export async function processMessage(text: string, customerCode: string, minScore = 0) {
  const customer = CUSTOMERS.find(c => c.code === customerCode);
  if (!customer) throw new Error(`Unknown customer ${customerCode}`);
  const lang = detectLang(text);

  const segments = text.split(/\n|,|;|\+|\baur\b|\band\b|और|आणि/i).map(s => s.trim()).filter(Boolean);
  const lines = [];
  for (const seg of segments) {
    const m = await matchSegment(seg);
    const qty = await sieQty(seg);
    const product = CATALOGUE.find(p => p.sku === m.sku)!;
    lines.push({ raw: seg, qty, match: m, product });
  }

  const unclear = lines.find(l => l.match.status !== "matched" || !l.qty || l.match.score < minScore);
  const reasons: string[] = [];
  const flags: string[] = [];
  let decision: "approved" | "partial" | "clarify" | "hold";
  let total = 0, short = "", lineText = "";
  const fills = lines.map(l => {
    const qty = l.qty ?? 0;
    const fill = Math.min(qty, l.product.stock);
    return { l, qty, fill };
  });

  if (unclear) {
    decision = "clarify";
    reasons.push(`"${unclear.raw}" -> ${unclear.match.status} (best ${unclear.match.sku} ${unclear.match.score.toFixed(2)}, runner-up ${unclear.match.runnerUp}, margin ${unclear.match.margin.toFixed(2)}) ${unclear.match.note}; asking instead of guessing.`);
  } else {
    total = fills.reduce((s, f) => s + f.fill * f.l.product.price, 0);
    lineText = fills.map(f => `${f.l.product.name} x ${f.fill}`).join(", ");
    short = fills.filter(f => f.fill < f.qty).map(f => `${f.l.product.name} (asked ${f.qty}, have ${f.l.product.stock})`).join(", ");
    if (customer.outstanding + total > customer.creditLimit) {
      decision = "hold";
      reasons.push(`Credit rule: outstanding ${customer.outstanding} + order ${total} exceeds limit ${customer.creditLimit}; on-time rate ${Math.round(customer.onTimeRate * 100)}%.`);
    } else if (short) {
      decision = "partial";
      reasons.push(`Stock rule: partial fill. ${short}.`);
    } else {
      decision = "approved";
      reasons.push(`Stock complete; credit ok (${customer.outstanding + total} of ${customer.creditLimit}); needs human approval before commit.`);
    }
  }

  if ((decision === "approved" || decision === "partial") && customer.onTimeRate < 0.7 && total > 1000) {
    flags.push("low_on_time_history");
    reasons.push("History rule: on-time payment rate " + Math.round(customer.onTimeRate * 100) + "% is below 70% and the order is over Rs 1000, so it is flagged for senior review.");
  }
  const reply = T[lang][decision]({ name: customer.name, lines: lineText, total, short, ref: unclear?.raw ?? "" });
  return {
    customer: customer.code, language: lang, decision, total, reasons, reply,
    needsHumanApproval: decision === "approved" || decision === "partial",
    flags,
    items: lines.map(l => ({ raw: l.raw, qty: l.qty, sku: l.match.sku, status: l.match.status, score: +l.match.score.toFixed(3), margin: +l.match.margin.toFixed(3) })),
  };
}
