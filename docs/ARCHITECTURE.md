# VyaparFlow Architecture

```text
Messy text / voice / handwritten photo
                 |
                 v
       SIE specialist models
  Whisper · LightOnOCR · GLiNER
        · bge-m3 · Guard
                 |
                 v
        Typed order evidence
  customer · lines · quantities · scores
                 |
                 v
       Deterministic policy layer
   catalogue · stock · credit · history
                 |
       +---------+----------+
       |                    |
       v                    v
  approval-ready       clarification / hold
       |                    |
       +---------+----------+
                 v
        Guarded customer reply
                 |
                 v
       Human approval gate
                 |
                 v
       Audit record + order JSON
```

## Responsibilities

**Superlinked SIE** performs specialist perception and language tasks: speech transcription, image OCR, quantity extraction, multilingual embeddings, and outbound safety review. The model names and live calls are visible in the repository's `server/agent.ts`, `server/media.ts`, and `server/guard.ts` modules.

**Application code** owns business policy. It decides whether a catalogue match is clear enough, whether pack size is explicit, whether stock is sufficient, whether credit is within limit, and whether a human approval is required. This prevents a model from silently overriding a business rule.

**The approval gate** is server-side. Held, unclear, blocked, or guard-failing orders cannot be approved. Approval records include the actor and timestamp.

**The proof layer** keeps the extracted text, line-level match scores, decision reasons, customer reply, guard checks, and approval state together so a judge or operator can inspect why the agent acted.

## Production extension

A production deployment would connect the intake adapter to WhatsApp Business webhooks, replace the local JSON store with a database, and place the approval gate before an ERP reservation or payment workflow. Those integrations are intentionally outside this hackathon demo.
