import { runLive } from "../server/live";
const cases: [string, string, string][] = [
  ["English", "en", "Please send 3 Maggi 12 pack cases and 2 Aashirvaad atta 5kg"],
  ["Hinglish", "hinglish", "Bhai 3 maggi 12 wala box aur 2 atta 5kg bhej do"],
  ["Hindi", "hi", "मैगी बारह वाला बॉक्स 3 और आटा पांच किलो 2"],
  ["Marathi", "mr", "मॅगी बारा वाला बॉक्स 3 पाठवा आणि आटा पाच किलो 2"],
];
let fails = 0;
for (const [label, lang, text] of cases) {
  const r: any = await runLive({ source: "text", customer: "CUS-042", text });
  const ok = r.language === lang && r.status === "awaiting_approval";
  if (!ok) fails++;
  console.log((ok ? "PASS " : "FAIL ") + label.padEnd(9) + "lang=" + r.language + " status=" + r.status + " total=" + r.total + " guard=" + r.guard.status);
  if (!ok) console.log("     reasons: " + r.reasons.join(" | "));
}
console.log(fails === 0 ? "ALL 4 LANGUAGES OK" : fails + " FAILED");
