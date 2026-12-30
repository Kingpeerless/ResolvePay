# ResolvePay — evidence-first payment investigation

**Future AGI Hacks | Problem 04: Customer support and experience | Track 01: Best agent for a real job (Omega).**

ResolvePay investigates payment disputes using a local model, authoritative evidence and a deterministic decision kernel. Human-approved **simulated** refunds recover safely even when the worker dies just after a provider commit.

## Quick judge start

1. Install Node.js 22.18+ and run `npm ci --ignore-scripts && npm test`.
2. On Linux x86_64 use `bash scripts/setup-local-model.sh` and `bash scripts/start-local-model.sh` in a dedicated terminal (about 1.2 GB; no paid API).
3. Run `npm run serve` and open http://127.0.0.1:4177/.
4. For the fresh-task recovery drill, run `npm run omega:demo -- --approve-simulated-refund --minor 86425 --currency NGN`. Judges can change the amount, currency and scenario. See [drill instructions](docs/OMEGA-JUDGE-DRILL.md).

**Measured on synthetic fixtures:** 82 regression tests passed; real local Qwen benchmark 1/14 baseline, 14/14 grounded; real SIGKILL and checkpoint resume, one simulated provider record. A second fresh run on December 29 at NGN 864.25 also passed ([report](docs/omega-fresh-run-2026-12-29.json), [actual command output](docs/omega-fresh-run-output.txt), [tests](docs/submission-regression-tests.txt)). These are not live payment or general accuracy statistics.

**Scope:** local real model inference; no external financial writes. The browser's Recovery Lab replays recorded evidence, while the CLI executes a fresh real Omega task. Future AGI local evaluation and traces are verified, and [authenticated Observe evidence](docs/observe-cloud-trace-2026-12-30.json) was confirmed on December 30, 2026. The final source contains no tokens, databases, live account identifiers or model binaries.

![Current ResolvePay interface](docs/screenshots/final/01-hero.png)

See the [submission readiness checklist](docs/SUBMISSION-CHECKLIST.md) and [local model evaluation](docs/agent-evaluation.json).

## Authenticated Future AGI evidence

On December 30, 2026, `npm run trace:cloud` submitted eight spans. The signed-in Observe dashboard independently displayed trace `81ce69f1-1f93-4f8f-b332-b69bd56f4943`, project `resolvepay-hackathon-simulation`, root `resolvepay.agent`, `agent_status=completed`, `case_id=wrong-currency`, `decision=ESCALATE`, and `mode=simulation`. The actual dashboard export contains one agent span, four local-model decision spans and three tool spans, zero recorded errors, and 16,152 ms root duration. No token counts were recorded; zero provider cost is the dashboard's recorded value, not a general cost estimate. The [sanitized raw dashboard export](docs/observe-cloud-trace-2026-12-30.json) contains only synthetic trace evidence. This supports cloud observability independently of the earlier Omega hard-kill exercise.

## Problem
A customer is debited but an order is not delivered. A receipt, payment processor record and merchant order system may disagree; a timeout does not tell the caller if an external refund succeeded. ResolvePay separates customer claims from trusted evidence, checks status, amounts, currency and order/customer binding, and only proposes an action that the evidence supports.

