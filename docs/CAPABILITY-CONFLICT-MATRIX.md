# CAPABILITY CONFLICT MATRIX (CAPS-01 Phase 0)

Scope: conflict audit for the two OPTIONAL ADD-ON packs registered in the OPS
panel Capabilities view (`assets/linked-gantt-board`): (1)
software-governance-kit - deep integration when enabled (8 module toggles);
(2) five-step method - ONE planning check template with 5 fixed rows. Audit
owner: this file plus `docs/evidence/cap-conflict-rows.json`. Sources are
read-only; this audit proposes no edits to `SKILL.md` disciplines or
`docs/DISCIPLINE-INVARIANTS.md` (I1-I10).

## Precedence floor

OPS I1-I10 is the floor. A capability may add stricter checks
(precedence-cap) but never weaken an OPS invariant. On direct contradiction
the Winner column names the rule that stands; it is almost always ops. The
ADD-ON RULE from the locked plan (`docs/TASK-LOG.md`, entry "2026-11-18
12:32 CAPS-01 acceptance lock") applies to every row below: with the
capability registry absent or all rows disabled, the panel, discipline-gate
and session hooks behave EXACTLY as today (absence-safe). Nothing in this
matrix is a requirement on core discipline files.

## How to read rows

Resolution values:

- merge = apply both sides; any future collision falls to the Winner.
- precedence-ops = OPS wins on contradiction.
- precedence-cap = the capability may only add stricter rules.
- coexist = different scopes; both stay, no automatic mapping between them.
- incompatible = the same artifact is governed twice; Winner rules when both
  packs are enabled.

Winner: `ops`, a capability id, or `n/a` for pure coexistence where no value
is ever compared across scopes. Every row cites source files with section or
line anchors. Chinese-language source terms are quoted as romanized glosses
with an English translation; this file is ASCII/English only (the CJK gate
scans `docs/`).

## Row index

| Row id | Topic | Resolution | Winner |
|---|---|---|---|
| R1 | naming/process - two different "five steps" | coexist | ops (naming rule) |
| R2 | directory - kit docs/ tree vs OPS docs/ layout | merge | ops |
| R3 | directory - milestone and issue stores (same artifact) | incompatible | ops |
| R4 | memory - MCP 3-tier + context_manager vs OPS session snapshot | precedence-ops | ops |
| R5 | verification - kit TDD vs OPS Check evidence + gates | precedence-ops | ops |
| R6 | state machine - kit lifecycles vs PDCA/issue/board vocabularies | coexist | ops |
| R7 | state machine - checklist pending\|doing\|done vs PDCA verdict | coexist | ops |
| R8 | language - pack Chinese content vs CJK gate + STE100 | precedence-ops | ops |
| R9 | session injection - OPS reminder vs pack contract injection | merge | ops |
| R10 | score vs gate - governance score vs three-state Stop hook | precedence-ops | ops |
| R11 | gate extension - enforce modules + absence-safety | precedence-cap | ops |
| R12 | write authority - kit --fix/deploy vs OPS append-only ownership | precedence-ops | ops |
| R13 | delegation - kit agent roles vs OPS briefs + board owners | coexist | ops |
| R14 | change-impact scope vs OPS structure gate I4/I5 | coexist | n/a |

---

## R1 naming-process

- Topic: two different "five steps" can appear side by side in one session.
- Five-step/template says: the planning check template is the five-step
  closed loop rendered as 5 fixed rows - Sense (facts/signal gathered),
  Structure (relations recorded), Verify (cross-validated with independent
  sources), Act (executed per plan), Calibrate (acceptance/calibration
  recorded), each with status pending|doing|done. Canonical names come from
  the expression-layer spec: Sense -> Structure -> Verify -> Act -> Calibrate
  (the v3.0 combined volume in
  `<home>/Documents\trae_projects\51j4\` - CJK filename, romanized
  gloss "wu-bu fa yu Agent xue-xi jia-gou he-ding-ben v3.0"; section A.3,
  line 125; section A.0 line 97 gives the plain-language loop
  guan-cha -> ji-guan-xi -> hu-xiang-yin-zheng -> dong-shou -> zhi-dao-dong-mei-dong
  = observe -> record relations -> cross-validate -> act -> know whether you
  understand). Canonical file note: the v3.0 combined volume in
  `<home>/Documents\trae_projects\51j4\` has a CJK filename
  (romanized gloss: "wu-bu fa yu Agent xue-xi jia-gou he-ding-ben v3.0" =
  five-step method x Agent learning architecture, combined volume v3.0);
  it is cited here by section/line, never reproduced. Locked design facts
  for this pack: `docs/TASK-LOG.md` CAPS-01 entry (five-step = ONE planning
  check template only; no methodology injection).
- Governance-kit says: module 7 ships a different 5-step collaboration flow:
  ren-wu-jie-shou -> jian-gou-shen-cha -> shi-xian -> ce-shi -> jiao-fu
  = task intake -> architecture review -> implement -> test -> deliver
  (`<home>/.cc-switch\skills\software-governance-kit\SKILL.md`
  line 114; `templates\agent-collaboration\AGENT_COLLABORATION_PROTOCOL.md`
  lines 166-187 spell the same five steps with owners DeveloperAgent /
  ArchitectureAgent / TestAgent / Human).
- OPS says: one word, one meaning - do not rotate terms for the same thing
  (`references/response-style-ste100.md` rule 3, line 37; enforced on
  snapshots, PDCA Check lines, briefs and issue replies per SKILL.md section
  11). OPS itself has no process named "five steps".
- Resolution: coexist.
- Winner: ops (naming rule on every OPS surface).
- Note: the kit flow is a multi-agent delivery process; the five-step check
  is a planning checklist of learning-loop roles. Naming rule: never write a
  bare "five steps"; always qualify as "kit delivery flow (intake -> review
  -> implement -> test -> deliver)" or "five-step planning check (sense ->
  structure -> verify -> act -> calibrate)". Sources:
  `SKILL.md` section 11; kit SKILL.md line 114; protocol lines 166-187;
  canonical A.3 line 125.

## R2 directory-layout

- Topic: kit `deploy.py` generated docs/ tree vs the OPS docs/ layout.
- Five-step/template says: silent (out of scope; the five-step pack is one
  planning check template, it generates no directories).
- Governance-kit says: `deploy.py` creates `docs/adr`, `docs/architecture`,
  `docs/archive`, `docs/design`, `docs/diagrams` (+ backend/frontend),
  `docs/guides`, `docs/implementation`, `docs/milestones`, `docs/reports`
  (+ issues/decisions), `docs/requirements`, `docs/standards`,
  `docs/templates`, `docs/testing`, `docs/user-manuals`
  (`scripts\deploy.py` lines 69-91), copies kit templates into
  `docs/templates/` (line 129) and writes `docs/INDEX.md`
  (`templates\PROJECT_STRUCTURE_GUIDE.md` lines 224-260 shows the target
  tree; deploy.py lines 495-515).
- OPS says: `docs/` is a fixed flat layout - `TASK-LOG.md`, `PLAN.md`,
  `PRD.md`, `DISCIPLINE-INVARIANTS.md`, `evidence/`, `cold-read/`,
  `handoffs/` (repo listing; SKILL.md sections 1, 8, 13). Blank templates
  live in package-root `templates/` governed by `templates/registry.json`
  with a no-overwrite rule (SKILL.md section 14; `scripts/scaffold.js`
  idempotent, never overwrites - SKILL.md section 8). Panel data contracts
  live under `assets/linked-gantt-board/data/` (`references/panel.md`
  lines 72-86).
- Resolution: merge.
- Winner: ops (tie-break on any path collision).
- Note: when the docs/structure modules are enabled, the kit may ADD
  non-colliding subdirectories and its own README/INDEX scaffolding; it never
  creates or rewrites `TASK-LOG.md`, `PLAN.md`, `PRD.md`, `evidence/`, never
  moves template masters out of `templates/`, and never writes into
  `assets/linked-gantt-board/data/`. Template-home collision (kit
  `docs/templates/` vs OPS `templates/` + registry) resolves to ops.
  Same-artifact stores inside this tree are row R3.

## R3 directory-ownership

- Topic: milestone and issue stores governed twice (kit scaffolds vs OPS
  single sources).
- Five-step/template says: the Calibrate row records acceptance for the
  plan; it names no storage path (design facts: one planning check
  template only).
- Governance-kit says: milestones belong in `docs/milestones/`
  (`check.py` lines 349-361; deploy.py line 83) and issues/decisions in
  `docs/reports/issues/` and `docs/reports/decisions/` (check.py lines
  363-380; PROJECT_STRUCTURE_GUIDE.md lines 224-260), one markdown file per
  record using `templates\issue-template.md` / `milestone-template.md`.
- OPS says: milestone structure has exactly three files as single source -
  `docs/PRD.md`, `docs/evidence/milestones.json`,
  `assets/linked-gantt-board/data/milestone-plan.json` - enforced by
  invariant I9 (`SKILL.md` section 13; `docs/DISCIPLINE-INVARIANTS.md` I9
  row, line 44). The live issue ledger is `docs/evidence/issues.json` +
  `issue-delta.json` written through `scripts/issue.js` and imported into
  panel SQLite (SKILL.md section 4; `references/panel.md` lines 28-33;
  invariant I1, line 36).
- Resolution: incompatible.
- Winner: ops.
- Note: when both packs are enabled, OPS rules. Kit `docs/milestones/*.md`
  and `docs/reports/issues/*.md` may exist only as non-authoritative
  scaffolding/reports; no gate, panel view or hook reads them as truth, and
  they must never be promoted to a fourth milestone source or a second live
  ledger. Sources: I9/I1 rows in `docs/DISCIPLINE-INVARIANTS.md`;
  `check.py` lines 349-380.

## R4 memory

- Topic: MCP Memory 3-tier + `context_manager.py` vs OPS session snapshot,
  hooks and workspace memory conventions.
- Five-step/template says: silent (no memory subsystem in the check
  template).
- Governance-kit says: three-tier memory - User Memory
  `/memories/project-core.md`, Session Memory `/memories/session/`, Repo
  Memory `/memories/repo/` (kit SKILL.md lines 92-96 and the diagram lines
  485-505), loaded by VS Code copilot memory triggers whose phrases mean
  "start working", "continue", "save progress" (kit SKILL.md lines
  527-537), plus `scripts\context_manager.py` which hardcodes
  `CONTEXT_DIR = PROJECT_ROOT / ".trae" / "context"` and derives
  `PROJECT_ROOT` as four parent hops from the script (lines 29-30), and
  `TEMPLATE_DIR = Path(__file__).parent.parent / "context-memory"` (line
  31) - a known defect: the real templates live under `templates/context-memory/`,
  so the path misses one segment and never finds the template (falls back to
  inline text, lines 59-66). Kit SKILL.md line 523 also copies from a
  `.trae/skills/...` path into `.memories/project-core.md`, inconsistent
  with its own `/memories/` tiers.
- OPS says: the session snapshot is `docs/evidence/session.json` written by
  the UserPromptSubmit hook `scripts/session-start.js` (lines 39-50),
  which also injects the mandatory closing actions and always exits 0
  (lines 52-63; `hooks/INSTALL.md` table). Memory holds durable facts; the
  issue ledger holds in-flight state; cross-link by reference, never copy
  both ways (SKILL.md section 9, lines 279-281). Workspace memory
  conventions live outside the package (`~/.claude/projects/.../memory/`),
  never inside shipped files.
- Resolution: precedence-ops.
- Winner: ops.
- Note: session state stays in OPS stores; kit memory writes (when MCP
  Memory is enabled) live outside the package tree and never relocate
  `session.json`, `issues.json` or the reminder text. The `.trae/context`
  hardcoding, the wrong `PROJECT_ROOT` when run in place, and the
  `TEMPLATE_DIR` defect are recorded here as facts, not fixed - kit defect
  fixes are a CAPS-01 non-goal. Sources: kit context_manager.py lines 29-31;
  kit SKILL.md lines 92-96, 523-537; `scripts/session-start.js` lines
  39-63; SKILL.md section 9.

## R5 verification

- Topic: who defines "verified" - kit TDD standards vs OPS Check evidence
  and gates.
- Five-step/template says: the Verify row means "cross-validated with
  independent sources" recorded on the planning check; status is
  pending|doing|done (design facts, CAPS-01 entry). It carries no
  pass/fail verdict.
- Governance-kit says: TDD module checks `pytest.ini` (testpaths,
  python_files=test_*.py, addopts=--cov), a `tests/` tree of `test_*.py`
  files and `.coveragerc` (`scripts\check.py` lines 277-347); the agent
  protocol requires unit tests with coverage >= 80 percent at delivery
  (`AGENT_COLLABORATION_PROTOCOL.md` line 73) and a test report at step 4
  (lines 181-184); `tdd-process-template.md` adds checkpoints that must
  record pass criteria (lines 221-230).
- OPS says: "no Check evidence = task not done"; PASS requires the stated
  acceptance criteria met with pasted evidence (SKILL.md section 1;
  `references/task-log-pdca.md` battle-tested rules). Invariant I6 requires
  PASS|FAIL|UNCERTAIN|exit_code|MATCH|sha256|n/n tokens in the ledger tail
  (`docs/DISCIPLINE-INVARIANTS.md` line 41; `scripts/discipline-gate.js`
  lines 141-144). Code verification = `node --test "tests/**/*.test.js"`
  with an all-files line-coverage floor of 80.00 percent
  (`scripts/coverage-floor.js`, A-10 lock), the selftest batteries
  (`scripts/selftest-discipline.js` 65/65 (re-pinned after the META, E15, E14, E3, G9, E5, E6 and E8 case additions); panel CDP suite) and the gate
  report I1-I10 (`docs/evidence/gate-report.json`).
- Resolution: precedence-ops.
- Winner: ops.
- Note: OPS defines verified on OPS surfaces. Kit checks may only add
  stricter gates when their module is enabled and only under the severity
  mapping of R10; a kit green never substitutes for pasted Check evidence,
  and kit's Python-stack assumptions (pytest.ini, test_*.py) must not FAIL a
  Node project. Sources: SKILL.md sections 1 and 12; coverage-floor.js
  header; DISCIPLINE-INVARIANTS I6; check.py lines 277-347.

## R6 state-machine-lifecycles

- Topic: kit task/milestone/doc lifecycle vocabulary vs OPS PDCA, issue and
  board vocabularies.
- Five-step/template says: 5 rows share status pending|doing|done with x/5
  progress (design facts, CAPS-01 entry).
- Governance-kit says: task states (romanized labels):
  dai-gui-hua (planned) -> gui-hua-zhong (in planning) ->
  dai-fen-pei (unassigned) -> yi-fen-pei (assigned) ->
  jin-xing-zhong (in progress) -> zu-se (blocked) ->
  yi-wan-cheng (done) -> yi-yan-zheng (verified) ->
  qu-xiao (cancelled) -> yi-gui-dang (archived), with forward-only
  transitions except reopen (`templates\MILESTONE_GUIDE.md` lines 48-76);
  milestone states add feng-xian-zhong (at risk) and yan-qi (delayed)
  (lines 116-128); document frontmatter status is
  active/draft/archived/deprecated (`templates\DOCUMENT_GUIDE.md` line
  199); issue states are wei-jie-jue/chu-li-zhong/yi-jie-jue (open /
  in progress / resolved) and decisions pi-zhun/fou-jue/dai-ding - quoted
  as approved / rejected / pending (MILESTONE_GUIDE.md lines 214, 280);
  check.py severity is info/warning/error (check.py lines 24-28).
- OPS says: PDCA verdicts are PASS/FAIL/UNCERTAIN with hard FAIL blocking
  the turn and UNCERTAIN never promoted to PASS (`references/pdca-three-state.md`
  cited in `docs/DISCIPLINE-INVARIANTS.md` lines 47-49); issue status is
  open/done (`scripts/session-start.js` line 33; `scripts/issue.js`);
  board columns are custom statuses stored in SQLite - default
  pending/in-progress/done, project may add/rename/remove
  (`references/panel.md` view 7, lines 42-47).
- Resolution: coexist.
- Winner: ops (any value written into a gate report, PDCA Check line or
  snapshot uses OPS words).
- Note: three vocabularies, three scopes - kit lifecycle = documented
  process for kit scaffolds; OPS three-state = turn verdicts; board columns
  = panel data. No automatic mapping table; a kit "done" never becomes PDCA
  PASS and a kit "verified" never satisfies I6. Sources: MILESTONE_GUIDE.md
  lines 48-128; DOCUMENT_GUIDE.md line 199; DISCIPLINE-INVARIANTS lines
  47-49; panel.md lines 42-47.

## R7 state-machine-checklist-pdca

- Topic: checklist status (five-step rows) vs PDCA verdict semantics.
- Five-step/template says: each of the 5 rows carries
  pending|doing|done; panel shows x/5 progress (design facts, CAPS-01
  entry). "done" means the checklist item was addressed, not that evidence
  was judged.
- Governance-kit says: silent on this template; its closest analog is the
  audit checklist form `- [ ]` (kit SKILL.md lines 237-258), also a
  progress marker, not a verdict.
- OPS says: one PDCA entry per turn with Check evidence; PASS/FAIL scoring
  is decided by the main session (`references/task-log-pdca.md` lines
  24-47); I2 (entry appended) and I6 (evidence tokens) are hard invariants
  (`docs/DISCIPLINE-INVARIANTS.md` lines 37, 41).
- Resolution: coexist.
- Winner: ops.
- Note: the check template is planning telemetry only. Ticking Act=done
  never satisfies I2; ticking Verify=done never satisfies I6; the x/5
  progress number is a panel stat, never a gate input. The same rule holds
  for each of the five rows individually (see JSON rows
  five-step.check-sense .. five-step.check-calibrate). Sources: CAPS-01
  design facts; task-log-pdca.md; DISCIPLINE-INVARIANTS I2/I6.

## R8 language

- Topic: both packs ship Chinese content vs the CJK gate and the STE100
  response style.
- Five-step/template says: the canonical source
  (the v3.0 combined volume under `51j4\`, CJK filename - romanized gloss
  "wu-bu fa yu Agent xue-xi jia-gou he-ding-ben v3.0") is written in
  Chinese (title, Parts A/B/E); the locked template rows are fixed English
  labels (CAPS-01 design facts).
- Governance-kit says: kit SKILL.md body, all guides and templates are
  Chinese with emoji markers (kit SKILL.md lines 9-13, 54-98; DOCUMENT_GUIDE,
  MILESTONE_GUIDE, PROJECT_STRUCTURE_GUIDE, tdd-process-template, agent
  protocol - verified throughout); check.py and deploy.py print Chinese
  progress lines (check.py lines 78, 95; deploy.py lines 38, 121).
- OPS says: English-only, ASCII package - zero CJK in every shipped file
  (`docs/PRD.md` line 37, milestone M6); `scripts/localize_check.py` scans
  the whole package including `docs/` and prints `CJK_COUNT` (regex lines
  21-35, print line 77, exit 1 on any hit). Response surfaces follow
  80 percent ASD-STE100 (`references/response-style-ste100.md` rules 1-6,
  lines 33-41); the package is English-only and records the maintainer's
  Chinese prompt only as an English equivalent (lines 49-52).
- Resolution: precedence-ops.
- Winner: ops.
- Note: pack content copies are a CAPS-01 non-goal. If scaffolding or pack
  rendering ever writes kit/canonical Chinese into the package tree,
  localize_check fails the release. Any text the panel renders from pack
  metadata must be ASCII English; native terms appear only as romanized
  glosses with English translation (as in this file). Sources:
  localize_check.py; PRD.md M6; response-style-ste100.md sections 3, 5.

## R9 session-injection

- Topic: start-of-turn injection collision - OPS reminder vs pack contract
  injection.
- Five-step/template says: silent (no session injection; the check template
  is passive data).
- Governance-kit says: session start is driven by memory triggers
  ("start working" / "continue" / "save progress", kit SKILL.md lines
  527-537) and by `context_manager.py resume`, which prints a restore
  instruction pointing at `.trae/context/<id>.md` (context_manager.py lines
  207-230). Under CAPS-01 the kit's enabled-module usage contracts are
  injected at session start via a derived file `data/capabilities-active.md`
  (design facts, CAPS-01 entry).
- OPS says: `scripts/session-start.js` (UserPromptSubmit) writes
  `docs/evidence/session.json` and emits the
  `<discipline-gate-reminder>` block (open issue count + three mandatory
  closing actions), under 120 tokens, always exit 0
  (session-start.js lines 52-63; hooks/INSTALL.md table line 56). Hooks are
  installed at project level only, never user-global (hooks/INSTALL.md
  scope rule lines 3-13).
- Resolution: merge.
- Winner: ops (injection shape and the snapshot writer stay OPS-owned).
- Note: `data/capabilities-active.md` content may be appended as a separate
  injection block when the registry has enabled rows; it must not rewrite
  the `<discipline-gate-reminder>` text, must not move the snapshot write,
  and must not turn session-start into a blocking hook (exit 0 always).
  With the registry absent the injection is empty and behavior is exactly
  as today. Kit's `.trae/context` resume path is out of band and must not
  be wired into the project-level UserPromptSubmit hook. Sources:
  session-start.js lines 39-63; hooks/INSTALL.md; CAPS-01 design facts.

## R10 score-vs-gate

- Topic: governance score/KPI semantics vs the OPS three-state Stop gate.
- Five-step/template says: x/5 progress count only; no score, no verdict
  (design facts).
- Governance-kit says: `check.py generate_report` computes
  score = 100 - 10*ERROR - 5*WARNING, floor 0, and suggests "good" at
  score >= 80 (`scripts/check.py` lines 408-417); severities are
  info/warning/error (lines 24-28); `--fix` can auto-repair findings
  (check.py lines 470-490). Under CAPS-01, check.py and architecture_check.py
  results feed the issue ledger and KPI; modules marked strength=enforce
  and enabled gate the discipline-gate Stop hook: a recorded check failure
  becomes a FAIL line, never-run is a warning only (design facts).
- OPS says: the Stop hook verdict is three-state - exit 0 pass/degraded,
  exit 2 hard invariant missing (blocks), internal exceptions fail-open with
  GATE-DEGRADED, plus DRYRUN and DISABLE escape hatches
  (`docs/DISCIPLINE-INVARIANTS.md` lines 62-72;
  `scripts/discipline-gate.js` lines 70-76, 235-246). I7/I8 are UNCERTAIN
  and never block (lines 47-49). A gate that never fires is decoration
  (selftest negative control, lines 74-85).
- Resolution: precedence-ops.
- Winner: ops.
- Note: the kit score is telemetry (KPI tiles, issue-ledger context), never
  a gate verdict. Required severity mapping when an enforce module is
  enabled: kit ERROR -> FAIL line; kit WARNING -> warning chip only (never
  FAIL); kit INFO -> telemetry; never-run -> warning only. A score >= 80
  never suppresses a FAIL; a kit check never converts I7/I8 UNCERTAIN into
  FAIL or the reverse; DRYRUN/DISABLE/fail-open behavior is unchanged.
  Sources: check.py lines 408-417; DISCIPLINE-INVARIANTS lines 47-72;
  discipline-gate.js lines 70-76.

## R11 gate-extension

- Topic: enforce modules extend the Stop hook while staying absence-safe.
- Five-step/template says: no gate role at all - the check template never
  blocks a turn (design facts: narrow integration, one template).
- Governance-kit says: 8 module toggles (ddd / docs / project / tdd /
  structure / context-memory / agent-protocol / change-impact);
  strength=enforce + enabled modules gate the discipline-gate Stop hook via
  recorded check results; templates serve as day-one scaffolding; enabled
  contracts injected at session start (design facts, CAPS-01 entry). Kit
  itself offers `DISABLE`-style usage only as documentation, not hooks.
- OPS says: ADD-ON RULE - no core-discipline file may reference or require
  the packs; with the registry absent or all rows disabled the panel,
  discipline-gate and session hooks behave EXACTLY as today; the gate's new
  check only evaluates explicitly enabled enforce rows and skips silently
  otherwise (CAPS-01 entry, ADD-ON RULE). I1-I10 recomputation and its
  hard/soft split stay as documented (`docs/DISCIPLINE-INVARIANTS.md`
  lines 29-49).
- Resolution: precedence-cap.
- Winner: ops (floor: I1-I10 may be tightened by additions, never weakened;
  no SKILL.md/I1-I10 edit is proposed here).
- Note: the extension is additive - new FAIL lines only for explicitly
  enabled enforce rows with a recorded failure; disabled, never-run and
  registry-absent paths are silent-or-warning and byte-identical in
  behavior to today. Sources: CAPS-01 ADD-ON RULE; DISCIPLINE-INVARIANTS
  lines 29-49; discipline-gate.js disabled/degraded paths lines 71-76,
  242-246.

## R12 write-authority

- Topic: kit write-side behaviors vs OPS append-only and ownership rules.
- Five-step/template says: the check template is data rows the human/panel
  edits through the registry contract (human fields PUT-only, job fields
  import-merge - CAPS-01 design facts); no autonomous file writes.
- Governance-kit says: `deploy.py` scaffolds directories, copies templates,
  generates configs (pytest.ini, .flake8, requirements.txt, docs/README.md)
  and initial documents (deploy.py lines 41-62, 194-260); `check.py --fix`
  auto-creates/repairs missing files and directories (check.py lines
  470-490).
- OPS says: TASK-LOG entries are append-only; the scoreboard header is
  main-session owned (`references/task-log-pdca.md` lines 3-5, 34-36;
  SKILL.md section 1); `scaffold.js` is idempotent and never overwrites
  (SKILL.md section 8); terminal merge authority stays human (SKILL.md
  section 2, worktree conventions); issue ledger writes go through
  `scripts/issue.js` (SKILL.md section 12).
- Resolution: precedence-ops.
- Winner: ops.
- Note: kit --fix/deploy runs are deliberate human-invoked operations on
  scaffolding targets; they never write `docs/TASK-LOG.md`, `docs/PLAN.md`
  (marker + placeholder rules stay I3-owned), the issue ledger, the
  capability registry rows, or any frozen artifact. No kit auto-repair runs
  inside a Stop hook. Sources: deploy.py lines 41-62; check.py lines
  470-490; task-log-pdca.md; SKILL.md sections 1, 8, 12.

## R13 delegation-roles

- Topic: kit agent roles vs OPS subagent briefs and work-division owners.
- Five-step/template says: silent (checklist rows have no owners).
- Governance-kit says: 4 predefined agent roles - architect, developer,
  test, document - plus a delivery flow with a Human delivery-confirmation
  step and a conflict-resolution process (kit SKILL.md lines 112-117;
  AGENT_COLLABORATION_PROTOCOL.md roles lines 24-140, flow lines 166-187,
  conflict process lines 195+).
- OPS says: delegation runs through self-contained subagent briefs with
  mutually exclusive file ownership, evidence-based acceptance, checkpoint
  discipline and a report-length limit (SKILL.md section 2); the
  work-division board's owner types are human member / AI main session /
  subagent / agent team (`references/panel.md` view 7, lines 42-47); 2+
  independent packages in flight => briefs, not ad-hoc role play.
- Resolution: coexist.
- Winner: ops (brief format and ownership rules govern all delegation).
- Note: kit roles may label cards or suggest reviewers as content; they
  never replace the brief template, the ownership split, or the checkpoint
  rules, and they do not create new write paths. Sources: SKILL.md section
  2; panel.md view 7; kit SKILL.md lines 112-117; protocol lines 166-187.

## R14 change-impact-scope

- Topic: kit change-impact analysis vs OPS structure gate I4/I5.
- Five-step/template says: silent.
- Governance-kit says: `change_impact_analyzer.py` reports affected files,
  tests to run, dependency graph and a risk level low/medium/high/critical
  for one file or commit (kit SKILL.md lines 118-160;
  `scripts/change_impact_analyzer.py` header lines 1-20 and ImpactLevel
  enum lines 24-28).
- OPS says: the discipline gate recomputes the whole-project dependency
  graph every turn from `assets/linked-gantt-board/data/module-deps.json`
  - I4 cycles and I5 dangling ids/orphans block the turn
  (`docs/DISCIPLINE-INVARIANTS.md` lines 39-40;
  `scripts/discipline-gate.js` lines 126-139).
- Resolution: coexist.
- Winner: n/a (different scopes; no shared value is compared).
- Note: change-impact answers "what does this one edit touch" and feeds
  the issue ledger/KPI; I4/I5 answer "is the project graph still a DAG"
  every turn. Neither output replaces the other, and change-impact results
  never write `docs/evidence/structure-gate.json`. Sources:
  change_impact_analyzer.py header; discipline-gate.js lines 126-139.

---

## Findings summary

1. Two distinct "five steps" will coexist in one session (R1); the naming
   rule is mandatory on every OPS surface.
2. The kit's `docs/` tree is additive, but its milestone and issue stores
   are same-artifact rivals of I9 and the issue ledger - incompatible,
   ops rules (R3).
3. `context_manager.py` has three recorded defects (`.trae/context`
   hardcoding, wrong `PROJECT_ROOT` hop count, `TEMPLATE_DIR` missing the
   `templates/` segment); documented, not fixed (R4, non-goal).
4. The governance score must never become a gate verdict; the severity
   mapping ERROR/WARNING/INFO -> FAIL/warning-chip/telemetry is required
   before any enforce module is enabled (R10).
5. The enforce extension is the only precedence-cap surface and must stay
   absence-safe byte-for-byte (R11).
6. Pack Chinese content cannot enter the shipped tree; localize_check is
   the enforcement point (R8).

## Source index

OPS: `SKILL.md`; `docs/DISCIPLINE-INVARIANTS.md`; `docs/TASK-LOG.md`
(CAPS-01 acceptance lock); `references/task-log-pdca.md`;
`references/response-style-ste100.md`; `references/metering.md`;
`references/panel.md`; `references/pdca-three-state.md`;
`hooks/INSTALL.md`; `hooks/settings.fragment.json`;
`scripts/session-start.js`; `scripts/discipline-gate.js`;
`scripts/localize_check.py`; `scripts/coverage-floor.js`;
`scripts/trust-probe.js`; `docs/PRD.md`.

Governance kit (read-only): `<home>/.cc-switch\skills\software-governance-kit\`
- `SKILL.md`; `scripts/deploy.py`; `scripts/check.py`;
`scripts/context_manager.py`; `scripts/change_impact_analyzer.py`;
`templates/agent-collaboration/AGENT_COLLABORATION_PROTOCOL.md`;
`templates/ARCHITECTURE_GUIDE.md`; `templates/DOCUMENT_GUIDE.md`;
`templates/MILESTONE_GUIDE.md`; `templates/PROJECT_STRUCTURE_GUIDE.md`;
`templates/tdd-process-template.md`; `templates/context-memory/*`.

Five-step canonical (read-only, outside the frozen snapshot folder):
`<home>/Documents\trae_projects\51j4\` - the v3.0 combined volume
(CJK filename; romanized gloss "wu-bu fa yu Agent xue-xi jia-gou he-ding-ben
v3.0" = five-step method x Agent learning architecture, combined volume
v3.0). Sections read: Part A (A.0 lines 95-103, A.3 lines 122-135, A.4
lines 141-151); Part B organ names (B.0 lines 173-191); Part E attribution
vocabulary (E.0 lines 641-655). The frozen snapshot folder under `51j4\`
whose name is the romanized term "wu-bu fa" (five-step method) was NOT
read - its README forbids it; it is provenance only.

Unreadable sources: none. Every cited file opened successfully.

## Wheel boundary (2026-11-28)

The add-on packs above are one kind of conflict; the other is building a
mechanism a third party already owns. Standing rule (human order): this
package never builds thread runtimes, delegation transport, model routing,
cloud coordination or panel UI. It owns only what nobody else does — evidence
chain, delegation judgment, ledger — plus the two unclaimed orphans (quality
loop E9, memory-governance audit E8) and the hook CONTENT (gates, invariants,
selftest) that runs on the harness's hook mechanism.

| Wheel | Owner | Role here |
|---|---|---|
| thread lifecycle / delegation transport / queue / worktree / state persistence | T3 or official Agents/Projects | consume only |
| model routing / third-party keys | cc-switch | consume; probes read-only |
| hook execution mechanism | harness hooks | we ship the content only |
| cloud coordination | official Projects | ledger layer covers it (no hooks there) |
| prompts: evidence / judgment / ledger | (nobody) | this package |
| quality loop / memory audit | (nobody) | this package (E9 / E8) |

Flip side of the ban is a mandate: ride the latest Claude Code and cc-switch
features to their maximum (PreCompact block + stdout-to-summary channel,
SubagentStop, TaskCreated/TaskCompleted write-back, statusline context fields,
MEMORY.md caps, agent-memory/, deny rules). Every need maps to an existing
feature before any build is proposed.
