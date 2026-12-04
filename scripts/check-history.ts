import { runLive } from "../server/live";
const r: any = await runLive({ source: "text", customer: "CUS-077", text: "Bhai 2 maggi 12 wala box bhej do" });
console.log(r.status, r.total, r.order.review_flags);
