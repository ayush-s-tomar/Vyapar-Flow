# Security Policy

## Scope

VyaparFlow is a hackathon demonstration of a multilingual distributor order desk. The repository uses synthetic customers, catalogue entries, inventory, and payment history. It is not connected to a live WhatsApp account, ERP, payment processor, or production inventory system.

## Secret handling

Never commit `.env` files, SIE API keys, OAuth credentials, database credentials, or uploaded customer media. Copy `.env.example` to `.env` for local development and keep the populated file untracked. The application reads SIE credentials server-side; do not expose them in browser code, screenshots, logs, README files, or issue reports.

If a key is accidentally exposed, revoke it in the provider console immediately and create a replacement. Do not rely on deleting the file from the latest commit because secrets can remain in Git history.

## Safe demo usage

Run the application locally or behind an authenticated development environment. Do not expose a public deployment with a live SIE key. The approval action is intentionally simulated and should not be treated as a production reservation, payment, or dispatch operation.

## Reporting an issue

Please do not publish credentials, personal customer data, private media, or exploit details in a public issue. Contact the repository owner privately with a minimal reproduction, affected commit, and safe description of the impact.
