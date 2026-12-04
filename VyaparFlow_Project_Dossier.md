# VyaparFlow
## Multilingual MSME Transaction Agent

**Infer-a-Thon · Track 1: Agentic Businesses in India**  
**Submission-ready project dossier · 03 December 2026**

---

## Event context and build strategy

Infer-a-Thon is organized by Geek Room × Superlinked as a global agentic-AI hackathon with a 1–4 person team format and a promoted prize pool of $1,500 / ₹1.5 lakh+. The official problem-statement PDF is the source of truth for this submission's Track 1 requirements. The event announcement adds useful strategic guidance: build a functional product rather than a prompt wrapper, prioritize originality, use SIE meaningfully, and treat the Superlinked Cookbook as a starting point rather than something to copy.

The published schedule is December 7 for submission, December 12 for mentoring shortlisted teams, and December 20 for final judging and winner announcements. VyaparFlow is designed for that judging format: one Preview screen, five cases, visible evidence, explicit approval gates, and a short demo script that proves both the happy path and the refusal/clarification paths.

## 1. Problem Statement

Most workflow software expects a clean form, one language, and an API on the other end. Indian MSME commerce rarely arrives that way. A distributor's order desk receives a WhatsApp thread, a Marathi voice note, a photo of a handwritten chit, or a long purchase-order PDF. The catalogue aliases, credit rules, stock exceptions, and customer history often live in the operator's head.

The challenge is to build an agent that takes this messy, multilingual input and turns it into a finished transaction—or one that is ready for a person to approve—without anyone retyping anything. The agent must use SIE, read at least three input formats and two languages, emit structured records, match messy references with confidence, make a rule-aware call, reply in the other person's language, guard every message, hold money-committing actions for approval, and prove that it got the decision right.

## 2. Solution

VyaparFlow is an evidence-first order-to-cash desk for distributors serving kirana stores. It converts messy input into a typed transaction, makes the decision visible, and keeps the proof next to the action.

The workflow is:

1. **Receive:** accept a WhatsApp-style message, voice-note transcript, handwritten-photo OCR, or PDF purchase order.
2. **Understand:** extract the customer, date, reference, line items, quantities, amounts, and requested delivery date.
3. **Match:** resolve phrases such as “Maggi 12 wala box,” “atta 5kg,” or Marathi category aliases to catalogue SKUs with a confidence score.
4. **Decide:** check stock, customer credit, outstanding balance, payment history, partial-fill policy, and approval thresholds.
5. **Respond:** write the reply in Hindi, Hinglish, Marathi, or English, while disclosing uncertainty, shortfalls, or approval requirements.
6. **Guard:** verify that the outbound message does not invent a price, over-promise stock, hide a credit breach, or claim a reservation that has not happened.
7. **Commit safely:** every stock- or money-committing order waits for a human approval. The server-side approval endpoint is idempotent and rejects held or clarification cases.
8. **Prove:** emit structured JSON, evidence references, rule results, message text, guard checks, and a timeline.

## 3. What is implemented

The repository contains a managed React/Express application with a judge-ready control room. The left rail contains five synthetic but realistic cases. Selecting one updates the full evidence chain: source input, structured extraction, catalogue matching, rule checks, decision explanation, localized reply, guard result, audit timeline, JSON, and human approval action.

The SIE boundary is isolated in `server/sie.ts` and now uses the configured SIE Serverless API directly. `fastino/gliner2-large-v1` is called through `/v1/extract/:model` for order entities, and `Qwen/Qwen3-Reranker-0.6B` is called through `/v1/score/:model` for catalogue ranking. The resulting entity counts, ranking scores, model IDs, and confidence signals are preserved in the transaction proof. Chat-based decision, translation, and guard model routes are also mapped, while binary audio/OCR paths remain fallback-only in this text-fixture showcase. The adapter has an 18-second timeout, one bounded retry for 429/503 responses, `Retry-After` handling, and safe JSON validation. If SIE is unavailable, the demo clearly labels the deterministic fixture path as `synthetic-demo` and never pretends a live model ran.

The five cases intentionally cover the judging rubric:

