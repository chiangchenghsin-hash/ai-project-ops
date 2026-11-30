# E6 approval_required backfill (2026-11-28, W25)

Five sampled historical brief artifacts, labeled against the approval matrix
(assets/linked-gantt-board/data/approval-matrix.json). Field semantics from
templates/subagent-brief.template.md: none -> a1, veto -> a2, human -> a3/a4.
Sampling rule: the five distinct handback/brief artifacts that predate the
E13 template rewrite (the 20-brief backfill was cut to 5 by GAPFIX G10b;
the remainder happens at PHASE-2's first real delegation).

| # | file | action class | approval_required | matrix row | self-audit note |
|---|---|---|---|---|---|
| 1 | docs/SUBAGENT-BRIEF.md | task execution brief (pre-E13 "whole world" style) | none | a1 | correct: execution + evidence writes are optimistic; the paste-everything premise is retired at E13 but the approval class did not change |
| 2 | docs/evidence/enhance/handback-demo.md | handback (evidence return, E1 A2 re-submit fixture) | none | a1 | correct: a handback is an evidence write; over-budget rejects are a budget gate (I13), not an approval gate |
| 3 | docs/evidence/confirmatory/raw/R01.md | data migration brief (4 owned output files) | none | a1 | correct: row moves + owned-file writes stay optimistic; ownership split (schema agent owns schema) is the control, not approval |
| 4 | docs/AGENT-SESSION.md | contract doc (agent session six-state machine) | veto | a2 | correct: editing a contract is a frozen-artifact change -> VETO + new freeze id + hashes |
| 5 | docs/OWNER-SCOPE.md | contract doc (owner scope by owner_type) | veto | a2 | correct: same frozen-artifact class as #4 |

Self-audit: 5/5 labels consistent with the matrix rows; 0 mislabeled under the
matrix's own definitions. Human adjudication of the mislabel rate (<10% per
R6/A8) is requested from the main-session human at the next receipt.
