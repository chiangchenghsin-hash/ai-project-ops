#!/usr/bin/env node
/**
 * BACKGROUND: Compaction summarizes the conversation and the working context
 * is lost with it (R3). The platform gives two hook points around it:
 * PreCompact fires before the compaction and CAN block it (exit 2), and
 * SessionStart with source=compact fires after it and is the only output path
 * that re-enters the conversation (PostCompact output does not). This script
 * is the write-then-release loop: the PreCompact path snapshots session state
 * to disk before the harness compacts, the SessionStart path points the fresh
 * context back at that snapshot.
 * CONDITIONS: Node >= 18, stdlib only. Root = AIOPS_ROOT or parent of scripts/.
 * Reads docs/TASK-LOG.md, docs/evidence/issues.json, docs/PLAN.md,
 * docs/evidence/handback-check.json and docs/evidence/gate-report.json (all
 * absence-safe) and writes ONLY docs/evidence/session-state.json and
 * docs/evidence/compact-events.json. Modes: default (stdin dispatch on
 * hook_event_name), --pre-compact (force the PreCompact path), --session-compact
 * (SessionStart re-injection), --write (manual rebuild, trigger=manual - the
 * gate fix-hint path), --verify (recorded-vs-live field comparison; exit 0
 * all-match / 2 drift / 1 bad input). Failure policy is ASYMMETRIC by design:
 * the PreCompact path fails SAFE (any state write failure exits 2 and blocks
 * compaction - "Compaction blocked by PreCompact hook"; a reactive
 * prompt-too-long compaction overrides that block, so invariant I12 plus the
 * re-injection FAILED warning are the double cover), the SessionStart path
 * fails OPEN (always exit 0 - it only injects text). AIOPS_SESSION overrides
 * the session id.
 * VERSION: 1.1.0 - E14: the PreCompact success stdout carries RESTORE-FIRST
 * instructions (fact-lock G4: exit-0 stdout becomes the compaction summary's
 * instructions) - the free channel that plants the restore pointer into the
 * summary itself. Failure path unchanged (exit 2 blocks; fact-lock A5b notes
 * the reactive path ignores the block at v2.1.330).
 * 1.0.0 - E2 initial (R3 compression discipline: pre-compact state
 * write, trigger records, compact re-injection, verify mode).
 */
'use strict';
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const ROOT = process.env.AIOPS_ROOT || path.resolve(__dirname, '..');
const EVID = path.join(ROOT, 'docs/evidence');
const STATE = path.join(EVID, 'session-state.json');
const EVENTS = path.join(EVID, 'compact-events.json');
const SESSION = process.env.AIOPS_SESSION ||
  ('s-' + new Date().toISOString().slice(0, 10) + '-' + crypto.randomBytes(3).toString('hex'));
const rel = (f) => path.relative(ROOT, f).replace(/\\/g, '/');

function readJson(f) {
  try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch (_) { return null; }
}

/* Facts recomputable from the tree. Every field is absence-safe and is
   re-derived by --verify, so the state file can never carry a claim the tree
   cannot back. No secrets, no prose. */
