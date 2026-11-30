# E0 fact lock - claims driving R1 / R3 / R5 / R8

- Date: 2026-11-26
- Purpose: archive, with verdicts and sources, the factual claims the enhancement line
  (plan .research/enhance-plan-2026-11-26.md, tasks E0-E12) depends on. E2/E5/E7 cite
  this file instead of re-verifying.
- Provenance grades used below:
  **[BIN]** = read from the installed `@anthropic-ai/claude-code` binary v2.1.330
  (schema enums + behavior strings; the strongest evidence available in this
  environment - live docs were unreachable from the verification network);
  **[DOC]** = docs/lesson pages retrieved or referenced (URLs cited; rendered wording
  treated as secondary where the page itself could not be re-fetched);
  **[LOCAL]** = measured on this machine today (commands cited).
  Claims not carrying a grade are open and must not be cited anywhere.

## A. Claude Code platform facts

| # | claim | verdict | grade | source | design impact |
|---|---|---|---|---|---|
| A1 | `/autocompact [auto\|<tokens>]` slash command exists; sets the auto-compact fullness threshold; companion CLI flag `--autocompact` (min 100k tokens) | CONFIRMED | BIN | binary: name "autocompact", description "Set how full the context gets before auto-summarizing"; code.claude.com/docs/en/commands | R3 README recipe may name the command; it tunes WHEN compaction fires, not arbitrary triggers |
| A2 | `CLAUDE_CODE_AUTO_COMPACT_WINDOW` env var exists, takes precedence over commands/flags/settings; companion settings key `autoCompactWindow` (top-level + per-model) | CONFIRMED | BIN + DOC | binary strings; code.claude.com/docs/en/settings#environment-variables | R3: set via launcher env block - there is no special "project launcher mechanism", it is a plain env var |
| A3 | env var behavior drifts by version: k/M suffix accepted >= v2.1.304 (now official: "Suffixed values such as `200k` require v2.1.304 or later"); lower-only adjustment >= v2.1.312 still third-party | PARTIAL | DOC (suffix official 2026-11-28; lower-only secondary) | code.claude.com/docs/en/env-vars + third-party docs for 3.12 | README version matrix: suffix row upgradeable to DOC; keep 312 UNVERIFIED |
| A4 | `PreCompact` hook fires before compaction; payload = `trigger: manual\|auto`, `custom_instructions` | CONFIRMED | BIN + DOC | binary hook schema; code.claude.com/docs/en/hooks | R3 write-then-release loop keys on this payload |
| A5a | proactive `PreCompact` block -> compaction skipped, conversation continues ("compaction blocked by PreCompact hook; continuing uncompacted") | CONFIRMED | BIN + DOC | binary strings x2 + code.claude.com/docs/en/hooks ("Claude Code skips it and the conversation continues uncompacted") | R3 write-then-release loop holds on this path |
| A5b | reactive (prompt-too-long recovery) block is VERSION-SPLIT: at v2.1.330 the block is OVERRIDDEN ("Reactive compact runs despite a PreCompact hook's block, because the request cannot go out uncompacted"); current official docs say blocking recovery compaction surfaces the error and fails the request ("the underlying error surfaces and the current request fails") | CONFIRMED (both halves) | BIN (v2.1.330) + DOC (current, version-unpinned) | binary strings (exact literals, 2026-11-28 census) + hooks doc | the I12 + SessionStart warning double cover is what protects BOTH behaviors; INSTALL.md wording must carry the version split |
| A6 | `PostCompact` also exists; its output does NOT re-enter the conversation; `SessionStart` matcher `compact` is the injection path (matchers: startup / resume / clear / compact / fork) | CONFIRMED | BIN + DOC | binary enum; academy.claude.com Hooks course ("Use SessionStart with the compact matcher") | R3 re-injection design (already correct) - keep SessionStart(compact), never PostCompact |
| A7 | official hook events = 33 in v2.1.330 (incl. PostCompact, StopFailure, SubagentStart, PermissionRequest, WorktreeCreate) | CONFIRMED (count is version-bound) | BIN | binary hook-event enum | PRD's "9 events" is a stale count; anything wiring hooks must enumerate from the local binary, not memory |
| A8 | hooks receive no token/context counts (only SessionStart resume/fork carries `context_tokens`); full context_window breakdown (total_input_tokens, current_usage, percentages) goes to the statusLine command's stdin; SDK hosts have `get_context_usage` | CONFIRMED | BIN | binary input schemas | R1 probe takes its numbers from transcript usage blocks / meter, never from hook input |
| A9 | `/context` is display-only (argument `all` only); no file/JSON export | CONFIRMED | BIN | binary command spec | R1 does not depend on /context; Claude Hud readings stay cross-reference only |

