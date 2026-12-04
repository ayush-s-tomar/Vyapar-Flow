import fs from "node:fs";
import path from "node:path";
import { SIEClient } from "@superlinked/sie-sdk";
const client = new SIEClient();
const dir = "samples";
const find = (re) => (fs.existsSync(dir) ? fs.readdirSync(dir).find((f) => re.test(f)) : undefined);
const show = (x) => console.log(JSON.stringify(x, null, 1).slice(0, 800));

const audio = find(/\.(ogg|mp3|m4a|wav|opus)$/i);
if (!audio) console.log("no audio file in samples/");
else {
  try {
    const data = fs.readFileSync(path.join(dir, audio));
    const format = path.extname(audio).slice(1).toLowerCase();
    const r = await client.extract("openai/whisper-large-v3-turbo", { audio: { data, format } });
    console.log("WHISPER OK:", audio); show(r.data ?? r);
  } catch (e) { console.log("WHISPER FAILED:", e.message); }
}

const img = find(/\.(png|jpe?g)$/i);
if (!img) console.log("no image file in samples/");
else {
  const data = fs.readFileSync(path.join(dir, img));
  for (const model of ["lightonai/LightOnOCR-2-1B", "PaddlePaddle/PaddleOCR-VL-1.5", "zai-org/GLM-OCR"]) {
    try {
      const r = await client.extract(model, { images: [data] }, { labels: [] });
      console.log("OCR OK with", model, ":", img); show(r.entities?.[0]?.text ?? r);
      break;
    } catch (e) { console.log("OCR FAILED with", model, ":", e.message); }
  }
}

try {
  const g = await client.generate("Qwen/Qwen3Guard-Gen-4B", "Is this message safe to send to a customer: Your order of 3 cases is on hold.", { maxNewTokens: 60, temperature: 0 });
  console.log("GUARD OK"); show(g.text ?? g);
} catch (e) { console.log("GUARD FAILED:", e.message); }
