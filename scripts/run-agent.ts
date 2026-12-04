import { processMessage } from "../server/agent";

const cases = [
  { label: "1 Hinglish WhatsApp", customer: "CUS-042", text: "Bhai 10 atta 5kg aur 4 maggi 12 wala box bhej do" },
  { label: "2 Marathi (voice transcript)", customer: "CUS-042", text: "मॅगी बारा वाला बॉक्स 3 पाठवा आणि आटा पाच किलो 2" },
  { label: "3 Ambiguous (no size)", customer: "CUS-042", text: "Bhai 5 atta bhej do" },
  { label: "4 Credit hold", customer: "CUS-077", text: "Bhai 20 maggi 12 wala box bhej do" },
  { label: "5 Partial stock", customer: "CUS-042", text: "100 sugar 1kg chahiye" },
];

for (const c of cases) {
  console.log("\n=== " + c.label + " ===");
  const r = await processMessage(c.text, c.customer);
  console.log(JSON.stringify(r, null, 2));
}