import fs from "node:fs";
const f = "server/agent.ts";
let s = fs.readFileSync(f, "utf8");
const old = 'const cleaned = seg.replace(new RegExp(SIZE_RE.source, "gi"), " ");';
if (!s.includes(old)) throw new Error("parseQty marker not found");
s = s.replace(old, () => 'const cleaned = seg.replace(new RegExp(SIZE_RE.source, "gi"), " ").replace(/\\d+\\s*(wala|walla|vala|pack|packs)\\b/gi, " ");');
fs.writeFileSync(f, s, "utf8");
console.log("qty patch OK");
