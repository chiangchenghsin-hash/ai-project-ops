# Agent protocol (ai-project-ops)

This package is the human-AI collaboration layer (a Claude Code reinforcement
plugin): evidence chain, delegation judgment, ledger. Every agent working in
this repository - main session, subagent, or third-party - follows three rules.
Templates for adopters: [templates/coordination-constitution.template.md](templates/coordination-constitution.template.md)
(this file's source), [templates/delegation-judgment-card.md](templates/delegation-judgment-card.md),
[templates/subagent-brief.template.md](templates/subagent-brief.template.md).

1. **Task cards carry the W-number.** Create native tasks (TaskCreate) with the
   W id in the subject (e.g. "W20 prompt pack refresh"). The TaskCreated /
   TaskCompleted hooks then advance the WBS automatically through
   `plan-sync --set` - never hand-edit status fields in the three stores
   (docs/PRD.md, docs/evidence/milestones.json,
   assets/linked-gantt-board/data/milestone-plan.json).

2. **Closing requires attribution.** Before a work item closes: if the work was
   not in the plan, add its card (post-hoc registration is allowed - emergent
   work is normal), point a discovered_by / spawned_from edge at the parent
   task, and set category (discovery/solution/verification/blocking). The PDCA
   entry in docs/TASK-LOG.md must name the new card id and the parent id.

3. **Evidence first.** No Check evidence = not done. The ledger is
   docs/TASK-LOG.md (English-only, append-only; budgeted entry shape in
   templates/pdca-entry.template.md). Issues go through `node scripts/issue.js`.
   Red lines are machine-enforced where possible (deny rules, hooks); where
   they are prose, they are still binding.

Residual-gap discipline: work recorded without a task card leaves no event, so
the WBS can only go stale silently. The I17 shadow line (discipline-gate.js)
reports that drift to docs/evidence/wbs-shadow.json and never blocks. Emergence
(attributed units / all units) is measured for the R7 re-check, never governed.
