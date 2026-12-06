import * as fs from "node:fs";
import * as path from "node:path";
import { CATALOGUE, CONFIDENT, matchSegment } from "../server/agent";

// Label = a SKU, "NONE" (not in the catalogue) or "AMBIG" (atta with no pack size)
const DATA: [string, string][] = [
  // MAG-12
  ["4 maggi 12 wala box", "MAG-12"],
  ["maggi box 6", "MAG-12"],
  ["2 case maggi noodles", "MAG-12"],
  ["maggi barah wala box 3", "MAG-12"],
  ["20 megis 12 walla box", "MAG-12"],
  ["5 Maggi 12 pack case", "MAG-12"],
  ["maggi 12 wale dabba 2", "MAG-12"],
  ["\u092E\u0945\u0917\u0940 \u092C\u093E\u0930\u093E \u0935\u093E\u0932\u093E \u092C\u0949\u0915\u094D\u0938 3", "MAG-12"],
  // AAT-05
  ["10 atta 5kg", "AAT-05"],
  ["aata 5 kilo 4", "AAT-05"],
  ["2 gehu ka atta 5 kg", "AAT-05"],
  ["atta 5 kg 8 bag", "AAT-05"],
  ["\u0906\u091F\u093E \u092A\u093E\u091A \u0915\u093F\u0932\u094B 2", "AAT-05"],
  ["5kg atta 3", "AAT-05"],
  // AAT-10
  ["3 atta 10kg", "AAT-10"],
  ["aata 10 kilo 2", "AAT-10"],
  ["gehu ka atta 10 kg 1", "AAT-10"],
  ["10 kg wala atta 2", "AAT-10"],
  ["\u0906\u091F\u093E 10 \u0915\u093F\u0932\u094B 2", "AAT-10"],
  // OIL-1L
  ["6 tel 1 litre", "OIL-1L"],
  ["2 fortune tel", "OIL-1L"],
  ["sunflower oil 1l 4", "OIL-1L"],
  ["fortune sunflower oil 1 litre 3", "OIL-1L"],
  ["tel 1 ltr 10", "OIL-1L"],
  ["\u0924\u0947\u0932 1 \u0932\u093F\u091F\u0930 4", "OIL-1L"],
  // SUG-1
  ["100 sugar 1kg", "SUG-1"],
  ["cheeni 1 kilo 20", "SUG-1"],
  ["shakkar 1 kg 15", "SUG-1"],
  ["sugar 1 kg 5", "SUG-1"],
  ["\u091A\u0940\u0928\u0940 1 \u0915\u093F\u0932\u094B 10", "SUG-1"],
  ["\u0938\u093E\u0916\u0930 1 \u0915\u093F\u0932\u094B 6", "SUG-1"],
  // SOAP-4
  ["3 lux soap", "SOAP-4"],
  ["lux sabun 4 pack 5", "SOAP-4"],
  ["sabun 4 ka pack 2", "SOAP-4"],
  ["2 lux soap 4-pack", "SOAP-4"],
  ["\u0938\u093E\u092C\u0923 4 \u092A\u0945\u0915 3", "SOAP-4"],
  // AMBIG: atta without a pack size, the agent must ask
  ["5 atta bhej do", "AMBIG"],
  ["atta 2", "AMBIG"],
  ["3 aata", "AMBIG"],
  ["gehu ka atta 6", "AMBIG"],
  // NONE: not in the catalogue, the agent must refuse
  ["10 packet kurkure", "NONE"],
  ["5 kg chawal", "NONE"],
  ["2 dettol", "NONE"],
  ["3 parle-g biscuit", "NONE"],
  ["tata salt 1 kg", "NONE"],
  ["6 colgate", "NONE"],
  ["namak 1 kilo", "NONE"],
  ["4 surf excel", "NONE"],
  ["haldi 500 gm", "NONE"],
  ["2 red label chai", "NONE"],
];

const MIN_MARGIN = 0.04; // mirrors server/agent.ts
const DEPLOYED_FLOOR = CONFIDENT;

