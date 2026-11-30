# Discipline invariants (C5 machine-enforced layer)

## Why this file exists

A human using this skill reported, from real sessions:

> The AI refuses to update the issue ledger every time. Discipline is poor.
> Software engineering is barely used. It cannot even be bothered to use the
> project plan template. Task relationships are poor.

The diagnosis is precise and it corrects an earlier framing. The bottleneck is
not that the human cannot manage a project. The bottleneck is that **the AI
pays the management cost on paper and then skips it**. Ten disciplines in
`SKILL.md` were prose. Prose is optional at runtime. Three concrete wiring
gaps were found:

| Gap | Evidence before C5 |
|---|---|
| AI session -> issue ledger had no path | `db.js:452` exports `updateIssue`, but `server.js` has no `/api/issues` route and no agent-side CLI existed. The `issues` table was effectively read-only through `/api/state`. |
| Nothing injected discipline at session start | `scripts/` contained no `PreToolUse` / `Stop` / `UserPromptSubmit` hook and no machine-checkable invariant. |
| Templates were never in the bootstrap order | `SKILL.md` section 8 listed `references/*` but never `templates/*`. `templates/` had 3 files and no consumer. |

**Fix principle:** move discipline from *readable* to *unbypassable*. Do not
write another paragraph of rules. Add a start-of-turn injection, an agent-side
write path, and a Stop gate that blocks on missing steps.

## Design goal (IFR)

The useful functions of discipline - unbypassable management actions plus an
auditable evidence chain - should approach 100%. Its harmful functions -
context tax, false-positive interruptions - should approach zero cost: **the
gate exists but consumes no resources**. Shadow mode, scheduled scripts and
machine-decidable conditions are all approximations toward that IFR (ideal
final result). Working consequences, binding on every gate added here:

- A hard gate takes only machine-decidable conditions; a judgment call never
  blocks.
- Every hard gate carries a negative control - "a gate that never fires is
  decoration" applies to false negatives (vacuous checks) as much as it warns
  against false positives.
- Ritual text is budgeted (see `templates/pdca-entry.template.md`): the ledger
  grows evidence, not prose. Cut the writing length, never the gates.
- New gates land shadow-mode first where blocking risk exists (report before
  enforce).

## The invariants (I1-I10 + I12-I14 + I16 + I17 + I11/I15 shadow; I14 advisory)

`scripts/discipline-gate.js` recomputes I1-I8. I4/I5 are computed from
`data/module-deps.json` by the gate itself, never from an AI-written claim.
I9 has its own command (`node scripts/prd-to-action.js`); its wiring status is
stated honestly below.

