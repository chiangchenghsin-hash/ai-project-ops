#!/usr/bin/env node
/**
 * BACKGROUND: A gate that never fires is decoration. This self-test builds two
 * throwaway sandboxes and proves the discipline gate has DISCRIMINATION: a turn
 * that skips the issue ledger / PDCA / templates MUST be blocked (exit 2), and
 * the same turn after doing the three steps MUST pass (exit 0). Scenario B also
 * proves I3 fires on an UNFILLED scaffold (placeholder tokens present) and only
 * passes after the plan is filled - the MAT-01 conformance hole. This is the
 * failure-cell check required by the skill's three-state discipline.
 * CONDITIONS: Node >= 18, stdlib only. No network, no Chrome, no SQLite
 * outside os.tmpdir() (the REPLIES panel.db case builds its own throwaway
 * db under the sandbox), no writes outside os.tmpdir(). Exit 0 when all
 * scenarios behave as frozen, 1 otherwise. Prints one PASS/FAIL line per
 * assertion with real output.
 * VERSION: 1.12.0 - E8 cases: K11a over-cap MEMORY.md index -> compression
 * queue row AND exit 0 (I14 negative control: advisory never blocks) with
 * path redaction, K11b four-surface fixture under cap -> sections=4, empty
 * queue, contents never copied. 63/63 -> 65/65.
 * 1.11.0 - E6 cases: K10a over-budget SubagentStop handback blocks
 * (negative control), K10b in-budget passes, K10c no-file SKIPs. 60/60 -> 63/63.
 * 1.10.0 - E5 cases: K9a mock grain divergence -> ALARM,
 * K9b key-pattern fixture -> REFUSED (write-boundary gate). 58/58 -> 60/60.
 * 1.9.0 - G9 case: K8 SCORE coherence (plan-sync --check row:
 * honest header green, tampered header red with exit 2). 57/57 -> 58/58.
 * 1.8.0 - E3 cases: context-gate shadow probe (usage extraction,
 * absence-safe exit 0, I11 SHADOW UNCERTAIN non-blocking at absurd totals).
 * 54/54 -> 57/57.
 * 1.7.1 - E14 case: PreCompact success stdout carries RESTORE-FIRST
 * summary instructions (fact-lock G4 free channel). 53/53 -> 54/54.
 * 1.7.0 - E15 cases: K5 mock TaskCompleted -> WBS auto-flip via
 * task-sync/plan-sync (positive control), K6 no-W-number -> record-only skip,
 * K7 digest drift -> I17 SHADOW note and exit 0, digest move -> quiet.
 * 50/50 -> 53/53.
 * 1.6.0 - META cases (I-042 audit): K1 cyclic graph -> I4 FAIL,
 * K2 edge outside the declared vocabulary -> I5 FAIL (the dangling check was
 * vacuous before), K3 evidence-less PDCA growth -> I6 FAIL, K4 I3 code-fence
 * generics pass while prose placeholders still fail. 46/46 -> 50/50.
 * 1.5.0 - E2 cases: compression state discipline + I12 gate (J1
 * PreCompact write record, J2 idempotent double-fire, J3 write-failure block,
 * J4 re-injection 3-line + FAILED warning discrimination, J5-J7 I12 gate
 * triple fresh/stale/no-events, J8 --verify match + tamper detection).
 * 38/38 -> 46/46.
 * 1.4.0 - E1 cases: handback evidence budget (H1 over-budget exit 2
 * + verdict, H2 pointer-line exclusion, H3 --reject issue record) + I13 gate
 * pair (H4 unresolved FAIL blocks, H5 later PASS resolves). 33/33 -> 38/38.
 * 1.3.0 - E10 cases: I16 bypass logging (disabled/dryrun records,
 * append-never-overwrite, SOFT report line) + verify_by revalidation
 * downgrade pair (overdue -> UNCERTAIN exit 0 vs fresh -> FAIL exit 2).
 * Six new assertions, 27/27 -> 33/33.
 * 1.2.0 - CAPS-01/BUGFIX-01 WP3 cases: CAPABILITIES echo present/
 * absent, REPLIES line present (issues.json + panel.db) / absent, gate CAP
 * FAIL / WARNING / absent-silence (R10/R11, ADD-ON RULE).
 * 1.1.0 - I3 unfilled-plan negative control + compliant plan fill.
 * 1.0.0 - initial negative/positive gate discrimination test.
 */
'use strict';
const fs = require('fs');
const path = require('path');
const os = require('os');
const { spawnSync } = require('child_process');

const ROOT = path.resolve(__dirname, '..');
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'aiops-gate-'));
let failures = 0;
let total = 0;
const PASS = (label, ok, evidence) => {
  total++;
  console.log((ok ? 'PASS  ' : 'FAIL  ') + label + ' :: ' + evidence);
  if (!ok) failures++;
};

function sandbox(name) {
  const d = path.join(TMP, name);
  fs.mkdirSync(path.join(d, 'scripts'), { recursive: true });
  fs.mkdirSync(path.join(d, 'templates'), { recursive: true });
  fs.mkdirSync(path.join(d, 'docs/evidence'), { recursive: true });
  fs.mkdirSync(path.join(d, 'assets/linked-gantt-board/data'), { recursive: true });
  for (const f of fs.readdirSync(path.join(ROOT, 'scripts'))) {
    if (f.endsWith('.js')) fs.copyFileSync(path.join(ROOT, 'scripts', f), path.join(d, 'scripts', f));
  }
  for (const f of fs.readdirSync(path.join(ROOT, 'templates'))) {
    fs.copyFileSync(path.join(ROOT, 'templates', f), path.join(d, 'templates', f));
  }
  fs.copyFileSync(path.join(ROOT, 'assets/linked-gantt-board/data/module-deps.json'),
    path.join(d, 'assets/linked-gantt-board/data/module-deps.json'));
  return d;
}
function run(d, script, args = []) {
  return spawnSync(process.execPath, [path.join(d, 'scripts', script), ...args],
    { env: { ...process.env, AIOPS_ROOT: d, AIOPS_SESSION: 'selftest-' + path.basename(d) },
      encoding: 'utf8' });
}
function gate(d) {
  const r = run(d, 'discipline-gate.js');
  let report = null;
  try { report = JSON.parse(fs.readFileSync(path.join(d, 'docs/evidence/gate-report.json'), 'utf8')); }
  catch (_) { /* absent */ }
  return { code: r.status, out: (r.stdout || '') + (r.stderr || ''), report };
}

/* CAPS-01 WP3 fixtures: a minimal capabilities export + active file, and a
   compliant turn base for the gate CAP cases (ADD-ON RULE: these sandboxes
   are the only place the registry exists). */
function writeCaps(d, rows) {
  fs.writeFileSync(path.join(d, 'assets/linked-gantt-board/data/capabilities.json'),
    JSON.stringify({ schema: 'ai-project-ops.capabilities/1.0', generated: true,
      capabilities: rows }, null, 2));
}
function capRow(over) {
  return Object.assign({ id: 'gov.x', parent_id: 'pack.governance-kit', name: 'X',
    kind: 'module', strength: 'enforce', enabled: 1, disp: 'bench', status: '',
    probe_count: 1, last_run: '2026-11-18T10:00', ok: 1, summary: '', verdict: '',
    conflicts: [], audit_ref: '' }, over || {});
}
function writeActive(d, body) {
  fs.writeFileSync(path.join(d, 'assets/linked-gantt-board/data/capabilities-active.md'),
    'schema: ai-project-ops.capabilities/1.0\n\n' + body);
}
/* A turn that satisfies I1-I6 so only the CAP check can move the verdict. */
function compliant(name) {
  const d = sandbox(name);
  run(d, 'session-start.js');
  run(d, 'issue.js', ['no-new', '--reason', 'selftest: no new issues']);
  run(d, 'scaffold.js');
  fs.writeFileSync(path.join(d, 'docs/PLAN.md'), COMPLIANT_PLAN);
  fs.appendFileSync(path.join(d, 'docs/TASK-LOG.md'),
    '\n### 2026-11-08 selftest entry (tier S, by: main session)\n' +
    '- C Check: PASS 30/30 exit_code=0 sha256 MATCH\n- A Act: PASS\n');
  return d;
}

