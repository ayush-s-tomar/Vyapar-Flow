import { processMessage } from "../server/agent";
import { processPhotoFile, processVoiceFile } from "../server/media";
import { guardReply } from "../server/guard";

type Outcome = { input: string; r: any };
type Case = {
  label: string;
  expected: string;
  run: () => Promise<Outcome>;
  ok: (r: any) => boolean;
};

const text = async (cust: string, input: string): Promise<Outcome> => ({
  input,
  r: await processMessage(input, cust),
});

const flagsOf = (r: any): unknown[] => r.reviewFlags ?? r.flags ?? r.review ?? [];
const dec = (r: any) => String(r.decision);

const cases: Case[] = [
  {
    label: "1 Hinglish text",
    expected: "approved",
    run: () => text("CUS-042", "Bhai 10 atta 5kg aur 4 maggi 12 wala box bhej do"),
    ok: (r) => dec(r) === "approved",
  },
  {
    label: "2 Marathi text",
    expected: "approved",
    run: () =>
      text(
        "CUS-042",
        "\u092E\u0945\u0917\u0940 \u092C\u093E\u0930\u093E \u0935\u093E\u0932\u093E \u092C\u0949\u0915\u094D\u0938 3 \u092A\u093E\u0920\u0935\u093E \u0906\u0923\u093F \u0906\u091F\u093E \u092A\u093E\u091A \u0915\u093F\u0932\u094B 2",
      ),
    ok: (r) => dec(r) === "approved",
  },
  {
    label: "3 ambiguous size",
    expected: "clarify, total 0",
    run: () => text("CUS-042", "Bhai 5 atta bhej do"),
    ok: (r) => dec(r) === "clarify" && Number(r.total) === 0,
  },
  {
    label: "4 credit hold",
    expected: "hold",
    run: () => text("CUS-077", "Bhai 20 maggi 12 wala box bhej do"),
    ok: (r) => dec(r) === "hold",
  },
  {
    label: "5 partial stock",
    expected: "partial",
    run: () => text("CUS-042", "100 sugar 1kg chahiye"),
    ok: (r) => dec(r) === "partial",
  },
  {
    label: "6 photo (OCR)",
    expected: "approved",
    run: async () => {
      const r: any = await processPhotoFile("samples/test-chit.png", "CUS-042");
      return { input: r.ocrText, r };
    },
    ok: (r) => dec(r) === "approved",
  },
  {
    label: "7 voice Kesar",
    expected: "approved",
    run: async () => {
      const r: any = await processVoiceFile("samples/voice/voice-20-maggi.m4a", "CUS-042");
      return { input: r.transcript, r };
    },
    ok: (r) => dec(r) === "approved",
  },
  {
    label: "8 voice Ganesh",
    expected: "hold",
    run: async () => {
      const r: any = await processVoiceFile("samples/voice/voice-20-maggi.m4a", "CUS-077");
      return { input: r.transcript, r };
    },
    ok: (r) => dec(r) === "hold",
  },
  {
    label: "9 senior review",
    expected: "review flag (61% on-time)",
    run: () => text("CUS-077", "Bhai 2 maggi 12 wala box bhej do"),
    ok: (r) => flagsOf(r).length > 0 || /review/i.test(dec(r)),
  },
  {
    label: "10 not in catalogue",
    expected: "no match, total 0",
    run: () => text("CUS-042", "Bhai 10 packet kurkure bhej do"),
    ok: (r) => Number(r.total) === 0 && dec(r) === "clarify" && (r.items ?? []).some((i: any) => i.status === "no_match"),
  },
];

let failed = 0;

for (const c of cases) {
  try {
    const { input, r } = await c.run();
    const g = await guardReply(input, r.reply, {
      decision: r.decision,
      total: r.total,
      lang: r.language,
    });
    const pass = c.ok(r) && g.status === "passed";
    if (!pass) failed++;
    console.log(
      `${pass ? "PASS" : "FAIL"} ${c.label.padEnd(22)} ${dec(r).padEnd(9)} total=${String(r.total).padEnd(6)} guard=${g.status} (${g.safety}) ${g.failed.join(",")}`,
    );
    console.log(`     input: ${JSON.stringify(input)}`);
    const flags = flagsOf(r);
    if (flags.length) console.log(`     flags: ${JSON.stringify(flags)}`);
    for (const reason of (r.reasons ?? []).slice(0, 3)) console.log(`     - ${reason}`);
    if (!pass) console.log(`     expected: ${c.expected}`);
  } catch (e: any) {
    failed++;
    console.log(`FAIL ${c.label.padEnd(22)} threw: ${e?.message ?? e}`);
  }
}

console.log(`\n${cases.length - failed}/${cases.length} cases as expected`);
process.exitCode = failed ? 1 : 0;