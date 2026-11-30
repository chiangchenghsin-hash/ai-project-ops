# Capabilities add-on registry (consumption contract)

Two OPTIONAL skill packs (software-governance-kit, five-step method) register
in the panel's Capabilities view. They are add-ons, never built-in: with the
registry absent, empty, or all rows disabled, the panel, the discipline gate
and the session hooks behave exactly as without them (ADD-ON RULE). This file
is the consumption contract - how a project adopts enabled capabilities and
how the data flows. The build spec lives in `references/panel.md`; the
conflict audit lives in `docs/CAPABILITY-CONFLICT-MATRIX.md`.

## 1. The one line (per tool, no per-tool magic)

Add exactly this line to each tool's project-instruction file:

```
At session start, if assets/linked-gantt-board/data/capabilities-active.md
exists, read it and follow the usage contracts of the enabled capabilities
under its precedence rule.
```

Where that line goes:

| Tool | Instruction file |
|---|---|
| Claude Code | workspace `CLAUDE.md` |
| Trae | project rules |
| WorkBuddy | project instructions |

Same wording everywhere. The line is a pointer, not a copy: the contracts
themselves live in the derived `capabilities-active.md`, which the panel
regenerates on every write, so the instruction file never goes stale.

## 2. Data contract (`ai-project-ops.capabilities/1.0`)

`assets/linked-gantt-board/data/capabilities.json` plays three roles - one
file, one schema, three writers in a fixed order:

| Role | Writer | Shape |
|---|---|---|
| First-boot seed | db.js when the capabilities table is empty | the shipped file as-is (`generated: false`) |
| Job / human write surface | `PUT /api/capabilities/:id` (human) + `POST /api/import/capabilities` (jobs) | SQLite is the single source of truth |
| Derived export | `syncCapabilityFiles` after every write | regenerated from SQLite (`generated: true`), tmp+rename |

The second derived export, `capabilities-active.md`, is the human/AI-readable
consumption view: standing precedence block, then every enabled non-check
row (usage line + active conflict chips naming the winner + source path),
then the five-step check progress block.

### Field ownership

| Owner | Fields | Write rule |
|---|---|---|
| Human | `name`, `name_native`, `what`, `why`, `source_path`, `provenance`, `prereq`, `usage`, `strength`, `enabled`, `disp`, `notes`, `conflicts`, `audit_ref` | PUT-only; never written by imports |
| Shared | `status` | human PUT always; importable for `check-item` rows only (other kinds: ignored and counted) |
| Job | `probe_count`, `last_run`, `ok`, `summary`, `verdict`, `meter_delta`, `evidence_refs`, `tasklog_ref` | import-merge (partial updates preserve the rest) |

### Import merge rules

`POST /api/import/capabilities` matches file entries by `id`:

- unknown ids are skipped (counted, never created);
- job fields present in an entry apply (partial merge);
- any human-owned field present in the entry is ignored and counted - a job
  file can never overwrite a human decision;
- `status` applies only to `check-item` rows; on any other kind it is ignored
  and counted.

### Clobber prevention

- **Rule A - import-before-export.** `syncCapabilityFiles` absorbs job facts
  from the on-disk export into SQLite FIRST, then exports SQLite back out.
  The absorb step takes job fields only: `status` is NOT absorbed - it flows
  through the explicit import door (Rule B), so a stale export can never
  clobber a fresh human PUT in the same request.
- **Rule B - jobs write the file AND POST the import.** The file alone is
  not the truth: a job that writes `capabilities.json` must also POST the
  import, or its facts wait for the next write's absorb.
- **Rule C - tmp+rename ASCII writes.** Both exports are written to a temp
  file and renamed (atomic on the same volume); every byte is ASCII
  (`\uXXXX` escapes); `generated: true` stamps the export so a seed file
  can never be mistaken for a derived one.

**Documented residual race:** a crash or kill between a job's file write and
its import POST leaves SQLite unaware of those job facts until the next write
triggers Rule A. Human fields are never at risk in any interleaving - imports
ignore them by construction.

## 3. State machine (derived, never stored)

`deriveCapState` maps each row to exactly one state, in order:

| Condition | State |
|---|---|
| `enabled = 1` | `enabled` |
| `verdict = DELETE` | `dropped` |
| `verdict = KEEP_DISABLED` | `keep-disabled` |
| `probe_count > 0` | `probing` |
| otherwise | `registered` |

`candidate` is a documentation-only lifecycle stage (a row proposed but not
yet registered); it is never written to the store.

## 4. Conflict metadata and the precedence floor

Each row carries a `conflicts` array; each entry:

```json
{"with": "OPS:docs-layout", "kind": "directory", "resolution": "merge",
 "winner": "ops", "note": "..."}
```

- `with`: another capability id, or an `OPS:` rule id;
- `kind`: `naming | directory | memory | verification | state-machine |
  language | process | other`;
- `resolution`: `merge | precedence-ops | precedence-cap | coexist |
  incompatible`;
- `winner`: who stands on direct contradiction (usually `ops`).

**Precedence floor (binding):** OPS invariants I1-I10 may be *tightened* by
a capability, never weakened. On direct contradiction the conflict winner
stands - usually OPS. The matrix in `docs/CAPABILITY-CONFLICT-MATRIX.md` is
the audit of record; `audit_ref` links each row to its section.

**Warning chips never block (R10/R11):** the no-verdict chip, the
conflict-winner chip and the unaudited chip are advisory UI only. Toggling a
capability is never blocked by a chip; a kit score is telemetry and never a
verdict (a score >= 80 never suppresses a gate FAIL).

## 5. ASCII policy

- Shipped capabilities files (the registry seed and its two derived exports)
  are pure ASCII: non-ASCII code units are written as `\uXXXX` escapes
  (UTF-16-unit-wise, so CJK round-trips through `JSON.parse`). The package's
  own CJK gate (`localize_check.py`) keeps every other packaged text file
  CJK-free.
- Runtime values may hold any language: a human may PUT a `name_native` in
  Chinese; it lives in SQLite and comes back escaped in the export.
- The UI strips CJK for shipped-copy rendering (`stripCJK`) and shows the
  data-native value from the store.

## 6. Reply delivery channels (BUGFIX-01)

Two independent channels carry human replies into the AI conversation:

1. **Command snapshot** (`Replies filled` line): carries ALL filled replies
   regardless of issue status, each tagged `[open]` or `[done]`, capped at 5
   entries plus a count note. The answered issue's reply appears as
   `ISS-x=... [done]`.
2. **Session-start hook** (`REPLIES:` line): `scripts/session-start.js`
   emits up to 3 filled replies as `ID=first30 [status]` plus open/answered
   counts. Source order: read-only `node:sqlite` against
   `assets/linked-gantt-board/data/panel.db` when present, else fallback to
   `docs/evidence/issues.json`. No filled replies -> no line.

**Named open item - one-way `issues.json` asymmetry:** panel replies live in
SQLite only; `docs/evidence/issues.json` is written one-way by
`scripts/issue.js`, so file-reading consumers never see replies typed in the
panel until `issue.js` regenerates the file. Not fixed this round; both hook
and snapshot read panel.db first precisely because of this gap.

## 7. Non-goals (v1)

- No service-side script execution: the registry records usage contracts and
  check results; it never runs pack scripts from the panel server.
- No pack content copies: `source_path` / `usage` are links into the pack's
  own install location; the package tree never vendors pack files.
- Packs are removable by disable only: flipping every row off is the v1
  uninstall; no delete-store path ships.