/* Filled plan a compliant turn writes after scaffold: real marker text, zero
   angle-bracket placeholder tokens (I3 placeholder detector must stay quiet). */
const COMPLIANT_PLAN = [
  'ai-project-ops.plan/1.0 - filled plan (scaffold then fill in the same turn).',
  '',
  '# Project plan',
  '',
  '## 1. Purpose and non-goals',
  '- Purpose: Prove the discipline gate discriminates incomplete from complete turns.',
  '- Explicit non-goals: no network; no package installs; no writes outside the sandbox.',
  '',
  '## 2. Acceptance criteria (locked before work)',
  '| id | criterion | machine check | failure cell |',
  '|---|---|---|---|',
  '| A1 | Incomplete turn blocked | gate exit 2 with I1/I2/I3 named | gate exit 0 |',
  '| A2 | Complete turn passes | gate exit 0, no hard FAIL | any hard FAIL |',
  '',
  '## 3. Work breakdown (linked, not flat)',
  '| task id | owner | owner_type | depends_on | acceptance | evidence path |',
  '|---|---|---|---|---|---|',
  '| T1 | main | main | -> | both controls green | selftest stdout |',
  '',
  '## 4. Structure gate (section 7, default ON)',
  '- Symbol-level graph: assets/linked-gantt-board/data/module-deps.json',
  '- Structural rules: zero cycles; zero dangling ids.',
  '- Rebuild at: any module-deps.json edit.',
  '',
  '## 5. PDCA and issue ledger',
  '- Ledger: docs/TASK-LOG.md (main session owns the scoreboard).',
  '- Issues: node scripts/issue.js list at session start.',
  '- Every Check section pastes real command output.',
  '',
  '## 6. Delegation',
  '- One self-contained brief per package; exclusive file ownership.',
  '- A handback report is a claim, not proof. Re-run its key command.',
  '',
  '## 7. PRD-to-action backbone (I9)',
  '- Main line: M1 - M2 (sandbox stub; real package uses docs/PRD.md stores).',
  '- Sub-lines: M1: W1; M2: W2.',
  '- Relations: W1 to W2 (FS); acyclic.',
  '- Gate: node scripts/prd-to-action.js (absent here -> I9 UNCERTAIN, non-blocking).',
  '',
].join('\n');

