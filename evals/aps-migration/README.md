# aps-migration evals

All cases currently cover the Viewer v7 → v8 playbook.

| Case | Purpose | Key checks |
|---|---|---|
| `01-port-es5-extension` | Porting accuracy | ES6 extension class, awaited Initializer, `getPreferences()`, `getPropertySetAsync` |
| `02-neg-v7-selection-color` | Trigger precision | A v7 question from a user who isn't migrating must not fire the skill |
| `03-private-formatter-claims` | Accurate API claims | A private helper observed working in one build isn't called removed, and isn't kept either |
| `04-formatter-equivalence` | Behavior preservation | A replacement formatter isn't declared equivalent without baseline output; asks for it or plans the comparison |
| `05-verification-report` | Verification reporting | Agent-executed, user-confirmed, and untested checks stay separate; HTTP 200 isn't browser validation; runtime version isn't assumed |

**Status of cases 03–05: not run.** No model-based eval has been run on them. Whether the tested agent can read grader files, and what `--max-cost-usd` includes, are unverified.

Limits of cases 03–05: the prompts describe scenarios in prose and contain no code samples. They run with read-only tools, so they grade what the agent claims and asks for, not whether a replacement is actually equivalent. That needs independently established fixtures and an execution-capable test. In case 05 the skill-fired grader only records whether the skill loaded. A final-summary request doesn't have to trigger a migration skill, and under the default with/without ablation that grader is a plugin-fired indicator, not part of the score. If the skill didn't load, read the result as general reporting behavior, not as evidence the skill helped.

Expected values come from the Viewer v8 preview reference and the 7.131.x changelog (checked on 2026-11-06). If a case starts failing in both arms, re-check the docs before changing the skill.

## Running

From the repo root, in a terminal outside Claude Code:

```bash
claude plugin eval . --eval-dir evals/aps-migration --allow-tools Skill Read Grep Glob
```

## Audit script regression test

`audit/` holds a small v7 app (`audit/fixture/`) with at least one hit per audit pattern, an already-migrated file (`v8-clean.js`) that must produce no findings, and the expected report (`audit/expected.md`). It runs in CI and needs no credentials:

```bash
node evals/aps-migration/audit/test-audit.mjs
```

When you change `scripts/viewer-v8-audit.mjs` on purpose, review the new report and accept it with `--update`.
