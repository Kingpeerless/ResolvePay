# ResolvePay v0.3 — UI and end-to-end verification

## What's new
- Case desk with searchable/filterable synthetic inbox, editable customer report, independent evidence ledger, model-selected tool timeline, resolution, customer response, and audit history.
- Human-only simulator control gates action behind a fresh eligible investigation and explicit amount-specific approval. No external refund endpoint, no real money movement. Fault injection: normal, timeout before commit, timeout after commit. Reconciliation resolves the existing intent; repeated replay has exactly one simulated effect.
- Actual recorded Future AGI local evaluation report with per-case comparisons and transparent scope. Cloud dashboard traces are not represented as verified.
- Responsive desktop/phone layout, local-only access, origin and Host checks, strict POST shapes, no inline script or external assets, HTML-escaped data, no new paid services. Model endpoint uses a generated local token. Demo state is in-memory on server restart; durable core recovery was independently verified in v0.1 tests.

## Reproduce
`npm ci --ignore-scripts`, `bash scripts/setup-local-model.sh`, `bash scripts/start-local-model.sh` in one terminal. In another, `npm run serve`. Open http://127.0.0.1:4177. The deterministic Verify records function is available without the local model. The model is an actual Qwen2.5-1.5B-Instruct GGUF running on CPU through llama.cpp, not a mock. To run the browser smoke harness with playwright installed, use `node scripts/browser-smoke.cjs` against running local servers (fresh server state; optional CHROMIUM_PATH for browser executable). Playwright is a verification dependency only, not needed for app runtime.

## Checks
- 55 Node tests passed (core, agent, and server). See phase3-tests.txt.
- Chromium desktop 1440×1050: actual model on paid-not-delivered and forged-receipt; validated resolution, evidence and real step trace.
- Explicit human approval -> timeout after simulated provider commit -> UNKNOWN with no claimed confirmation -> reconcile -> REFUND_CONFIRMED with exactly one effect -> replay -> one effect and one recorded attempt.
- Timeout before commit remains unknown, and server refuses blind retry; case binding, missing approval and forged receipt rejected by API tests.
- Search and filter; actual benchmark table 14 rows; mobile 390×844 no document horizontal overflow; no browser JavaScript exceptions.
- Screenshots in docs/screenshots were captured from the actual rendered app, not a mockup.

## Still pending
Authenticated Paystack test verification and Future AGI cloud trace export; real test provider refund ledger is not integrated. The live public deployment and hackathon submission are not yet done. Use test credentials only, locally, and never send secrets in chat or commit them. No real customer records or production funds.
