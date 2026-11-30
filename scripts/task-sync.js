#!/usr/bin/env node
/**
 * BACKGROUND: E15 (human spec 2026-11-28). The WBS must advance without the
 * main session remembering to: the native task system (TaskCreate/TaskUpdate)
 * fires TaskCreated/TaskCompleted hook events, this script parses the W-number
 * out of task_subject and auto-runs plan-sync --set against the three stores.
 * The write is a side effect of the task lifecycle ("embedded in the existing
 * flow"), never a Stop-time nag.
 * CONDITIONS: Node >= 18, stdlib only. Root = AIOPS_ROOT or parent of scripts/.
 * Reads the hook JSON on stdin: {hook_event_name, task_id, task_subject, ...}
 * (fact-lock F1: TaskCreated/TaskCompleted carry task_id + task_subject).
 * Mapping: TaskCreated -> W<N>:in_progress, TaskCompleted -> W<N>:done.
 * Record-only per the human spec: a subject without a W-number is logged and
 * skipped; a write failure is logged plus an I16 bypass record; the hook never
 * blocks (always exit 0). In a session without the Task tools the event never
 * fires (fact-lock F3) - presence-gated, zero cost.
 * Every action is appended to docs/evidence/task-sync.json (append-only).
 * VERSION: 1.0.0 - E15 native task-event WBS write-back.
 */
'use strict';
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');

const ROOT = process.env.AIOPS_ROOT || path.resolve(__dirname, '..');
const EVID = path.join(ROOT, 'docs/evidence');
const STORE = path.join(EVID, 'task-sync.json');
const GATE_REPORT = path.join(EVID, 'gate-report.json');

function readStdin() {
  try { return fs.readFileSync(0, 'utf8'); } catch (_) { return ''; }
}
function appendRecord(rec) {
  try {
    fs.mkdirSync(EVID, { recursive: true });
    let doc = { schema: 'ai-project-ops.task-sync/1.0', entries: [] };
    if (fs.existsSync(STORE)) {
      try { doc = JSON.parse(fs.readFileSync(STORE, 'utf8')); } catch (_) { /* restart */ }
      if (!Array.isArray(doc.entries)) doc.entries = [];
    }
    doc.entries.push(rec);
    fs.writeFileSync(STORE, JSON.stringify(doc, null, 2) + '\n');
    return true;
  } catch (e) { rec.write_error = e.message; return false; }
}
function bypassI16(kind) {
  /* I16 convention: degraded runs append to gate-report.json bypass[] first. */
  try {
    let doc = { bypass: [] };
    if (fs.existsSync(GATE_REPORT)) {
      try { doc = JSON.parse(fs.readFileSync(GATE_REPORT, 'utf8')); } catch (_) { /* restart */ }
      if (!Array.isArray(doc.bypass)) doc.bypass = [];
    }
    doc.bypass.push({ at: new Date().toISOString(),
      session_id: process.env.AIOPS_SESSION || null, env: 'task-sync', kind });
    fs.writeFileSync(GATE_REPORT, JSON.stringify(doc, null, 2) + '\n');
    return true;
  } catch (_) { return false; }
}

function main() {
  let input = {};
  try { input = JSON.parse(readStdin() || '{}') || {}; } catch (_) { input = {}; }
  const event = String(input.hook_event_name || process.env.AIOPS_TASK_EVENT || '');
  const subject = String(input.task_subject || '');
  const taskId = input.task_id === undefined ? null : String(input.task_id);
  const base = { at: new Date().toISOString(), event, task_id: taskId, subject };

  if (event !== 'TaskCreated' && event !== 'TaskCompleted') {
    appendRecord(Object.assign({}, base, { action: 'ignore', reason: 'not a task event' }));
    return 0;
  }
  const m = /\bW(\d+)\b/.exec(subject);
  if (!m) {
    appendRecord(Object.assign({}, base, { action: 'skip', reason: 'no W-number in task_subject' }));
    console.log('TASK-SYNC SKIP :: no W-number in task_subject (recorded, never blocks)');
    return 0;
  }
  const id = 'W' + m[1];
  const arg = event === 'TaskCompleted' ? id + ':done' : id + ':in_progress';
  const r = spawnSync(process.execPath,
    [path.join(ROOT, 'scripts', 'plan-sync.js'), '--set', arg],
    { encoding: 'utf8', env: process.env });
  const ok = r.status === 0;
  if (ok) {
    appendRecord(Object.assign({}, base, { action: 'set', arg, result: 'ok' }));
    console.log('TASK-SYNC OK :: ' + event + ' -> plan-sync --set ' + arg);
  } else {
    appendRecord(Object.assign({}, base, { action: 'set', arg, result: 'fail',
      error: ((r.stdout || '') + (r.stderr || '')).trim().slice(0, 300) }));
    bypassI16('task-sync-write-fail');
    console.log('TASK-SYNC WRITE-FAILED :: ' + arg + ' (recorded + I16 bypass; never blocks)');
  }
  return 0;
}

try { process.exit(main()); }
catch (e) {
  try { appendRecord({ at: new Date().toISOString(), action: 'error', error: e.message }); } catch (_) {}
  process.exit(0); /* fail-open: a broken sync must never block the task system */
}
