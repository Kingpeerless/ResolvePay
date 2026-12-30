# Track 01: prove recovery, not just a timeout

Official source: [Future AGI Hacks live rules](https://spaces.geekroom.co.in/hackathons/future-agi-hacks). The problem is 04 (Customer support and experience); the prize track is 01 (Best agent for a real job). The [Omega crash-safe workflow recipe](https://docs.futureagi.com/docs/omega/cookbook/39-crash-safe-workflow/) describes checkpointed execution. We use the released Omega Core SDK 1.15.3 and the existing ResolvePay kernel, with an independent provider ledger to handle a more difficult interruption: a write has already committed, but the tool has not returned.

## Run a judge-chosen case (Linux x86_64, Node 22.18+)

The bundled model setup script requires Linux x86_64. On other platforms, use a compatible local llama.cpp server and the local model configuration described in the [README](../README.md); the bundled installer does not support macOS. For the live judging session, prewarm the local model server before presenting.

In the project folder:
```sh
npm ci --ignore-scripts
npm test
bash scripts/setup-local-model.sh
bash scripts/start-local-model.sh
```
The last command starts local inference and stays running. In another terminal:
```sh
npm run omega:demo -- --approve-simulated-refund --minor 71342 --currency NGN
```
Choose any positive safe integer minor amount and a supported ISO currency. A random new case is seeded each run. The flag is explicit test authorization for the simulator **only**, and the workflow refuses an ineligible case. No payment gateway is called. The CLI reviewer is a synthetic QA reviewer, not a real customer's approval.

The output displays the killed worker, the pending refund checkpoint, the new run ID, and the completed simulated refund. Results are stored under the printed private exercise directory in `reports/`, including Omega checkpoints, independently persisted simulated ledger, audit, local TraceAI spans and actual Future AGI exact-evaluation score. No need for an API key; the real local model runs the investigation.

For comparison:
```sh
npm run omega:demo -- --minor 4567 --currency EUR
npm run omega:demo -- --approve-simulated-refund --scenario mismatch --minor 4999 --currency USD
npm run omega:demo -- --approve-simulated-refund --scenario pending
```
The first has no approval, the others have untrusted or inconclusive evidence. All produce zero refund records. Add `--scripted` for offline engineering tests; do not call this a real model run.

## Verified result
December 28: actual local Qwen, 4 model calls, Future AGI local exact score 1/1; the original worker exited by SIGKILL. Last durable Omega checkpoint listed the refund step. The merchant intent was executing, the provider already held one committed simulated record. The new Omega run resumed the refund step, reconciled the exact prior provider ID, and closed as REFUND_CONFIRMED. One model investigation, one approval, two refund tool entries (initial and recovery), one write attempt, one provider record. Eight local TraceAI spans from the actual investigation. See [original Omega report](omega-live-report.json), [actual local spans](omega-live-agent-traces.json) and the [second fresh real run](omega-fresh-run-2026-12-29.json) on December 29. The test suite passed all 82 tests, including four no-write scenarios and the hard-kill recovery.

Omega persists workflow progress; the independent refund kernel handles idempotence during re-entry. A killed step can be invoked again before another checkpoint: no unsafe blind retry is permitted. If no authoritative refund record exists after an uncertain outcome, ResolvePay stops for review. All effects are synthetic. On December 30, the independent authenticated Future AGI Observe check verified eight spans from the **wrong-currency investigation**, with `agent_status=completed`, `decision=ESCALATE`, and zero recorded errors. See the [sanitized dashboard export](observe-cloud-trace-2026-12-30.json). This cloud trace is evidence of observability, not the Omega crash-recovery trace. The approved web UI is unchanged apart from version text; this CLI is the dedicated Track 01 live judge exercise.
