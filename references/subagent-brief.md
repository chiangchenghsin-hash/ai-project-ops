# Subagent brief template

Fill every section. A brief is the agent's whole world — ambiguity becomes
rework. The agent works in a worktree with a real checkout, so the brief
POINTS at paths; it never pastes materials ("the checkout IS the material").
Companion: [templates/delegation-judgment-card.md](../templates/delegation-judgment-card.md)
(when to delegate at all) and [templates/coordination-constitution.template.md](../templates/coordination-constitution.template.md)
(the three rules every agent follows).

```
Task: <one-line goal, pass/fail decidable>
Checkpoints: <per-item checkpoints to the main session; two failed attempts
  on one item = stop and hand back>
Context entry: <named paths to read first, then grep as needed — NO full-repo
  scans, NO full-material pasting>. Ruled out: <2-3 lines>
Non-goals: <explicit exclusions>
Output files: <exact paths>; FORBIDDEN: <every path this agent must not touch>
Hard constraints: <read-only zones, encoding rules (PowerShell scripts pure
  ASCII), project red lines such as "no root-level Directory.Build.props",
  budgets like zero npm / zero external deps>
Acceptance = evidence: <the exact runnable commands + expected output / counts
  / screenshots the agent must paste>
Steps: <ordered; spell out anchors/contracts; when two agents must agree, fix
  the data contract as an exact JSON shape in both briefs>
evidence_budget_lines: <n> (default 20; the chat handback body may not exceed
  it - non-blank lines minus pure evidence-pointer lines, enforced by
  node scripts/handback-check.js)
evidence_pointer: <disk path where the full evidence lives>
approval_required: none | veto | human   # maps to approval-matrix rows:
  # none -> a1 (optimistic ops), veto -> a2 (frozen artifact change),
  # human -> a3/a4 (close an ACK / publish a template master; reason required).
  # Full rows: assets/linked-gantt-board/data/approval-matrix.json
handback_file: docs/evidence/handback/<agent_id>.md   # I13-a discovery key:
  # SubagentStop runs handback-check.js --subagent-stop on THIS file - a
  # missing file SKIPs (exit 0), an over-budget file blocks the stop (exit 2)
  # until a within-budget re-submit lands.
Report body: conclusion first, then command outputs; FAIL = failure evidence +
  ruled-out directions; honest list of unverified items
```

Rules of thumb:
- File ownership must be mutually exclusive across parallel agents (tools/ vs
  app/ vs the panel file). A shared file gets exactly one owner.
- Forbid side effects beyond scope: no scheduled-task registration, no process
  left running, no commits, no scoreboard edits.
- Budget awareness: reads and outputs enter the cost ledger (provider_spend);
  do not over-explore to look busy. Under roughly M-tier (50k tokens) the main
  session does the work itself - delegation costs shipping and return.
- Require honest reporting of what could NOT be verified (headless limits, toast,
  clipboard) — that list drives the main session's re-check.
- If the harness flags that a safety classifier skipped the agent's output, do a
  complete manual re-check before scoring: file paths, anchor asserts, stray
  files, process cleanup.
- Cross-check reported paths against reality — agents mistype (e.g. `docs\tasks\`
  vs `docs\`); a stray duplicate directory is a finding, not a typo to ignore.
- After landing, re-run the agent's key verification command yourself once;
  independent re-runs catch confident mistakes. A handback is a claim, not proof.
- Close discipline (E15): unplanned work gets a post-hoc task card with a
  discovered_by/spawned_from edge and a category; the PDCA entry names the new
  card id and the parent id (see [AGENTS.md](../AGENTS.md)).
