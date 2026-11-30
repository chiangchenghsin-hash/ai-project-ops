# TASK-LOG (PDCA) template

File: `docs/TASK-LOG.md`. Entries are append-only; the header scoreboard line
(`PASS n / FAIL m`) is maintained by the main session at scoring time (that is a
header edit, not an entry edit). Header block:

```markdown
# TASK-LOG (PDCA ledger)

> Discipline: every task (especially every subagent package) appends one PDCA
> entry on completion. No Check evidence = task not done.
> Scorekeeping: PASS +1 → promote the reusable practice into project
> instructions / memory / templates; FAIL −1 → write a one-line lesson that
> later briefs must cite by name ("lessons learned").

## Scoreboard
PASS n / FAIL m

---
```

Entry template (append at file end):

```markdown
### <YYYY-MM-DD HH:MM> <task name> (tier S/M/L/XL, by: main session / subagent-xxx)
- commit: <sha | -> (what this entry verifies; - while uncommitted; the R7
  30-day quality re-check joins PASS entries to commits on this line)
- P Plan: goal / acceptance criteria / boundaries (explicit non-goals)
- D Do: method (tools, order) / output files
- C Check: verification method + result (evidence: command output lines /
  screenshots / counts — paste the key lines)
- A Act: PASS → promote <what was crystallized> | FAIL → lesson <one line>;
  incentive ±1
```

Battle-tested rules:
- PASS = the stated acceptance criteria were met and the evidence pasted; FAIL =
  criteria missed, evidence missing, or a later re-check contradicted the claim.
- The subagent self-appends its entry; the main session re-verifies and appends a
  one-line re-check verdict before scoring. If a safety classifier skipped the
  subagent's output, the re-check must be manual and complete.
- Check must paste actual output (`R1 PASS 183 edges 0 violations`,
  `counts={...}`) — never "should work".
- When several packages land at once, keep one archive entry pointing to the
  per-package entries (the MAIN session writes that archive entry).
  Re-check verdict one-liner format: `Re-check (main): <command> → <result> — PASS|FAIL`.
  Scoreboard counts only scored entries — a scored entry is one whose Act carries
  a PASS/FAIL verdict; entries still awaiting the main-session re-check are not
  counted yet.
- A gap found and fixed during verification belongs in Check (honesty) and its
  lesson in Act.
- Date/name skew between entries is fine; the ledger is a log, not a schedule.
- Entry budget (anti-tax, see the IFR rule in docs/DISCIPLINE-INVARIANTS.md):
  judged P/D <= 6 lines and Act <= 4; a pre-work lock entry is scope <= 6 +
  acceptance <= 6 + red lines <= 2 lines, citing the plan's acceptance ids
  instead of restating them. Check evidence is never capped. Cut prose length,
  never the gates.

## Milestone boundary - the deviation three questions

Run once per milestone close, BEFORE `plan-sync --set M<N>:done`. The answers go
into one judged ledger entry (the manager-hat moment at every boundary):

1. **Goal drift?** Does the delivered scope still serve the line's stated
   purpose (evidence chain / delegation judgment / ledger, plus the two
   unclaimed items where named) - or did the work wander into wheel territory?
2. **Evidence drift?** Does every closed unit carry Check evidence inside its
   pre-locked acceptance - or did acceptance itself move mid-round without a
   lock?
3. **Order drift?** Did any judged dependency get skipped or re-ordered without
   a receipt? (Post-hoc emergent cards with attribution are normal work, not
   drift.)

Verdict: all three "no" -> flip the milestone to done. Any "yes" -> record the
deviation in the same entry and keep the milestone open until the human rules.
