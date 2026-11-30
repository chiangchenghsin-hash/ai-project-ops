#!/usr/bin/env node
/**
 * BACKGROUND: Ten disciplines in SKILL.md were prose. An AI could skip every
 * one of them and still finish a turn. This Stop hook converts six of them into
 * machine-checked invariants; a missing step blocks the turn with exit 2 and a
 * stderr reason, so "I forgot" is no longer a valid completion path. Two
 * further invariants are reported but never block (three-state discipline:
 * UNCERTAIN is not FAIL).
 * CONDITIONS: Node >= 18. Root = AIOPS_ROOT or parent of scripts/. Reads
 * docs/evidence/session.json written by session-start.js. If that snapshot is
 * absent the gate degrades to WARN, never a false block. Set
 * DISCIPLINE_GATE_DRYRUN=1 to report without blocking. Internal exceptions are
 * fail-open (exit 0 + GATE-DEGRADED), matching the local CDP gate convention.
 * Exit: 0 pass/degraded, 2 invariant failed (blocks the Stop hook).
 * VERSION: 1.6.0 - META (I-042 false-positive/negative audit): I3 placeholder
 * scan now strips fenced and inline code first (legitimate generics in code
 * must not block a plan); I5 dangling/orphans are judged against the declared
 * node vocabulary in module-deps.json (the edge-derived set was self-consistent
 * by construction - both numbers were constant 0, a gate that never fires) and
 * report UNCERTAIN when no vocabulary exists; I1/I2 fix hints name
 * session-start.js for the absent-baseline case.
 * 1.5.0 - E2: I12 compression state. The latest PreCompact trigger
 * record (docs/evidence/compact-events.json) must be older-or-equal to the
 * session-state.json mtime (the hook records the trigger before the write);
 * no compact events -> SKIP (UNCERTAIN, non-blocking), stale/absent state ->
 * FAIL with the rebuild hint.
 * 1.4.0 - E1: I13 handback evidence budget. Blocks while the last
 * handback-check verdict per file is FAIL (scripts/handback-check.js writes
 * the store; a later PASS entry for the same file resolves it).
 * 1.3.0 - E10 rules anti-rot + I16 bypass logging: parse the
 * invariant table's verify_by column (overdue rows downgrade to UNCERTAIN
 * and never block), DISABLE / DRYRUN / fail-open paths append
 * {at, session_id, env, kind} to the gate-report.json bypass array
 * (append, never overwrite), and normal runs report one SOFT I16 line.
 * 1.2.0 - additive CAP check (CAPS-01 WP3, R10/R11): enabled
 * enforce-strength module rows in the capabilities export feed one FAIL
 * line (ok=0, recorded run) or one WARNING line (never-run). Absent /
 * unreadable / empty / all-disabled registry -> zero new output.
 * 1.1.0 - I3 also fails on unresolved PLAN placeholders (marker alone
 * is not enough; an unfilled scaffold used to pass its own gate).
 * 1.0.0 - initial six hard + two soft invariants (C5 discipline layer).
 */
'use strict';
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { spawnSync } = require('child_process');

const ROOT = process.env.AIOPS_ROOT || path.resolve(__dirname, '..');
const EVID = path.join(ROOT, 'docs/evidence');
const DRYRUN = process.env.DISCIPLINE_GATE_DRYRUN === '1';
const p = (f) => path.join(ROOT, f);
const readJson = (f) => JSON.parse(fs.readFileSync(p(f), 'utf8'));
const exists = (f) => fs.existsSync(p(f));

function edgesFrom(file) {
  if (!exists(file)) return null;
  const d = readJson(file);
  const arr = Array.isArray(d) ? d : (d.edges || d.dependencies || d.links || d.relations || []);
  if (!Array.isArray(arr)) return null;
  return arr.map(e => Array.isArray(e)
      ? { from: String(e[0] ?? ''), to: String(e[1] ?? '') }
      : {
        from: String(e.from ?? e.src ?? e.source ?? e.a ?? ''),
        to: String(e.to ?? e.dst ?? e.target ?? e.b ?? ''),
      }).filter(e => e.from && e.to);
}

