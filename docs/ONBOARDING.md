# Onboarding (pointer page)

What this package is: the human-AI collaboration layer for AI-led engineering
projects - evidence chain, delegation judgment, ledger. A Claude Code
reinforcement plugin, not an orchestrator (never build threads, routing,
transport or panels - see the wheel boundary table in
[CAPABILITY-CONFLICT-MATRIX.md](CAPABILITY-CONFLICT-MATRIX.md)).

## Coverage matrix - what runs where

| track | runs | you maintain |
|---|---|---|
| local project | 7 hook keys (hooks/INSTALL.md) + PDCA ledger + the three-store WBS; the discipline enforces itself at Stop | install once, then keep the ledger honest |
| cloud threads | ledger + constitution ONLY - repo settings.json hooks do not run in cloud threads | the 3-rule protocol in [AGENTS.md](../AGENTS.md) + PDCA entries by hand |
| self-hosted runner | managed-settings seeds + defer-queue route notes (PHASE-2 spec landed) | [references/cloud-track.md](../references/cloud-track.md) |

## First 30 minutes (four commands)

```
node scripts/selftest-discipline.js      # discrimination suite, all green
python scripts/validate_skill.py         # links / CJK / leak gates
node scripts/prd-to-action.js            # plan gate
node scripts/plan-sync.js --check        # three-store coherence
```

Then read, in order: [AGENTS.md](../AGENTS.md) (the 3-rule protocol) ->
[TASK-LOG.md](TASK-LOG.md) (ledger discipline and the scoreboard) ->
[hooks/INSTALL.md](../hooks/INSTALL.md) (how enforcement is wired) ->
[templates/subagent-brief.template.md](../templates/subagent-brief.template.md)
(delegation shape). Deeper material is linked from those files, never
restated here.