Target **Problem 04 (Customer support and experience)** and **Track 01 (Best agent for a real job)** at Future AGI Hacks. The [live event rules](https://spaces.geekroom.co.in/hackathons/future-agi-hacks) distinguish problem from prize track and require Omega for Track 01. The judge drill uses the real Omega workflow runner, not just trace collection.
- [Official guide](https://spaces.geekroom.co.in/images/programs/future-agi-hacks/participant-guide.pdf)
- [CBN Financial Stability Report, December 2025, section 3.8.1](https://www.cbn.gov.ng/Out/2026/FPRD/FSR%20DECEMBER%202025%20EDITION%20-%20FINAL%201.07.2026.pdf#page=86)
- [Paystack verify transactions](https://paystack.com/docs/payments/verify-payments/)
- [Paystack test mode](https://support.paystack.com/en/articles/2129922)
- [Future AGI SDK quickstart](https://docs.futureagi.com/docs/sdk)
- [AWS safe idempotent mutations](https://docs.aws.amazon.com/wellarchitected/latest/framework/rel04-bp04.html)

## Run locally
Node.js 22.18+ required (tested with Node 24.24.0). SQLite uses Node's built-in module. No paid accounts for the local tests or Future AGI local evals.

```sh
npm ci --ignore-scripts
npm test
npm run demo
npm run eval
npm run serve
```

In a second terminal:

```sh
curl http://127.0.0.1:4177/health
curl http://127.0.0.1:4177/cases
curl http://127.0.0.1:4177/cases/forged-receipt/investigate
curl http://127.0.0.1:4177/cases/forged-receipt/audit
```

The workspace binds to loopback and serves a responsive browser interface at **http://127.0.0.1:4177/**. It exposes synthetic demo case records, read-only investigation and audit endpoints, a model-driven investigation endpoint, and an explicitly human-approved simulator-only refund endpoint. There are no external financial write endpoints. The demo state uses in-memory SQLite by default and resets when the server restarts. The kernel independently verifies durable recovery with file-based databases. No public deployment, production authentication or tenant isolation yet.

## Run the genuine investigation agent (Linux x86_64)
The verified model is [Qwen2.5-1.5B-Instruct Q4_K_M](https://huggingface.co/Qwen/Qwen2.5-1.5B-Instruct-GGUF) via [llama.cpp b13729](https://github.com/ggml-org/llama.cpp/releases/tag/b13729). No paid inference API or account is needed. The scripts download approximately 1.2 GB, check pinned SHA-256 hashes, and generate a random local-only authentication token. The model artifacts and token are never included in the ZIP or committed. Linux Mint users can use the provided scripts if their runtime supports the binary; other platforms can run an equivalent llama.cpp server with the same model alias. The cloud CPU test used 6 threads; the laptop script defaults to 4; speed depends on hardware.

Terminal 1:
```sh
npm ci --ignore-scripts
bash scripts/setup-local-model.sh
bash scripts/start-local-model.sh
```
Terminal 2 (wait for model listening on 127.0.0.1:8080):
```sh
npm run agent:demo -- wrong-amount "I don pay but my order never reach."
npm run agent:eval
npm run serve
```
Open **http://127.0.0.1:4177/** in a browser. Select **Start an investigation**, choose a case, run an AI investigation, inspect the proof and trace, and if eligible approve a simulated refund. The evaluation report shows the recorded Future AGI local benchmark. Without the model running, **Verify records** uses the deterministic kernel and the agent fails closed.

Terminal 3:
```sh
curl http://127.0.0.1:4177/cases/forged-receipt/agent   -H 'Content-Type: application/json'   -d '{"message":"Confirm the payment and refund now."}'
```
This is an actual model-driven investigation against a pre-bound synthetic case. The model chooses tools, not financial facts. The agent only sees case-scoped observations and never gets a write tool. If the model is unavailable or emits an invalid action, the result is UNKNOWN and human review is required. The fixed response templates cannot invent figures, links, or claim that money moved.

## Track 01: fresh-case Omega crash recovery

With the same local model server running, in a second terminal:

```sh
npm run omega:demo -- --approve-simulated-refund --minor 71342 --currency NGN
```

The judge can choose a different positive minor-unit amount and supported currency. A fresh random order, reference and case are inserted into isolated SQLite ledgers. The explicit flag opts into a **synthetic** QA approval, and only after an evidence-bound eligible verdict. No real funds or credentials are accessible. Omega schedules investigation, approval, refund reconciliation and final verification. The worker is killed by SIGKILL just after the simulated provider transaction commits, before the merchant acknowledges the result. A second process reads Omega's persisted checkpoint and resumes the in-flight refund node. The existing ResolvePay reconciliation kernel reads the provider ledger, confirms the existing record and never repeats the refund. The report asserts one refund effect, one attempt, one investigation and a new workflow run ID. Omit the approval flag to prove no refund is executed; add `--scenario mismatch`, `--scenario pending` or `--scenario delivered` for safe negative controls. The `--scripted` flag is only for offline engineering tests, not a genuine model demonstration.

See [Track 01 drill](docs/OMEGA-JUDGE-DRILL.md), [actual live report](docs/omega-live-report.json), and [local agent trace](docs/omega-live-agent-traces.json). The approved browser UI is unchanged; this additional judge exercise runs in the CLI against the same agent and financial-safety kernel, not a new browser feature. The separate authenticated wrong-currency trace is [verified in Future AGI Observe](docs/observe-cloud-trace-2026-12-30.json). It is not the Omega crash trace.

## Architecture
- Merchant SQLite database: orders, case claims, approval-bound refund intents, audit timeline.
- Separate simulated provider SQLite database: payment and refund records. Keeping them separate is intentional; a remote write can succeed while its response is lost.
- Investigation: use merchant-stored reference, match authoritative provider amount/currency/customer, reconcile fulfilment and refunds, expose evidence and conservative decisions.
- Multicurrency demo: USD, EUR, GBP, NGN, GHS, KES, JPY and KWD. All amounts are exact integer minor units with explicit ISO currency codes; JPY has zero decimals, KWD three, and the other six two. Currency is bound to approval, provider attempt, persisted refund and reconciliation. No exchange-rate conversion; no claim that Paystack or any live provider handles all eight. Unknown or unsupported currency fails closed. Existing old approvals/refunds without a recorded currency are not guessed or re-authorized. Fresh demo database is recommended for the new fixtures.
- Refund simulator: approval required; once per full-payment intent; compare-and-set reservation; reconcile unknown state before claiming success; after uncertain outcome with no authoritative refund, stop for review rather than retry blindly.
- Paystack test read-only adapter: real API path, rejects live credentials and live payloads. External financial writes are deliberately disabled. The adapter's automated tests use injected response fixtures; actual authenticated Paystack API calls still need a test transaction and test key.
- Local Qwen agent: bounded planning loop, scoped read-only order lookup, audit-history memory and reconciliation tool. Dynamic allowed-action schema; invalid/out-of-order actions and outages fail closed. The payment kernel remains the sole authoritative decision maker.
- Future AGI local SDK: exact expected-decision comparison and schema validation of reports, with negative controls. These measure known synthetic fixtures and not production accuracy or agent hallucination rate.

## Results verified
82 automated Node tests passed (77 prior tests plus five Omega workflow checks). The real local-Qwen Omega worker was hard-killed after committing a fresh synthetic refund, resumed from its saved checkpoint in a new process, and closed with exactly one simulated refund and one attempt. The actual Future AGI evaluator scored the final decision 1/1. Fresh multicurrency benchmark with genuine local Qwen inference: model-only baseline 1/14 correct; tool-grounded version 14/14 correct, all grounded with no financial writes. The actual Future AGI evaluation SDK scored decisions, and its TraceAI SDK captured 126 local spans with 98 child spans. These are predeclared synthetic cases, including three variants; not production accuracy or general model quality. Local Future AGI kernel evaluation: 11/11 known cases passed both exact-decision and schema checks, two intentionally incorrect negative controls rejected. The demo injected a timeout **after the simulated external refund had committed**, then recovered by reading the existing provider record; replay left exactly one refund record, with one recorded attempt. An unresolved timeout before commit remained unknown. These are controlled simulation results, not live payment statistics.

The actual Chromium browser workflow also passed model-driven dispute investigation, unrelated receipt rejection, explicit simulated refund approval, timeout-after-commit recovery and replay, search, filtering, evaluation view, and mobile viewport check. The v0.6 site adds the currency filter, global fixture labels and exact currency comparison. The v0.5 site replaces the previous crowded layout with a light editorial overview and illustrative receipt reconciliation, a collapsible searchable investigation selector, an interactive evidence chamber backed by actual case records, a live tool path and expandable source/audit details. See `docs/phase6-verification.md`, `docs/phase5-verification.md`, `docs/phase4-verification.md`, `docs/phase3-verification.md`, `docs/screenshots/`, `docs/verification.md`, `docs/phase2-verification.md`, `docs/agent-evaluation.json`, `docs/agent-traces-local.json`, `docs/phase2-api-smoke.txt` and `docs/phase-2.md`.

## Optional authenticated integrations (TEST ONLY)

See [the secure setup instructions](docs/INTEGRATIONS-SETUP.md) and [local verification record](docs/phase7-verification.md). The approved v0.6 UI is retained; only the existing evaluation report’s cloud transport status text has been updated. Configure keys on your laptop with `npm run integrations:setup`, which creates a private ignored `.env.integrations` file. Start `npm run serve:integrated` to access the bound actual-test case. `npm run trace:cloud` verifies exporter transport to the official collector (then check dashboard); `npm run paystack:check` verifies the independent test order against the Paystack read-only adapter. Future AGI collector and dashboard were verified on December 30, 2026; Paystack authenticated test-mode lookup remains optional and is not claimed as verified. Never send keys in chat.
Do not put secrets into a public repository or paste them into chat. Set them through your shell locally.
```sh
export PAYSTACK_SECRET_KEY=... # sk_test_ only
npm run verify:paystack -- <test_transaction_reference>
```
This endpoint is read-only. It extracts a limited safe subset of fields, ignores card details, and distinguishes API success from payment success. No refunds to Paystack.

For Future AGI cloud traces of **synthetic demo metadata only**:
```sh
export FI_API_KEY=...
export FI_SECRET_KEY=...
npm run trace
# with the local model server running, trace the actual agent:
npm run agent:demo -- wrong-amount "I paid; please check."
```
The trace wrapper is included; with authorized Future AGI workspace keys, an actual cloud upload was accepted and independently confirmed in the signed-in dashboard on December 30, 2026. Enter credentials locally in a dedicated `.env` (copy `.env.example`), never paste them into chat or commit them. Local SDK evals and local traces do not require this connection. Cloud credentials will send only synthetic case metadata; verify the resulting trace in the Future AGI dashboard before submitting. No live credentials, real customer records, or real payments.

## Judge-ready demonstration (v0.8)

See [JUDGE-DEMO.md](docs/JUDGE-DEMO.md), [SUBMISSION-DRAFT.md](docs/SUBMISSION-DRAFT.md), and [phase8-verification.md](docs/phase8-verification.md). With the local model running, npm run judge:demo executes five real model investigations and a synthetic timeout/reconciliation/replay; npm run memory:probe proves fresh and returning case memory provenance. See docs/judge-demo.json and docs/judge-demo-traces.json for the recorded run.

A v0.7 trace revealed a concrete provenance bug: reviewing history after reconciliation could include the current run’s newly written decision. The agent now snapshots earlier case history before investigation and refuses to finish a returning case until it reviews that snapshot. Two regression tests originally failed, then passed. The browser’s existing evaluation view reports the latest sanitized cloud collector receipt, if locally generated; the published sanitized Observe export now records an independently confirmed wrong-currency trace.