try {
  /* ---- Scenario A: a turn that skips everything (must be BLOCKED) ---- */
  const a = sandbox('skipped');
  const startA = run(a, 'session-start.js');
  PASS('A: session-start emits the reminder', /discipline-gate-reminder/.test(startA.stdout),
    'reminder=' + /discipline-gate-reminder/.test(startA.stdout) + ' exit=' + startA.status);
  const ga = gate(a);
  PASS('A: gate blocks the incomplete turn (exit 2)', ga.code === 2, 'exit=' + ga.code);
  PASS('A: I1 issue-ledger invariant fires', /FAIL\s+I1/.test(ga.out),
    (ga.out.match(/FAIL\s+I1[^\n]*/) || ['not found'])[0]);
  PASS('A: I2 PDCA invariant fires', /FAIL\s+I2/.test(ga.out),
    (ga.out.match(/FAIL\s+I2[^\n]*/) || ['not found'])[0]);
  PASS('A: I3 template invariant fires', /FAIL\s+I3/.test(ga.out),
    (ga.out.match(/FAIL\s+I3[^\n]*/) || ['not found'])[0]);
  PASS('A: stderr tells the AI how to fix it', /node scripts\/issue\.js list/.test(ga.out),
    'fix hint present=' + /node scripts\/issue\.js list/.test(ga.out));
  PASS('A: I4/I5 recomputed from dependency data, no cycle', /PASS\s+I4/.test(ga.out) && /PASS\s+I5/.test(ga.out),
    'I4/I5 are independent of the missing steps');

  /* ---- Scenario B: the same turn done right (must PASS) ---- */
  const b = sandbox('compliant');
  run(b, 'session-start.js');
  const iss = run(b, 'issue.js', ['no-new', '--reason', 'selftest: no new issues']);
  PASS('B: issue ledger touched via CLI', iss.status === 0 && /PASS/.test(iss.stdout),
    (iss.stdout || '').trim().split('\n')[0]);
  const sc = run(b, 'scaffold.js');
  PASS('B: templates instantiated', sc.status === 0 && /docs\/PLAN\.md/.test(sc.stdout),
    (sc.stdout || '').trim().split('\n').slice(-1)[0]);
  /* Negative control: scaffold leaves an UNFILLED plan (placeholder tokens).
     I3 must fire with placeholders named - not pass on the marker alone. */
  const gu = gate(b);
  PASS('B: unfilled scaffold blocked by I3 (placeholder control)',
    gu.code === 2 && /FAIL\s+I3/.test(gu.out) && /placeholders=[1-9]/.test(gu.out),
    (gu.out.match(/FAIL\s+I3[^\n]*/) || ['not found'])[0]);
  PASS('B: I3 fix hint names the fill step',
    /replace every placeholder/.test(gu.out),
    'fix hint present=' + /replace every placeholder/.test(gu.out));
  /* What a compliant turn does next: fill the plan in the same turn. */
  fs.writeFileSync(path.join(b, 'docs/PLAN.md'), COMPLIANT_PLAN);
  PASS('B: compliant plan has zero angle-bracket tokens',
    (COMPLIANT_PLAN.match(/</g) || []).length === 0 &&
    /ai-project-ops\.plan\/1\.0/.test(COMPLIANT_PLAN),
    'lt_count=' + (COMPLIANT_PLAN.match(/</g) || []).length +
    ' marker=' + /ai-project-ops\.plan\/1\.0/.test(COMPLIANT_PLAN));
  const log = path.join(b, 'docs/TASK-LOG.md');
  fs.appendFileSync(log, '\n### 2026-11-08 selftest entry (tier S, by: main session)\n' +
    '- C Check: PASS 30/30 exit_code=0 sha256 MATCH\n' +
    '- A Act: PASS\n');
  const gb = gate(b);
  PASS('B: gate passes the compliant turn (exit 0)', gb.code === 0, 'exit=' + gb.code);
  PASS('B: no hard invariant FAILs', gb.report &&
    gb.report.hard.every(x => x.status !== 'FAIL'),
    gb.report ? gb.report.hard.map(x => x.id + '=' + x.status).join(' ') : 'no report');
  PASS('B: I9 is UNCERTAIN when PRD artifacts are absent (three-state)',
    gb.report && gb.report.hard.some(x => x.id === 'I9' && x.status === 'UNCERTAIN'),
    'I9=' + (gb.report ? (gb.report.hard.find(x => x.id === 'I9') || {}).status : 'missing'));
  PASS('B: I10 is UNCERTAIN when benchmark artifacts are absent (three-state)',
    gb.report && gb.report.hard.some(x => x.id === 'I10' && x.status === 'UNCERTAIN'),
    'I10=' + (gb.report ? (gb.report.hard.find(x => x.id === 'I10') || {}).status : 'missing'));
  PASS('B: structure report written by the gate itself',
    fs.existsSync(path.join(b, 'docs/evidence/structure-gate.json')),
    'structure-gate.json exists');
  PASS('DRYRUN fails open', (() => {
    const d = sandbox('dryrun');
    run(d, 'session-start.js');
    const r = spawnSync(process.execPath, [path.join(d, 'scripts', 'discipline-gate.js')],
      { env: { ...process.env, AIOPS_ROOT: d, DISCIPLINE_GATE_DRYRUN: '1' }, encoding: 'utf8' });
    return r.status === 0 && /DRYRUN/.test(r.stdout || '');
  })(), 'dryrun exit=0 with DRYRUN line');

  /* ---- Scenario C: CAPABILITIES echo (CAPS-01 WP3, absence-safe) ---- */
  const c = sandbox('caps-on');
  writeCaps(c, [capRow({ id: 'gov.ddd', enabled: 1 })]);
  writeActive(c, '## Standing precedence\n\n1. OPS floor always wins.\n\n' +
    '## Enabled add-on capabilities\n\n- DDD architecture governance [enforce]\n' +
    '  usage: python scripts/check.py --modules ddd\n');
  const startC = run(c, 'session-start.js');
  PASS('C: CAPABILITIES line present when active file + enabled rows',
    /CAPABILITIES: 1 enabled -> read assets\/linked-gantt-board\/data\/capabilities-active\.md/
      .test(startC.stdout),
    'line=' + /CAPABILITIES:/.test(startC.stdout) + ' exit=' + startC.status);
  const c2 = sandbox('caps-off');
  writeCaps(c2, [capRow({ id: 'gov.ddd', enabled: 0 })]);
  writeActive(c2, 'No add-on capabilities enabled.\n');
  const startC2 = run(c2, 'session-start.js');
  PASS('C: no CAPABILITIES line when active file present but zero enabled',
    !/CAPABILITIES:/.test(startC2.stdout),
    'line_absent=' + !/CAPABILITIES:/.test(startC2.stdout) + ' exit=' + startC2.status);
  PASS('A: no CAPABILITIES/REPLIES lines when registry and panel data absent',
    !/CAPABILITIES:/.test(startA.stdout) && !/REPLIES:/.test(startA.stdout),
    'caps=' + /CAPABILITIES:/.test(startA.stdout) +
      ' replies=' + /REPLIES:/.test(startA.stdout));

  /* ---- Scenario D: REPLIES push line (BUGFIX-01 WP3 addition) ---- */
  const d1 = sandbox('replies-json');
  fs.writeFileSync(path.join(d1, 'docs/evidence/issues.json'), JSON.stringify({
    schema: 'ai-project-ops.issue-ledger/1.0',
    issues: [
      { id: 'I-001', title: 't', status: 'done',
        reply: 'answer one that is long enough to truncate at thirty chars ok' },
      { id: 'I-002', title: 't', status: 'open', reply: 'still open answer' },
      { id: 'I-003', title: 't', status: 'open', reply: '' },
    ],
  }, null, 2));
  const startD1 = run(d1, 'session-start.js');
  PASS('D: REPLIES line present via issues.json fallback',
    /REPLIES: I-002=still open answer \[open\] \| I-001=answer one that is long enough \[done\] \(open 2 \/ answered 1\)/
      .test(startD1.stdout) && !/I-003=/.test(startD1.stdout),
    (startD1.stdout.match(/REPLIES:[^\n]*/) || ['no line'])[0]);
  const d2 = sandbox('replies-db');
  try {
    const { DatabaseSync } = require('node:sqlite');
    const pdb = new DatabaseSync(path.join(d2, 'assets/linked-gantt-board/data/panel.db'));
    pdb.exec('CREATE TABLE issues (id TEXT PRIMARY KEY,' +
      " reply TEXT NOT NULL DEFAULT '', status TEXT NOT NULL DEFAULT 'open')");
    pdb.prepare('INSERT INTO issues(id,reply,status) VALUES(?,?,?)')
      .run('ISS-1', 'panel answer done', 'done');
    pdb.prepare('INSERT INTO issues(id,reply,status) VALUES(?,?,?)')
      .run('ISS-2', 'panel answer open', 'open');
    pdb.close();
    const startD2 = run(d2, 'session-start.js');
    PASS('D: REPLIES line present via panel.db (primary channel)',
      /REPLIES: ISS-2=panel answer open \[open\] \| ISS-1=panel answer done \[done\] \(open 1 \/ answered 1\)/
        .test(startD2.stdout),
      (startD2.stdout.match(/REPLIES:[^\n]*/) || ['no line'])[0]);
  } catch (e) {
    PASS('D: REPLIES line present via panel.db (primary channel)', false,
      'node:sqlite unavailable: ' + e.message);
  }
  const d3 = sandbox('replies-none');
  fs.writeFileSync(path.join(d3, 'docs/evidence/issues.json'), JSON.stringify({
    schema: 'ai-project-ops.issue-ledger/1.0',
    issues: [{ id: 'I-001', title: 't', status: 'open', reply: '' }],
  }, null, 2));
  const startD3 = run(d3, 'session-start.js');
  PASS('D: no REPLIES line when zero filled replies',
    !/REPLIES:/.test(startD3.stdout),
    'line_absent=' + !/REPLIES:/.test(startD3.stdout) + ' exit=' + startD3.status);

  /* ---- Scenario E: gate CAP check (R10/R11, ADD-ON RULE) ---- */
  const e1 = compliant('caps-fail');
  writeCaps(e1, [capRow({ id: 'gov.ddd', ok: 0, last_run: '2026-11-18T10:00' })]);
  writeActive(e1, '## Enabled add-on capabilities\n\n- DDD [enforce]\n');
  const ge1 = gate(e1);
  PASS('E: enforce+enabled+ok=0 -> CAP FAIL blocks (exit 2)',
    ge1.code === 2 && /FAIL\s+CAP\s*::/.test(ge1.out),
    (ge1.out.match(/FAIL\s+CAP[^\n]*/) || ['not found'])[0] + ' exit=' + ge1.code);
  const e2 = compliant('caps-warn');
  writeCaps(e2, [capRow({ id: 'gov.ddd', ok: 1, last_run: '' })]);
  writeActive(e2, '## Enabled add-on capabilities\n\n- DDD [enforce]\n');
  const ge2 = gate(e2);
  PASS('E: never-run enforce+enabled -> WARNING only, gate passes (exit 0)',
    ge2.code === 0 && /WARNING\s+CAP\s*::/.test(ge2.out) && !/FAIL\s+CAP\s*::/.test(ge2.out),
    (ge2.out.match(/WARNING\s+CAP[^\n]*/) || ['not found'])[0] + ' exit=' + ge2.code);
  PASS('E: absent registry -> no CAP output (gate unchanged)',
    !/CAP\s*::/.test(gb.out) && !/FAIL\s+CAP/.test(gb.out) && !/WARNING\s+CAP/.test(gb.out),
    'cap_lines=' + (gb.out.match(/CAP\s*::/g) || []).length +
      ' exit=' + gb.code);

  /* ---- Scenario F: I16 gate-bypass logging (E10) ---- */
  const f1 = sandbox('i16-bypass');
  const fb1 = spawnSync(process.execPath, [path.join(f1, 'scripts', 'discipline-gate.js')],
    { env: { ...process.env, AIOPS_ROOT: f1, DISABLE_DISCIPLINE_GATE: '1' }, encoding: 'utf8' });
  let repF1 = {};
  try { repF1 = JSON.parse(fs.readFileSync(path.join(f1, 'docs/evidence/gate-report.json'), 'utf8')); }
  catch (_) { /* absent */ }
  PASS('F: DISABLE run leaves an I16 bypass record (kind=disabled)',
    fb1.status === 0 && Array.isArray(repF1.bypass) && repF1.bypass.length === 1 &&
      repF1.bypass[0].kind === 'disabled',
    'exit=' + fb1.status + ' records=' + ((repF1.bypass || []).length) +
      ' kind=' + (((repF1.bypass || [])[0] || {}).kind));
  const fb2 = spawnSync(process.execPath, [path.join(f1, 'scripts', 'discipline-gate.js')],
    { env: { ...process.env, AIOPS_ROOT: f1, DISABLE_DISCIPLINE_GATE: '1' }, encoding: 'utf8' });
  let repF2 = {};
  try { repF2 = JSON.parse(fs.readFileSync(path.join(f1, 'docs/evidence/gate-report.json'), 'utf8')); }
  catch (_) { /* absent */ }
  PASS('F: second DISABLE run appends (never overwrites)',
    fb2.status === 0 && Array.isArray(repF2.bypass) && repF2.bypass.length === 2,
    'records=' + ((repF2.bypass || []).length));
  const gf1 = gate(f1);
  PASS('F: normal run preserves the bypass array and reports it (I16 SOFT)',
    /I16\s*::/.test(gf1.out) && /records=2/.test(gf1.out) &&
      gf1.report && Array.isArray(gf1.report.bypass) && gf1.report.bypass.length === 2,
    ((gf1.out.match(/I16[^\n]*/) || ['not found'])[0]) +
      ' preserved=' + (((gf1.report || {}).bypass || []).length));

  /* ---- Scenario G: verify_by revalidation downgrade (E10) ---- */
  const INV_HDR = '| id | invariant | machine check | state on miss | assumes | verify_by |\n' +
    '|---|---|---|---|---|---|\n';
  const invRows = (date) => {
    let s = INV_HDR;
    for (let i = 1; i <= 10; i++) {
      s += '| I' + i + ' | stub | stub | FAIL / block | stub | ' + date + ' |\n';
    }
    return s;
  };
  const g1 = sandbox('overdue');
  fs.writeFileSync(path.join(g1, 'docs/DISCIPLINE-INVARIANTS.md'), invRows('2020-01-01'));
  const gg1 = gate(g1);
  PASS('G: overdue verify_by downgrades FAIL to UNCERTAIN (exit 0)',
    gg1.code === 0 && /REVALIDATION OVERDUE/.test(gg1.out) &&
      /UNCERTAIN\s*I1\s*::/.test(gg1.out),
    ((gg1.out.match(/I1[^\n]*/) || ['not found'])[0]) + ' exit=' + gg1.code);
  const g2 = sandbox('fresh-verify');
  fs.writeFileSync(path.join(g2, 'docs/DISCIPLINE-INVARIANTS.md'), invRows('2099-01-01'));
  const gg2 = gate(g2);
  PASS('G: fresh verify_by keeps the hard FAIL (exit 2) - discrimination',
    gg2.code === 2 && /BLOCKED/.test(gg2.out) && !/REVALIDATION OVERDUE/.test(gg2.out),
    'exit=' + gg2.code + ' overdue_lines=' +
      ((gg2.out.match(/REVALIDATION OVERDUE/g) || []).length));

  /* ---- D-ext: a DRYRUN run logs kind=dryrun (I16, E10) ---- */
  const d0 = sandbox('dryrun-bypass');
  spawnSync(process.execPath, [path.join(d0, 'scripts', 'discipline-gate.js')],
    { env: { ...process.env, AIOPS_ROOT: d0, DISCIPLINE_GATE_DRYRUN: '1' }, encoding: 'utf8' });
  let repD0 = {};
  try { repD0 = JSON.parse(fs.readFileSync(path.join(d0, 'docs/evidence/gate-report.json'), 'utf8')); }
  catch (_) { /* absent */ }
  PASS('D-ext: DRYRUN run logs an I16 bypass record (kind=dryrun)',
    Array.isArray(repD0.bypass) && repD0.bypass.some((r) => r.kind === 'dryrun'),
    'dryrun_records=' + ((repD0.bypass || []).filter((r) => r.kind === 'dryrun').length));

  /* ---- Scenario H: handback evidence budget + I13 gate (E1) ---- */
  const hbBody = (n) => Array.from({ length: n }, (_, i) => 'body line ' + (i + 1)).join('\n');
  const hbPtr = (n) => Array.from({ length: n }, (_, i) => 'evidence: docs/evidence/enhance/x' + i + '.log').join('\n');
  const h1 = sandbox('hb-over');
  const h1f = path.join(h1, 'handback.md');
  fs.writeFileSync(h1f, hbBody(25));
  const rh1 = run(h1, 'handback-check.js', [h1f]);
  let hrep1 = {};
  try { hrep1 = JSON.parse(fs.readFileSync(path.join(h1, 'docs/evidence/handback-check.json'), 'utf8')); }
  catch (_) { /* absent */ }
  PASS('H: over-budget handback exits 2 and records a FAIL verdict',
    rh1.status === 2 && Array.isArray(hrep1.entries) && hrep1.entries.length === 1 &&
      hrep1.entries[0].verdict === 'FAIL' && hrep1.entries[0].body_lines === 25,
    'exit=' + rh1.status + ' body=' + (((hrep1.entries || [])[0] || {}).body_lines) +
      ' verdict=' + (((hrep1.entries || [])[0] || {}).verdict));
  const h2 = sandbox('hb-pointer');
  const h2f = path.join(h2, 'handback.md');
  fs.writeFileSync(h2f, hbBody(20) + '\n' + hbPtr(6) + '\n\nhttps://example.com/evidence\n');
  const rh2 = run(h2, 'handback-check.js', [h2f]);
  PASS('H: pointer lines excluded - 20 body + 7 pointers passes at cap 20',
    rh2.status === 0, 'exit=' + rh2.status + ' :: ' + (rh2.stdout || '').trim());
  const h3 = sandbox('hb-reject');
  const h3f = path.join(h3, 'handback.md');
  fs.writeFileSync(h3f, hbBody(25));
  const rh3 = run(h3, 'handback-check.js', [h3f, '--reject']);
  let hissue = {};
  try { hissue = JSON.parse(fs.readFileSync(path.join(h3, 'docs/evidence/issues.json'), 'utf8')); }
  catch (_) { /* absent */ }
  PASS('H: --reject writes an issue record naming file and budget',
    rh3.status === 2 &&
      (hissue.issues || []).some((x) => String(x.title || '').includes('handback.md') &&
        String(x.title || '').includes('25>20')),
    'exit=' + rh3.status + ' issues=' + ((hissue.issues || []).length) +
      ' title=' + ((((hissue.issues || [])[0] || {}).title) || ''));

  /* ---- Scenario H2: I13 gate pair (unresolved FAIL vs resolved) ---- */
  const mkStore = (entries) => JSON.stringify({
    schema: 'ai-project-ops.handback-check/1.0', entries });
  const h4 = compliant('i13-unresolved');
  fs.writeFileSync(path.join(h4, 'docs/evidence/handback-check.json'), mkStore([
    { at: '2026-11-26T00:00:00Z', file: 'docs/handoffs/x.md', budget: 20,
      body_lines: 25, pointer_lines: 0, verdict: 'FAIL' }]));
  const gh4 = gate(h4);
  PASS('H: gate I13 blocks on an unresolved over-budget verdict (exit 2)',
    gh4.code === 2 && /FAIL\s+I13\s*::/.test(gh4.out),
    ((gh4.out.match(/I13[^\n]*/) || ['not found'])[0]) + ' exit=' + gh4.code);
  fs.writeFileSync(path.join(h4, 'docs/evidence/handback-check.json'), mkStore([
    { at: '2026-11-26T00:00:00Z', file: 'docs/handoffs/x.md', budget: 20,
      body_lines: 25, pointer_lines: 0, verdict: 'FAIL' },
    { at: '2026-11-26T01:00:00Z', file: 'docs/handoffs/x.md', budget: 20,
      body_lines: 18, pointer_lines: 2, verdict: 'PASS' }]));
  const gh5 = gate(h4);
  PASS('H: a later PASS verdict resolves it (discrimination, gate green again)',
    gh5.code === 0 && /PASS\s+I13\s*::/.test(gh5.out) && !/FAIL\s+I13\s*::/.test(gh5.out),
    ((gh5.out.match(/I13[^\n]*/) || ['not found'])[0]) + ' exit=' + gh5.code);

  /* ---- Scenario J: compression state discipline + I12 gate (E2) ---- */
  const jState = (d) => {
    try { return JSON.parse(fs.readFileSync(path.join(d, 'docs/evidence/session-state.json'), 'utf8')); }
    catch (_) { return null; }
  };
  const jEvents = (d) => {
    try { return JSON.parse(fs.readFileSync(path.join(d, 'docs/evidence/compact-events.json'), 'utf8')).events || []; }
    catch (_) { return []; }
  };
  const j1 = sandbox('compact-write');
  const rj1 = run(j1, 'compact-state.js', ['--pre-compact']);
  const sJ1 = jState(j1), eJ1 = jEvents(j1);
  PASS('J: PreCompact write persists state and a write_ok=true trigger record',
    rj1.status === 0 && !!sJ1 && !!sJ1.trigger_at && !!sJ1.state &&
      eJ1.length === 1 && eJ1[0].write_ok === true && eJ1[0].at === sJ1.trigger_at,
    'exit=' + rj1.status + ' records=' + eJ1.length +
      ' write_ok=' + ((eJ1[0] || {}).write_ok) +
      ' at_match=' + (((eJ1[0] || {}).at) === ((sJ1 || {}).trigger_at)));
  const rj2 = run(j1, 'compact-state.js', ['--pre-compact']);
  const sJ1b = jState(j1), eJ1b = jEvents(j1);
  PASS('J: second fire is idempotent - one converging state file, trigger log appends',
    rj2.status === 0 && eJ1b.length === 2 && !!sJ1b &&
      sJ1b.schema === 'ai-project-ops.session-state/1.0',
    'exit=' + rj2.status + ' records=' + eJ1b.length + ' single_json=' + !!sJ1b);
  PASS('J: PreCompact success stdout carries the RESTORE-FIRST summary instructions (E14 channel)',
    rj1.status === 0 && /RESTORE FIRST/.test(rj1.stdout || '') &&
      /session-state\.json/.test(rj1.stdout || '') && /--verify/.test(rj1.stdout || ''),
    'exit=' + rj1.status + ' first_line=' + (((rj1.stdout || '').split('\n')[0]) || '').slice(0, 80));
  const j3 = sandbox('compact-writefail');
  fs.mkdirSync(path.join(j3, 'docs/evidence/session-state.json'));
  const rj3 = run(j3, 'compact-state.js', ['--pre-compact']);
  const eJ3 = jEvents(j3);
  PASS('J: state write failure exits 2 (blocks compaction) and records write_ok=false',
    rj3.status === 2 && /Compaction blocked/.test(rj3.stderr || '') &&
      eJ3.length === 1 && eJ3[0].write_ok === false && !!eJ3[0].error,
    'exit=' + rj3.status + ' write_ok=' + ((eJ3[0] || {}).write_ok) +
      ' error=' + ((eJ3[0] || {}).error || ''));
  const linesOf = (s) => (s || '').trim().split('\n').filter((l) => l.trim());
  const rj4 = run(j1, 'compact-state.js', ['--session-compact']);
  const rj4b = run(j3, 'compact-state.js', ['--session-compact']);
  PASS('J: SessionStart(compact) re-injection is exactly 3 lines and warns on last write failure',
    linesOf(rj4.stdout).length === 3 && /session-state\.json/.test(rj4.stdout) &&
      /PRE-COMPACT WRITE: OK/.test(rj4.stdout) && !/PRE-COMPACT WRITE: FAILED/.test(rj4.stdout) &&
      linesOf(rj4b.stdout).length === 3 &&
      /PRE-COMPACT WRITE: FAILED/.test(rj4b.stdout) &&
      /compact-state\.js --write/.test(rj4b.stdout),
    'ok_lines=' + linesOf(rj4.stdout).length + ' fail_lines=' + linesOf(rj4b.stdout).length +
      ' warn=' + /PRE-COMPACT WRITE: FAILED/.test(rj4b.stdout));
  const j8 = sandbox('compact-verify');
  run(j8, 'compact-state.js', ['--pre-compact']);
  const rj8 = run(j8, 'compact-state.js', ['--verify']);
  fs.appendFileSync(path.join(j8, 'docs/TASK-LOG.md'),
    '\n### 2026-11-26 tamper entry (by: selftest)\n');
  const rj8b = run(j8, 'compact-state.js', ['--verify']);
  PASS('J: --verify is all-MATCH on an unchanged tree and names the field after a ledger tamper',
    rj8.status === 0 && /VERIFIED 7\/7 MATCH/.test(rj8.stdout) &&
      rj8b.status === 2 && /FAIL  pdca_entries/.test(rj8b.stdout) &&
      /FAIL  last_pdca/.test(rj8b.stdout),
    'match_exit=' + rj8.status + ' ' +
      ((rj8.stdout.match(/VERIFIED [^\n]*/) || [''])[0]) + ' tamper_exit=' + rj8b.status);
  const j5 = compliant('i12-fresh');
  run(j5, 'compact-state.js', ['--pre-compact']);
  const gj5 = gate(j5);
  PASS('J: I12 fresh state -> PASS (gate exit 0)',
    gj5.code === 0 && /PASS\s+I12\s*::/.test(gj5.out),
    ((gj5.out.match(/I12[^\n]*/) || ['not found'])[0]) + ' exit=' + gj5.code);
  const j6 = compliant('i12-stale');
  run(j6, 'compact-state.js', ['--pre-compact']);
  const past = new Date(Date.now() - 60000);
  fs.utimesSync(path.join(j6, 'docs/evidence/session-state.json'), past, past);
  const gj6 = gate(j6);
  PASS('J: I12 stale state -> FAIL exit 2 with the rebuild hint (discrimination)',
    gj6.code === 2 && /FAIL\s+I12\s*::/.test(gj6.out) &&
      /compact-state\.js --write/.test(gj6.out),
    ((gj6.out.match(/I12[^\n]*/) || ['not found'])[0]) + ' exit=' + gj6.code);
  const j7 = compliant('i12-noevents');
  const gj7 = gate(j7);
  PASS('J: I12 with no compact events -> SKIP UNCERTAIN (non-blocking)',
    gj7.code === 0 && /UNCERTAIN\s*I12\s*::/.test(gj7.out) && /SKIP/.test(gj7.out),
    ((gj7.out.match(/I12[^\n]*/) || ['not found'])[0]) + ' exit=' + gj7.code);

  /* ---- Scenario K: false-negative/positive audit pair (META, I-042) ---- */
  const k1 = sandbox('deps-cycle');
  fs.writeFileSync(path.join(k1, 'assets/linked-gantt-board/data/module-deps.json'),
    JSON.stringify({ nodes: [{ name: 'a' }, { name: 'b' }], edges: [['a', 'b'], ['b', 'a']] }));
  const gk1 = gate(k1);
  PASS('K: cyclic module-deps -> I4 FAIL exit 2 (negative control for the DAG gate)',
    gk1.code === 2 && /FAIL\s+I4\s*::/.test(gk1.out) && /cycles=1/.test(gk1.out),
    ((gk1.out.match(/I4[^\n]*/) || ['not found'])[0]) + ' exit=' + gk1.code);
  const k2 = sandbox('deps-dangling');
  fs.writeFileSync(path.join(k2, 'assets/linked-gantt-board/data/module-deps.json'),
    JSON.stringify({ nodes: [{ name: 'a' }, { name: 'b' }], edges: [['a', 'not-declared']] }));
  const gk2 = gate(k2);
  PASS('K: edge outside the declared vocabulary -> I5 FAIL exit 2 (was vacuous before)',
    gk2.code === 2 && /FAIL\s+I5\s*::/.test(gk2.out) && /dangling=1/.test(gk2.out),
    ((gk2.out.match(/I5[^\n]*/) || ['not found'])[0]) + ' exit=' + gk2.code);
  const k3 = sandbox('i6-noevidence');
  run(k3, 'session-start.js');
  fs.appendFileSync(path.join(k3, 'docs/TASK-LOG.md'),
    '\n### 2026-11-27 entry with no evidence tokens (by: selftest)\n' +
    '- C Check: reviewed and it looks acceptable\n- A Act: shipped\n');
  const gk3 = gate(k3);
  PASS('K: PDCA growth without evidence tokens -> I6 FAIL exit 2',
    gk3.code === 2 && /FAIL\s+I6\s*::/.test(gk3.out),
    ((gk3.out.match(/I6[^\n]*/) || ['not found'])[0]) + ' exit=' + gk3.code);
  const k4 = compliant('i3-codefence');
  const k4plan = (extra) => COMPLIANT_PLAN.replace('## 1. Purpose and non-goals',
    '## 0. Notation\n\n```ts\nlet x: Array<T> = cast(y as T);\n```\n\n## 1. Purpose and non-goals' + extra);
  fs.writeFileSync(path.join(k4, 'docs/PLAN.md'), k4plan(''));
  const gk4 = gate(k4);
  fs.writeFileSync(path.join(k4, 'docs/PLAN.md'), k4plan('\n\nUnresolved token: <FILL-ME>\n'));
  const gk4b = gate(k4);
  PASS('K: I3 ignores code-fence generics but still catches prose placeholders',
    gk4.code === 0 && /PASS\s+I3\s*::/.test(gk4.out) &&
      gk4b.code === 2 && /FAIL\s+I3\s*::/.test(gk4b.out) && /placeholders=1/.test(gk4b.out),
    'fence_exit=' + gk4.code + ' prose_exit=' + gk4b.code + ' ' +
      ((gk4b.out.match(/I3[^\n]*/) || ['not found'])[0]));

  /* ---- Scenario K5-K7: E15 native task-event write-back + I17 shadow ----- */
  const PLAN_FIX = (wStatus, wProgress) => JSON.stringify({
    schema: 'ai-project-ops.milestone-plan/1.0',
    charter: { purpose: 'fixture', technical_resources: 'none', evaluation: 'none', success_criteria: 'none' },
    goals: [],
    milestones: [{ id: 'M1', name: 'Fixture', depends_on: [], start_offset_h: 0, end_offset_h: 1,
      status: 'in_progress', completion: 'fixture completion line', verify: 'node scripts/selftest-discipline.js' }],
    work_units: [{ id: 'W99', milestone_id: 'M1', title: 'Fixture unit', owner: 'selftest',
      owner_type: 'human', start_offset_h: 0, end_offset_h: 1, status: wStatus, progress: wProgress,
      tier: 'S', billed: 0, cost: 0 }],
    relations: [], main_line: ['M1'], sub_lines: { M1: ['W99'] }
  }, null, 2) + '\n';
  const MS_FIX = JSON.stringify({
    schema: 'ai-project-ops.milestones/1.0', source: 'docs/PRD.md',
    milestones: [{ id: 'M1', name: 'Fixture', depends_on: [], type: 'code', files: ['x'],
      completion: 'fixture completion line', verify: 'node scripts/selftest-discipline.js', status: 'in_progress' }],
    main_line: ['M1'], sub_lines: { M1: ['W99'] }, relations: []
  }, null, 2) + '\n';
  const PRD_FIX = '### M1: Fixture\n- Depends on: none\n- Type: code\n- Has external deps: no\n' +
    '- Files: x\n- Completion: fixture completion line.\n- Verify: node scripts/selftest-discipline.js\n' +
    '- Status: in_progress\n';
  const writeWbsFull = (d) => {
    fs.writeFileSync(path.join(d, 'assets/linked-gantt-board/data/milestone-plan.json'), PLAN_FIX('pending', 0));
    fs.writeFileSync(path.join(d, 'docs/evidence/milestones.json'), MS_FIX);
    fs.writeFileSync(path.join(d, 'docs/PRD.md'), PRD_FIX);
  };
  const tsRun = (d, payload) => spawnSync(process.execPath, [path.join(d, 'scripts', 'task-sync.js')],
    { env: { ...process.env, AIOPS_ROOT: d, AIOPS_SESSION: 'selftest-' + path.basename(d) },
      input: JSON.stringify(payload), encoding: 'utf8' });
  const wStatus = (d) => {
    try { return JSON.parse(fs.readFileSync(
      path.join(d, 'assets/linked-gantt-board/data/milestone-plan.json'), 'utf8')).work_units[0]; }
    catch (_) { return null; }
  };
  const tsLast = (d) => {
    try {
      const e = JSON.parse(fs.readFileSync(path.join(d, 'docs/evidence/task-sync.json'), 'utf8')).entries;
      return e[e.length - 1] || null;
    } catch (_) { return null; }
  };

  const k5 = sandbox('task-sync-flip');
  writeWbsFull(k5);
  const r5 = tsRun(k5, { hook_event_name: 'TaskCompleted', task_id: 't-001', task_subject: 'Implement W99 login' });
  const w5 = wStatus(k5);
  PASS('K5: mock TaskCompleted event -> WBS auto-flips through plan-sync --set (positive control)',
    r5.status === 0 && w5 && w5.status === 'done' && w5.progress === 100 &&
      tsLast(k5) && tsLast(k5).result === 'ok',
    'exit=' + r5.status + ' W99=' + (w5 ? w5.status + '/' + w5.progress : 'ABSENT') +
      ' record=' + JSON.stringify(tsLast(k5) && tsLast(k5).action));

  const k6 = sandbox('task-sync-now');
  writeWbsFull(k6);
  const r6 = tsRun(k6, { hook_event_name: 'TaskCreated', task_id: 't-002', task_subject: 'Refactor the parser' });
  const w6 = wStatus(k6);
  PASS('K6: task subject without W-number -> record-only skip, stores untouched',
    r6.status === 0 && w6 && w6.status === 'pending' &&
      tsLast(k6) && tsLast(k6).action === 'skip',
    'exit=' + r6.status + ' W99=' + (w6 ? w6.status : 'ABSENT') +
      ' record=' + JSON.stringify(tsLast(k6) && tsLast(k6).reason));

  const k7 = compliant('wbs-drift');
  fs.writeFileSync(path.join(k7, 'assets/linked-gantt-board/data/milestone-plan.json'), PLAN_FIX('pending', 0));
  run(k7, 'session-start.js'); /* re-snapshot so plan_digest is real */
  fs.appendFileSync(path.join(k7, 'docs/TASK-LOG.md'),
    '\n### 2026-11-28 drift entry (by: selftest)\n- C Check: PASS 1/1 exit_code=0\n- A Act: noted\n');
  const gk7 = gate(k7);
  let sh7 = { notes: [] };
  try { sh7 = JSON.parse(fs.readFileSync(path.join(k7, 'docs/evidence/wbs-shadow.json'), 'utf8')); }
  catch (_) { /* absent */ }
  fs.writeFileSync(path.join(k7, 'assets/linked-gantt-board/data/milestone-plan.json'), PLAN_FIX('done', 100));
  /* keep the original snapshot: the live digest moved away from it, so the
     shadow must stay quiet even though the PDCA tail grew again. */
  fs.appendFileSync(path.join(k7, 'docs/TASK-LOG.md'),
    '\n### 2026-11-28 second entry (by: selftest)\n- C Check: MATCH n/n\n- A Act: fine\n');
  const gk7b = gate(k7);
  PASS('K7: digest drift -> SHADOW note recorded and exit 0 (never blocks); digest move -> shadow quiet',
    gk7.code === 0 && /I17/.test(gk7.out) && /SHADOW WBS-DRIFT/.test(gk7.out) &&
      Array.isArray(sh7.notes) && sh7.notes.length >= 1 &&
      gk7b.code === 0 && !/SHADOW WBS-DRIFT/.test(gk7b.out),
    'drift_exit=' + gk7.code + ' notes=' + (sh7.notes || []).length +
      ' moved_exit=' + gk7b.code + ' ' + ((gk7b.out.match(/I17[^\n]*/) || ['not found'])[0]));

  /* ---- Scenario K8: G9 SCORE coherence (header vs derived + offset) ----- */
  const scoreTl = (handP) => '## Scoreboard\nPASS ' + handP + ' / FAIL 0\n' +
    'Score-baseline (frozen 2026-11-28): fixture offset = 0/0 (frozen).\n\n' +
    '### 2026-11-28 score fixture (by: selftest)\n' +
    '- C Check: PASS 1/1 exit_code=0\n' +
    '- **A** Act: **PASS (pending re-check)**\n\n' +
    'Re-check (main): node scripts/plan-sync.js --check -> 1/1 — PASS\n';
  const sc8 = sandbox('score-coherence');
  writeWbsFull(sc8);
  fs.writeFileSync(path.join(sc8, 'docs/TASK-LOG.md'), scoreTl(1));
  const r8a = run(sc8, 'plan-sync.js', ['--check']);
  fs.writeFileSync(path.join(sc8, 'docs/TASK-LOG.md'), scoreTl(2)); /* tamper: hand bump */
  const r8b = run(sc8, 'plan-sync.js', ['--check']);
  PASS('K8: SCORE coherence row green on an honest header and red on a tampered one (G9 negative control)',
    r8a.status === 0 && /PASS  SCORE coherence/.test(r8a.stdout) &&
      r8b.status === 2 && /FAIL  SCORE coherence/.test(r8b.stdout),
    'honest_exit=' + r8a.status + ' ' + ((r8a.stdout.match(/SCORE coherence[^\n]*/) || ['nf'])[0]) +
      ' || tampered_exit=' + r8b.status + ' ' + ((r8b.stdout.match(/SCORE coherence[^\n]*/) || ['nf'])[0]));

  /* ---- Scenario K9a/b: E5 ccs_probe recon + write-boundary key gate ----- */
  const mkCcsDb = (d, provName) => {
    const { DatabaseSync } = require('node:sqlite');
    const db = new DatabaseSync(path.join(d, 'ccs.db'));
    db.exec('CREATE TABLE providers (id TEXT, name TEXT, is_current INT)');
    db.exec('CREATE TABLE usage_daily_rollups (date TEXT, provider_id TEXT, request_count INT, input_tokens INT, output_tokens INT, cache_read_tokens INT, cache_creation_tokens INT, total_cost_usd TEXT)');
    db.exec('CREATE TABLE proxy_request_logs (created_at INT, provider_id TEXT, input_tokens INT, output_tokens INT, cache_read_tokens INT, cache_creation_tokens INT, total_cost_usd TEXT, session_id TEXT)');
    db.exec('CREATE TABLE session_log_sync (file_path TEXT, last_synced_at INT)');
    db.prepare('INSERT INTO providers VALUES (?,?,1)').run('p1', provName);
    db.prepare('INSERT INTO usage_daily_rollups VALUES (?,?,?,?,?,?,?,?)')
      .run('2026-11-01', 'p1', 2, 1000, 0, 0, 0, '1.00');
    db.prepare('INSERT INTO proxy_request_logs VALUES (?,?,?,?,?,?,?,?)')
      .run(Math.floor(Date.parse('2026-11-01T12:00:00Z') / 1000), 'p1', 2000, 0, 0, 0, '2.00', 'sess-1');
    db.prepare('INSERT INTO session_log_sync VALUES (?,?)').run('<HOME>/x.jsonl', 0);
    db.close();
    return path.join(d, 'ccs.db');
  };
  const k9a = sandbox('ccs-alarm');
  const db9a = mkCcsDb(k9a, 'TestCo');
  const r9a = run(k9a, 'ccs_probe.js', ['--recon', '--db', db9a, '--from', '2026-10-30', '--to', '2026-11-02']);
  let rec9a = null;
  try { rec9a = JSON.parse(fs.readFileSync(path.join(k9a, 'docs/evidence/enhance/ccs-recon/last.json'), 'utf8')); }
  catch (_) { /* absent */ }
  PASS('K9a: mock grain divergence (rollup 1000 vs per-request 2000 tokens) -> ALARM verdict archived (E5/A6)',
    r9a.status === 0 && rec9a && rec9a.overall === 'ALARM' && rec9a.rows &&
      rec9a.rows[0].verdict === 'ALARM' && rec9a.mtime_unchanged === true,
    'exit=' + r9a.status + ' overall=' + (rec9a && rec9a.overall) +
      ' delta=' + JSON.stringify(rec9a && rec9a.rows && rec9a.rows[0].delta));

  const k9b = sandbox('ccs-keygate');
  const db9b = mkCcsDb(k9b, 'sk-0123456789abcdefgh');
  const r9b = run(k9b, 'ccs_probe.js', ['--recon', '--db', db9b, '--from', '2026-10-30', '--to', '2026-11-02']);
  let rec9b = null, leak9b = false;
  try {
    const dir = path.join(k9b, 'docs/evidence/enhance/ccs-recon');
    rec9b = JSON.parse(fs.readFileSync(path.join(dir, 'last.json'), 'utf8'));
    for (const f of fs.readdirSync(dir)) {
      if (/sk-[A-Za-z0-9_-]{16,}/.test(fs.readFileSync(path.join(dir, f), 'utf8'))) leak9b = true;
    }
  } catch (_) { /* absent */ }
  PASS('K9b: key-pattern output -> REFUSED by the write-boundary gate (file+line+pattern only, zero values)',
    r9b.status === 0 && rec9b && rec9b.refused === true && rec9b.verdict === 'REFUSED' &&
      (rec9b.hits || []).length >= 1 && leak9b === false,
    'exit=' + r9b.status + ' refused=' + (rec9b && rec9b.refused) +
      ' hits=' + JSON.stringify(rec9b && rec9b.hits) + ' leaked=' + leak9b);

  /* ---- Scenario K10a-c: I13-a SubagentStop handback budget (E6) --------- */
  const ssRun = (d, payload) => spawnSync(process.execPath,
    [path.join(d, 'scripts', 'handback-check.js'), '--subagent-stop'],
    { env: { ...process.env, AIOPS_ROOT: d, AIOPS_SESSION: 'selftest-' + path.basename(d) },
      input: JSON.stringify(payload), encoding: 'utf8' });
  const mkHandback = (d, agent, nBody) => {
    const dir = path.join(d, 'docs/evidence/handback');
    fs.mkdirSync(dir, { recursive: true });
    const body = [];
    for (let i = 0; i < nBody; i++) body.push('body line ' + (i + 1));
    fs.writeFileSync(path.join(dir, agent + '.md'), body.join('\n') + '\n');
  };
  const lastHb = (d) => {
    try {
      const e = JSON.parse(fs.readFileSync(path.join(d, 'docs/evidence/handback-check.json'), 'utf8')).entries;
      return e[e.length - 1] || null;
    } catch (_) { return null; }
  };
  const k10a = sandbox('hb-substop-over');
  mkHandback(k10a, 'agent-1', 21);
  const r10a = ssRun(k10a, { agent_id: 'agent-1', agent_type: 'general-purpose' });
  PASS('K10a: SubagentStop + over-budget handback -> exit 2 blocks the stop (I13-a negative control)',
    r10a.status === 2 && lastHb(k10a) && lastHb(k10a).verdict === 'FAIL' &&
      lastHb(k10a).source === 'SubagentStop',
    'exit=' + r10a.status + ' verdict=' + JSON.stringify(lastHb(k10a) && lastHb(k10a).verdict) +
      ' body=' + (lastHb(k10a) && lastHb(k10a).body_lines));

  const k10b = sandbox('hb-substop-ok');
  mkHandback(k10b, 'agent-2', 5);
  const r10b = ssRun(k10b, { agent_id: 'agent-2' });
  PASS('K10b: SubagentStop + within-budget handback -> exit 0 (the stop proceeds)',
    r10b.status === 0 && lastHb(k10b) && lastHb(k10b).verdict === 'PASS',
    'exit=' + r10b.status + ' verdict=' + JSON.stringify(lastHb(k10b) && lastHb(k10b).verdict));

  const k10c = sandbox('hb-substop-none');
  const r10c = ssRun(k10c, { agent_id: 'agent-3' });
  PASS('K10c: SubagentStop + no handback file -> three-state SKIP exit 0 (never blocks)',
    r10c.status === 0 && /SKIP/.test(r10c.stdout) && lastHb(k10c) &&
      lastHb(k10c).verdict === 'SKIP',
    'exit=' + r10c.status + ' out=' + ((r10c.stdout || '').trim().slice(0, 60)));

  /* ---- Scenario K11a/b: E8 memory audit + I14 advisory queue ------------- */
  const readReport = (d) => {
    try {
      return fs.readFileSync(path.join(d, 'docs/evidence/enhance/memory-audit.md'), 'utf8');
    } catch (_) { return ''; }
  };
  const k11a = sandbox('mem-audit-over');
  const home11a = path.join(k11a, 'fakehome');
  const mem11a = path.join(home11a, 'mem');
  fs.mkdirSync(mem11a, { recursive: true });
  const idxBody = [];
  for (let i = 0; i < 250; i++) idxBody.push('- [m' + i + '](m' + i + '.md) - topic ' + i);
  fs.writeFileSync(path.join(mem11a, 'MEMORY.md'), idxBody.join('\n') + '\n');
  fs.writeFileSync(path.join(mem11a, 'topic-a.md'), 'TOPIC-MARKER body never copied\n');
  const r11a = run(k11a, 'memory-audit.js', ['--home', home11a, '--memory-dir', mem11a]);
  const rep11a = readReport(k11a);
  PASS('K11a: over-cap MEMORY.md index (250 lines) -> compression queue row AND exit 0 (I14 negative control: never blocks)',
    r11a.status === 0 && /Compression queue/.test(rep11a) && /MEMORY\.md/.test(rep11a) &&
      /lines=250>200/.test(rep11a) && /TOPIC-MARKER/.test(rep11a) === false &&
      !rep11a.includes(k11a) && /<ROOT>/.test(rep11a),
    'exit=' + r11a.status + ' ' + ((rep11a.match(/Verdict:[^\n]*/) || ['nf'])[0]) +
      ' queue_row=' + ((rep11a.match(/\| [^\n]*MEMORY\.md[^\n]*/) || ['nf'])[0]).slice(0, 90) +
      ' redacted=' + !rep11a.includes(k11a));

  const k11b = sandbox('mem-audit-four');
  const home11b = path.join(k11b, 'fakehome');
  fs.mkdirSync(path.join(home11b, '.claude'), { recursive: true });
  fs.writeFileSync(path.join(home11b, '.claude', 'CLAUDE.md'), '# user claude\none line\n');
  fs.writeFileSync(path.join(k11b, 'CLAUDE.md'), '# package claude\n');
  const mem11b = path.join(home11b, 'mem');
  fs.mkdirSync(mem11b, { recursive: true });
  fs.writeFileSync(path.join(mem11b, 'MEMORY.md'), '- [a](a.md) - a\n');
  fs.writeFileSync(path.join(mem11b, 'a.md'), 'TOPIC-MARKER body never copied\n');
  const am11b = path.join(home11b, '.claude', 'agent-memory', 'agent-x');
  fs.mkdirSync(am11b, { recursive: true });
  fs.writeFileSync(path.join(am11b, 'MEMORY.md'), '- [b](b.md) - b\n');
  const wf11b = path.join(home11b, '.claude', 'workflows');
  fs.mkdirSync(wf11b, { recursive: true });
  fs.writeFileSync(path.join(wf11b, 'wf1.js'), 'export const meta = { name: "wf" };\n');
  const r11b = run(k11b, 'memory-audit.js', ['--home', home11b, '--memory-dir', mem11b]);
  const rep11b = readReport(k11b);
  const sec11b = ['## 1. CLAUDE.md', '## 2. auto memory', '## 3. agent-memory/', '## 4. workflows/']
    .filter((h) => rep11b.includes(h)).length;
  PASS('K11b: four-surface fixture under cap -> 4 sections, empty queue, names only (contents never copied)',
    r11b.status === 0 && sec11b === 4 && /\(none\)/.test(rep11b) && /wf1\.js/.test(rep11b) &&
      /agent-x\/MEMORY\.md/.test(rep11b) && /topic files: n=1/.test(rep11b) &&
      /TOPIC-MARKER/.test(rep11b) === false,
    'exit=' + r11b.status + ' sections=' + sec11b + ' ' + ((rep11b.match(/Verdict:[^\n]*/) || ['nf'])[0]));

  /* ---- Scenario E3: context-gate shadow probe (R1, never blocks) -------- */
  const e3 = sandbox('ctx-probe');
  fs.writeFileSync(path.join(e3, 't.jsonl'),
    JSON.stringify({ type: 'assistant', message: { usage: { input_tokens: 1000,
      cache_read_input_tokens: 2000, cache_creation_input_tokens: 500, output_tokens: 10 } } }) + '\n' +
    JSON.stringify({ type: 'user', message: { content: 'x' } }) + '\n' +
    JSON.stringify({ type: 'assistant', message: { usage: { input_tokens: 1500,
      cache_read_input_tokens: 2500, cache_creation_input_tokens: 600, output_tokens: 20 } } }) + '\n');
  const re1 = run(e3, 'context-gate.js', ['--probe', 't.jsonl']);
  let pe1 = null;
  try { pe1 = JSON.parse(fs.readFileSync(
    path.join(e3, 'docs/evidence/enhance/context-probe/last.json'), 'utf8')); } catch (_) { /* absent */ }
  PASS('E3: measured total = last usage block sum (gate-grade readout, advisory fields labeled)',
    re1.status === 0 && pe1 && pe1.measured && pe1.measured.total === 1500 + 2500 + 600 &&
      /ADVISORY-ONLY/.test((pe1.estimate && pe1.estimate.grade) || '') &&
      /UNVERIFIED-community/.test((pe1.advisory && pe1.advisory.grade) || ''),
    'exit=' + re1.status + ' total=' + ((pe1 && pe1.measured && pe1.measured.total) || 'ABSENT'));
  const re2 = run(e3, 'context-gate.js', ['--probe', 'missing.jsonl']);
  let pe2 = null;
  try { pe2 = JSON.parse(fs.readFileSync(
    path.join(e3, 'docs/evidence/enhance/context-probe/last.json'), 'utf8')); } catch (_) { /* absent */ }
  PASS('E3: missing transcript -> absence-safe record and exit 0 (never blocks)',
    re2.status === 0 && pe2 && pe2.measured === null && pe2.transcript_exists === false,
    'exit=' + re2.status + ' measured=' + (pe2 ? String(pe2.measured) : 'ABSENT'));
  const e3b = compliant('i11-shadow');
  fs.mkdirSync(path.join(e3b, 'docs/evidence/enhance/context-probe'), { recursive: true });
  fs.writeFileSync(path.join(e3b, 'docs/evidence/enhance/context-probe/last.json'),
    JSON.stringify({ at: new Date().toISOString(), measured: { total: 999999999,
      input: 1, cache_read: 2, cache_creation: 3 }, verdict: 'SHADOW' }));
  const ge3 = gate(e3b);
  PASS('E3: I11 reports SHADOW UNCERTAIN and the gate still exits 0 at absurd totals',
    ge3.code === 0 && /I11/.test(ge3.out) && /SHADOW/.test(ge3.out) &&
      /999999999/.test(ge3.out) && /never blocks/.test(ge3.out),
    'exit=' + ge3.code + ' ' + ((ge3.out.match(/I11[^\n]*/) || ['not found'])[0]).slice(0, 100));

  console.log('\nDISCIPLINE SELFTEST: ' + (total - failures) + '/' + total + ' passed' +
    (failures ? '  RESULT: FAIL' : '  RESULT: PASS'));
} finally {
  try { fs.rmSync(TMP, { recursive: true, force: true }); } catch (_) { /* best effort */ }
}
process.exit(failures ? 1 : 0);
