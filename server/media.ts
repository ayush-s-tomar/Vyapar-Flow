import { normalizeSpoken } from "./normalize";
﻿import "dotenv/config";
import fs from "node:fs";
import path from "node:path";
import { SIEClient } from "@superlinked/sie-sdk";
import { processMessage } from "./agent";

const sie = new SIEClient();

export async function readVoice(file: string) {
  const data = fs.readFileSync(file);
  const format = path.extname(file).slice(1).toLowerCase();
  const r: any = await sie.extract("openai/whisper-large-v3-turbo", { audio: { data, format } });
  return String(r.data?.text ?? "").trim();
}

export async function readPhoto(file: string) {
  const data = fs.readFileSync(file);
  const r: any = await sie.extract("lightonai/LightOnOCR-2-1B", { images: [data] }, { labels: [] });
  return String(r.entities?.[0]?.text ?? "").replace(/[|*#>`]/g, " ").trim();
}

export async function processVoiceFile(file: string, customer: string) {
  const transcript = await readVoice(file);
  return { source: "voice", transcript, ...(await processMessage(normalizeSpoken(transcript), customer, 0.75)) };
}

export async function processPhotoFile(file: string, customer: string) {
  const ocrText = await readPhoto(file);
  return { source: "photo", ocrText, ...(await processMessage(ocrText, customer, 0.75)) };
}
