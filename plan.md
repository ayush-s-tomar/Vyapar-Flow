# VyaparFlow — Track 1 Build Plan

## Product thesis

VyaparFlow is an agentic order-to-cash desk for Indian MSMEs. It turns the messages people actually send—WhatsApp text, voice notes, photographed handwritten chits, and PDF purchase orders—into structured, approval-ready transactions without retyping.

The demo focuses on a distributor selling packaged goods to kirana stores. The agent extracts fields, resolves messy product/customer references, checks stock and customer credit, decides what can happen, writes a reply in the buyer's language, runs an outbound guard check, and emits JSON plus an evidence timeline.

## Hackathon acceptance mapping

- **Three input formats:** WhatsApp-style text, voice note transcription, handwritten-photo OCR, and PDF purchase order.
- **Two or more languages:** English, Hindi, Hinglish, and Marathi cases are included.
- **Structured records:** customer, channel, language, order date, line items, quantities, catalogue codes, unit prices, totals, confidence.
- **Messy matching:** product aliases such as “Maggi 12 wala box” and “atta 5kg” resolve to catalogue entries with confidence and evidence.
- **Uncertainty:** a low-confidence handwritten quantity produces a clarification instead of a guess.
- **Rules and history:** stock, credit limit, outstanding balance, past payment behavior, and approval thresholds drive decisions.
- **Language reply + guard:** customer-facing copy is localized and annotated as guard-passed or blocked.
- **Human approval:** money-committing or stock-reserving actions remain pending until approved.
- **Proof:** every case shows source, extraction, matching, rules, message, guard result, JSON, and timeline.

## Architecture

- **Frontend:** React + TypeScript + Vite, using a dense operations-console layout. The page is intentionally demo-first: a judge can select a case and understand the full workflow without signing in.
- **Backend:** Express + tRPC entrypoint. `server/sie.ts` is an SIE-compatible adapter boundary; it uses SIE when `SIE_BASE_URL` and `SIE_API_KEY` are configured, and a deterministic demo fallback for judging reliability.
- **Shared contract:** `shared/transactions.ts` defines typed transaction records, catalogue matches, rule checks, decisions, messages, and five demo cases.
- **Evidence-first model:** each case stores both the user-facing result and the internal proof objects. The UI renders the proof instead of hiding it behind a chat bubble.
- **No-money-by-default:** the demo never calls a real payment or inventory API. Approval changes an in-memory UI state and records the actor/time; a production adapter would call the ERP/WhatsApp provider after approval.

## Design direction: Monsoon Signal

- **Other considered styles:** Ledger Noir (0.07); Paper Circuit (0.06); Monsoon Signal (0.87).
- **Design movement:** high-contrast field-operations console: resilient, practical, and calm under messy inputs.
- **Core principles:** evidence before confidence; status is visible at a glance; every automation has a human escape hatch; local language is a first-class UI surface.
- **Color philosophy:** deep indigo and ink provide trust and focus; monsoon teal signals healthy automation; saffron marks attention and policy friction; warm off-white keeps document evidence legible.
- **Layout paradigm:** a three-rail control room: case queue on the left, decision narrative in the center, proof rail on the right. Avoid generic centered cards and chatbot bubbles.
- **Signature elements:** stepped workflow rail, colored rule chips, and a “confidence / proof” side panel with monospaced JSON.
- **Interaction philosophy:** selecting a case updates the entire evidence chain; approval is explicit and visually distinct from viewing; “ask instead of guess” is treated as a success state.
- **Animation:** short 150–220ms transitions for panel changes and status updates; no looping decoration; approval and guard results should feel deliberate.
- **Typography system:** IBM Plex Sans for UI text; IBM Plex Mono for IDs, confidence scores, and JSON. Strong numeric hierarchy for totals and policy values.
- **Brand essence:** “The last-mile transaction desk for businesses that run on imperfect inputs.” Personality: grounded, decisive, accountable.
- **Brand voice:** headlines say what happened, not what the software is. Example: “3 orders ready. 1 needs a human.” CTA copy: “Open proof” and “Approve reservation,” never “magic” or “AI-powered.”
- **Wordmark / mark:** a compact split-arrow mark suggesting messy input converging into a clean ledger row.
- **Signature brand color:** monsoon teal `#19B6A5`.

## Main modules

- `shared/transactions.ts`: demo cases and shared types.
- `server/sie.ts`: SIE capability adapter boundary with safe fallback.
- `server/transactionEngine.ts`: rule and proof helpers for future API use.
- `server/routers.ts`: health-safe public `transactions` endpoints for demo integration.
- `client/src/pages/Home.tsx`: interactive five-case control room.
- `client/src/index.css`: Monsoon Signal visual system.
- `public/manus-routes.json`: route manifest for the managed preview.

## Future real integrations

1. WhatsApp Business Cloud API or Gupshup for inbound/outbound messages.
2. SIE Serverless for transcription, OCR/document-to-markdown, structured extraction, embeddings/reranking, translation, decide, and guard.
3. ERP connector for live catalogue, stock, ledger, and customer credit.
4. Signed evidence storage for original media, extracted artifacts, and approval receipts.

## Closest product and differentiation

The closest category products are WhatsApp commerce/order-management tools such as **WATI** and **Interakt**, plus ERP order-entry modules. Those products generally optimize message inboxes, broadcasts, templates, or structured order forms. VyaparFlow's differentiator is the decision layer for Indian MSME reality: mixed-language multimodal inputs, no-match behavior, catalogue confidence, credit/stock reasoning, localized replies, guarded outbound copy, and proof that a human can approve.

Superlinked has permission to republish this project as an example.
