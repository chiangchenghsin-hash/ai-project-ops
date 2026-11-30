# Subagent brief template (path-pointing)

A brief is the agent's whole world — ambiguity becomes rework. The agent works
in a worktree with a real checkout: point it at paths, never paste materials.
Fill every section. File ownership MUST be mutually exclusive across parallel
agents: every writable path has exactly one owner, and a shared file gets
exactly one owner. Judgment card: [templates/delegation-judgment-card.md](delegation-judgment-card.md).

```
Task: <one-line goal, pass/fail decidable>
Checkpoints: <one line per scope item - after each item report
  "item N done, next M" to the main session; pause and report status
  before any item exceeds ~20 min; two failed attempts on one item =
  stop and hand back with the stuck evidence>
Context entry: <named paths to read first: README path / module dirs / the
  spec file>; then grep as needed — NO full-repo scans and NO full-material
  pasting (the checkout IS the material). Ruled out: <2-3 lines: what was
  tried, what is out of scope, why this package exists>
Non-goals: <explicit exclusions>
Output files: <exact paths you MAY write/create>
FORBIDDEN: <every path you must NOT touch - name the other agents' files and
  all read-only zones explicitly>
Hard constraints: <encoding (English-only / zero CJK), read-only zones,
  no network, no npm install, no external deps, project red lines, budgets,
  no scheduled-task registration, no process left running, no commits,
  no scoreboard edits>
Acceptance = evidence: <the exact runnable verification commands + expected
  output / counts / exit codes / screenshots you MUST paste into the handoff
  and the PDCA Check section>
Verification you must run: <exact commands, e.g. python scripts/validate_skill.py,
  python scripts/localize_check.py, node --check scripts/verify.js>
Steps: <ordered; spell out anchors/contracts; when two agents must agree, fix
  the data contract as an exact JSON shape in both briefs>
evidence_budget_lines: 20
approval_required: none            # none | veto | human - maps to the approval matrix:
  #   none  -> a1 (optimistic ops: task dates/status, evidence writes)
  #   veto  -> a2 (frozen artifact change: VETO + new freeze id + hashes)
  #   human -> a3/a4 (close an ACK / publish a template master: reason required)
  # Full rows: assets/linked-gantt-board/data/approval-matrix.json
  # and templates/approval-matrix.template.md.
handback_file: docs/evidence/handback/<agent_id>.md   # I13-a discovery key:
  # the SubagentStop hook checks THIS file's budget before the subagent may
  # finish (handback-check.js --subagent-stop). Missing file = SKIP, over
  # budget = the stop is blocked (exit 2) until a within-budget re-submit.
evidence_pointer: <disk path where the full evidence lives - anything that
  does not fit the budget gets written there and cited, not pasted>
Report body (chat handback, hard-capped at evidence_budget_lines; enforced by
  node scripts/handback-check.js; pure evidence-pointer lines are excluded
  from the count): conclusion first, then command outputs; FAIL = failure
  evidence + ruled-out directions, never fabricated; honest list of unverified
  items (headless limits, clipboard, toast)
PDCA: when done, append ONE PDCA entry to docs/TASK-LOG.md per its template;
  the Check section must paste real verification evidence. Do not touch the
  scoreboard. State P/D/C/A; C MUST contain real output lines.
```

Rules of thumb:
- Acceptance is pasted evidence, never a claim. "It should work" is a FAIL.
- Mutually exclusive ownership: tools/ vs app/ vs the panel file; a shared
  file gets exactly one owner. List every forbidden path by name.
- Reporting limit is a hard cap; put only the conclusion, evidence lines and
  unverified items in the report. Over-budget handbacks are rejected:
  `node scripts/handback-check.js <file> --budget N --reject` records the
  rejection in the issue ledger and the main session sends it back for a
  re-submit within budget (gate invariant I13 blocks meanwhile).
- Budget awareness: the agent's reads and outputs enter the cost ledger — do
  not over-explore to look busy. Small tasks stay in the main session.
- Require honest reporting of what could NOT be verified - that list drives
  the main session's independent re-check (spot-check files, re-run the key
  command). A handback report is a claim, not proof.
- After landing, the main session re-runs the agent's key verification command
  once; independent re-runs catch confident mistakes.
- Live-SQLite data discipline (the panel.db trio lesson): never file-copy a
  live database or its wal/shm - a stale trio mismatch IS a corruption
  mechanism; restore row-level DML only. Name every quarantine artifact so a
  cleanup glob cannot swallow it (panel-quarantine-*, never panel.db.*).
- Close discipline (E15): if the work turned out to be unplanned, register its
  task card post-hoc with a discovered_by/spawned_from edge to the parent and
  a category (see [AGENTS.md](../AGENTS.md)); the PDCA entry names the card id
  and the parent id.