| id | invariant | machine check | state on miss | assumes | verify_by |
|---|---|---|---|---|---|
| I1 | Issue ledger touched this session | `docs/evidence/issue-delta.json` has one event with the current `session_id`; `no-new --reason` counts as a deliberate decision | **FAIL / block** | UserPromptSubmit hook supplies `session_id`; `issue.js` stays offline-writable | 2027-02-26 |
| I2 | One PDCA entry appended | `### ` entry count or byte length exceeds the start-of-turn snapshot | **FAIL / block** | Stop-hook snapshot semantics (entry count / tail bytes) unchanged; ledger stays append-only | 2027-02-26 |
| I3 | Templates instantiated | `docs/TASK-LOG.md` and `docs/PLAN.md` exist, and PLAN carries the `ai-project-ops.plan/1.0` marker | **FAIL / block** | scaffold marker + placeholder conventions unchanged | 2027-02-26 |
| I4 | Structure gate default ON (section 7) | recomputed dependency graph has zero cycles; report written to `docs/evidence/structure-gate.json` | **FAIL / block** | `data/module-deps.json` stays the graph source the gate recomputes (never trusts claims) | 2027-02-26 |
| I5 | Task relationships valid | zero dangling ids; orphan list computed and reported | **FAIL / block** | id vocabulary (G/M/W) stays stable across the three stores | 2027-02-26 |
| I6 | Check carries real evidence | new ledger tail contains `PASS|FAIL|UNCERTAIN|exit_code|MATCH|sha256|n/n` | **FAIL / block** | evidence-token regex keeps matching real command output shapes | 2027-02-26 |
| I7 | Package validator green | `docs/evidence/validation-report.json` failed = 0 | UNCERTAIN, non-blocking | validate_skill.py output schema stable | 2027-02-26 |
| I8 | Frozen artifacts intact | `effectiveness-freeze.json` SHA-256 equals the manifest value | UNCERTAIN, non-blocking; a real MISMATCH is an E07 veto elsewhere | sha256 freeze-manifest scheme unchanged | 2027-02-26 |
| I9 | PRD-to-action adversarial gate green | `node scripts/prd-to-action.js` exits 0: banned-vague-phrase check (no "works correctly / looks good / feels right / is done / user satisfied / PM signoff"), placeholder check (no unresolved `<...>` tokens or TODO/TBD markers), and acyclic-relations check on the main line / sub-lines / relations in `docs/PRD.md`, `docs/evidence/milestones.json` and `assets/linked-gantt-board/data/milestone-plan.json` | **FAIL / block** | the I9 triad stays the single plan source; prd-to-action vocabulary stable | 2027-02-26 |
| I10 | Benchmark adoption chain is complete | `node scripts/benchmark-adoption.js` exits 0: six build-first landings, registry masters, four benchmark-derived templates, wired scaffold, honest NOT IMPLEMENTED labels | **FAIL / block** | the adoption registry chain stays intact | 2027-02-26 |
| I11 | Context budget (R1) - SHADOW | `scripts/context-gate.js` archives per-run probe JSONs (measured total = input + cache_read + cache_creation from the latest transcript usage block, fact-lock D1; L0/L1/L2 split and the 22.5% buffer are advisory-only); the gate reports the latest reading | **UNCERTAIN shadow report, NEVER blocks** (HARD flip only via the E4 calibration report under a pre-registered threshold, B-1) | transcript usage blocks stay present in session jsonl (fact-lock A8/D); statusline cross-check stays null-safe | 2027-02-26 |
| I12 | Session state written before compaction | `docs/evidence/session-state.json` mtime at-or-after the latest trigger time in `docs/evidence/compact-events.json` (the PreCompact hook records the trigger before its write attempt; at-or-after counts as fresh - a strict comparison would false-FAIL on a same-millisecond write); no compact events = SKIP (UNCERTAIN, non-blocking) | **FAIL / block** (hint: rebuild state first via `node scripts/compact-state.js --write`) | PreCompact fires before compaction and its state write is atomic; `SessionStart` matcher `compact` is the post-compaction injection path (never `PostCompact`) | 2027-02-26 |
| I13 | Handback over evidence budget = rejected | `node scripts/handback-check.js <file>` counts chat-body lines (non-blank minus pure evidence-pointer lines) against the brief's `evidence_budget_lines`; the gate blocks while the last verdict per file is FAIL; I13-a (E6): the SubagentStop hook runs `handback-check.js --subagent-stop` so an over-budget handback blocks the subagent STOP (fact-lock G5 exit-2 contract), three-state SKIP when no handback file exists | **FAIL / block** | the verdict store keys on the file path string; briefs carry `evidence_budget_lines` | 2027-02-26 |
| I14 | Memory index compression queue (R4) - ADVISORY | `scripts/memory-audit.js` audits the four memory surfaces (CLAUDE.md / auto memory / .claude/agent-memory/ / .claude/workflows/) and queues any MEMORY.md index over the 200-line / 25KB load cap as a compression suggestion (index-only rule; topic files uncapped; report carries metrics + names only) | **ADVISORY queue row, NEVER blocks** (scheduled advice: the queue is consumed by the E9 R7 job cadence, never a per-turn gate line) | index caps stay load semantics (fact-lock C4); memory contents never enter any report | 2027-02-26 |
| I16 | Gate bypass/degrade runs must leave a record | bypass paths (DISABLE_DISCIPLINE_GATE short-circuit, DRYRUN suppression, fail-open exception) append `{at, session_id, env, kind}` to the `gate-report.json` `bypass` array before exit; a bypass run with no record is a FAIL | SOFT report + selftest negative control | `gate-report.json` `bypass` array survives normal runs (append, never overwrite) | 2027-02-26 |
| I15 | Provider reconciliation (R5) - SHADOW | `scripts/ccs_probe.js` reconciles the cc-switch router DB two grains per provider (usage_daily_rollups vs proxy_request_logs, read-only, B-2 provider stamp) with the pre-registered tolerance (token delta > 1% or cost > $0.01 -> ALARM); write-boundary key-pattern gate refuses any payload carrying key-like strings (file+line+pattern only) | **SHADOW report, NEVER blocks** (flip decision belongs to a judged round) | cc-switch DB stays read-only (red line); rollup lag is a real phenomenon and the alarm is evidence, not an error | 2027-02-26 |
| I17 | WBS advances by native task events (shadow-observed) | the write-back is event-driven: `scripts/task-sync.js` on TaskCreated/TaskCompleted parses the W-number from `task_subject` and runs `plan-sync --set` (record-only, fail-open); this gate line only shadows the residual gap - PDCA grew while the plan digest (session-start snapshot) did not move, recorded to `wbs-shadow.json` | SOFT shadow report, NEVER blocks (the Stop-nag variant was withdrawn) | Task tools present means the events fire (fact-lock F3); digest algorithm identical in session-start.js and discipline-gate.js | 2027-02-26 |

Precedence follows `references/pdca-three-state.md`: a hard FAIL blocks the
turn; UNCERTAIN is reported and never silently promoted to PASS. I1-I6, I9 and I10
are HARD; I7/I8 remain UNCERTAIN and never block.

## I9 wiring status (implemented by the main session)

