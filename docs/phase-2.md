# ResolvePay phase 2 — genuine agent and demonstrable reliability

## Status update, December 27
Real local inference, read-only tool orchestration, Future AGI local evaluations and TraceAI local spans are implemented and verified. See `phase2-verification.md`. Authenticated Paystack TEST verification and Future AGI cloud export still require account setup, followed by the case workspace.

## Ship sequence
1. Obtain a Future AGI account and test-only Paystack access. Create a genuine test transaction and verify it using the read-only adapter. Keep test identity and keys out of the repo.
2. Add a bounded LLM agent using one available model (free tier or existing credits; confirm before significant usage). It interprets English/Pidgin customer messages, asks for missing information, selects read-only investigation tools, and proposes next actions. The deterministic kernel owns money facts and permissions; the model is not allowed to invent status, links, figures, transaction references, or approval. No unrestricted tool calling and no real money operations.
3. Instrument the agent, tool invocations, evidence decisions and validation with TraceAI. Turn on Future AGI tracing from the first actual model run. Export synthetic-only traces, never private records or keys. The tool server holds credentials, not the browser or agent prompts.
4. Add a held-out scenario set with stale screenshots, altered amount, mismatched reference/merchant, malformed tool results, duplicate messages, timeout before and after commit, unavailable provider, malicious instructions embedded in receipts, ambiguous delivery, and legitimate resolution. Keep scenario labels independent of the agent implementation; evaluate case outcomes and tool-call correctness and separately measure unsupported final claims. Record true denominators. Compare real baseline agent v1 to hardened v2; never call deterministic regression scores real-world AI accuracy.
5. Only after the end-to-end agent passes, build a thin case workspace: complaint intake, evidence cards, payment/order/refund timeline, agent tool trace, human review, and live fault simulator. All demo financial writes remain simulated.
6. Prepare contest submission: public repository with reproducible setup, live demo under three minutes, track and stack, hallucination prevention paragraph, screenshots of actual Future AGI traces and evals. No claim of bank account access, refund guarantee, production compliance or deployed payments. Use original work and disclose fixture provenance.

## Demo moment
- A customer reports a missing delivery and supplies a seemingly valid receipt.
- Agent selects tools; payment processor and order ledger disagree, so it pauses with source evidence rather than promising delivery or refund.
- An owner approves a simulated eligible refund. The provider commits then loses the response. Show the unknown case state and audit record.
- Resume/replay, retrieve the existing refund record, and demonstrate exactly one effect; no second refund.
- Showcase a genuine measured baseline-vs-hardened agent run and the Future AGI trace.

## Key boundaries
- Provider-confirmed refund state is not proof a bank customer received funds.
- Merchant-stored transaction reference, exact amount, currency, and customer binding are mandatory.
- A screenshot is customer evidence, not an authoritative provider record.
- Only supported test data, no real payment/refund execution, no production security claims.
- API integration is separate from agent logic: the agent can ask for an operation, not bypass authorization.
