import { processMessage } from "../server/agent";
import { processPhotoFile, processVoiceFile } from "../server/media";
import { guardReply } from "../server/guard";

async function show(label: string, input: string, r: any) {
  const g = await guardReply(input, r.reply, { decision: r.decision, total: r.total, lang: r.language });
  console.log(`${label.padEnd(26)} ${String(r.decision).padEnd(9)} total=${String(r.total).padEnd(6)} guard=${g.status} (${g.safety}) ${g.failed.join(",")}`);
}

const t = [
  ["1 Hinglish text", "CUS-042", "Bhai 10 atta 5kg aur 4 maggi 12 wala box bhej do"],
  ["2 Marathi text", "CUS-042", "\u092E\u0945\u0917\u0940 \u092C\u093E\u0930\u093E \u0935\u093E\u0932\u093E \u092C\u0949\u0915\u094D\u0938 3 \u092A\u093E\u0920\u0935\u093E \u0906\u0923\u093F \u0906\u091F\u093E \u092A\u093E\u091A \u0915\u093F\u0932\u094B 2"],
  ["3 ambiguous size", "CUS-042", "Bhai 5 atta bhej do"],
  ["4 credit hold", "CUS-077", "Bhai 20 maggi 12 wala box bhej do"],
  ["5 partial stock", "CUS-042", "100 sugar 1kg chahiye"],
] as const;
for (const [label, cust, text] of t) await show(label, text, await processMessage(text, cust));

const p: any = await processPhotoFile("samples/test-chit.png", "CUS-042");
await show("6 photo (OCR)", p.ocrText, p);
const v: any = await processVoiceFile("samples/test-voice.wav", "CUS-042");
await show("7 voice (Whisper)", v.transcript, v);
console.log("voice reasons:", v.reasons.join(" | "));