/* I-042 audit fix: dangling/orphans used to be computed from the edge-derived
   node set, which is self-consistent by construction - both numbers were
   constant 0 (a gate that never fires is decoration, false-negative edition).
   With a declared node list (module-deps.json `nodes`) an edge endpoint
   outside the vocabulary is dangling (I5 FAIL) and a declared name with no
   edges is an orphan (reported, never blocking). No declared list ->
   vocab_checked=false and the gate reports I5 as UNCERTAIN, never green. */
function graphCheck(edges, declared) {
  const adj = {}, nodes = new Set();
  edges.forEach(e => { nodes.add(e.from); nodes.add(e.to); (adj[e.from] ||= []).push(e.to); });
  const color = {}, stack = [];
  let cycles = 0;
  function dfs(n) {
    color[n] = 1; stack.push(n);
    (adj[n] || []).forEach(m => {
      if (color[m] === 1) cycles++;
      else if (!color[m]) dfs(m);
    });
    stack.pop(); color[n] = 2;
  }
  nodes.forEach(n => { if (!color[n]) dfs(n); });
  const targets = new Set(edges.map(e => e.to));
  if (!declared || !declared.length) {
    return { nodes: nodes.size, edges: edges.length, cycles, dangling: 0,
      orphans: [], orphans_reported: true, vocab_checked: false, vocabulary: 'none' };
  }
  const vocab = new Set(declared);
  const dangling = edges.filter(e => !vocab.has(e.from) || !vocab.has(e.to));
  const orphans = [...vocab].filter(n => !adj[n] && !targets.has(n));
  return { nodes: vocab.size, edges: edges.length, cycles, dangling: dangling.length,
    orphans, orphans_reported: true, vocab_checked: true,
    vocabulary: 'declared nodes=' + vocab.size };
}

function declaredFrom(file) {
  if (!exists(file)) return null;
  try {
    const d = readJson(file);
    const arr = Array.isArray(d) ? null : (Array.isArray(d.nodes) ? d.nodes : null);
    if (!arr) return null;
    const names = arr.map((n) => (typeof n === 'string' ? n : String((n && (n.name || n.id)) || '')))
      .filter(Boolean);
    return names.length ? names : null;
  } catch (_) { return null; }
}

function sha256(file) {
  return crypto.createHash('sha256').update(fs.readFileSync(p(file))).digest('hex');
}

/* E10 I16: every run that does NOT enforce (DISABLE short-circuit, DRYRUN,
   fail-open exception) appends one bypass record. Normal runs preserve the
   array across runs and report it as SOFT. The write is try-wrapped so bypass
   logging can never break fail-open. */
function readBypass() {
  try {
    const r = readJson('docs/evidence/gate-report.json');
    return Array.isArray(r.bypass) ? r.bypass : [];
  } catch (_) { return []; }
}
function logBypass(kind, sid, envNote) {
  try {
    const bypass = readBypass();
    bypass.push({ at: new Date().toISOString(), session_id: sid || null, env: envNote, kind });
    let rep = {};
    try { rep = readJson('docs/evidence/gate-report.json'); } catch (_) { /* fresh */ }
    rep.bypass = bypass;
    fs.mkdirSync(EVID, { recursive: true });
    fs.writeFileSync(p('docs/evidence/gate-report.json'), JSON.stringify(rep, null, 2) + '\n');
  } catch (e) {
    process.stderr.write('I16 bypass record write failed: ' + e.message + '\n');
  }
}
/* E10 rule revalidation: parse verify_by (always the second-to-last cell of an
   | In | ... table row, so interior pipes in code spans cannot shift it). */
