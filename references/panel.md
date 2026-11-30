# Command panel spec (dashboard / observatory)

The panel is the human's steering wheel and the AI's state feed. Data contract
first; the canonical stack is fixed: jobs write JSON files → a small service
imports them into **SQLite** (the single source of truth) → the panel is a
**TypeScript** UI reading only the service API (never raw files). Human edits
land in SQLite too (PUT endpoints), so every update — human or job — travels the
same path. UI is replaceable, the data contract is not.

Treat this file as a BUILD spec: the deliverable is a working page the human
opens daily — an AI that merely documents the panel has not delivered it.

## Views (top-nav, dashboard style)

Day-one subset: view 1 (Command desk), view 3 (Issue ledger) and the
scheduled-job status table. SKILL.md section 8's Done line is the binding
day-one acceptance; views 2 and 4-7 grow in as the project needs them.

1. **Command desk** — KPI tiles (span in hours, billed tokens, $, round count) +
   "next command" textarea + [Send update (copy snapshot)] + [Generate only] +
   notification inbox + scheduled-job status table + one-line collaboration rules.
2. **Milestone gantt** — hour axis (day-and-night work; never weeks). Bars: real
   work rounds with **cost-first labels** (`103.7M/$2.24 · <name>` so truncation
   never hides the spend); min bar width ≈ 12h with lane packing so bars never
   overlap; 12h tick labels `MM-DD HH:00`; midnight gridlines; a NOW line.
   Future items = ordered placeholder bars to the right of NOW, labeled
   "placeholder" with their token tier — non-commitment by construction.
3. **Issue ledger** — one row per open question: id / source / title(+detail) /
   reply textarea / ENDDATE date input / urgent checkbox / status select.
   Query bar (text filter) + chips (all / open / overdue / urgent / done).
   Highlights: overdue = red row + badge; due ≤48h = amber + badge;
   urgent = 3px red left edge; done = dimmed. Inputs persist and travel to the
   AI via the snapshot.
4. **Token metering** — round ledger table (id / name / window / billed / fresh /
   $ + totals) + estimation-tier table + the metering caveats.
5. **Module inventory** (for RE projects) — chips colored by disposition
   (bench/later/drop), search filter, click → detail card with "what / why"
   rationale + upstream/downstream neighbors + a "how to read the dependency
   graph" legend (layers, hubs, zero-indegree = plugin/reflection, ghosts).
