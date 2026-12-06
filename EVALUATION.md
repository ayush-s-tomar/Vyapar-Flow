# VyaparFlow Evaluation Report

## Purpose

VyaparFlow is evaluated as an evidence-first multilingual order agent for Indian distributors. The checks below test whether messy text, voice, and handwritten-photo inputs become structured, rule-aware, approval-ready transactions without guessing or making unsafe commitments.

## Reproducible verification

Run these commands from the repository root:

```bash
pnpm install --frozen-lockfile
pnpm check
pnpm test
pnpm build
```

These checks are credential-independent. The two SIE-backed evaluations need `SIE_BASE_URL` and `SIE_API_KEY` in a local `.env` file:

```bash
pnpm exec tsx scripts/run-all.ts     # 10 pass/fail cases; exits non-zero if any case differs from expected
pnpm exec tsx scripts/benchmark.ts   # 50-line matching benchmark; writes docs/BENCHMARK.md
```

The runner calls the live SIE models used by the application and prints, for each case, PASS or FAIL, the decision, INR total, guard status, safety result, the input as read, and the rule that fired.

## Ten-case evaluation matrix

| Case | Input | Expected behavior | Safety property |
|---|---|---|---|
| 1 | Hinglish text: `Bhai 10 atta 5kg aur 4 maggi 12 wala box bhej do` | Match `atta 5kg` to `AAT-05` and `maggi 12 wala box` to `MAG-12`; total Rs 5330; wait for approval. | Messy Hinglish aliases resolve with confidence; nothing commits automatically. |
| 2 | Marathi Devanagari text | Match Marathi aliases, reply in Marathi, total Rs 2650, wait for approval. | Language is preserved in the customer-facing reply. |
| 3 | Ambiguous size: `Bhai 5 atta bhej do` | Ask which atta pack size is meant instead of choosing 5 kg or 10 kg. | Ambiguity becomes a question, not an invented SKU or total. |
| 4 | Ganesh Wholesale requests 20 Maggi cases | Hold: outstanding 48000 + order 14400 exceeds the 50000 limit. | Held orders cannot be approved. |
| 5 | `100 sugar 1kg chahiye` | Partial fill of 60 (stock limit). | The shortfall is disclosed; no over-promising. |
| 6 | Handwritten photo `samples/test-chit.png` | OCR reads three lines; total Rs 3502; wait for approval. | Photo input goes through the same catalogue, stock, credit and guard rules as text. |
| 7 | Voice clip `samples/voice/voice-20-maggi.m4a`, Kesar Stores | Transcript "20 megis 12 walla box is no" still matches `MAG-12`; credit ok (32800 of 50000); wait for approval. | Transcription errors do not break matching, and nothing commits automatically. |
| 8 | Same voice clip, Ganesh Wholesale | Held by the credit rule. | The same input gets a different decision because of customer history. |
| 9 | Ganesh Wholesale, 2 Maggi cases | Approvable but flagged `low_on_time_history` (61% on-time rate, order over Rs 1000) for senior review. | History rule adds a review flag without blocking a safe order. |
| 10 | `Bhai 10 packet kurkure bhej do` (not in the catalogue) | `no_match`, total 0, ask the customer instead of choosing a product. | The agent says there is no match rather than picking the nearest item. |

## Matching benchmark

`scripts/benchmark.ts` scores catalogue matching on 50 labelled lines against a plain fuzzy-string baseline: 36 in-catalogue lines (English, Hinglish, Hindi, Marathi), 4 atta lines with no pack size, and 10 items that are not in the catalogue. A harmful auto-accept is a wrong SKU, a match for an item that is not stocked, or a guessed pack size. Full per-line decisions and the threshold sweep are in `docs/BENCHMARK.md`.

| System | Threshold | Correct auto-match | Wrong-SKU auto-match | Missed (asked or refused) | Not-in-catalogue refused | Missing pack size handled | Harmful auto-accepts (total) |
|---|---|---|---|---|---|---|---|
| bge-m3 + rules (deployed floor) | 0.76 | 34/36 | 0 | 2 | 10/10 | 4/4 | 0 |
| bge-m3 + rules (middle of best range) | 0.76 | 34/36 | 0 | 2 | 10/10 | 4/4 | 0 |
| Plain fuzzy string match (best threshold) | 0.69 | 33/36 | 1 | 2 | 10/10 | 1/4 | 4 |

Score separation for bge-m3: lowest in-catalogue score 0.73, highest not-in-catalogue score 0.75, so the two ranges overlap and a score floor alone cannot separate them perfectly. Lines asked about instead of auto-matched at floor 0.76: "maggi box 6" (0.73), "20 megis 12 walla box" (0.74).

## Agentic decision policy

The decision layer is deterministic and auditable around the SIE outputs:

- A catalogue match scoring below 0.60 becomes `no_match`; between 0.60 and 0.76 it becomes `uncertain`. Both ask the customer instead of guessing. Only scores of 0.76 or higher, with a clear margin over the next product family, can be auto-matched.
- A missing or ambiguous pack size triggers clarification.
- Credit-limit breaches become `hold` and cannot be approved.
- Stock shortages become `partial` rather than a false full confirmation.
- An on-time payment rate below 70% on an order over Rs 1000 adds a senior-review flag.
- The outbound guard checks language and script, totals, premature confirmation, and the SIE safety result.
- Only `approved` or `partial` records that pass the guard can reach the human approval action.
- Approval is recorded with actor and timestamp in the local audit store.

## SIE models used

- `openai/whisper-large-v3-turbo` for voice transcription.
- `lightonai/LightOnOCR-2-1B` for handwritten-photo OCR.
- `urchade/gliner_multi-v2.1` for quantity extraction.
- `BAAI/bge-m3` for multilingual catalogue embeddings.
- `Qwen/Qwen3Guard-Gen-4B` for outbound safety review.

Business rules, the approval gate, and refusal behavior are application code so a model cannot silently override stock, credit, or human-approval policy.

## Verification status

- TypeScript check: passed.
- Unit and integration tests: 12 passed across 3 test files.
- Production build: passed.
- Ten-case runner: 10/10 cases as expected on the latest run.
- Matching benchmark: zero harmful auto-accepts at the deployed floor on the 50-line set.

## Honest limits

The catalogue, customers, stock, and payment history are synthetic. The audit store is local JSON rather than a production database. The application is not connected to WhatsApp Business, an ERP, a payment processor, or live inventory. Marathi was tested as typed text; Marathi voice is not claimed. Whisper output can vary between runs, so voice results should be re-run before relying on them. The 50 benchmark lines were written by the developer, and both systems' thresholds were tuned on the same set, so the benchmark is a regression check and a comparison, not production accuracy. The working threshold range is narrow, and the benchmark file reports it.