function invariantVerifyBy() {
  const out = {};
  try {
    fs.readFileSync(p('docs/DISCIPLINE-INVARIANTS.md'), 'utf8').split('\n').forEach((line) => {
      const m = /^\|\s*(I\d+)\s*\|/.exec(line);
      if (!m) return;
      const cells = line.split('|').map((s) => s.trim());
      const vb = cells[cells.length - 2];
      if (vb) out[m[1]] = vb;
    });
  } catch (_) { /* absent -> no downgrades */ }
  return out;
}

function run() {
  if (process.env.DISABLE_DISCIPLINE_GATE === '1') {
    let bsid = null;
    try { bsid = (readJson('docs/evidence/session.json') || {}).session_id || null; } catch (_) {}
    logBypass('disabled', bsid, 'DISABLE_DISCIPLINE_GATE=1');
    console.log('GATE-DEGRADED (DISABLE_DISCIPLINE_GATE=1): no invariants checked (I16 bypass logged)');
    return 0;
  }
  let session = null;
  try { session = readJson('docs/evidence/session.json'); } catch (_) { /* absent */ }
  const sid = session && session.session_id;
  const hard = [], soft = [];
  const add = (id, ok, why) => (id.startsWith('I7') || id.startsWith('I8') ? soft : hard)
    .push({ id, status: ok ? 'PASS' : (id.startsWith('I7') || id.startsWith('I8') ? 'UNCERTAIN' : 'FAIL'), why });

  /* I1 - issue ledger touched this session */
  let touched = false, deltaCount = 0;
  try {
    const d = readJson('docs/evidence/issue-delta.json');
    deltaCount = d.events.length;
    touched = d.events.some(e => e.session_id === sid && e.action);
  } catch (_) { /* no delta file */ }
  add('I1', touched, 'issue-delta.json events=' + deltaCount +
    '; needs one event for session ' + (sid || 'UNKNOWN'));

  /* I2 - one new PDCA entry */
  const log = exists('docs/TASK-LOG.md') ? fs.readFileSync(p('docs/TASK-LOG.md'), 'utf8') : '';
  const entries = (log.match(/^### /gm) || []).length;
  const grew = !!session && (entries > session.pdca_entries || log.length > session.pdca_bytes + 80);
  add('I2', grew, 'PDCA entries now=' + entries + ', snapshot=' + (session ? session.pdca_entries : 'ABSENT'));

  /* I3 - templates instantiated, never handwritten, and FILLED.
     The old check passed an unfilled scaffold because the raw template
     contains its own marker ("Plan template" / ai-project-ops.plan/1.0).
     A marker alone is decoration: the plan must also carry zero unresolved
     angle-bracket placeholder tokens (templates/PLAN.template.md shape).
     HTML comments are stripped first so a kept marker comment never trips
     the detector; ranges like I1-I10 contain no angle brackets. Fenced code
     blocks and inline code spans are stripped too (I-042): legitimate
     generics or tags in code - Array<T>, <div> - must not block a filled
     plan; a real unfilled scaffold carries its tokens in plain prose. */
  const plan = exists('docs/PLAN.md') ? fs.readFileSync(p('docs/PLAN.md'), 'utf8') : '';
  const planPlaceholders = (text) => {
    const body = String(text)
      .replace(/<!--[\s\S]*?-->/g, '')
      .replace(/```[\s\S]*?```/g, '')
      .replace(/`[^`\n]*`/g, '');
    const hits = [];
    const re = /<([^<>\n]+)>/g;
    let m;
    while ((m = re.exec(body)) !== null) {
      const inner = m[1].trim();
      if (inner) hits.push(inner.slice(0, 60));
    }
    return hits;
  };
  const ph = planPlaceholders(plan);
  const planMarker = /ai-project-ops\.plan\/1\.0/.test(plan);
  const scaffolded = exists('docs/TASK-LOG.md') && exists('docs/PLAN.md') &&
    planMarker && ph.length === 0;
  add('I3', scaffolded, 'docs/TASK-LOG.md=' + exists('docs/TASK-LOG.md') +
    ' docs/PLAN.md=' + exists('docs/PLAN.md') +
    ' template-marker=' + planMarker +
    ' placeholders=' + ph.length + (ph.length ? ' [' + ph.slice(0, 3).join(' | ') + ']' : ''));

  /* I4/I5 - structure gate and task relationships, RECOMPUTED here, never
     trusted from an AI-written declaration */
  const edges = edgesFrom('assets/linked-gantt-board/data/module-deps.json');
  let g = null;
  if (edges) {
    g = graphCheck(edges, declaredFrom('assets/linked-gantt-board/data/module-deps.json'));
    fs.mkdirSync(EVID, { recursive: true });
    fs.writeFileSync(p('docs/evidence/structure-gate.json'),
      JSON.stringify({ schema: 'ai-project-ops.structure-gate/1.0', session_id: sid || null,
        computed_at: new Date().toISOString(), source: 'data/module-deps.json', ...g }, null, 2) + '\n');
  }
  add('I4', !!g && g.cycles === 0, g ? 'DAG cycles=' + g.cycles + ' nodes=' + g.nodes : 'no dependency data');
  if (g && !g.vocab_checked) {
    hard.push({ id: 'I5', status: 'UNCERTAIN',
      why: 'module-deps.json carries no declared node list -> dangling ids not checkable (three-state, non-blocking)' });
  } else {
    add('I5', !!g && g.dangling === 0 && g.orphans_reported,
      g ? 'dangling=' + g.dangling + ' orphans=' + g.orphans.length +
        ' (' + g.vocabulary + ') orphans_reported=true' : 'no dependency data');
  }

  /* I6 - the new PDCA text carries real evidence, not prose */
  const tail = log.slice(-4000);
  const evidence = /(PASS|FAIL|UNCERTAIN|exit[_ ]?code|EXIT=|MATCH|sha256|\d+\/\d+)/.test(tail);
  add('I6', grew && evidence, 'evidence tokens in tail=' + evidence + ', grew=' + grew);

  /* I7/I8 - soft: validator report and frozen-artifact integrity */
  let v = 'ABSENT';
  try {
    const r = readJson('docs/evidence/validation-report.json');
    v = (r.failed === 0 || r.summary?.failed === 0) ? 'GREEN' : 'RED';
  } catch (_) { /* absent */ }
  add('I7', v === 'GREEN', 'validation-report.json status=' + v + ' (UNCERTAIN is non-blocking)');

  let frozen = 'ABSENT';
  try {
    const m = readJson('docs/evidence/freeze-manifest.json');
    const actual = sha256('docs/evidence/effectiveness-freeze.json');
    frozen = actual === m.freeze_file_sha256 ? 'MATCH' : 'MISMATCH';
  } catch (_) { /* absent */ }
  add('I8', frozen === 'MATCH' || frozen === 'ABSENT',
    'freeze hash=' + frozen + ' (MISMATCH would be an E07 veto, reported separately)');

  /* I9 - PRD-to-action adversarial gate. HARD when the plan artifacts exist,
     UNCERTAIN when they are absent (three-state: missing evidence is not a
     negative result). This closes the documentation-only gap left by G3. */
  const prdReady = exists('scripts/prd-to-action.js') && exists('docs/PRD.md') &&
    exists('docs/evidence/milestones.json') &&
    exists('assets/linked-gantt-board/data/milestone-plan.json');
  let i9 = { id: 'I9', status: 'UNCERTAIN',
    why: 'PRD artifacts absent -> not scored (three-state, non-blocking)' };
  if (prdReady) {
    try {
      const r = spawnSync(process.execPath, [p('scripts/prd-to-action.js')],
        { encoding: 'utf8', timeout: 15000, cwd: ROOT });
      i9 = r.status === 0
        ? { id: 'I9', status: 'PASS', why: 'prd-to-action.js exit 0 (10/10 gates)' }
        : { id: 'I9', status: 'FAIL', why: 'prd-to-action.js exit ' + r.status +
            '; fix: node scripts/prd-to-action.js' };
    } catch (e) {
      i9 = { id: 'I9', status: 'UNCERTAIN', why: 'gate spawn failed: ' + e.message };
    }
  }
  hard.push(i9);

  /* I10 - benchmark adoption. R17 researched five competitor groups and the
     conclusion was never wired into templates or a gate. This invariant makes
     "we researched it and forgot it" a detectable failure. */
  const adoptReady = exists('scripts/benchmark-adoption.js') &&
    exists('docs/competitive-synthesis.md') &&
    exists('docs/BENCHMARK-ADOPTION.md') &&
    exists('templates/registry.json');
  let i10 = { id: 'I10', status: 'UNCERTAIN',
    why: 'benchmark artifacts absent -> not scored (three-state, non-blocking)' };
  if (adoptReady) {
    try {
      const r = spawnSync(process.execPath, [p('scripts/benchmark-adoption.js')],
        { encoding: 'utf8', timeout: 15000, cwd: ROOT });
      i10 = r.status === 0
        ? { id: 'I10', status: 'PASS', why: 'benchmark-adoption.js exit 0 (adoption chain green)' }
        : { id: 'I10', status: 'FAIL', why: 'benchmark-adoption.js exit ' + r.status +
            '; fix: node scripts/benchmark-adoption.js' };
    } catch (e) {
      i10 = { id: 'I10', status: 'UNCERTAIN', why: 'gate spawn failed: ' + e.message };
    }
  }
  hard.push(i10);

  /* I12 - session state written before compaction (E2). Trigger times live in
     the append-only compact-events.json (recorded by the PreCompact hook); the
     state file mtime must be at-or-after the latest one, because the hook
     records the trigger BEFORE attempting the write. No compact events ->
     SKIP: a turn with no compaction has nothing to lose (three-state).
     Stale or absent state -> FAIL with the rebuild hint. */
  let i12 = { id: 'I12', status: 'UNCERTAIN',
    why: 'no compact events -> SKIP (three-state, non-blocking; freshness is checked after the first PreCompact)' };
  try {
    const ev = readJson('docs/evidence/compact-events.json');
    const evts = Array.isArray(ev.events) ? ev.events : [];
    if (evts.length) {
      const last = evts[evts.length - 1];
      const triggerMs = Date.parse(last.at || '');
      let stateMs = null;
      try { stateMs = fs.statSync(p('docs/evidence/session-state.json')).mtimeMs; } catch (_) {}
      const fresh = stateMs !== null && isFinite(triggerMs) && stateMs >= triggerMs;
      i12 = fresh
        ? { id: 'I12', status: 'PASS',
          why: 'state fresh (mtime at-or-after trigger ' + last.at + ', write_ok=' + last.write_ok + ')' }
        : { id: 'I12', status: 'FAIL',
          why: (stateMs === null
            ? 'session-state.json ABSENT'
            : 'session-state.json older than the last PreCompact trigger ' + last.at +
              ' (write_ok=' + last.write_ok + ')') +
            ' - fix: node scripts/compact-state.js --write then re-run' };
    }
  } catch (_) { /* absent events -> SKIP already set */ }
  hard.push(i12);

  /* I13 - handback evidence budget (E1). The verdict store is append-only;
     the LAST entry per file decides, so a re-submitted handback that passes
     re-check resolves its earlier rejection. Absent store = clean. */
  let hbFail = [];
  try {
    const hb = readJson('docs/evidence/handback-check.json');
    const entries = Array.isArray(hb.entries) ? hb.entries : [];
    const last = {};
    entries.forEach((e) => { if (e && e.file) last[e.file] = e; });
    hbFail = Object.values(last).filter((e) => e.verdict === 'FAIL');
  } catch (_) { /* absent -> clean */ }
  add('I13', hbFail.length === 0,
    hbFail.length
      ? 'unresolved over-budget handback(s): ' +
        hbFail.map((e) => e.file + ' (' + e.body_lines + '>' + e.budget + ' body lines)').join(', ') +
        ' - reject and request re-submit, then re-run handback-check on the new body'
      : 'handback-check.json clean (no unresolved over-budget verdicts)');

  /* I11 - context budget SHADOW (R1/E3). context-gate.js archives per-run
     probe JSONs (measured total = input + cache_read + cache_creation of the
     latest transcript usage block, fact-lock D1). This line reports the latest
     reading as UNCERTAIN and NEVER blocks - the HARD flip happens only through
     the E4 calibration report under a pre-registered threshold (B-1). */
  try {
    let last = null;
    if (exists('docs/evidence/enhance/context-probe/last.json')) {
      last = readJson('docs/evidence/enhance/context-probe/last.json');
    }
    if (last && last.measured) {
      soft.push({ id: 'I11', status: 'UNCERTAIN',
        why: 'SHADOW context probe: measured total=' + last.measured.total +
          ' tokens (' + last.measured.input + '+' + last.measured.cache_read + '+' +
          last.measured.cache_creation + ') at ' + last.at + ' - UNCERTAIN, never blocks ' +
          '(E4 calibration flips it; split/buffer fields are advisory only)' });
    } else {
      soft.push({ id: 'I11', status: 'UNCERTAIN',
        why: 'SHADOW context probe idle (no last.json yet) - UNCERTAIN, never blocks' });
    }
  } catch (_) {
    soft.push({ id: 'I11', status: 'UNCERTAIN', why: 'SHADOW context probe unreadable - never blocks' });
  }

  /* I15 - provider reconciliation SHADOW (R5/E5). ccs_probe.js reconciles the
     cc-switch router's two grains per provider (rollup vs per-request, B-2
     stamp) and archives a verdict. This line reports it and NEVER blocks -
     the tolerance is pre-registered in the E5-LOCK and the flip decision
     belongs to a judged round, never to this gate. */
  try {
    let recon = null;
    if (exists('docs/evidence/enhance/ccs-recon/last.json')) {
      recon = readJson('docs/evidence/enhance/ccs-recon/last.json');
    }
    if (recon && recon.refused) {
      soft.push({ id: 'I15', status: 'WARNING',
        why: 'SHADOW recon REFUSED by key gate (patterns: ' +
          (recon.hits || []).map((h) => h.pattern).join(',') + ') - never blocks' });
    } else if (recon && recon.overall) {
      soft.push({ id: 'I15', status: recon.overall === 'ALARM' ? 'WARNING' : 'PASS',
        why: 'SHADOW provider recon: ' + recon.overall + ' rows=' +
          (recon.rows || []).length + ' at ' + recon.at +
          ' (tolerance pre-registered; never blocks)' });
    } else {
      soft.push({ id: 'I15', status: 'UNCERTAIN',
        why: 'SHADOW provider recon idle (no ccs-recon/last.json yet) - never blocks' });
    }
  } catch (_) {
    soft.push({ id: 'I15', status: 'UNCERTAIN', why: 'SHADOW provider recon unreadable - never blocks' });
  }

  /* I17 - WBS freshness SHADOW (E15). The write-back itself is event-driven
     (task-sync.js on TaskCreated/TaskCompleted -> plan-sync --set); this line
     only observes the residual gap: work recorded without a task card leaves
     no Task event, so PDCA grew while the plan digest did not move. Record
     only - it appends docs/evidence/wbs-shadow.json and NEVER blocks (the
     Stop-nag variant was withdrawn by the human spec). Digest algorithm is
     byte-identical to session-start.js planDigest(). */
  try {
    const crypto = require('crypto');
    let live = 'absent';
    if (exists('assets/linked-gantt-board/data/milestone-plan.json')) {
      const d = readJson('assets/linked-gantt-board/data/milestone-plan.json');
      const cells = (d.milestones || []).map((m) => m.id + ':' + m.status).join(',') + '|' +
        (d.work_units || []).map((w) => w.id + ':' + w.status + ':' + w.progress).join(',');
      live = crypto.createHash('sha256').update(cells).digest('hex').slice(0, 16);
    }
    const snapDigest = session ? session.plan_digest : undefined;
    const moved = live !== 'absent' && snapDigest !== undefined && live !== snapDigest;
    if (grew && snapDigest !== undefined && snapDigest !== 'absent' && !moved) {
      let sh = { schema: 'ai-project-ops.wbs-shadow/1.0', notes: [] };
      if (exists('docs/evidence/wbs-shadow.json')) {
        try { sh = readJson('docs/evidence/wbs-shadow.json'); } catch (_) { /* restart */ }
        if (!Array.isArray(sh.notes)) sh.notes = [];
      }
      sh.notes.push({ at: new Date().toISOString(), session_id: sid || null,
        kind: 'pdca-grew-digest-unchanged', entries, plan_digest: live });
      fs.writeFileSync(p('docs/evidence/wbs-shadow.json'), JSON.stringify(sh, null, 2) + '\n');
      soft.push({ id: 'I17', status: 'WARNING',
        why: 'SHADOW WBS-DRIFT: PDCA grew (entries=' + entries +
          ') but plan digest unchanged since session start - recorded in wbs-shadow.json, never blocks (work without a task card leaves no Task event)' });
    } else {
      soft.push({ id: 'I17', status: 'PASS',
        why: moved ? 'plan digest moved with the work (event-driven write-back observable)'
          : 'no PDCA growth since snapshot (shadow quiet)' });
    }
  } catch (_) {
    soft.push({ id: 'I17', status: 'PASS', why: 'shadow unavailable (absent snapshot) - skipped, never blocks' });
  }

  /* CAP - add-on capability enforce checks (CAPS-01 WP3, R10/R11).
     Reads the tool-agnostic export only; absent / unreadable / empty /
     all-disabled -> SKIP SILENTLY, zero new output (byte-identical to the
     pre-CAPS gate; ADD-ON RULE). For kind=module + strength=enforce +
     enabled=1 rows: a recorded failure (last_run set, ok=0) -> one FAIL
     line through the hard channel (exit 2); never-run (last_run empty) ->
     one WARNING line, never blocks. The kit score is telemetry, never a
     verdict: nothing here reads it. Does NOT recompute I1-I10 and does not
     touch DRYRUN / DISABLE / fail-open paths. */
  try {
    const capFile = 'assets/linked-gantt-board/data/capabilities.json';
    if (exists(capFile)) {
      const capDoc = readJson(capFile);
      const capRows = capDoc && Array.isArray(capDoc.capabilities)
        ? capDoc.capabilities : [];
      const enforceOn = capRows.filter(r => r &&
        String(r.kind || '') === 'module' &&
        String(r.strength || '') === 'enforce' && Number(r.enabled) === 1);
      const failing = enforceOn.filter(r =>
        String(r.last_run || '').trim() && Number(r.ok) === 0);
      const neverRun = enforceOn.filter(r => !String(r.last_run || '').trim());
      if (failing.length) {
        hard.push({ id: 'CAP', status: 'FAIL',
          why: 'capability check failing: ' +
            failing.map(r => String(r.id)).join(', ') +
            ' (strength=enforce, enabled=1, ok=0)' });
      }
      if (neverRun.length) {
        soft.push({ id: 'CAP', status: 'WARNING',
          why: 'capability never run: ' +
            neverRun.map(r => String(r.id)).join(', ') +
            ' (strength=enforce, enabled=1, last_run empty) - warning only, never blocks' });
      }
    }
  } catch (_) { /* absent/unreadable -> skip silently (R11) */ }

  /* E10 rule revalidation: an overdue verify_by row degrades to UNCERTAIN and
     never blocks (docs/DISCIPLINE-INVARIANTS.md "Rule revalidation"). */
  const vbMap = invariantVerifyBy();
  const today = new Date().toISOString().slice(0, 10);
  const overdue = [];
  hard.concat(soft).forEach((x) => {
    const vb = vbMap[x.id];
    if (!vb || !/^\d{4}-\d{2}-\d{2}$/.test(vb)) return;
    if (vb < today) {
      const check = x.status;
      overdue.push({ id: x.id, verify_by: vb, check });
      x.status = 'UNCERTAIN';
      x.why += ' [REVALIDATION OVERDUE: verify_by=' + vb + ', check=' + check +
        ' -> UNCERTAIN, never blocks; revalidate via judged entry + verify_by bump]';
    }
  });

  /* E10 I16: bypass/degrade runs must leave a record; this (enforcing) run
     reports the count as SOFT and preserves the array. */
  const bypass = readBypass();
  if (DRYRUN) {
    bypass.push({ at: new Date().toISOString(), session_id: sid || null,
      env: 'DISCIPLINE_GATE_DRYRUN=1', kind: 'dryrun' });
  }
  soft.push({ id: 'I16', status: 'PASS',
    why: 'bypass logging active; records=' + bypass.length +
      (bypass.length ? ', last=' + bypass[bypass.length - 1].kind + '@' + bypass[bypass.length - 1].at : '') });

  const failed = hard.filter(x => x.status === 'FAIL');
  const report = {
    schema: 'ai-project-ops.discipline-gate/1.0',
    session_id: sid || null, checked_at: new Date().toISOString(), dryrun: DRYRUN,
    version: '1.1.0', hard, soft,
    verdict: failed.length ? 'FAIL' : 'PASS',
    blocked: failed.length > 0 && !DRYRUN,
    bypass, overdue,
  };
  try {
    fs.mkdirSync(EVID, { recursive: true });
    fs.writeFileSync(p('docs/evidence/gate-report.json'), JSON.stringify(report, null, 2) + '\n');
  } catch (e) { process.stderr.write('gate report write failed: ' + e.message + '\n'); }

  hard.concat(soft).forEach(x => console.log(x.status.padEnd(9) + x.id + ' :: ' + x.why));
  if (failed.length) {
    process.stderr.write('\n[DISCIPLINE GATE] BLOCKED. ' + failed.length + ' invariant(s) missing:\n');
    failed.forEach(x => process.stderr.write('  - ' + x.id + ': ' + x.why +
      '\n    fix: ' + ({
        I1: 'node scripts/session-start.js (baseline) ; node scripts/issue.js list ; then add/update, or no-new --reason "..."',
        I2: 'append one PDCA entry to docs/TASK-LOG.md (run node scripts/session-start.js first if the baseline snapshot is absent)',
        I3: 'node scripts/scaffold.js then replace every placeholder in docs/PLAN.md',
        I4: 'fix a cycle in data/module-deps.json',
        I5: 'fix dangling dependency ids in data/module-deps.json',
        I6: 'paste real command output in the Check section',
        I9: 'node scripts/prd-to-action.js and fix the reported gate',
        I10: 'node scripts/benchmark-adoption.js and restore the missing landing',
        I12: 'node scripts/compact-state.js --write (rebuild session-state.json, then re-run)',
        CAP: 're-run the failing capability check or disable it (assets/linked-gantt-board/data/capabilities.json)',
      })[x.id] + '\n'));
    if (DRYRUN) { console.log('DRYRUN: would block, exiting 0'); return 0; }
    return 2;
  }
  console.log('DISCIPLINE GATE PASS (' + hard.length + ' hard / ' + soft.length + ' soft)');
  return 0;
}

try { process.exit(run()); }
catch (e) {
  process.stderr.write('GATE-DEGRADED (fail-open): ' + e.message + '\n');
  logBypass('degraded', null, 'fail-open: ' + e.message);
  process.exit(0);
}
