import { useState } from "react";
import { trpc } from "@/lib/trpc";

const CUSTOMERS = [
  { code: "CUS-042", name: "Kesar Stores (credit ok)" },
  { code: "CUS-077", name: "Ganesh Wholesale (near credit limit)" },
];

const BADGE: Record<string, string> = {
  awaiting_approval: "bg-amber-100 text-amber-900",
  approved: "bg-green-100 text-green-900",
  held: "bg-red-100 text-red-900",
  blocked: "bg-red-100 text-red-900",
  needs_clarification: "bg-blue-100 text-blue-900",
};

function toBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(",")[1] ?? "");
    reader.onerror = () => reject(new Error("Could not read file"));
    reader.readAsDataURL(file);
  });
}

export default function LiveAgent() {
  const [customer, setCustomer] = useState("CUS-042");
  const [text, setText] = useState("Bhai 10 atta 5kg aur 4 maggi 12 wala box bhej do");
  const [result, setResult] = useState<any>(null);
  const [error, setError] = useState("");
  const utils = trpc.useUtils();
  const audit = trpc.transactions.audit.useQuery();

  const live = trpc.transactions.live.useMutation({
    onSuccess: (r: any) => { setResult(r); setError(""); utils.transactions.audit.invalidate(); },
    onError: (e) => setError(e.message),
  });
  const approve = trpc.transactions.approveLive.useMutation({
    onSuccess: (r: any) => { setResult(r); setError(""); utils.transactions.audit.invalidate(); },
    onError: (e) => { setError(e.message); utils.transactions.audit.invalidate(); },
  });

  function downloadOrder() {
    const blob = new Blob([JSON.stringify(result.order, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "order-" + result.id + ".json";
    a.click();
  }

  async function onFile(file: File | undefined) {
    if (!file) return;
    const isAudio = file.type.startsWith("audio") || /\.(ogg|mp3|m4a|wav|opus)$/i.test(file.name);
    const fileBase64 = await toBase64(file);
    const format = file.name.split(".").pop()?.toLowerCase() ?? (isAudio ? "ogg" : "png");
    live.mutate({ source: isAudio ? "voice" : "photo", customer, fileBase64, format });
  }

  return (
    <div className="min-h-screen bg-gray-50 p-6 text-gray-900">
      <div className="mx-auto max-w-4xl space-y-6">
        <div>
          <h1 className="text-2xl font-bold">VyaparFlow live agent</h1>
          <p className="text-sm text-gray-600">
            Send a text, a voice note or a photo. Every step runs on real SIE models. Nothing is committed without a human approval.
          </p>
        </div>

        <div className="space-y-3 rounded-lg border border-gray-300 bg-white p-4">
          <label className="block text-sm font-medium">Customer</label>
          <select className="w-full rounded border border-gray-300 p-2" value={customer} onChange={(e) => setCustomer(e.target.value)}>
            {CUSTOMERS.map((c) => <option key={c.code} value={c.code}>{c.name}</option>)}
          </select>
          <label className="block text-sm font-medium">Message (text)</label>
          <textarea className="w-full rounded border border-gray-300 p-2" rows={3} value={text} onChange={(e) => setText(e.target.value)} />
          <div className="flex flex-wrap items-center gap-3">
            <button
              className="rounded bg-indigo-700 px-4 py-2 text-white disabled:opacity-50"
              disabled={live.isPending || !text.trim()}
              onClick={() => live.mutate({ source: "text", customer, text })}
            >
              Run agent on text
            </button>
            <label className="cursor-pointer rounded border border-gray-400 px-4 py-2 text-sm">
              Upload voice note
              <input type="file" className="hidden" accept="audio/*,.ogg,.opus,.m4a,.wav,.mp3"
                onChange={(e) => { onFile(e.target.files?.[0]); e.target.value = ""; }} />
            </label>
            <label className="cursor-pointer rounded border border-gray-400 px-4 py-2 text-sm">
              Upload photo
              <input type="file" className="hidden" accept="image/*"
                onChange={(e) => { onFile(e.target.files?.[0]); e.target.value = ""; }} />
            </label>
            {live.isPending && <span className="text-sm text-gray-600">Reading with SIE... the first call can take a minute</span>}
          </div>
        </div>

        {error && <div className="rounded border border-red-300 bg-red-50 p-3 text-sm text-red-800">{error}</div>}

        {result && (
          <div className="space-y-4 rounded-lg border border-gray-300 bg-white p-4">
            <div className="flex flex-wrap items-center gap-3">
              <span className={"rounded px-3 py-1 text-sm font-semibold " + (BADGE[result.status] ?? "bg-gray-100")}>{result.status}</span>
              <span className="text-sm text-gray-600">id {result.id} | input: {result.source} | language: {result.language} | decision: {result.decision}</span>
              <span className="ml-auto text-lg font-bold">Total Rs {result.total}</span>
            </div>

            <div>
              <div className="text-xs font-semibold uppercase text-gray-500">What the agent read</div>
              <pre className="whitespace-pre-wrap rounded bg-gray-100 p-2 text-sm">{result.extractedText}</pre>
            </div>

            <div>
              <div className="text-xs font-semibold uppercase text-gray-500">Catalogue matches (real SIE embeddings)</div>
              <table className="w-full text-left text-sm">
                <thead><tr className="border-b"><th className="py-1">Input</th><th>Qty</th><th>SKU</th><th>Status</th><th>Score</th></tr></thead>
                <tbody>
                  {result.items?.map((it: any, i: number) => (
                    <tr key={i} className="border-b">
                      <td className="py-1">{it.raw}</td><td>{it.qty ?? "?"}</td><td>{it.sku}</td><td>{it.status}</td><td>{it.score}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div>
              <div className="text-xs font-semibold uppercase text-gray-500">Why this decision</div>
              <ul className="list-disc pl-5 text-sm">{result.reasons?.map((r: string, i: number) => <li key={i}>{r}</li>)}</ul>
            </div>

            <div>
              <div className="text-xs font-semibold uppercase text-gray-500">Reply to customer</div>
              <pre className="whitespace-pre-wrap rounded bg-gray-100 p-2 text-sm">{result.reply}</pre>
              <div className="mt-1 text-sm">
                Guard: <b>{result.guard?.status}</b> (SIE Qwen3Guard: {result.guard?.safety}) | {result.guard?.checks?.join(" , ")}
              </div>
            </div>

            <button
              className="rounded bg-green-700 px-4 py-2 text-white disabled:opacity-50"
              disabled={approve.isPending || result.status === "approved"}
              onClick={() => approve.mutate({ id: result.id })}
            >
              Approve (human gate)
            </button>
          </div>
        )}

        {result?.order && (
          <div className="rounded-lg border border-gray-300 bg-white p-4">
            <div className="mb-2 flex items-center justify-between">
              <div className="text-xs font-semibold uppercase text-gray-500">Order JSON</div>
              <button className="rounded border border-gray-400 px-3 py-1 text-sm" onClick={downloadOrder}>Download JSON</button>
            </div>
            {result.order.review_flags?.length > 0 && (
              <div className="mb-2 rounded bg-amber-100 p-2 text-sm text-amber-900">Review flag: {result.order.review_flags.join(", ")}</div>
            )}
            <pre className="max-h-96 overflow-auto rounded bg-gray-100 p-2 text-xs">{JSON.stringify(result.order, null, 2)}</pre>
          </div>
        )}

        <div className="rounded-lg border border-gray-300 bg-white p-4">
          <div className="mb-2 text-xs font-semibold uppercase text-gray-500">Audit log</div>
          <ul className="space-y-1 text-sm">
            {audit.data?.length ? audit.data.map((a: any, i: number) => (
              <li key={i}><span className="text-gray-500">{a.at.slice(11, 19)}</span> <b>{a.actor}</b> {a.action} <span className="text-gray-500">({a.id})</span> {a.detail}</li>
            )) : <li className="text-gray-500">Nothing yet.</li>}
          </ul>
        </div>
      </div>
    </div>
  );
}
