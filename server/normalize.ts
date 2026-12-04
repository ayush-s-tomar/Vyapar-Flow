const WORDS: [RegExp, string][] = [
  [/\bbarra(h)?\b|\bbaara\b|\bbarah\b/gi, "12"],
  [/\bteen\b|\btin\b/gi, "3"],
  [/\bchaar\b|\bchar\b/gi, "4"],
  [/\bpaanch\b|\bpanch\b|\bpunch\b|\bpaach\b/gi, "5"],
  [/\bdas\b/gi, "10"],
  [/\bdo\b(?=\s+(maggi|atta|aata|tel|sugar|cheeni|sabun|lux))/gi, "2"],
  [/\bwalla\b|\bwala\b|\bvala\b/gi, "wala"],
  [/\bmaggie\b|\bmaggi\b/gi, "maggi"],
  [/\bbej do\b|\bbhej do\b|\bbhejo\b/gi, "bhej do"],
];

export function normalizeSpoken(raw: string): string {
  let t = raw.replace(/[.!?]/g, " ");
  for (const [re, rep] of WORDS) t = t.replace(re, rep);
  t = t.replace(/\b(buy|add|please|bhai|bhej do|do)\b(?!\s+(maggi|atta))/gi, " ").replace(/\b(or|aur|and)\b/gi, ",");
  t = t.replace(/\s+(?=\d+\s+(maggi|atta|aata|tel|sugar|cheeni))/gi, ", ");
  return t.replace(/\s+/g, " ").replace(/\s*,\s*/g, ", ").trim();
}