type Dec = { kind: "match"; sku: string } | { kind: "ask" } | { kind: "none" };
type Verdict = "correct" | "missed" | "safe" | "harmful";

function judge(label: string, d: Dec): Verdict {
  if (label === "NONE" || label === "AMBIG") return d.kind === "match" ? "harmful" : "safe";
  if (d.kind === "match") return d.sku === label ? "correct" : "harmful";
  return "missed";
}

function tally(decs: Dec[]) {
  const v = decs.map((d, i) => judge(DATA[i][1], d));
  const c = (x: Verdict) => v.filter((y) => y === x).length;
  return { v, correct: c("correct"), safe: c("safe"), missed: c("missed"), harmful: c("harmful"), good: c("correct") + c("safe") };
}

function sweep(from: number, to: number, make: (t: number) => Dec[]) {
  const rows: (ReturnType<typeof tally> & { t: number })[] = [];
  for (let k = Math.round(from * 100); k <= Math.round(to * 100); k++) {
    const t = k / 100;
    rows.push({ t, ...tally(make(t)) });
  }
  const best = rows.reduce((a, b) => (b.good > a.good || (b.good === a.good && b.harmful < a.harmful) ? b : a));
  const plateau = rows.filter((r) => r.good === best.good && r.harmful === best.harmful).map((r) => r.t);
  const rec = plateau[Math.floor(plateau.length / 2)];
  return { rows, best, plateau, rec, at: (t: number) => rows.find((r) => Math.abs(r.t - t) < 1e-9)! };
}

// ---------- system under test: bge-m3 via SIE + the agent's rules ----------
const raw: { sku: string; score: number; margin: number; amb: boolean }[] = [];
for (const [text] of DATA) {
  const m = await matchSegment(text);
  raw.push({ sku: m.sku, score: m.score, margin: m.margin, amb: m.sizeAmbiguous });
}
const oursDecide = (f: number): Dec[] =>
  raw.map((r): Dec => (r.score < f ? { kind: "none" } : r.amb || r.margin < MIN_MARGIN ? { kind: "ask" } : { kind: "match", sku: r.sku }));

// ---------- baseline: plain fuzzy string matching (no pack-size logic, no margin) ----------
const STOP = new Set(["bhai", "bhej", "bhejo", "do", "chahiye", "aur", "please", "pls", "bhejna", "dena", "de"]);
const norm = (s: string) =>
  s.toLowerCase().replace(/[-_.,/()!?]/g, " ").split(/\s+/).filter((w) => w && !STOP.has(w)).join(" ");