| Case | Input format | Language | Decision | Proof highlight |
| --- | --- | --- | --- | --- |
| Kesar Stores | Marathi voice note | Marathi | Ready for approval | “मॅगी बारा वाला बॉक्स” → `MAG-12` at 98% confidence |
| Shivam Kirana | WhatsApp text | Hinglish | Ready for approval | Clean extraction, stock and credit pass |
| Om Sai General Store | Handwritten photo | Hindi | Clarification | “चीनी 5??” stays unresolved; agent asks 5 or 8 instead of guessing |
| Narmada Retail Hub | PDF purchase order | English | Partial fill | Stock shortfall is disclosed; 24 of 40 Maggi cases proposed |
| Ganesh Wholesale | WhatsApp text | Marathi | Held | ₹3,200 over credit limit; reservation blocked |

## 4. Closest existing product and differentiation

The closest products are WhatsApp commerce and order-management platforms such as WATI and Interakt, plus structured ERP order-entry modules. They are strong at inboxes, broadcasts, templates, and clean forms.

VyaparFlow handles the decision layer those products typically leave to an operator: multimodal mixed-language intake, messy catalogue references, explicit no-match and clarification behavior, stock and credit reasoning, localized replies, guarded outbound claims, and a proof chain that makes human approval safe.

## 5. Architecture

```text
WhatsApp / Phone / Paper / PDF
             |
             v
  SIE adapter boundary
  transcribe · OCR · extract
  embed/rerank · translate · guard
             |
             v
 Typed transaction + confidence scores
             |
             +--> Catalogue + customer ledger matching
             +--> Stock + credit + history rules
             +--> Decision: approve / partial / clarify / hold
             |
             v
 Guarded localized message + approval gate
             |
             v
 JSON + evidence timeline + audit log
```

### Code map

- `client/src/pages/Home.tsx` — control room UI and five-case interaction.
- `client/src/index.css` — Monsoon Signal visual system.
- `shared/transactions.ts` — typed transaction contract and demo evidence.
- `server/sie.ts` — live SIE model routes, bounded retries, trace preservation, and safe fallback boundary.
- `server/transactionEngine.ts` — processing/tracing helper for future live APIs.
- `server/routers.ts` — public tRPC demo endpoints.
- `plan.md` — product, architecture, and design decisions.
- `TODO.md` — acceptance criteria and post-hackathon hardening.

## 6. Demo / output walkthrough

1. Start the app with `pnpm install` and `pnpm dev`.
2. Open the managed Preview. The default screen is the **Control room**.
3. Click **Run agent**. The status line changes from “Synthetic demo mode” to a completed evidence refresh.
4. Select **Marathi voice note**. Show the source audio waveform, transcript preview, `MAG-12` catalogue match at 98%, stock and credit passes, Marathi reply, and the approval button.
5. Select **Hindi handwritten photo**. Point to the “5??” OCR line, 54% confidence, and the clarification reply. This is the key “ask instead of guess” case.
6. Select **English PDF PO**. Point to the stock rule and the partial-fill proposal. The message discloses 24 available Maggi cases and 16 pending replenishment.
7. Select **Marathi credit hold**. Point to the failed credit rule and the disabled reservation action. The agent does not reserve stock even though stock is available.
8. Click **View JSON** in any case. The structured output shows the transaction ID, decision, language, totals, matches, unresolved fields or shortfall, guard result, and approval state.
9. Click **Approve reservation** on the ready case or **Approve split reservation** on the partial case. The UI calls the server-side approval endpoint, records the approval actor/time, and changes the workflow rail to **Approved**. Try the credit-held case to see the server reject the commit.

Expected result: judges can verify the input, extraction, match, rule, message, guard, approval, and proof chain without reading a hidden prompt or trusting a model's unsupported claim.

## 7. Safety and production path

The demo never calls a real payment processor, WhatsApp account, or inventory system. The commit action is intentionally simulated in memory. In production, the same approval gate would sit before ERP stock reservation and payment/credit commitment; original files would be stored in a signed evidence vault; and SIE credentials would be managed as server-side secrets.

The agent is designed to fail visibly. A low-confidence quantity becomes a question. A credit breach becomes a hold. A stock shortfall becomes a partial-fill proposal. A guard review blocks the outbound claim rather than silently rewriting the decision.

## 8. Run and verify

```bash
pnpm check
pnpm test
pnpm build
pnpm dev
```

Health check:

```bash
curl http://127.0.0.1:3000/api/health
# {"status":"ok"}
```

Route manifest:

```bash
curl http://127.0.0.1:3000/manus-routes.json
```

The safety tests cover SIE fallback labeling, unknown catalogue references returning `no_match`, rejection of credit-held approvals, guard evaluation, and approval records for commit-capable transactions.

The repository is MIT licensed. **Superlinked has permission to republish this project as an example.**
