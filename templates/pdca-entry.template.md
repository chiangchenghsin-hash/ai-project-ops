# PDCA entry template (append-only)

Append one block per completed task to docs/TASK-LOG.md. Copy the lines below
and replace every <placeholder>. Do not edit the scoreboard header.

### <YYYY-MM-DD HH:MM> <task name> (tier S/M/L/XL, by: main session / subagent-xxx)
- commit: <sha | -> (what this entry verifies; - while the work is uncommitted)
- P Plan: goal / acceptance criteria / explicit non-goals
- D Do: method (tools, order) / output files
- C Check: verification method + REAL evidence (paste command output lines /
  counts / exit codes / screenshots; "should work" is not evidence)
- A Act: PASS -> promote <what was crystallized> | FAIL -> lesson <one line>;
  incentive +/-1

Rules: PASS = stated criteria met with pasted evidence; FAIL = criteria missed,
evidence absent, or a later re-check contradicted the claim. Every entry
carries its commit line - the R7 30-day quality re-check joins PASS entries to
commits on it, so an entry without one is unverifiable later. For a rework, add
a NEW entry with a rework-of: <original entry> link and its own gantt bar; cite
the original's FAIL lesson. The main session appends a one-line re-check
verdict before scoring: Re-check (main): <command> -> <result> - PASS|FAIL.

Entry budget (anti-tax; the IFR rule - ledger grows evidence, not prose):
- Judged entry: P/D body <= 6 lines total, A Act <= 4 lines. C Check evidence
  is NEVER capped - it is the payload, not prose.
- Lock entry (acceptance frozen BEFORE work): scope <= 6 one-line bullets +
  acceptance <= 6 one-line criteria + red lines <= 2 lines. The acceptance full
  text lives in the plan file; the entry cites its ids (links over copies) and
  records only lock-time deltas.
- Cut writing length, never the gates. No hard gate ever checks prose quality -
  a judgment call must not block.