## B. cc-switch facts

| # | claim | verdict | grade | source | design impact |
|---|---|---|---|---|---|
| B1 | cc-switch migrated JSON -> SQLite at v3.7.0; store at `~/.cc-switch/cc-switch.db` | CONFIRMED | DOC + LOCAL | cc-switch docs (config-files FAQ); local file exists (26 MB, WAL) | probe targets one file, read-only |
| B2 | usage statistics exist from v3.13.0 (Settings -> Usage): scans local tool session logs, aggregates by provider and model | CONFIRMED | DOC | ccswitch.io/docs?section=proxy&item=usage; farion1231/cc-switch user-manual 4.4-usage.md | R5 reads the same data the tool itself displays |
| B3 | PRD assumed "provider x project" reconciliation is structurally impossible (no project dimension on the cc-switch side) | **CORRECTED** | LOCAL | schema smoke: proxy_request_logs carries `session_id` per request; session_log_sync maps file_path <-> session (ccs-smoke.md) | provider x project is reconstructable through session bridges (same join as references/metering.md). B-2 stamp design stays primary; the session join is the cross-check |
| B4 | price basis is alignable | CONFIRMED | LOCAL | model_pricing table 243 rows (per-million input/output/cache prices); providers.cost_multiplier; pricing_model_source; note model-pricing.json settings file is an empty shell | R5 compares tokens first; cost columns comparable after a pricing-basis note |
| B5 | two grains of usage data: per-request log (22,233 rows) and daily rollups (836 rows) | CONFIRMED | LOCAL | ccs-smoke.md | E5 reconciliation uses rollups (cheap) + per-request as audit trail |
| B6 | the store contains plaintext key material in provider `settings_config`; auth.json cross-talk is a known hazard (issue #4085 cited by PRD, number not re-verified) | PLAUSIBLE / OPEN | DOC | v3.20.1 release notes discuss auth.json handling; issue number unverified | red lines stand: read-only, no config payloads in output, nothing to git/backups/API; E7 re-checks the issue link |

## C. Version matrix (what is proven where)

| surface | proven at | evidence grade |
|---|---|---|
| PreCompact block + payload, SessionStart matchers, /autocompact, env var precedence, 33 events, hook inputs | claude-code v2.1.330 | BIN (local binary) |
| env var k/M suffix (v2.1.304+), lower-only (v2.1.312+) | unverified secondary | DOC - re-check before citing in README |
| cc-switch SQLite / usage stats / schema | cc-switch v3.7.0+ / v3.13.0+ / local store today | DOC + LOCAL |
| README recipe target: Claude Code >= v2.1.330 behavior as ground truth; older behavior per matrix above | - | E2 writes the README with this matrix |

Observation (2026-11-30, E9 cycle-1 A5 re-verify): `claude --version` = 2.1.330,
equal to the BIN row above - no drift observed; the harness billing header
carries 2.1.332.cf6 on the extension channel (two channels disagree, recorded
as an observation only). Compression drill + full selftest green on the running
engine; matrix unchanged.

## D. L0/L1/L2 context estimation feasibility (R1)

1. **Hard-measured (gate-grade)**: per-call usage totals - input + cache_read +
   cache_creation tokens of the latest call (transcript usage blocks; mirrored in
   cc-switch proxy_request_logs). This is the context size on the wire. Gate on this.
2. **Estimated (advisory only)**: the L0 (system prompt + tool contracts) / L1 (brief +
   working set) / L2 (session state) split. No runtime API exposes it - hook input has
   no token counts (A8), /context does not export (A9). Feasible only as a reconstruction
   (component byte lengths x chars-per-token ratio), error-bound unknown per session.
   Verdict: ship as telemetry in shadow mode; never gate on the split.
3. **Consequence**: R1 context-gate = measured-total gate + split telemetry, exactly as
   the B-1 adjudication decided. Thresholds derive from E4 calibration, pre-registered.

## E. Claim ledger vs the PRD review

These rows supersede the review memo (.research/enhance-prd-review-2026-11-26.md) fact
table wherever they differ. Two supersessions so far:
1. F4 (/autocompact) - review initially doubted the command name; A1 confirms it.
2. F6 (PreCompact semantics) - review initially echoed the PRD's "notify-only"; A5
   confirms blocking is real. R3 was upgraded in the plan.
3. F8/R5 nuance - review claimed the provider x project intersection does not exist;
   B3 corrects it to "exists via session bridge". B-2 design unchanged.

## F. Task events and WBS write-back (E15, 2026-11-28)

| # | claim | verdict | grade | source | design impact |
|---|---|---|---|---|---|
| F1 | TaskCreated/TaskCompleted hook events exist; input = task_id, task_subject, optional task_description / teammate_name / team_name (deprecated) / agent_id (v2.1.290+); no status field | CONFIRMED | DOC + BIN | code.claude.com/docs/en/hooks ("TaskCreated hooks receive `task_id`, `task_subject`, and optionally..."); installed binary v2.1.330 strings: TaskCreated x21, TaskCompleted x35, task_subject x9, task_id x337 | task-sync keys on a W-number regex over task_subject |
| F2 | exit 2 semantics: TaskCreated block deletes the task and returns the message ("Rolls back the task creation"); TaskCompleted block keeps the task open and feeds stderr back ("Prevents the task from being marked as completed"); `continue:false` ignored on TaskUpdate | CONFIRMED | DOC | hooks decision-control sections | E15 wires record-only per the human spec (emergent model: no blocking); block semantics logged as a future lever only |
| F3 | "In a session without the Task tools, this event doesn't fire." | CONFIRMED | DOC | hooks | presence-gated: absent Task tools = silent hook, zero cost (IFR) |
| F4 | TaskCompleted fires in two situations: TaskUpdate marks completed, OR a teammate finishes its turn with in-progress tasks | CONFIRMED | DOC | hooks | literal W->done mapping may over-fire in teammate runs; every event recorded in task-sync.json, refine later |
| F5 | task tools store: `~/.claude/tasks/`, one directory per list | CONFIRMED (DOC) / UNUSED (LOCAL) | DOC + LOCAL | claude-directory; local dir absent 2026-11-28 | storage read-back not needed: the hook carries the payload |
| F6 | installed binary = @anthropic-ai/claude-code v2.1.330 win32-x64 native exe; TaskCreate/TaskUpdate tool strings present; this IDE session exposes no Task tools | CONFIRMED | BIN + LOCAL | package.json version + exe string census | design stays presence-gated; never assume the tools exist |
| F7 | attribution edge types discovered_by / spawned_from (child -> parent, appendable after completion), work-unit category (discovery/solution/verification/blocking), emergence rate = attributed/total | DESIGN (human order 2026-11-28) | - | pasted E15 spec | additive three-store schema; validators updated in sync; metric feeds R7 (measure only) |

## G. Platform facts round 2 (E14 refresh, 2026-11-28; doc-verified same day)

| # | claim | verdict | grade | source | design impact |
|---|---|---|---|---|---|
| G1 | statusline stdin carries context_window.total_input_tokens (sum incl. cache read/creation), context_window_size, used_percentage, remaining_percentage, current_usage breakdown; used_percentage = input + cache_creation + cache_read (same formula as the gate-grade meter); may be null early in a session; percentage basis follows the auto-compact window when set | CONFIRMED | DOC | code.claude.com/docs/en/statusline | E3 display + cross-check only, null-safe; gate keeps absolute totals |
| G2 | CLAUDE_AUTOCOMPACT_PCT_OVERRIDE (1-100) lowers the auto-compact trigger percentage (cannot raise it); applies to main conversations and subagents | CONFIRMED | DOC | code.claude.com/docs/en/env-vars | README tuning row |
| G3 | CLAUDE_CODE_IDLE_COMPACT_MIN_TOKENS (default 200000, floor 100000, needs v2.1.290+); idle compaction on by default, off via idleCompaction: false; idle compaction is inside PreCompact trigger=auto | CONFIRMED | DOC | env-vars + hooks matcher table | E2 loop already covers trigger=auto; tuning row |
| G4 | PreCompact exit-0 stdout becomes instructions for the compaction summary (keep under 10,000 chars); PostCompact systemMessage/continue are discarded | CONFIRMED | DOC | hooks | E14 RESTORE-FIRST channel: compact-state.js prints restore pointers on the write path |
| G5 | settings hooks also run inside subagents (input carries agent_id / agent_type); SubagentStop exit 2 prevents the subagent from stopping | CONFIRMED | DOC | hooks | I13-a mount (planned with E6) |
| G6 | cloud threads do NOT run a repository's .claude/settings.json hooks, permission rules or env (CLAUDE.md, skills, agents, commands do load); self-hosted runners seed hooks from the runner host/image | CONFIRMED (stronger than the v1.1 claim) | DOC | code.claude.com/docs/en/claude-projects | coverage matrix: hooks = local track only; ledger + constitution cover the cloud track |
| G7 | MEMORY.md loads only the first 200 lines or 25KB, whichever comes first (auto-memory and agent-memory indexes); topic files load whole on demand; CLAUDE.md loads whole up to 4 MiB (over = skipped); memory is not enforcement - PreToolUse blocks | CONFIRMED | DOC | code.claude.com/docs/en/memory + claude-directory | E8 audit surface + advisory queue rule (index cap only) |
| G8 | DISABLE_AUTO_COMPACT env var exists | NOT CONFIRMED | - | absent from the visible env-vars page portion | do not cite |
| G9 | the compaction summary is precomputed in the background at the autocompact threshold and swapped in when prompt-too-long fires; a "last resort" path summarizes the opening round alone first | CONFIRMED (strings) | BIN (v2.1.330) | binary strings ("swapped in when prompt-too-long fired", "Reactive compact: attempt ... last resort") | explains A5b timing; no design dependency |
| G10 | PreToolUse `permissionDecision: "defer"` ends the turn so the tool can be resumed later; honored ONLY in non-interactive mode with the `-p` flag AND only when the turn makes a single tool call; the turn ends with `stop_reason: "tool_deferred"`, the caller resumes via `claude -p --resume <session-id>` with the same permission host, and the same tool call fires PreToolUse again | CONFIRMED | DOC (official hooks doc, quoted verbatim in v11R C5, 2026-11-28) | code.claude.com/docs/en/hooks | P2 defer-queue ROUTE NOTES only (E6 red line: never built; headless single-tool only; shadow-first; any queue state would live in the issue ledger, never a new store) |

## H. External assertions (user-supplied 2026-11-28; NOT design dependencies)

| # | claim | verdict | grade | source | design impact |
|---|---|---|---|---|---|
| H1 | T3 stack (~57k stars) owns thread lifecycle / delegation transport / queue / worktree / state persistence; delegate is native; Full access default | USER-ASSERTED / UNVERIFIED | - | pasted prompt set | wheel table consumption only; verify before any design depends on behavior |
| H2 | panel SQLite carries a provider_spend table fed from cc-switch usage | **CORRECTED (E5, 2026-11-28)** | LOCAL | repo grep = 0 hits; panel db.js has no provider_spend table | naming target DEFERRED until a panel consumer exists - E5 evidence = provider-stamped recon rows in docs/evidence/enhance/ccs-recon/ (no speculative schema); real-run finding: rollup grain lags per-request grain 93-99% in-window -> per-request is the audit trail (B5) |
