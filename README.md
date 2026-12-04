# VyaparFlow — Multilingual MSME Transaction Agent

## Infer-a-Thon context

This project is built for **Infer-a-Thon by Geek Room × Superlinked**, a global agentic-AI hackathon with two tracks, a 1–4 person team format, and a prize pool promoted as $1,500 / ₹1.5 lakh+. The official Track 1 problem-statement PDF is the source of truth for the technical rubric; the event announcement reinforces the strategy: build something functional, original, and beyond a basic LLM wrapper, and use SIE meaningfully across the workflow.

The published schedule is: **December 7** submission deadline, **December 12** mentoring round for shortlisted teams, and **December 20** final judging and winner announcements. The event materials also point participants toward the Superlinked Cookbook and SIE Serverless credits; VyaparFlow keeps its SIE integration isolated in `server/sie.ts` so live credentials can be added without changing the evidence-first workflow.

Workflow: a distributor's order desk receives messy WhatsApp messages, voice notes, handwritten chits, and purchase-order PDFs, then checks catalogue, stock, credit, and history before confirming or escalating an order.

Input: WhatsApp-style text, Marathi/Hindi/Hinglish/English voice-note transcripts, handwritten-order photo OCR, and PDF purchase-order extraction.

Action: VyaparFlow extracts a typed order, matches messy references to a catalogue with confidence, applies stock and credit rules, generates a localized guarded reply, and places money- or stock-committing actions behind human approval.

Proof: each case exposes source evidence, extracted fields, match confidence, rule checks, decision rationale, outbound guard result, timeline, and structured JSON.

## Why this project

Indian MSME commerce does not arrive as a clean form. It arrives as “Maggi 12 wala box,” a voice note in Marathi, a photo of a handwritten chit, or a PDF PO forwarded over WhatsApp. VyaparFlow is built for that last mile: it does not silently guess, and it does not claim a transaction is complete when a rule or human approval is still pending.

## Demo

Run the app with:

```bash
pnpm install
pnpm dev
```

Open the managed Preview and select all five cases in the left queue. The demo covers:

1. **Marathi voice note** — messy “Maggi 12 wala box” reference, correctly matched and approval-ready.
2. **Hinglish WhatsApp text** — normal order, ready for approval with an automatic guard pass.
3. **Hindi handwritten photo** — uncertain quantity, asks the buyer instead of guessing.
4. **English PDF PO** — stock shortfall, produces a partial-fill recommendation.
5. **Marathi WhatsApp text** — credit rule breached, holds the order for a human.

Use **Approve reservation** only on the ready or partial cases to show the explicit commit gate and recorded approval state. Approval is enforced server-side at `POST /api/transactions/:caseId/approve`; held and clarification cases return a policy rejection. No real money or stock API is called by the synthetic demo.

## Live SIE integration

`server/sie.ts` now uses the configured Superlinked SIE Serverless endpoint directly, with the API key kept server-side. The live path calls `fastino/gliner2-large-v1` through `/v1/extract/:model` for typed entities from messy order text and `Qwen/Qwen3-Reranker-0.6B` through `/v1/score/:model` to rank each case's catalogue candidates. The returned entity counts, reranking scores, model IDs, and confidence signals are preserved in the proof JSON and transaction trace rather than being discarded.

The adapter also has bounded timeouts, one retry for 429/503 responses, `Retry-After` handling, and response validation. Chat-based decision, translation, and guard routes are model-mapped for SIE, while audio transcription and OCR/document parsing remain explicitly fallback-only for the synthetic five-case demo because no binary media upload is executed by this showcase. If SIE is unavailable, the UI labels the deterministic fixture path as `synthetic-demo`; it never pretends fallback output is live.

## Closest product and differentiation

The closest products are WhatsApp commerce/order-management tools such as WATI and Interakt, plus structured ERP order-entry modules. They are strong at inboxes, broadcasts, templates, and clean forms. VyaparFlow handles what those tools usually leave to an operator: mixed-language multimodal intake, catalogue confidence, explicit no-match/clarification, credit and stock reasoning, guarded localized replies, and an auditable proof chain before commitment.

## Repository structure

- `client/src/pages/Home.tsx` — interactive judge-ready control room.
- `shared/transactions.ts` — five demo cases and typed transaction contract.
- `server/sie.ts` — SIE-compatible adapter and safe fallback boundary.
- `server/transactionEngine.ts` — proof/rule helpers for future API use.
- `server/transactionEngine.test.ts` — executable tests for fallback labeling, no-match behavior, guard checks, and approval-before-commit.
- `server/routers.ts` — public tRPC demo endpoints.
- `plan.md` — design and architecture decisions.
- `TODO.md` — acceptance criteria and delivery status.

## License

MIT. Superlinked has permission to republish this project as an example.
