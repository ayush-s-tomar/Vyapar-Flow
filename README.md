# VyaparFlow

**Workflow:** A distributor receives a messy WhatsApp order (text, voice note or photo of a handwritten chit) and turns it into an approved sales order.

**Input:** Hinglish, Hindi and Marathi text; voice notes (wav/ogg/mp3); photos of handwritten lists (png/jpg).

**Action:** Read the input, match each line to the catalogue, check stock and credit, reply in the customer's language, then wait for a human to approve before anything is committed.

**Proof:** Run `pnpm exec tsx scripts/run-all.ts` to see 7 cases (text, voice, photo; approve, partial, clarify, hold) with SIE match scores and guard results. The `/live` page shows the same for any input, plus an audit log.

> Superlinked has permission to republish this project as an example.

## How it works

| Step | What happens | SIE model |
|---|---|---|
| Voice to text | Voice note is transcribed | `openai/whisper-large-v3-turbo` |
| Photo to text | Handwritten chit is read | `lightonai/LightOnOCR-2-1B` |
| Quantity extraction | Pulls quantities from each line | `urchade/gliner_multi-v2.1` |
| Catalogue match | Multilingual embeddings against product names and aliases | `BAAI/bge-m3` |
| Outbound guard | Safety check on the reply before it can be sent | `Qwen/Qwen3Guard-Gen-4B` |

Rules in plain code (not a model):
- Pack size is explicit. "5kg" picks the 5 kg atta. "5 atta" with no size gets a clarifying question, never a guess.
- Credit: if outstanding + order exceeds the limit, the order is **held**.
- Stock: if stock is short, the order is **partially filled**.
- Low-confidence voice or photo reads (match score under 0.75) **ask the customer to confirm** instead of proceeding.
- Guard: the reply must match the customer's language and script, include the right total, and never confirm a held or unclear order. Qwen3Guard must also pass. If the guard is unavailable, it fails closed.
- Human gate: nothing becomes `approved` without a person clicking Approve. Held, unclear and blocked orders cannot be approved. Every action is written to an audit log.

## Run it

```
pnpm install
# .env needs SIE_API_KEY (get $20 credits at console.superlinked.com)
pnpm dev   # http://127.0.0.1:3000
pnpm exec tsx scripts/run-all.ts
```

## Closest existing product

Voice-AI order-taking for Indian FMCG distribution, such as the Bizom + SquadStack.ai kirana ordering service, and WhatsApp commerce tools such as DoubleTick. These mostly capture an order in one channel. VyaparFlow differs by handling text, voice and handwritten photos in one pipeline, showing the evidence for each decision (match scores, rule fired), refusing to guess on ambiguous items, and enforcing credit, stock and human-approval gates before any money commits.

## Honest limits

- Orders, customers and stock are a small synthetic catalogue; records live in memory and reset on restart.
- PDF input is not wired in. The three formats are text, voice and photo.
- Whisper can mishear fast Hinglish speech. In our test the transcript was too noisy to match confidently, so the agent asked for clarification rather than guessing. That is deliberate.
- The older dashboard at `/fixtures` shows fixture cases from the first prototype. The real pipeline is `/live`.

## License

MIT. See LICENSE.



