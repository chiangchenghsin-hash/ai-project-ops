# Collaboration constitution (three rules)

Copy into the project's CLAUDE.md / AGENTS.md (the cloud track reads those;
local sessions get the same rules machine-enforced by the hooks in
[hooks/settings.fragment.json](../hooks/settings.fragment.json) — where hooks
run, this text is the reminder, not the enforcement). Companion documents:
[delegation-judgment-card.md](delegation-judgment-card.md) (when to delegate)
and [subagent-brief.template.md](subagent-brief.template.md) (how to brief).

## The constitution

1. **Cold start reads the ledger.** Every thread begins by reading the
   docs/TASK-LOG.md scoreboard and the open issue list (`node scripts/issue.js
   list`), then works. You have no memory; the ledger does.
2. **No Check evidence = not done.** Done = acceptance criteria met + the real
   command output pasted into the PDCA entry. "It should work" is a FAIL.
3. **FAIL entries get referenced.** Later tasks cite them. Crashing is not
   shameful; crashing without leaving a lesson is.

## Why only three

Everything else is either enforced by the harness (hooks, deny rules, the
task-event write-back) or owned by another wheel (threads, transport, model
routing — see the wheel table in
[docs/CAPABILITY-CONFLICT-MATRIX.md](../docs/CAPABILITY-CONFLICT-MATRIX.md)).
Rules that a machine can enforce never live in prose; prose is what is left
when nothing else can carry it: evidence, delegation judgment, ledger.
