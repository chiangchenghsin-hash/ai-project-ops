# Delegation judgment card (v2)

When to hand work out, when to keep it, when to recall it. This card is the
"does the work leave this session" layer; the brief that travels with it is
[subagent-brief.template.md](subagent-brief.template.md), and every agent
follows [coordination-constitution.template.md](coordination-constitution.template.md).

## Delegate when (all must hold)

- The boundary is clear: inputs and outputs are nameable in one sentence.
- Acceptance can be written as pass/fail with runnable commands.
- The change is concentrated in a few files inside one worktree.

## Keep in the main session when (any holds)

- Cross-file architecture judgment is needed.
- The answer depends on project history and past decisions.
- The acceptance criteria themselves are not yet definable.

## While it runs

- Two failed attempts on one item = recall. Never a third without the human.
- Results are claims, not proof: spot-check by re-running its key command and
  reading the code it cites before scoring the handback.
- Cost awareness: shipping plus return makes delegation more expensive than
  doing it locally — below roughly M-tier (50k tokens) do it yourself. Reads
  and outputs of the delegate enter the cost ledger (provider_spend).

## Transport routes (content layers shared; mechanism per deployment)

| Route | When to use | Notes |
|---|---|---|
| T3 delegate (native) | environments with T3 | preferred; worktree + queue + lifecycle come from the harness |
| MCP bridge (legacy) | deployments without T3 | archived at [references/mcp-bridge-legacy.md](../references/mcp-bridge-legacy.md); not maintained |
| headless `-p` + `--resume` loop | batch / CI pipelines | the only route where a PreToolUse `defer` approval queue works (fact-lock C5: `defer` is honored in non-interactive `-p` mode, single tool call per turn) |

The three content layers travel unchanged on every route: (1) does the work
leave at all - this card; (2) how it is called - the brief; (3) how it
delivers - evidence budget + FAIL reporting. The transport is someone else's
wheel; the judgment is ours.
