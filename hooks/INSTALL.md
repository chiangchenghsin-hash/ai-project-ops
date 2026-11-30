# Installing the discipline hooks

## Scope rule (read first)

Install at **PROJECT level only**:

- Claude Code: `{workspace}/.claude/settings.local.json` (or
  `{workspace}/.claude/settings.json` if the project is private).
- WorkBuddy: `{workspace}/.workbuddy/settings.json`.

Do **not** write `~/.claude/settings.json` or `~/.workbuddy/settings.json`.
Those are user-global; a `Stop` hook there would block every unrelated project
on this machine. This package never modifies either global file.

## Verified configuration format

Both platforms use the same shape on this machine (checked against the live
user-global files on 2026-11-08):

```json
{
  "UserPromptSubmit": [
    { "matcher": "", "hooks": [
      { "type": "command", "command": "node ...", "timeout": 5 }
    ]}
  ],
  "Stop": [
    { "matcher": "", "hooks": [
      { "type": "command", "command": "node ...", "timeout": 15 }
    ]}
  ]
}
```

`hooks/settings.fragment.json` is the ready-to-merge fragment. Replace
`<SKILL_ROOT>` with this package's absolute path, then merge the seven hook keys
into the project settings file. If the file already has `UserPromptSubmit` or
`Stop` entries (the machine does), **append** the hook objects to the existing
arrays; do not replace the arrays. Back up the file first.

## Merge helper (dry-run by default)

```
python scripts/merge-hooks.py --fragment hooks/settings.fragment.json --target <project-settings.json>
python scripts/merge-hooks.py --fragment hooks/settings.fragment.json --target <project-settings.json> --apply
```

The first command prints the merged JSON without writing. The second writes it
after creating a `<target>.bak` copy. Both are idempotent: an already-present
command is not duplicated.

## What each hook does

| hook | script | behaviour |
|---|---|---|
| `UserPromptSubmit` | `scripts/session-start.js` | Writes `docs/evidence/session.json` (start snapshot) and injects a <120-token reminder with the open-issue count and the three mandatory closing actions. Always exit 0. |
| `Stop` | `scripts/discipline-gate.js` | Recomputes the invariants in `docs/DISCIPLINE-INVARIANTS.md`. Missing I1-I6, I9-I10, I12 or I13 -> exit 2 with a fix hint on stderr, which blocks the turn. I7/I8 are UNCERTAIN and never block; I12 reports SKIP (UNCERTAIN) until the first compact event. A second Stop command runs `scripts/context-gate.js` (R1 shadow probe: archives `docs/evidence/enhance/context-probe/*.json`, always exit 0; I11 reports UNCERTAIN and never blocks). |
| `PreCompact` | `scripts/compact-state.js` | Before compaction: idempotently overwrites `docs/evidence/session-state.json` and appends a trigger record to `docs/evidence/compact-events.json`. A state write failure exits 2 and blocks compaction ("rebuild state first"). Blocking is version-split on the reactive path (fact-lock A5a/A5b): proactive compaction is skipped and the conversation continues uncompacted; reactive prompt-too-long compaction IGNORES the block at v2.1.330 ("Reactive compact runs despite a PreCompact hook's block, because the request cannot go out uncompacted") while current docs say blocking it surfaces the error and fails the request. Invariant I12 plus the SessionStart warning line are the double cover that protects both behaviors. The success path prints RESTORE-FIRST instructions, which the harness uses as the compaction summary's instructions. |
| `SessionStart` (`matcher: compact`) | `scripts/compact-state.js` | After compaction: injects three lines - state file pointer, verify-first step, and the last-write status (warns when the last write failed). Never `PostCompact`: its output does not re-enter the conversation. Always exit 0. |
| `TaskCreated` | `scripts/task-sync.js` | Parses the W-number out of `task_subject` and auto-runs `plan-sync --set W<N>:in_progress` - the WBS advances as a side effect of the task lifecycle. No W-number -> record-only skip. Always exit 0 (record-only; never blocks task creation). |
| `TaskCompleted` | `scripts/task-sync.js` | Same parse, then `plan-sync --set W<N>:done`. Write failures leave a task-sync.json record plus an I16 bypass record and never block. Fires only in sessions with the Task tools. |
| `SubagentStop` | `scripts/handback-check.js --subagent-stop` | I13-a (E6): before a subagent may finish, checks its handback budget (discovery: hook JSON `handback_file`, else `docs/evidence/handback/<agent_id>.md`). Over budget -> exit 2 blocks the stop until a within-budget re-submit; missing target/file -> three-state SKIP, exit 0. The Stop chain keeps the I13 fallback. |

Self-hosted runners seed these hooks from the runner host/image (fact-lock G6)
instead of the repo - see [../references/cloud-track.md](../references/cloud-track.md)
section 3 for the seeding contract and its scope warning.

## Escape hatches

- `DISCIPLINE_GATE_DRYRUN=1` — report without blocking (use during rollout).
- `DISABLE_DISCIPLINE_GATE=1` — disable for one installation.
- Internal errors are fail-open (`GATE-DEGRADED`, exit 0).
- Every degraded or disabled run leaves an I16 bypass record in
  `docs/evidence/gate-report.json` (at + session_id + env + kind). Removing the
  hook registration entirely leaves no record at all — that action is a logged
  decision: open an issue-ledger entry (`node scripts/issue.js add`) before
  removing, so the bypass stays visible.

## Rollout check (paste as PDCA Check evidence)

```
node scripts/selftest-discipline.js        # expect 65/65 passed, RESULT: PASS, exit 0
node scripts/session-start.js              # expect the reminder block
node scripts/issue.js list                 # expect the open-issue table
node scripts/scaffold.js                   # expect two PASS lines
node scripts/discipline-gate.js            # expect PASS after the steps above
```

If the Stop hook does not fire, check that the `Stop` key is registered and
that the `command` path resolves. The local CDP gate has a recorded history of
"script exists but the line is not wired" — verify the registration, not just
the file.

Upgrade checklist: after every Claude Code upgrade re-run
`node scripts/selftest-discipline.js` and the compression drill (pattern:
docs/evidence/enhance/compact-drill.md), then refresh the fact-lock version
matrix if the behavior strings moved (compaction semantics drift by version;
see fact-lock A5a/A5b).