6. **Archive map** — milestones → produced artifacts, with an in-app markdown
   reader (fetch + render; never rely on the browser's charset guessing).
7. **Work-division board** (project-management core) — a kanban whose COLUMNS
   are custom statuses (default: pending / in-progress / done — the project may
   add, rename, or remove columns; statuses live in the DB, not hardcoded). One
   card per work unit: owner (human member / AI main session / subagent / agent
   team) / role / task / handoff note. Filter by owner type; see at a glance who
   owns what and where work is stuck. Keep only fields that steer a decision.
   **Highlight: gantt ↔ board drag link.** The board is a draggable kanban and
   the gantt is the same data on a time axis — dragging a card between status
   columns or a bar across hours is ONE move on ONE dataset (optimistic UI, snap
   to the hour grid, PUT on drop, label + cost visible while dragging). Build
   this linked drag before any decorative feature; it is the panel's signature
   interaction.
8. **Capabilities management** - two-level on-demand add-on registry
   (pack -> sub-capability), measured on/off lifecycle, usage contracts,
   conflict warnings; selection state feeds session start via the derived
   active file. See [capabilities.md](capabilities.md) for the consumption
   contract.

## Command snapshot (the reply channel)

Generated on demand and copied to clipboard:

```
[project snapshot YYYY-MM-DD HH:MM]
Next command: <human's textarea>
Todos 3/8 | overdue: ...      (per checkbox group, capped unchecked lists)
Issues open 12/21 · overdue 1 · urgent 2
Replies filled: ISS-1=first 30 chars [done]; ISS-2=... [open] (+N more)
Total spend (measured): billed <N> tokens / $<x> (meter, read-only)
Latest round: <id> <name> [window]
```
(Numbers above are shape placeholders, not sample data.)

The human pastes it to Claude — that IS the direction channel.

### Reply delivery (two channels)

Replies typed in the issue ledger reach the AI conversation two ways:

1. **Snapshot line** (`Replies filled` in the command snapshot): carries ALL
   filled replies regardless of issue status, each tagged `[open]` or
   `[done]`, capped at 5 entries plus a count note — an answered+done issue's
   reply stays visible as `ISS-x=... [done]`.
2. **Session-start hook line** (`REPLIES:` from `scripts/session-start.js`):
   up to 3 filled replies as `ID=first30 [status]` plus open/answered counts;
   source order is panel.db (read-only `node:sqlite`) first, then
   `docs/evidence/issues.json` fallback; no filled replies -> no line.

**Open item (named, not fixed):** `docs/evidence/issues.json` is written
one-way by `scripts/issue.js` — panel replies live in SQLite only, so
file-reading consumers never see a reply typed in the panel until `issue.js`
regenerates the file. Both channels above read panel.db first because of
this asymmetry.

## Data contracts (jobs → panel)

- `rounds.json`: `{rounds:[{id,name,outcome,start,end,ongoing,req,in,out,cacheR,billed,fresh,cost}], total, asof}`
  (`asof` = ISO 8601 string or `null`)
- `notifications.json`: `[{ts,title,body,level,read}]` (newest first, cap 50)
- `status.json`: `{jobName:{last_run,ok,summary}}`
- `module-notes.json`: `{name:{domain,disp,what,why}}` (zero-omission over the
  full module corpus; assert set equality when generating)
- `module-deps.json`: `{entry:[], nodes:[{name,indeg,outdeg}], edges:[[a,b]]}`
- `capabilities.json` (add-on registry, schema `ai-project-ops.capabilities/1.0`):
  `{schema, generated, asof, capabilities:[row]}` — three roles, one file:
  first-boot seed when the SQLite table is empty (`generated: false`), job
  write surface via `PUT /api/capabilities/:id` + `POST /api/import/capabilities`,
  derived export regenerated from SQLite after every write (`generated: true`,
  tmp+rename, ASCII). Human fields PUT-only, job fields import-merge, shared
  `status` on check-items — full ownership table in
  [capabilities.md](capabilities.md).
- `capabilities-active.md`: the derived consumption view (standing precedence
  block + enabled usage contracts + conflict chips + five-step progress);
  regenerated with `capabilities.json` on every write; absent/empty registry
  renders "No add-on capabilities enabled." — the session-start CAPABILITIES
  echo and the one-line tool instruction read this file.
Jobs write these; the service imports them into SQLite (`POST /api/import/*`)
so the panel stays a pure consumer. SQLite is the only store for panel state;
the JSON files are the job↔service handoff format, never a second store.
Day one ships the first three as EMPTY shapes (valid state). The starter kit's
`selftest.js` asserts against its own seeded demo data — retarget its fixtures
to your data before claiming a green run on a fresh project.

## Presence gate

Every scheduled job starts with a cheap check (any signal = present):

1. project session transcripts (`~/.claude/projects/<slug>/*.jsonl`) mtime < 6h, or
2. any git-tracked file mtime < 6h (direct IDE edits count), or
3. the panel's HTTP port accepting connections (default 4174, env `PANEL_PORT`).

Absent → record `skipped: not present` in status.json and exit 0 silently
(no notify, no spend). Window = `PRESENCE_HOURS` hours (env, default 6). Stateless and
self-healing — prefer this over enable/disable task toggling, which leaks state
after crashes.

## UI hygiene

- Buttons/tabs carry NO dynamic counts (they rot); counts render from data.
- All text responses serve `; charset=utf-8`; open docs in an in-app reader.
- Describe filenames meaningfully; keep the panel reachable via one launcher
  script (e.g. `panel.bat start|stop|open`) including a `/shutdown` endpoint so
  the UI can stop its own server gracefully.
- Clipboard copy always has a `execCommand` fallback and both paths are tested.
- Stay smooth at demo scale: lean bundle (no heavyweight framework unless it
  earns its place), update views from data without full-page re-renders, and
  keep list inputs debounced with row caps. The kit ships plain long tables;
  virtualized long tables stay an open production-panel requirement, not a
  shipped feature (gap 4 in linked-board-reference.md).
- **Useful only**: a view, column, or control ships only after it earns its place
  — if it never changes a decision, it does not ship. No speculative widgets.

## Visual language (Apple-style default)

Default look = calm Apple-style: system font stack (`-apple-system, "SF Pro
Text", "Segoe UI", sans-serif`), generous whitespace, large rounded corners
(12–16px), hairline borders, soft layered shadows, frosted translucency for
toolbars/modals, ONE muted accent (blue family) + grays, full light/dark via
`prefers-color-scheme`. No heavy chrome, no rainbow charts.

```css
:root{--bg:#f5f5f7;--card:rgba(255,255,255,.72);--text:#1d1d1f;--accent:#0071e3;
      --radius:14px;--shadow:0 4px 24px rgba(0,0,0,.08);--hair:1px solid rgba(0,0,0,.08)}
@media(prefers-color-scheme:dark){:root{--bg:#1c1c1e;--card:rgba(44,44,46,.72);
      --text:#f5f5f7;--shadow:0 4px 24px rgba(0,0,0,.4);--hair:1px solid rgba(255,255,255,.1)}}
.card{background:var(--card);backdrop-filter:blur(20px);-webkit-backdrop-filter:blur(20px);
      border-radius:var(--radius);box-shadow:var(--shadow);border:var(--hair)}
```

Tokens above are the style example — copy and adjust; no CSS framework needed.

## Reference implementation (ships with this skill)

A runnable version of the work-division board + linked gantt described in
"Views" item 7 lives in [../assets/linked-gantt-board/](../assets/linked-gantt-board/).
It uses the hour axis, cost-first labels, lane packing, NOW line, placeholder
bars, custom status columns in SQLite, optimistic linked drag with PUT-on-drop,
light/dark theming and an incremental DOM reconciler. Screenshots:
`preview-plan.png`, `preview-desk.png`, `preview-dark.png`.

It is a starter kit, not a production panel. Read
[linked-board-reference.md](linked-board-reference.md) for the exact
spec-to-implementation map, the verification evidence and the remaining gaps
(presence-gated scheduled jobs, measured on/off probes, module inventory and
archive-map views, virtualized long tables). Never treat "the page opens" as
section 4 being delivered — paste the CDP suite's PASS lines instead.