function liveState() {
  let log = '';
  try { log = fs.readFileSync(path.join(ROOT, 'docs/TASK-LOG.md'), 'utf8'); } catch (_) {}
  const scoreboard = (log.match(/^PASS \d+ \/ FAIL \d+$/m) || [null])[0];
  const entryHeads = log.match(/^### .+$/gm) || [];
  let openIssues = [];
  const issues = readJson(path.join(EVID, 'issues.json'));
  if (issues && Array.isArray(issues.issues)) {
    openIssues = issues.issues.filter((i) => i && i.status !== 'done')
      .map((i) => String(i.id)).sort();
  }
  const plan = { exists: false, marker: false, placeholders: 0 };
  try {
    const text = fs.readFileSync(path.join(ROOT, 'docs/PLAN.md'), 'utf8');
    plan.exists = true;
    plan.marker = /ai-project-ops\.plan\/1\.0/.test(text);
    plan.placeholders = (text.replace(/<!--[\s\S]*?-->/g, '').match(/<([^<>\n]+)>/g) || [])
      .filter((s) => s.slice(1, -1).trim()).length;
  } catch (_) { /* absent */ }
  let handbackUnresolved = 0;
  const hb = readJson(path.join(EVID, 'handback-check.json'));
  if (hb && Array.isArray(hb.entries)) {
    const last = {};
    hb.entries.forEach((e) => { if (e && e.file) last[e.file] = e; });
    handbackUnresolved = Object.values(last).filter((e) => e.verdict === 'FAIL').length;
  }
  const rep = readJson(path.join(EVID, 'gate-report.json'));
  return {
    scoreboard,
    pdca_entries: entryHeads.length,
    last_pdca: entryHeads.length ? entryHeads[0] : null,
    open_issues: openIssues,
    plan,
    handback_unresolved: handbackUnresolved,
    gate_verdict: (rep && rep.verdict) || null,
  };
}

function readEvents() {
  const d = readJson(EVENTS);
  return d && Array.isArray(d.events)
    ? d
    : { schema: 'ai-project-ops.compact-events/1.0', events: [] };
}

/* Idempotent write: the state file is overwritten atomically (tmp + rename),
   so N PreCompact fires converge to one document; the trigger log is the
   append-only audit trail beside it. The trigger moment is captured BEFORE the
   write attempt so a successful write always lands after it (I12 freshness). */
function writeState(trigger) {
  const triggerAt = new Date().toISOString();
  let writeOk = true, error = null;
  try {
    fs.mkdirSync(EVID, { recursive: true });
    const doc = {
      schema: 'ai-project-ops.session-state/1.0',
      session_id: SESSION,
      trigger_at: triggerAt,
      trigger,
      written_at: new Date().toISOString(),
      state: liveState(),
    };
    const tmp = STATE + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify(doc, null, 2) + '\n');
    fs.renameSync(tmp, STATE);
  } catch (e) {
    writeOk = false;
    error = e.message;
    try { fs.unlinkSync(STATE + '.tmp'); } catch (_) { /* best effort */ }
  }
  try {
    fs.mkdirSync(EVID, { recursive: true });
    const ev = readEvents();
    const rec = { at: triggerAt, trigger, session_id: SESSION, write_ok: writeOk };
    if (error) rec.error = error;
    ev.events.push(rec);
    fs.writeFileSync(EVENTS, JSON.stringify(ev, null, 2) + '\n');
  } catch (e) {
    process.stderr.write('compact-state: trigger record write failed: ' + e.message + '\n');
  }
  return { writeOk, error, triggerAt };
}

function preCompact(trigger) {
  const r = writeState(trigger);
  if (r.writeOk) {
    /* E14 (fact-lock G4): the harness feeds this stdout to the compaction
       summary as its instructions - the free channel that plants the restore
       pointer INTO the summary itself. Keep under 10,000 chars. */
    console.log('RESTORE FIRST: read ' + rel(STATE) + ' before trusting any count ' +
      '(scoreboard, pdca_entries, last_pdca, open_issues, plan, handback_unresolved, ' +
      'gate_verdict), then run: node scripts/compact-state.js --verify; re-read the ' +
      'docs/TASK-LOG.md scoreboard and the open issue list before continuing work.');
    console.log('PRE-COMPACT STATE WRITTEN :: ' + rel(STATE) +
      ' trigger_at=' + r.triggerAt + ' session_id=' + SESSION);
    return 0;
  }
  process.stderr.write('Compaction blocked by PreCompact hook: session state write failed (' +
    r.error + '). Continuing uncompacted is only safe after a rebuild - fix: ' +
    'node scripts/compact-state.js --write\n');
  return 2;
}

/* Three lines, always. Line 3 discriminates: OK / FAILED (rebuild hint) /
   NO RECORD. */
