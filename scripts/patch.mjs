import fs from "node:fs";
const file = "server/agent.ts";
let src = fs.readFileSync(file, "utf8");
const [blockA, blockB] = fs.readFileSync("scripts/new-match.txt", "utf8").split("//=====SPLIT");
const cut = (startMark, endMark, text) => {
  const s = src.indexOf(startMark), e = src.indexOf(endMark);
  if (s < 0 || e < 0 || e < s) throw new Error("marker not found: " + startMark);
  src = src.slice(0, s) + text.trim() + "\n\n" + src.slice(e);
};
cut("async function matchSegment(", "const NUM_WORDS", blockA);
cut("function parseQty(", "async function sieQty(", blockB);
const old = "); asking instead of guessing.";
if (!src.includes(old)) throw new Error("reason marker not found");
src = src.replace(old, () => ") ${unclear.match.note}; asking instead of guessing.");
fs.writeFileSync(file, src, "utf8");
console.log("patched OK");
