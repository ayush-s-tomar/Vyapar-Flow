# VyaparFlow

[![CI](https://github.com/ayush-s-tomar/Vyapar-Flow/actions/workflows/ci.yml/badge.svg)](https://github.com/ayush-s-tomar/Vyapar-Flow/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-green.svg)](LICENSE)

**An AI order desk that refuses to guess.** It turns messy order messages (text, voice notes, photos of handwritten chits) into structured orders, and nothing is committed until a human clicks Approve.

[![Watch the demo](docs/thumbnail.png)](https://youtu.be/N1VYhRDfWXA)

**[Watch the demo video](https://youtu.be/N1VYhRDfWXA)** · **[Pitch deck (PPTX)](docs/VyaparFlow-pitch.pptx)** · **[Benchmark](docs/BENCHMARK.md)**

**Workflow:** A distributor's sales desk receives messy WhatsApp orders (text, voice note, photo of a handwritten chit) and retypes them into an order. Today that is done by hand.

**Input:** English, Hinglish, Hindi and Marathi text, voice notes (wav/ogg/mp3/m4a), photos of handwritten lists (png/jpg).

**Action:** Reads the input, matches each line to the catalogue, checks stock, credit and payment history, replies in the customer's language, and produces a structured order JSON. Nothing is committed until a person approves.

**Proof:** Run `pnpm exec tsx scripts/run-all.ts` for 10 pass/fail cases across text, voice and photo with match scores, decisions and guard results, and `pnpm exec tsx scripts/benchmark.ts` for a 50-line matching benchmark against a plain fuzzy-string baseline (docs/BENCHMARK.md). The home page shows the same for any input, with the order JSON, a download button and an audit log.

> Superlinked has permission to republish this project as an example.

## Contents

- [At a glance](#at-a-glance)
- [How it works](#how-it-works)
- [Demo cases](#demo-cases)
- [Order JSON](#order-json)
- [Voice results](#voice-results-real-run-sie-whisper)
- [Screenshots](#screenshots)
- [Run it](#run-it)
- [Closest existing product](#closest-existing-product)
- [Matching benchmark](#matching-benchmark-and-extra-cases)
- [Honest limits](#honest-limits)
- [Verification](#verification)
- [License](#license)

## At a glance

| | |
|---|---|
| Input formats | Text, voice note, handwritten photo |
| Languages | English, Hinglish, Hindi, Marathi (Marathi tested as typed text) |
| Demo cases | 10 pass/fail cases (`scripts/run-all.ts`) |
| Benchmark | 0 harmful auto-accepts vs 4 for a plain fuzzy-string matcher (50 labelled lines) |
| Safety | Reply guard on every message, human approval gate, audit log |
| Built on | Superlinked SIE |

## How it works

| Step | What happens | SIE model |
|---|---|---|
| Voice to text | Voice note is transcribed | `openai/whisper-large-v3-turbo` |
| Photo to text | Handwritten chit is read | `lightonai/LightOnOCR-2-1B` |
| Quantity extraction | Pulls quantities from each line | `urchade/gliner_multi-v2.1` |
| Catalogue match | Multilingual embeddings against product names and aliases | `BAAI/bge-m3` |
| Outbound guard | Safety check on the reply before it can be sent | `Qwen/Qwen3Guard-Gen-4B` |

Rules in plain code (not a model):

- **Pack size is explicit.** "5kg" picks the 5 kg atta. "5 atta" with no size gets a clarifying question, never a guess.
- **Credit:** if outstanding plus order exceeds the limit, the order is **held**.
- **Stock:** if stock is short, the order is **partially filled**.
- **History:** a customer with an on-time payment rate under 70% and an order over Rs 1000 is **flagged for senior review**.
- **Tiered matching:** a score under 0.60 is reported as no match, a score under 0.76 asks the customer to confirm, and only 0.76 or higher with a clear margin over the next product family is auto-matched.
- **Guard:** the reply must match the customer's language and script, include the right total, and never confirm a held or unclear order. Qwen3Guard must also pass. If it is unavailable the message is not marked as passed.
- **Human gate:** nothing becomes `approved` without a person clicking Approve. Held, unclear and blocked orders cannot be approved. Every action goes to an audit log.

## Demo cases

`pnpm exec tsx scripts/run-all.ts` runs all ten and marks each PASS or FAIL.

| # | Input | Result |
|---|---|---|
| 1 | Hinglish text: "Bhai 10 atta 5kg aur 4 maggi 12 wala box bhej do" | "maggi 12 wala box" matched to MAG-12, order of Rs 5330 awaits approval |
| 2 | Marathi text (Devanagari) | Matched, reply in Marathi, Rs 2650 awaits approval |
| 3 | "5 atta bhej do" (no size) | Agent asks which pack size instead of guessing |
| 4 | Ganesh Wholesale, 20 Maggi cases | Held: 48000 + 14400 exceeds the 50000 credit limit |
| 5 | "100 sugar 1kg chahiye" | Partial fill of 60 (stock limit), Rs 2700 |
| 6 | Photo of a handwritten chit | 3 lines read by OCR, Rs 3502 awaits approval |
| 7 | Voice clip, Kesar Stores | Whisper wrote "20 megis 12 walla box is no"; matched to MAG-12, Rs 14400 awaits approval |
| 8 | Same voice clip, Ganesh Wholesale | Held by the credit rule |
| 9 | Ganesh Wholesale, 2 Maggi cases | Approvable but flagged for senior review (61% on-time rate), Rs 1440 |
| 10 | "10 packet kurkure" (not in the catalogue) | no_match, total 0, asks the customer instead of choosing a product |

## Order JSON

Every order produces a record with customer, lines (SKU, match score, quantities, prices), total in INR, decision, status, review flags, reasons, the reply sent, guard result and approval details. It is shown on the page and can be downloaded.

## Voice results (real run, SIE Whisper)

One recording, "20 Maggi 12 wala box bhej do", used for two customers:

| Customer | What Whisper wrote | Result |
|---|---|---|
| Kesar Stores | "20 megis 12 wala box is no" | MAG-12 matched at 0.834, credit ok (32800 of 50000), awaiting human approval |
| Ganesh Wholesale | same transcript | Held: 48000 + 14400 exceeds the 50000 limit |

Whisper mishears Hinglish ("megis" for Maggi) but the embedding match still found the right product. Other takes we tried came back in Devanagari or Urdu script, which lowered scores or broke quantities, and the agent asked instead of guessing. Those takes are not published.

The clip is in `samples/voice/`.

## Screenshots

![VyaparFlow live agent](docs/demo.png)

## Run it

```bash
pnpm install
# Live media and SIE matching require a local .env file:
copy .env.example .env              # PowerShell
# then set SIE_API_KEY in .env
pnpm dev                            # http://127.0.0.1:3000
```

In a second terminal, verify the repository before recording a demo:

```bash
pnpm check
pnpm test
pnpm build
pnpm exec tsx scripts/run-all.ts     # live SIE case runner; requires SIE_API_KEY
```

The test and build commands do not require SIE credentials. The app requests SIE only when a live text, voice, or photo order is processed.

## Closest existing product

As far as we could find, the closest is Bizom with SquadStack.ai, announced as voice AI ordering for kirana stores. VyaparFlow differs in handling text, voice and handwritten photos in one pipeline, showing the evidence for each decision (match scores and the rule that fired), refusing to guess on ambiguous items, applying credit, stock and payment-history rules, and holding every commit for human approval. We have not tested that product, so this comparison is based on public descriptions only.

## Matching benchmark and extra cases

`run-all.ts` also covers the voice clip for two customers (approved for Kesar Stores, held for Ganesh Wholesale), the senior-review flag, and an item that is not in the catalogue ("10 packet kurkure"), each with a pass/fail check.

`scripts/benchmark.ts` scores catalogue matching on 50 labelled lines (36 in the catalogue across English, Hinglish, Hindi and Marathi, 4 atta lines with no pack size, 10 items that are not stocked) for bge-m3 plus the agent's rules against a plain fuzzy-string matcher. A harmful accept is a wrong SKU, a match for an item that is not stocked, or a guessed pack size.

| System | Threshold | Correct auto-match | Wrong-SKU auto-match | Missed (asked or refused) | Not-in-catalogue refused | Missing pack size handled | Harmful auto-accepts (total) |
|---|---|---|---|---|---|---|---|
| bge-m3 + rules (deployed floor) | 0.76 | 34/36 | 0 | 2 | 10/10 | 4/4 | 0 |
| Plain fuzzy string match (best threshold) | 0.69 | 33/36 | 1 | 2 | 10/10 | 1/4 | 4 |

Per-line decisions and the threshold sweep are in [docs/BENCHMARK.md](docs/BENCHMARK.md). The 50 lines were written by the developer and both systems' thresholds were tuned on the same set, so read this as a regression check and a comparison, not production accuracy.

## Honest limits

- Customers, catalogue and stock are a small synthetic dataset. Orders and the audit log are saved to a local JSON file (`data/store.json`), not a real database.
- There is no live WhatsApp integration. Orders are entered as text, voice or photo uploads.
- PDF input is not wired in. The three formats are text, voice and photo.
- Voice: one recording is proven end to end (queued for approval for one customer, held for another). Whisper sometimes writes Hinglish speech in Devanagari or even Urdu script, which lowers match scores or breaks quantities, and the agent then asks instead of guessing.
- Marathi was tested as typed text, not as a voice note.
- Matching thresholds were tuned on a 50-line set written by the developer. The working range is narrow (0.75 to 0.77), and bge-m3 scores for in-catalogue and out-of-catalogue lines overlap slightly (lowest in-catalogue 0.73, highest out-of-catalogue 0.75), so a score floor alone is not a perfect separator. Two in-catalogue lines are asked about instead of auto-matched.
- There is no login. Run it locally; do not expose it publicly with a live SIE key.

## Verification

The repository has automated CI for every push and pull request.

- TypeScript check: `pnpm check`
- Tests: `pnpm test`
- Production build: `pnpm build`
- Live SIE evaluation: `pnpm exec tsx scripts/run-all.ts`

The first three checks do not require SIE credentials. The live evaluation runner requires `SIE_API_KEY` in the local `.env` file.

## License

MIT. See [LICENSE](LICENSE).



