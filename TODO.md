# VyaparFlow — Delivery TODO

## [x] Multimodal, multilingual demo intake

The demo must show five cases across at least three input formats and two languages, including WhatsApp-style text, voice-note transcription, handwritten-photo OCR, and PDF purchase order evidence. The case queue must make the format and language visible.

## [x] Structured extraction and messy matching

Each case must render typed fields for customer, channel, language, order date, line items, quantity, amount, and reference fields. At least one messy reference must match correctly with a confidence score; an unclear reference must ask instead of guessing.

## [x] Rule-aware transaction decisions

The agent must show stock, customer credit, outstanding balance, payment behavior, approval threshold, and decision checks. It must support accepted, partial-fill, clarification, and held states with plain-language rationale.

## [x] Localized outbound copy and guardrails

The final message must be shown in the customer's language. Every message must display a guard result. Unsupported claims, unsafe discounts, or money-committing actions must be blocked or held for approval.

## [x] Human approval gate and proof

The demo must keep stock reservation/payment-commit actions pending until a person approves. Every case must expose a proof timeline, evidence references, and structured JSON output.

## [x] SIE integration boundary

The repository must contain an SIE adapter boundary documenting the SIE capabilities used and a deterministic fallback so the demo remains reproducible without private credentials. The fallback must never be described as live SIE.

## [x] README and license

README starts with the four judge comparison lines: Workflow, Input, Action, Proof. It explains the closest product, differentiator, setup, demo path, SIE adapter, and includes the required republish permission line. Repository contains an MIT license.

## [ ] Live connector hardening after hackathon

Replace the synthetic catalog/ledger with real ERP APIs, connect WhatsApp Business Cloud, store original evidence in object storage, and route SIE credentials through managed secrets. This is intentionally outside the synthetic judging demo.
