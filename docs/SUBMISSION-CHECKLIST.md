# Submission handoff

## Project
ResolvePay — Evidence-first payment investigation and durable refund recovery

**Problem:** 04 — Customer support and experience  
**Track:** 01 — Best agent for a real job (Omega)  
**Deadline:** January 7, 2027, 7:29 PM WAT / 11:59 PM IST  
**Dashboard:** https://spaces.geekroom.co.in/dashboard/future-agi-hacks

Use the [project description](SUBMISSION-DRAFT.md) for the project summary, stack and hallucination prevention fields.

## Verified deliverables
- [x] Registration confirmed (December 27).
- [x] 82/82 automated tests in a fresh run.
- [x] Genuine local Qwen / actual Omega: fresh synthetic NGN 864.25 case; hard kill after commit, checkpoint resume, one simulated refund effect.
- [x] Future AGI local evaluation and TraceAI local spans.
- [x] Current UI screenshots: [entrance](screenshots/final/01-hero.png), [conflict](screenshots/final/05-evidence.png), [benchmark](screenshots/final/06-eval.png), [recorded recovery](screenshots/final/11-lab-resume.png).
- [x] Reproducible run commands and source available in this package.
- [x] Published to the [public ResolvePay repository](https://github.com/Kingpeerless/ResolvePay). Fresh public clone installed dependencies and passed 82/82 tests on December 29, 2026.
- [x] Prepared the 2:35 narrated 1080p judge demo showing the actual UI and a fresh Omega recovery run.
- [x] Hosted the 2:35 demo as an unlisted YouTube video and supplied the link directly to organizers.
- [x] Authenticated Future AGI Observe confirmed December 30: 8/8 indexed spans, exact trace ID, expected ESCALATE decision. [Sanitized dashboard evidence](observe-cloud-trace-2026-12-30.json).
- [x] Project submitted December 30, 2026; the Spaces dashboard confirmed build-phase eligibility. Repository and demo links included, Problem 04 / Track 01 selected.

## Fresh task command
```bash
npm ci --ignore-scripts
npm test
bash scripts/setup-local-model.sh
bash scripts/start-local-model.sh
# second terminal
npm run omega:demo -- --approve-simulated-refund --minor 86425 --currency NGN
```

Optional negative checks: omit the approval flag or use `--scenario pending`, `--scenario mismatch` or `--scenario delivered`. The model is genuine but decision policy checks remain deterministic; live payment writes are intentionally unavailable.

## Evidence
- [Fresh real local report](omega-fresh-run-2026-12-29.json)
- [Command output](omega-fresh-run-output.txt)
- [Tests](submission-regression-tests.txt)
- [Recorded local model benchmark](agent-evaluation.json)
- [Local TraceAI capture](agent-traces-local.json)

**Do not publish `.local-model`, `.env`, `.env.integrations`, `node_modules`, reports, runtime databases, or any real transaction data.** This package intentionally excludes those.
