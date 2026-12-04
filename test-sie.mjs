import { SIEClient } from "@superlinked/sie-sdk";
const client = new SIEClient();
try {
  const enc = await client.encode("BAAI/bge-m3", { text: "Maggi 12 wala box" });
  console.log("encode OK, dims:", enc.dense?.length);
} catch (e) { console.log("encode FAILED:", e.message); }
try {
  const ex = await client.extract("urchade/gliner_multi-v2.1", { text: "Bhai 10 atta 5kg aur 4 tel bhej do" }, { labels: ["product", "quantity"] });
  console.log("extract OK:", JSON.stringify(ex.entities));
} catch (e) { console.log("extract FAILED:", e.message); }