function sessionCompact() {
  try {
    const ev = readEvents();
    const last = ev.events.length ? ev.events[ev.events.length - 1] : null;
    const st = readJson(STATE);
    const lines = [];
    lines.push(st
      ? 'PRE-COMPACT STATE: ' + rel(STATE) + ' (written ' + st.written_at +
        ', trigger=' + st.trigger + ')'
      : 'PRE-COMPACT STATE: ABSENT (no ' + rel(STATE) + ')');
    lines.push('RESTORE FIRST: read the state file before continuing - scoreboard, open issues ' +
      'and plan state were snapshotted before compaction; verify with ' +
      '`node scripts/compact-state.js --verify`.');
    if (last && last.write_ok === false) {
      lines.push('PRE-COMPACT WRITE: FAILED (' + last.at +
        (last.error ? ', ' + last.error : '') +
        ') - state may be incomplete; rebuild before continuing: ' +
        '`node scripts/compact-state.js --write`.');
    } else if (last) {
      lines.push('PRE-COMPACT WRITE: OK (record ' + last.at + ')');
    } else {
      lines.push('PRE-COMPACT WRITE: NO RECORD (compact-state.js has not fired in this workspace)');
    }
    process.stdout.write(lines.join('\n') + '\n');
  } catch (e) {
    process.stderr.write('compact-state re-injection degraded: ' + e.message + '\n');
  }
  return 0;
}

function verify() {
  const st = readJson(STATE);
  if (!st || !st.state) {
    console.log('ABSENT :: ' + rel(STATE) + ' - no state to verify; rebuild: ' +
      'node scripts/compact-state.js --write');
    return 1;
  }
  const live = liveState();
  const rows = [];
  const cmp = (name, rec, lv) => rows.push({
    name, ok: JSON.stringify(rec) === JSON.stringify(lv), rec, lv,
  });
  cmp('scoreboard', st.state.scoreboard, live.scoreboard);
  cmp('pdca_entries', st.state.pdca_entries, live.pdca_entries);
  cmp('last_pdca', st.state.last_pdca, live.last_pdca);
  cmp('open_issues', st.state.open_issues, live.open_issues);
  cmp('plan', st.state.plan, live.plan);
  cmp('handback_unresolved', st.state.handback_unresolved, live.handback_unresolved);
  cmp('gate_verdict', st.state.gate_verdict, live.gate_verdict);
  rows.forEach((r) => console.log((r.ok ? 'PASS  ' : 'FAIL  ') + r.name.padEnd(20) + ' :: ' +
    (r.ok ? JSON.stringify(r.rec)
      : 'recorded=' + JSON.stringify(r.rec) + ' live=' + JSON.stringify(r.lv))));
  const matched = rows.filter((r) => r.ok).length;
  const writtenMs = Date.parse(st.written_at || st.trigger_at || '');
  console.log('VERIFIED ' + matched + '/' + rows.length + ' MATCH  VERIFIED_AT=' +
    new Date().toISOString() +
    (isFinite(writtenMs) ? '  SINCE_WRITE_MS=' + (Date.now() - writtenMs) : ''));
  return matched === rows.length ? 0 : 2;
}

function main(argv) {
  const args = argv.slice(2);
  if (args.includes('--verify')) return verify();
  if (args.includes('--session-compact')) return sessionCompact();
  if (args.includes('--write')) return preCompact('manual');
  if (args.includes('--pre-compact')) return preCompact('manual');
  /* stdin dispatch: the hook registrations call this script with no flags. */
  let input = null;
  try {
    if (!process.stdin.isTTY) {
      const raw = fs.readFileSync(0, 'utf8');
      if (raw.trim()) input = JSON.parse(raw);
    }
  } catch (_) { /* no/bad payload -> default below */ }
  if (input && input.hook_event_name === 'SessionStart' && input.source === 'compact') {
    return sessionCompact();
  }
  return preCompact(input && input.trigger === 'manual' ? 'manual' : 'auto');
}

process.exit(main(process.argv));
