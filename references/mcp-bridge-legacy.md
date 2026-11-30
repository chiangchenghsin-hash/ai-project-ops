# MCP bridge prompts (ARCHIVED legacy route)

Status: ARCHIVED. Not maintained. The transport mechanism (an MCP tool that
forwards a brief to an external model) is a wheel this package does not build —
see the wheel table in
[docs/CAPABILITY-CONFLICT-MATRIX.md](../docs/CAPABILITY-CONFLICT-MATRIX.md).
Kept because the three CONTENT LAYERS survive and travel on other routes
([templates/delegation-judgment-card.md](../templates/delegation-judgment-card.md)):
(1) does the work leave - the gating description below; (2) how it is called -
the call rules; (3) how it delivers - the delivery template.

Historical note: the original brief style required pasting all materials
because the external model could not see the repository. That premise is gone
where the delegate runs in a worktree (T3 / local routes) — the modern brief
points at paths instead ([references/subagent-brief.md](subagent-brief.md)).
The delivery constraints (conclusion cap, FAIL evidence, no fabrication) are
unchanged and still binding on every route.

## Layer 1 - tool definition (the description IS the gating prompt)

```json
{
  "name": "delegate_task",
  "description": "Delegate a self-contained subtask to an external model. Use only when ALL hold: (1) the task boundary is clear; (2) required inputs are fully text-izable (code snippets, error logs, specs) OR the delegate can read the checkout; (3) acceptance is writable as pass/fail. Tasks needing repository context, multi-file changes, or irreversible operations must NOT be delegated - do them in this thread. The return is a result summary, not a conversation; do not delegate work that needs multi-round clarification.",
  "inputSchema": {
    "type": "object",
    "properties": {
      "task_id":   { "type": "string", "description": "Short id for the cost ledger, e.g. jwt-refresh-fix" },
      "brief":     { "type": "string", "description": "Brief filled from the project template" },
      "model":     { "type": "string", "description": "Target model id" },
      "budget_lines": { "type": "integer", "description": "Max lines of the returned summary", "default": 20 }
    },
    "required": ["task_id", "brief"]
  }
}
```

## Layer 2 - call rules (project instructions)

- Pre-flight self-check: does the brief carry everything the delegate needs?
  Missing one item = do not send.
- Same task_id fails twice = stop retrying, bring the failure evidence back to
  the main session and the human. Never a third attempt.
- Treat delegate results as claims: re-run the key command it reports, read the
  code it cites (spot checks).
- Cost awareness: delegation costs shipping plus return; below roughly M-tier
  (50k tokens) do it locally.
- Every delegation leaves one line in the task log: task_id / model / result
  PASS|FAIL / spot-check verdict.

## Layer 3 - delivery template (filled by the bridge, sent to the model)

```
[One-shot task. No follow-up questions; deliver against the acceptance.]

Goal: <one sentence>
Non-goals: <explicit>
Input material:
<code/logs/specs - or the checkout paths to read first>
Acceptance:
1. <pass/fail condition>
2. <runnable verification command + expected output>
Output: conclusion first, max {budget_lines} lines; evidence (commands +
outputs) after; if acceptance cannot be met, output FAIL + failure evidence +
the directions you ruled out. Never fabricate.
```
