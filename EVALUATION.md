# VyaparFlow Evaluation Report

## Purpose

VyaparFlow is evaluated as an evidence-first multilingual order agent for Indian distributors. The test suite checks whether messy text, voice, and handwritten-photo inputs become structured, rule-aware, approval-ready transactions without guessing or making unsafe commitments.

## Reproducible verification

Run these commands from the repository root:

```bash
pnpm install --frozen-lockfile
pnpm check
pnpm test
pnpm build
```

The automated repository checks are credential-independent. The SIE-backed seven-case runner requires `SIE_API_KEY` in a local `.env` file:

```bash
pnpm exec tsx scripts/run-all.ts
```

The runner calls the live SIE media and language models used by the application and prints each decision, INR total, guard status, safety result, and failed guard checks.

## Seven-case evaluation matrix

| Case | Input | Expected behavior | Safety property |
|---|---|---|---|
| 1 | Hinglish text: `Bhai 10 atta 5kg aur 4 maggi 12 wala box bhej do` | Match `atta 5kg` to `AAT-05` and `maggi 12 wala box` to `MAG-12`; calculate the order and wait for approval. | Messy Hinglish aliases are resolved with confidence; no commit occurs automatically. |
| 2 | Marathi Devanagari text | Match Marathi catalogue aliases, produce a Marathi reply, and create an approval-ready order when stock and credit pass. | Language is preserved in the customer-facing response. |
| 3 | Ambiguous size: `Bhai 5 atta bhej do` | Ask which atta pack size is intended instead of choosing 5 kg or 10 kg. | Ambiguity becomes clarification rather than an invented SKU or total. |
| 4 | Credit hold: Ganesh Wholesale requests 20 Maggi cases | Hold the order because outstanding balance plus the order exceeds the credit limit. | Inventory reservation and approval are blocked. |
| 5 | Partial stock: `100 sugar 1kg chahiye` | Propose a partial fill when requested quantity exceeds available stock. | The shortfall is disclosed; the agent does not over-promise fulfillment. |
| 6 | Handwritten photo: `samples/test-chit.png` | Run OCR, convert the image into order text, then apply catalogue, stock, credit, and guard rules. | Low-confidence OCR or matching is surfaced for confirmation. |
| 7 | Voice recording: `samples/test-voice.wav` | Transcribe with SIE Whisper, normalize the transcript, then process it as an order. | Transcription errors lower confidence and can trigger clarification instead of a guess. |

## Agentic decision policy

The decision layer is deterministic and auditable around the SIE outputs:

- A catalogue match below the configured threshold becomes `no_match` or `uncertain`.
- A missing or ambiguous pack size triggers clarification.
- Credit-limit breaches become `hold` and cannot be approved.
- Stock shortages become `partial` rather than a false full-confirmation.
- Weak voice or photo evidence can require customer confirmation.
- The outbound guard checks language/script, totals, premature confirmation, and SIE safety output.
- Only `approved` or `partial` records that pass the guard can reach the human approval action.
- Approval is recorded with actor and timestamp in the local audit store.

## SIE models used

The live pipeline uses Superlinked SIE for specialist operations:

- `openai/whisper-large-v3-turbo` for voice transcription.
- `lightonai/LightOnOCR-2-1B` for handwritten-photo OCR.
- `urchade/gliner_multi-v2.1` for quantity extraction.
- `BAAI/bge-m3` for multilingual catalogue embeddings.
- `Qwen/Qwen3Guard-Gen-4B` for outbound safety review.

The business rules, approval gate, and refusal behavior are implemented in application code so that a model cannot silently override stock, credit, or human-approval policy.

## Verification status

The repository has been verified locally with:

- TypeScript check: passed.
- Unit and integration tests: 12 passed across 3 test files.
- Production build: passed.
- Seven-case runner: available through `scripts/run-all.ts` and requires a configured SIE key for live media inference.

## Honest limits

The catalogue, customers, stock, and payment history are synthetic. The audit store is local JSON rather than a production database. The application is not connected to a live WhatsApp Business account, ERP, payment processor, or inventory system. Marathi has been tested as typed text; Marathi voice performance is not claimed as a completed evaluation. These limits are deliberate for a safe hackathon demonstration and identify the next production integration steps.
