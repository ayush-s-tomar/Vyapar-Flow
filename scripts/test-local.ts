import fs from "node:fs";
import { runLive, approveLive, listAudit } from "../server/live";

let fails = 0;
const check = (name: string, ok: boolean, extra = "") => {
  console.log((ok ? "PASS " : "FAIL ") + name + (extra ? "  -> " + extra : ""));
  if (!ok) fails++;
};

const a: any = await runLive({ source: "text", customer: "CUS-042", text: "Bhai 10 atta 5kg aur 4 maggi 12 wala box bhej do" });
check("1 hinglish text awaits approval", a.status === "awaiting_approval", a.status + " total " + a.total);
check("1 order JSON has 2 lines and a total", a.order.lines.length === 2 && a.order.total_inr === a.total);

const p: any = await runLive({ source: "photo", customer: "CUS-042", fileBase64: fs.readFileSync("samples/test-chit.png").toString("base64"), format: "png" });
check("2 photo chit awaits approval", p.status === "awaiting_approval", p.status + " total " + p.total);

const m: any = await runLive({ source: "text", customer: "CUS-042", text: "मॅगी बारा वाला बॉक्स 3 पाठवा आणि आटा पाच किलो 2" });
check("3 marathi reply is in Devanagari", /[\u0900-\u097F]/.test(m.reply), m.status);

const c: any = await runLive({ source: "text", customer: "CUS-042", text: "Bhai 5 atta bhej do" });
check("4 missing size asks instead of guessing", c.status === "needs_clarification", c.status);

const h: any = await runLive({ source: "text", customer: "CUS-077", text: "Bhai 20 maggi 12 wala box bhej do" });
check("5 credit hold", h.status === "held", h.status);

const s: any = await runLive({ source: "text", customer: "CUS-042", text: "100 sugar 1kg chahiye" });
check("6 partial fill of 60", s.decision === "partial" && s.order.lines[0].proposed_fill_qty === 60, s.decision);

const f: any = await runLive({ source: "text", customer: "CUS-077", text: "Bhai 2 maggi 12 wala box bhej do" });
check("7 history flag raised", f.order.review_flags.includes("low_on_time_history"), f.order.review_flags.join(","));

const ok = approveLive(a.id) as any;
check("8 approve works and is recorded", ok.status === "approved" && ok.order.approved_by === "operator");

let refused = false;
try { approveLive(h.id); } catch { refused = true; }
check("9 held order cannot be approved", refused);

let refused2 = false;
try { approveLive(c.id); } catch { refused2 = true; }
check("10 unclear order cannot be approved", refused2);

check("11 audit log has entries", listAudit().length >= 10, String(listAudit().length));
console.log(fails === 0 ? "\nALL PASSED" : "\n" + fails + " FAILED");
process.exit(fails === 0 ? 0 : 1);
