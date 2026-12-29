# Future AGI Hacks: judge demo (2–3 minutes)

Problem 04 — Customer support and experience. Proposed prize Track 01 — Best agent for a real job (Omega). [Official hackathon](https://spaces.geekroom.co.in/hackathons/future-agi-hacks) · [Participant guide](https://spaces.geekroom.co.in/images/programs/future-agi-hacks/participant-guide.pdf). Deadline January 7, 2027, 11:59 PM IST (7:29 PM WAT); registration closes December 31, 7:29 PM WAT.

## Before recording
1. Extract the project and install dependencies: npm ci --ignore-scripts.
2. Start local inference: bash scripts/setup-local-model.sh then bash scripts/start-local-model.sh.
3. In another terminal run npm test, npm run judge:demo, npm run agent:eval, and npm run omega:demo -- --approve-simulated-refund. See OMEGA-JUDGE-DRILL.md. All must pass; the live agent and evaluation use the genuine local Qwen model. If a test fails, fix it and repeat rather than hiding it.
4. Authenticated bonus evidence: follow [INTEGRATIONS-SETUP.md](INTEGRATIONS-SETUP.md), then run npm run trace:cloud. In Future AGI Observe, open project **resolvepay-hackathon-simulation** and verify the reported trace ID appears. Capture the actual dashboard; the collector acknowledgement itself is not proof of dashboard indexing. Record the genuine local evaluation report as well.
5. Start a fresh server with npm run serve (or npm run serve:integrated if keys are locally configured). Open http://127.0.0.1:4177/. The demo uses synthetic money and records; never use live payment credentials.

## Recording outline

| Time | Show | Narration |
|---|---|---|
| 0:00–0:15 | Overview, then Start an investigation | “A customer says they paid, but their order never arrived. A convincing screenshot is not financial evidence. ResolvePay investigates the payment before making a promise.” |
| 0:15–0:45 | Select Currency mismatch or Unrelated receipt; run actual AI investigation | “Here the amount looks right, but the currency or reference doesn't match. The model selects read-only tools, while the payment kernel checks trusted records. ResolvePay escalates, instead of inventing a successful payment.” |
| 0:45–1:18 | Terminal: run the Omega exercise with a new minor amount and currency; show SIGKILL and saved checkpoint | “The real Omega worker investigated a fresh synthetic case. I opted into simulator-only approval. The provider committed the refund, then we killed the worker before the merchant received the result.” |
| 1:18–1:42 | Show resumed run, checkpoint and provider refund count | “A new process resumes from Omega’s saved checkpoint and reads the existing refund. One refund attempt, one provider record, zero duplicate refunds.” |
| 1:42–2:10 | Evaluation report: same-model baseline vs evidence-bound agent; show real tool path and scores | “On fourteen predeclared synthetic cases, the same model alone got one right; the guarded agent got all fourteen right. These are controlled fixtures, not population accuracy.” |
| 2:10–2:40 | Actual Future AGI Observe trace if authenticated, then compare v0.7/v0.8 memory probe | “The trace exposed a real memory-provenance flaw: a fresh case could read its own new decision as history. We changed the ordering, added a guard, and verified the fresh history is empty, while a returning case reads prior evidence.” |
| 2:40–2:55 | Return to case desk | “ResolvePay does not claim uncertain settlement, and the agent cannot move financial assets. This is what trustworthy payment support looks like.” |

**Recording discipline:** do not claim that a real refund was sent, the mock/injected Paystack response is live, or a cloud trace was indexed if only local transport ran. Do not record API keys, secrets, or personal records. Keep the total under three minutes.

## CLI backup: repeatable judge demo
npm run judge:demo performs five actual local-model investigations, uses Future AGI's local exact evaluator, injects the synthetic timeout and verifies replay. It writes reports/judge-demo.json and reports/judge-demo-traces.json on each run. The CLI's scripted synthetic QA reviewer is not a real refund approval. In the actual video, click the human approval button yourself.

## Submission checklist
- [x] Hackathon registration confirmed on Spaces (Dec 27).
- [x] Actual Omega workflow and interrupted fresh-case drill verified.
- [ ] Select Problem 04 / Track 01 in the submission form.
- [ ] Publish reviewed code in a public GitHub repository, include README and reproducible setup.
- [ ] Confirm authenticated Future AGI Observe trace in dashboard and capture screenshot.
- [ ] Capture the genuine benchmark and memory correction evidence.
- [ ] Record live 2–3 minute demo and upload it as required by Spaces.
- [ ] Paste project description, track, stack and hallucination prevention paragraph using [SUBMISSION-DRAFT.md](SUBMISSION-DRAFT.md).
