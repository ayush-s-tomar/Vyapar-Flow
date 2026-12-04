import fs from "node:fs";
import { runLive, approveLive, listAudit } from "../server/live";
const a: any = await runLive({ source: "text", customer: "CUS-042", text: "Bhai 10 atta 5kg aur 4 maggi 12 wala box bhej do" });
console.log("1 text   :", a.status, "total", a.total, "guard", a.guard.status);
const p: any = await runLive({ source: "photo", customer: "CUS-042", fileBase64: fs.readFileSync("samples/test-chit.png").toString("base64"), format: "png" });
console.log("2 photo  :", p.status, "total", p.total, "guard", p.guard.status);
const h: any = await runLive({ source: "text", customer: "CUS-077", text: "Bhai 20 maggi 12 wala box bhej do" });
console.log("3 hold   :", h.status);
console.log("approve ok      :", approveLive(a.id).status);
try { approveLive(h.id); console.log("ERROR: hold was approved"); } catch (e: any) { console.log("approve refused :", e.message); }
console.log("audit entries   :", listAudit().length);
