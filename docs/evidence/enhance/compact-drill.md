# E2 compression drill - A3 (write -> compact -> restore, within 5 minutes)

- Date: 2026-11-26, runner: main session, live tree (f:/Papaer/ai-project-ops).
- A3 criterion (plan .research/enhance-plan-2026-11-26.md): after the drill,
  lossless restore within 5 minutes; every state field compared one by one.
  Failure cells: a missing field, or elapsed > 5 min.
- Real vs simulated: every command below was really executed and its output is
  pasted unedited. The compaction step itself is harness-internal (the
  conversation summary) and cannot be scripted from here, so the drill brackets
  it with the same boundary events the platform fires: PreCompact before,
  SessionStart(source=compact) after. This is the A3 rehearsal. It is NOT the
  promotion-gate "real crash-recovery drill screenshot" - that stays locked
  until a real crash recovery is performed and screenshotted.

## Step 1 - PreCompact write (real)

```
$ node scripts/compact-state.js --pre-compact
PRE-COMPACT STATE WRITTEN :: docs/evidence/session-state.json trigger_at=2026-11-26T15:03:27.114Z session_id=s-2026-11-26-266c83
EXIT=0
```

State file: docs/evidence/session-state.json (idempotent overwrite).
Trigger record appended to docs/evidence/compact-events.json:
`{at: 2026-11-26T15:03:27.114Z, trigger: manual, session_id: s-2026-11-26-266c83, write_ok: true}`.

## Step 2 - compaction boundary (simulated)

The harness summarizes the conversation here. No state on disk is touched by
compaction itself - that is exactly why the step-1 write must land first
(invariant I12 checks its freshness).

## Step 3 - SessionStart(source=compact) re-injection (real)

```
$ node scripts/compact-state.js --session-compact
PRE-COMPACT STATE: docs/evidence/session-state.json (written 2026-11-26T15:03:27.114Z, trigger=manual)
RESTORE FIRST: read the state file before continuing - scoreboard, open issues and plan state were snapshotted before compaction; verify with `node scripts/compact-state.js --verify`.
PRE-COMPACT WRITE: OK (record 2026-11-26T15:03:27.114Z)
EXIT=0
```

Exactly 3 lines; line 3 discriminates OK vs FAILED (selftest J4 covers the
FAILED cell with a forced write failure).

## Step 4 - restore + field-by-field compare (real)

```
$ node scripts/compact-state.js --verify
PASS  scoreboard           :: "PASS 48 / FAIL 1"
PASS  pdca_entries         :: 110
PASS  last_pdca            :: "### 2026-11-26 E2-LOCK - R3 compression discipline: pre-compact state write + I12 + re-injection (by: main)"
PASS  open_issues          :: ["I-021","I-040"]
PASS  plan                 :: {"exists":true,"marker":true,"placeholders":0}
PASS  handback_unresolved  :: 0
PASS  gate_verdict         :: "PASS"
VERIFIED 7/7 MATCH  VERIFIED_AT=2026-11-26T15:03:27.287Z  SINCE_WRITE_MS=173
EXIT=0
```

Field-by-field: 7/7 MATCH - no missing field (first A3 failure cell is empty).

## Recovery timing

```
DRILL_START 2026-11-26T15:03:27.024Z
DRILL_END   2026-11-26T15:03:27.322Z
```

- Drill wall time (write -> re-injection -> verified restore): 0.298 s.
- Write -> verified restore (SINCE_WRITE_MS): 173 ms.
- A3 bar: 5 min = 300000 ms. Margin: > 1000x. Second failure cell is empty.

## Verdict

A3 PASS: all 7 state fields present and matching, restore verified in 0.3 s.
Drift detection is a separate cell: `--verify` re-run after the ledger changes
(expected MISMATCH naming the changed fields) is pasted in the judged entry's
Re-check line - that proves the comparison is not vacuous.