I9 IS wired into `scripts/discipline-gate.js` in the same turn it was
documented. The Stop hook spawns `node scripts/prd-to-action.js`: exit 0 ->
PASS, any other exit -> hard FAIL (blocks the turn), absent PRD artifacts ->
UNCERTAIN (non-blocking three-state, never a false block). Real output:
`PASS I9 :: prd-to-action.js exit 0 (10/10 gates)`,
`DISCIPLINE GATE PASS (7 hard / 2 soft)`, `GATE_EXIT=0`.
`scripts/selftest-discipline.js` now reports 65/65 and includes a case proving
I9 is UNCERTAIN when the PRD artifacts are intentionally absent.

## Rule revalidation (anti-rot; E10, 2026-11-26)

Every invariant row carries two governance columns. `assumes` names the model,
hook or contract semantics the rule rests on. `verify_by` is the revalidation
deadline.

- Quarterly review (presence-gated job, zero token cost): check each row's
  `assumes` against the live platform (hook payload schemas, template contracts,
  script output shapes). A revalidation is a judged PDCA entry plus a `verify_by`
  bump in this table - the bump IS the record; there is no second store.
- Overdue behaviour: the gate downgrades any row whose `verify_by` has passed to
  UNCERTAIN and prints `REVALIDATION OVERDUE (verify_by=<date>)`. An unverified
  rule never hard-blocks - decayed rules must not be the sharpest teeth in the
  gate. The row returns to full strength only through a revalidation entry.
- I16 (gate bypass logging): DISABLE_DISCIPLINE_GATE short-circuits, DRYRUN
  suppressions and fail-open exceptions each append `{at, session_id, env, kind}`
  to the `bypass` array in `docs/evidence/gate-report.json` before exit. Normal
  runs report the record count (SOFT) and preserve the array. Removing the hook
  registration entirely leaves no record at all - that action is therefore a
  logged decision in the issue ledger (see `hooks/INSTALL.md` escape hatches).

## Three-state behaviour and fail-open

- `exit 0` = pass or degraded. `exit 2` = hard invariant missing; Claude Code /
  WorkBuddy `Stop` hooks feed the stderr text back to the model and block the
  turn.
- `DISCIPLINE_GATE_DRYRUN=1` reports without blocking.
- `DISABLE_DISCIPLINE_GATE=1` disables the gate for one installation.
- Internal exceptions are **fail-open** (exit 0 + `GATE-DEGRADED`), matching
  the local CDP gate convention: a broken gate must never lock a human out.
- A missing `session.json` degrades to WARN, never a false block. This avoids
  punishing a turn that started before the hooks were installed.

## Negative control (discrimination is mandatory)

`scripts/selftest-discipline.js` builds two throwaway sandboxes:

1. **Skipped turn** — no issue update, no PDCA entry, no templates. Gate MUST
   return exit 2 with I1/I2/I3 failing and a concrete fix hint on stderr.
2. **Compliant turn** — same start, then `issue.js no-new`, `scaffold.js`, one
   PDCA entry with pasted evidence. Gate MUST return exit 0 with all
   hook-wired hard invariants (I1-I6, I9, I10) green where artifacts exist.
   Stop hook wires `scripts/prd-to-action.js` (see "I9 wiring status" above).

A gate that never fires is decoration. Run this after changing any invariant.

## Commands

```
node scripts/session-start.js              # UserPromptSubmit hook (exit 0 always)
node scripts/issue.js list                # read open questions
node scripts/issue.js add --id I-009 --title "..." --source human
node scripts/issue.js update --id I-009 --reply "..." --status done
node scripts/issue.js no-new --reason "..."   # deliberate "nothing to add"
node scripts/scaffold.js                  # idempotent template instantiation
node scripts/compact-state.js --write     # rebuild the pre-compaction state snapshot (I12 fix hint)
node scripts/compact-state.js --verify    # recorded-vs-live field comparison (exit 0 match / 2 drift)
node scripts/task-sync.js                 # TaskCreated/TaskCompleted hook: W-number -> plan-sync --set (record-only)
node scripts/context-gate.js --probe FILE # R1 shadow probe over a transcript (always exit 0)
node scripts/context-gate.js --statusline # render one context line from statusline JSON (null-safe)
node scripts/ccs_probe.js --recon          # R5 provider reconciliation, read-only (ALARM|OK|REFUSED)
node scripts/memory-audit.js               # R4 four-surface memory audit + I14 queue (advisory, never blocks)
node scripts/plan-sync.js --check         # three-store status equality (I9 triad)
node scripts/plan-sync.js --set W<N>:<status>  # the write-back path task-sync drives; also the manual path
node scripts/discipline-gate.js          # Stop hook (0 pass / 2 block), recomputes I1-I8
node scripts/prd-to-action.js            # I9: adversarial milestone gate (0 pass / 2 block)
node scripts/benchmark-adoption.js      # I10: R17 competitive research adoption (0 pass / 2 block)
node scripts/selftest-discipline.js      # negative + positive control (I1-I6)
```

## Installation

See `hooks/INSTALL.md`. **Write the fragment at PROJECT level, never into the
user-global settings.json** — a global Stop hook would fire on unrelated
projects.
