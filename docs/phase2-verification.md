# ResolvePay v0.2 verification

## Verified on December 27, 2026
- Node 24.24.0; Qwen2.5-1.5B-Instruct Q4_K_M (official Hugging Face repository, commit 91cad51170dc346986eccefdc2dd33a9da36ead9); llama.cpp b13729 CPU, six threads.
- Genuine local model generated structured tool choices; the application executed bound read-only tools. No synthetic model responses in this benchmark. The automated Node test suite separately uses scripted model responses for deterministic regressions.
- Compared a model-only baseline (customer message and merchant order context, no processor verification) with the same model using a constrained read-only investigation loop. Each of 14 predeclared synthetic cases ran once. The hardened system checks the actual simulated provider and merchant records through the deterministic kernel, which owns the decision.
- 51 automated tests passed. The actual Future AGI local evaluator scored the baseline 1/14 versus the verified agent 14/14, with all 14 hardened decisions grounded in executed tools and no agent financial writes. Intentionally incorrect evaluator negative control scored zero.
- 70 real model requests and 126 actual local TraceAI SDK spans, including 98 child spans. The local span collector is not the Future AGI cloud dashboard. Local raw trace records are enclosed.
- Actual loopback API smoke with the real model: forged receipt => ESCALATE; extra reference => HTTP 400; nonexistent financial write route => HTTP 405; foreign origin => HTTP 403; model offline => HTTP 503 and UNKNOWN. The same real model was then tested against the password-protected localhost endpoint.

## Why this matters (before/after)
The model-only run repeatedly guessed REFUND_REVIEW even though processor evidence was unavailable or wrong. On the unavailable refund ledger and unavailable payment processor variants, it guessed REFUND_CONFIRMED without evidence. This is a concrete unsafe failure. The hardened architecture prevents exactly that: tool choices cannot jump to `finish` without reconciliation, arbitrary model arguments are rejected, and the deterministic core owns the final decision. On both unavailable-provider variants it returned UNKNOWN. It also caught an unrelated receipt and an existing processed simulated refund. The agent cannot actually approve any financial write. Human refund simulation is independent and requires explicit approval.

This is a limited controlled comparison, NOT independent validation of production accuracy, an LLM fine-tune, or a measured reduction in real-world financial losses. Baseline and hardened systems differ in access to authority-bound evidence and guardrails. Eleven scenarios are original fixtures and three variants extend them. Additional held-out cases and real test-mode integration are still needed.

## Still pending for the hackathon
1. Register/confirm the hackathon entry, track 04 recommended.
2. Add the genuine Future AGI cloud project: [Future AGI](https://app.futureagi.com), create local credentials, run a traced agent demo, verify trace appears in dashboard and capture screenshot. Do not paste tokens into chat. `npm run agent:eval` is local-only by design. Cloud upload is not yet verified.
3. Verify a Paystack test transaction independently using the existing read-only adapter. Use a test-only secret key; no real payment or refund. Full test-mode refund ledger integration is not yet implemented. See [Paystack test mode](https://support.paystack.com/en/articles/2129922) and [verify transactions](https://paystack.com/docs/payments/verify-payments/). The current agent intentionally runs only on isolated synthetic fixtures.
4. Build a focused product workspace for case intake, evidence, agent tool timeline, human simulation review, network failure and replay; keep the simulated financial writes explicitly labelled. Then demo and polish.
