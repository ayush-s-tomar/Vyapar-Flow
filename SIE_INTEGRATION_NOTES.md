# SIE Integration Notes

Verified against the official Superlinked documentation on 03 December 2026.

- SIE Serverless default base URL: `https://api.superlinked.com`.
- Credentials: `SIE_API_KEY` environment variable; use a US-region key for inference.
- Model catalog endpoint: `GET /v1/models` with `Authorization: Bearer <key>`.
- Native extraction route: `POST /v1/extract/:model` with `{items:[{text}],params:{labels,output_schema,instruction}}`.
- Native embedding route: `POST /v1/encode/:model` with `{items:[{text}],params:{output_types}}`.
- Native reranking route: `POST /v1/score/:model` with `{query:{text},items:[{id,text}]}`.
- OpenAI-compatible chat route: `POST /v1/chat/completions` on the SIE gateway.
- OpenAI-compatible transcription route: `POST /v1/audio/transcriptions`.
- JSON responses are requested with `Accept: application/json`.
- Cold models can return 503 with `Retry-After`; live adapter keeps bounded timeouts and falls back safely when live calls fail.

Models available in the configured catalog include `fastino/gliner2-large-v1`, `Qwen/Qwen3-Reranker-0.6B`, `Qwen/Qwen3Guard-Gen-4B`, `Qwen/Qwen3.5-4B`, `BAAI/bge-m3`, and OCR/transcription models.

Sources:
- https://superlinked.com/docs/cloud/quickstart
- https://superlinked.com/docs/cloud/faq
- https://superlinked.com/docs/reference/api