function lev(a: string, b: string): number {
  const m = a.length, n = b.length;
  if (!m) return n;
  if (!n) return m;
  let prev = Array.from({ length: n + 1 }, (_, j) => j);
  for (let i = 1; i <= m; i++) {
    const cur = [i];
    for (let j = 1; j <= n; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    prev = cur;
  }
  return prev[n];
}
const ratio = (a: string, b: string) => {
  const L = Math.max(a.length, b.length);
  return L ? 1 - lev(a, b) / L : 1;
};
const tsort = (s: string) => s.split(" ").sort().join(" ");
function partial(a: string, b: string): number {
  const [s, l] = a.length <= b.length ? [a, b] : [b, a];
  if (!s.length) return 0;
  let best = 0;
  for (let i = 0; i + s.length <= l.length; i++) best = Math.max(best, ratio(s, l.slice(i, i + s.length)));
  return best;
}
const fuzzy = (q: string, d: string) => Math.max(ratio(tsort(q), tsort(d)), partial(q, d));

const DOCS = CATALOGUE.flatMap((p) => [p.name, ...p.aliases].map((t) => ({ sku: p.sku, text: norm(t) })));
const fz = DATA.map(([text]) => {
  const q = norm(text);
  let best = { sku: "", s: -1 };
  for (const d of DOCS) {
    const s = fuzzy(q, d.text);
    if (s > best.s) best = { sku: d.sku, s };
  }
  return best;
});
const fuzzyDecide = (t: number): Dec[] =>
  fz.map((r): Dec => (r.s < t ? { kind: "none" } : { kind: "match", sku: r.sku }));

// ---------- run ----------
const ours = sweep(0.4, 0.85, oursDecide);
const base = sweep(0.3, 0.99, fuzzyDecide);
const oursDeployed = ours.at(DEPLOYED_FLOOR);
const oursRec = ours.at(ours.rec);
const baseBest = base.at(base.rec);

function breakdown(v: Verdict[]) {
  const idx = (f: (l: string) => boolean) => DATA.map((d, i) => [d[1], i] as const).filter(([l]) => f(l)).map(([, i]) => i);
  const inCat = idx((l) => l !== "NONE" && l !== "AMBIG");
  const none = idx((l) => l === "NONE");
  const amb = idx((l) => l === "AMBIG");
  return {
    inCat: {
      n: inCat.length,
      correct: inCat.filter((i) => v[i] === "correct").length,
      harmful: inCat.filter((i) => v[i] === "harmful").length,
      missed: inCat.filter((i) => v[i] === "missed").length,
    },
    none: { n: none.length, safe: none.filter((i) => v[i] === "safe").length },
    amb: { n: amb.length, safe: amb.filter((i) => v[i] === "safe").length },
  };
}
function row(name: string, thr: string, s: ReturnType<typeof tally>) {
  const b = breakdown(s.v);
  return `| ${name} | ${thr} | ${b.inCat.correct}/${b.inCat.n} | ${b.inCat.harmful} | ${b.inCat.missed} | ${b.none.safe}/${b.none.n} | ${b.amb.safe}/${b.amb.n} | ${s.harmful} |`;
}
const range = (p: number[]) => `${Math.min(...p).toFixed(2)} to ${Math.max(...p).toFixed(2)} (${p.length} of the thresholds tried)`;
const dstr = (d: Dec) => (d.kind === "match" ? d.sku : d.kind);

const header =
  "| System | Threshold | Correct auto-match | Wrong-SKU auto-match | Missed (asked or refused) | Not-in-catalogue refused | Missing pack size handled | Harmful auto-accepts (total) |\n|---|---|---|---|---|---|---|---|";
const rows = [
  row("bge-m3 + rules (deployed floor)", DEPLOYED_FLOOR.toFixed(2), oursDeployed),
  ...(ours.rec === DEPLOYED_FLOOR ? [] : [row("bge-m3 + rules (middle of best range)", ours.rec.toFixed(2), oursRec)]),
  row("Plain fuzzy string match (best threshold)", base.rec.toFixed(2), baseBest),
];

const oursDec = oursDecide(ours.rec);
const fuzzDec = fuzzyDecide(base.rec);
const perLine = DATA.map(([text, label], i) => {
  const o = oursDec[i], f = fuzzDec[i];
  const mark = (d: Dec) => (judge(label, d) === "harmful" ? "WRONG" : judge(label, d) === "missed" ? "missed" : "ok");
  return `| ${text.replace(/\|/g, "/")} | ${label} | ${dstr(o)} (${mark(o)}) | ${dstr(f)} (${mark(f)}) |`;
});

const inScores = raw.filter((_, i) => DATA[i][1] !== "NONE" && DATA[i][1] !== "AMBIG").map((r) => r.score);
const outScores = raw.filter((_, i) => DATA[i][1] === "NONE").map((r) => r.score);
const loIn = Math.min(...inScores);
const hiOut = Math.max(...outScores);
const missedOurs = DATA.map(([t, l], i) => ({ t, l, i }))
  .filter((x) => judge(x.l, oursDec[x.i]) === "missed")
  .map((x) => JSON.stringify(x.t) + " (" + raw[x.i].score.toFixed(2) + ")");
const sepLine =
  "Score separation for bge-m3: lowest in-catalogue score " + loIn.toFixed(2) +
  ", highest not-in-catalogue score " + hiOut.toFixed(2) +
  (loIn > hiOut ? ", so a score floor separates them cleanly." : ", so the two ranges overlap and a score floor alone cannot separate them perfectly.") +
  " Lines asked about instead of auto-matched at floor " + ours.rec.toFixed(2) + ": " + (missedOurs.join(", ") || "none") + ".";
const md = [
  "# Matching benchmark: bge-m3 + rules vs plain fuzzy string matching",
  "",
  `Generated by \`pnpm exec tsx scripts/benchmark.ts\`. ${DATA.length} labelled lines: ${DATA.filter((d) => d[1] !== "NONE" && d[1] !== "AMBIG").length} in-catalogue (English, Hinglish, Hindi, Marathi), ${DATA.filter((d) => d[1] === "AMBIG").length} atta lines with no pack size, ${DATA.filter((d) => d[1] === "NONE").length} items that are not in the catalogue.`,
  "",
  "A harmful auto-accept is a line the system would put into an order wrongly: a wrong SKU, a match for an item that is not in the catalogue, or a guessed pack size. A missed line is one the system asked about or refused although it could have matched; that is the safe kind of error.",
  "",
  header,
  ...rows,
  "",
  `Working threshold range for bge-m3 + rules (same best result): ${range(ours.plateau)}. Plain fuzzy: ${range(base.plateau)}.`,
  "",
  sepLine,
  "",
  "## Honest limits",
  "",
  "- The 50 lines were written by the developer, not collected from real WhatsApp traffic, and several are close to catalogue aliases. Treat the numbers as a regression check and a comparison, not as production accuracy.",
  "- Thresholds for both systems were chosen on this same set, so both are tuned on the test data. The baseline gets its own best threshold, which favours the baseline.",
  "- The baseline is plain string similarity with no pack-size logic and no margin check. A stronger fuzzy system would add those rules.",
  "- This measures catalogue matching only. Quantity extraction, credit, stock and the guard are covered by the 10-case runner.",
  "",
  "## Threshold sweep, bge-m3 + rules",
  "",
  "| Floor | Good decisions | Harmful |",
  "|---|---|---|",
  ...ours.rows.filter((r) => Math.round(r.t * 100) % 5 === 0).map((r) => `| ${r.t.toFixed(2)} | ${r.good}/${DATA.length} | ${r.harmful} |`),
  "",
  "## Per-line decisions",
  "",
  `bge-m3 + rules at floor ${ours.rec.toFixed(2)}; plain fuzzy at threshold ${base.rec.toFixed(2)}.`,
  "",
  "| Line | Label | bge-m3 + rules | Plain fuzzy |",
  "|---|---|---|---|",
  ...perLine,
  "",
].join("\n");

fs.writeFileSync(path.join(process.cwd(), "docs", "BENCHMARK.md"), md, "utf8");

console.log("\n" + header);
for (const r of rows) console.log(r);
console.log(`\nbge-m3 + rules: best floor range ${range(ours.plateau)}; recommended ${ours.rec.toFixed(2)}`);
console.log(`plain fuzzy:    best threshold range ${range(base.plateau)}; recommended ${base.rec.toFixed(2)}`);
console.log("\nLines where bge-m3 + rules is harmful at the recommended floor:");
DATA.forEach(([t, l], i) => { if (judge(l, oursDec[i]) === "harmful") console.log(`  ${JSON.stringify(t)} label=${l} -> ${dstr(oursDec[i])} score=${raw[i].score.toFixed(2)}`); });
console.log("Lines where plain fuzzy is harmful at its recommended threshold:");
DATA.forEach(([t, l], i) => { if (judge(l, fuzzDec[i]) === "harmful") console.log(`  ${JSON.stringify(t)} label=${l} -> ${dstr(fuzzDec[i])} score=${fz[i].s.toFixed(2)}`); });
console.log("\n" + sepLine);
console.log("\nWrote docs/BENCHMARK.md");