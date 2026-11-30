# Cloud-track control surface (PHASE-2 spec)

Positioning: the cloud track runs on official primitives (claude.ai Projects,
runner-side hook seeding, PreToolUse defer). This package owns only the ledger
layer over them - evidence chain, delegation judgment, PDCA entries. Nothing
here builds threads, routing, transport or coordination (wheel boundary:
[docs/CAPABILITY-CONFLICT-MATRIX.md](../docs/CAPABILITY-CONFLICT-MATRIX.md)).

The live coverage matrix is
[docs/ONBOARDING.md](../docs/ONBOARDING.md) - local track = 7 hook keys +
ledger + three-store WBS; cloud track = ledger + constitution ONLY; runner
track = seeded hooks + the route notes below. Platform facts cited here live in
the claim ledger [fact-lock](../docs/evidence/enhance/fact-lock.md) (G-rows);
never copy their text into designs.

## 1. Projects coordinator integration (cloud threads)

The coordinator (official Projects) owns thread orchestration; this package
never addresses a thread. What crosses the boundary is the ledger layer:

- PDCA entries in `docs/TASK-LOG.md` by hand, under the same rule as every
  other entry (Check evidence or not done), marked `(by: cloud)` so the
  scorer can see the track.
- Issue rows via `node scripts/issue.js` (offline-writable), and evidence
  pointers as links, never copies.
- Enforceable text: fact-lock G6 - cloud threads load CLAUDE.md, skills,
  agents and commands but do NOT run a repository's settings.json hooks,
  permission rules or env. So the constitution reaches a cloud thread only as
  loaded text: adopters place (or point) the 3-rule protocol in CLAUDE.md for
  the cloud track, where [AGENTS.md](../AGENTS.md) serves the local track.
- No hook invariant (I1/I2/I13) exists on the cloud track. A cloud turn is
  governed by constitution text + human review; its ledger entries carry the
  same evidence rule, and nothing pretends otherwise.

## 2. Headless defer-queue route (P2 - ROUTE NOTES ONLY, never built)

Frozen design ruling (E6 red line): the defer queue is NOT BUILT. This section
is the route map an adopter would follow if one were ever built on the
official defer mechanism (fact-lock G10):

- Mount: PreToolUse `permissionDecision: "defer"`. Honored ONLY in
  non-interactive mode with `-p`, and ONLY when the turn makes a single tool
  call; the turn then ends `stop_reason: "tool_deferred"` and the caller runs
  `claude -p --resume <session-id>` with the same permission host (the same
  tool call fires PreToolUse again).
- Mode: shadow first (record the would-defer decision, never block an
  interactive session); never a hard gate (judgment class stays advisory).
- State: any queue state would live in the issue ledger
  (`scripts/issue.js`), never a new store or a parallel queue runtime - the
  wheel boundary forbids both.
- Status: route note. The only delivered surface is this text.

## 3. Managed-settings hook seeding (self-hosted runners)

Fact (fact-lock G6): self-hosted runners seed hooks from the runner
host/image - the cloud track's hooks come from the runner, not the repo.

- Source of truth stays the fragment: `hooks/settings.fragment.json` (seven
  keys) merged by `scripts/merge-hooks.py`. The managed-settings file is an
  adopter-side deployment artifact owned by the machine - never committed
  here, never shipped.
- Scope rule carries over in spirit: a machine-level Stop hook fires for every
  project on that machine. Seed per runner, name the paths explicitly, and
  keep the escape hatches (`DISCIPLINE_GATE_DRYRUN=1`,
  `DISABLE_DISCIPLINE_GATE=1`) in the runner environment; every degraded or
  disabled run leaves its I16 bypass record (hooks/INSTALL.md).
- Naming target (UNVERIFIED): the plan's "managed settings /
  allowManagedHooksOnly" carrier names were not confirmed by search on
  2026-11-30 - grade UNVERIFIED, do not cite as fact. The verified claim is
  G6's "seed from the runner host/image" only.
- MCP bridge for no-T3 deployments stays content-layer only; see
  [mcp-bridge-legacy.md](mcp-bridge-legacy.md). Never a transport build.

## Non-goals (frozen)

No thread runtime, no delegation transport, no model routing, no cloud
coordination, no panel UI. The defer queue is not built. External claims stay
behind the promotion gate (docs/evidence/enhance/quality-loop.md): no external
narrative before the gate opens.
