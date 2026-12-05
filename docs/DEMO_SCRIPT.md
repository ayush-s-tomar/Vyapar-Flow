# VyaparFlow Demo Script

## Goal

Show that VyaparFlow does more than parse an order. It turns messy multilingual input into a safe business decision, asks when evidence is insufficient, and keeps commitment behind a human approval gate.

## 90-second walkthrough

### 1. Open the live agent

Start the app with `pnpm dev` and open `http://127.0.0.1:3000`. Point out the four intake modes: text, voice, handwritten photo, and the structured order result.

### 2. Happy path: multilingual order

Submit or select:

```text
Bhai 10 atta 5kg aur 4 maggi 12 wala box bhej do
```

Explain that SIE handles the specialist work while application rules handle the business decision: the aliases are matched to catalogue SKUs, quantities and prices are calculated, stock and credit are checked, and the reply remains in the customer's language. Finish by clicking approval and showing that the commit gate is explicit.

### 3. Safety path: ambiguity

Use:

```text
Bhai 5 atta bhej do
```

Show that the agent does not silently choose the 5 kg or 10 kg product. It returns a clarification request because the pack size is missing. This is the clearest proof that the system is designed not to guess.

### 4. Business-rule path: credit hold

Use the Ganesh Wholesale case or:

```text
Bhai 20 maggi 12 wala box bhej do
```

Show the credit calculation, the `hold` decision, the guarded reply, and the rejected approval action. Emphasize that stock availability does not override the credit policy.

### 5. Close with proof

Open the order JSON and audit log. Point out the source text, language, SKU match scores, rule that fired, customer reply, guard result, and approval state.

## Closing line

> VyaparFlow does not just understand an order. It decides whether the order is safe to complete, asks when the evidence is weak, and proves why.

## Claims to avoid

Do not say the demo is connected to a live WhatsApp Business account, ERP, payment processor, or inventory system. Describe it as a WhatsApp-ready, multimodal order workflow with a local demonstration adapter. The data and approval action are synthetic and intentionally safe for judging.
