#!/usr/bin/env node
/**
 * BACKGROUND: R2 (E1) - subagent handbacks used to return unbounded chat
 * bodies; the evidence cap was prose ("Report <= N lines"). This checker makes
 * the budget machine-verifiable: it counts the handback's chat-body lines,
 * appends a verdict every run, and (--reject) records the rejection in the
 * issue ledger so the return-and-resubmit trace is mandatory. The discipline
 * gate's I13 blocks while the last verdict per file is FAIL.
 * CONDITIONS: Node >= 18, stdlib only. Root = AIOPS_ROOT or parent of scripts/.
 * Usage: node scripts/handback-check.js <handback-file> [--budget N] [--reject]
 * Body-line rule (identical to the brief template): non-blank lines minus pure
 * evidence-pointer lines - a line starting with "evidence:" or a single bare
 * path/URL token (docs/ assets/ scripts/ tools/ references/ templates/ tests/
 * hooks/ .research/ prefixes, or http(s)://). Budget default 20
 * (evidence_budget_lines in the brief). Every run APPENDS
 * {at, file, budget, body_lines, pointer_lines, verdict} to
 * docs/evidence/handback-check.json; a later PASS entry for the same file
 * resolves an earlier FAIL (I13 keys on the last entry per file).
 * Exit: 0 within budget, 2 over budget (handback rejected), 1 bad input.
 * --subagent-stop (I13-a, E6): SubagentStop hook entry - reads the hook JSON
 * on stdin (agent_id / handback_file), resolves the handback file, then runs
 * the same budget check so an over-budget handback blocks the subagent stop
 * (exit 2). Missing target/file = three-state SKIP, exit 0.
 * VERSION: 1.1.0 - I13-a --subagent-stop mount (E6).
 * 1.0.0 - initial (E1).
 */
'use strict';
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');

const ROOT = process.env.AIOPS_ROOT || path.resolve(__dirname, '..');
const p = (f) => path.join(ROOT, f);

const isPointer = (line) => {
  const t = line.trim();
  if (!t) return false;
  if (/^evidence\s*:/i.test(t)) return true;
  return /^(?:https?:\/\/\S+|(?:docs|assets|scripts|tools|references|templates|tests|hooks|\.research)\/\S+)$/.test(t);
};

function nextIssueId() {
  try {
    const data = JSON.parse(fs.readFileSync(p('docs/evidence/issues.json'), 'utf8'));
    const max = (data.issues || []).reduce((m, x) => {
      const n = /^I-(\d+)$/.exec(x.id || '');
      return n ? Math.max(m, Number(n[1])) : m;
    }, 0);
    return 'I-' + String(max + 1).padStart(3, '0');
  } catch (_) { return 'I-001'; }
}

function recordIssue(file, body, budget) {
  const id = nextIssueId();
  const r = spawnSync(process.execPath, [path.join(ROOT, 'scripts', 'issue.js'), 'add',
    '--id', id,
    '--title', 'Handback rejected over evidence budget: ' + file + ' (' + body + '>' + budget + ' body lines) - re-submit within budget',
    '--source', 'ai-session'], { encoding: 'utf8' });
  if (r.status === 0) {
    console.log('ISSUE-RECORDED ' + id + ' :: ' + (r.stdout || '').trim());
  } else {
    process.stderr.write('issue record failed (exit ' + r.status + '): ' + (r.stderr || r.stdout || '') + '\n');
    process.exitCode = 1;
  }
}

function main() {
  const argv = process.argv.slice(2);
  let file = null, budget = 20, reject = false, subStop = false;
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--budget') { budget = Number(argv[++i]); }
    else if (a === '--reject') { reject = true; }
    else if (a === '--subagent-stop') { subStop = true; }
    else if (!a.startsWith('--') && !file) { file = a; }
    else { process.stderr.write('unknown argument: ' + a + '\n'); return 1; }
  }
  if (subStop) {
    /* I13-a (E6, fact-lock G5): SubagentStop hook entry - the subagent may not
       finish while its handback is over budget. Discovery order: the hook JSON
       on stdin (agent_id / agent_type / handback_file) ->
       payload.handback_file, else docs/evidence/handback/<agent_id>.md. A
       missing target is a three-state SKIP (exit 0), never a block: there is
       no file handback to police. */
    let j = {};
    try { j = JSON.parse(fs.readFileSync(0, 'utf8') || '{}') || {}; } catch (_) { j = {}; }
    const cand = j.handback_file ||
      (j.agent_id ? path.join('docs/evidence/handback', j.agent_id + '.md') : null);
    const skip = (why) => {
      const storeP = p('docs/evidence/handback-check.json');
      let store = { schema: 'ai-project-ops.handback-check/1.0', entries: [] };
      try {
        const cur = JSON.parse(fs.readFileSync(storeP, 'utf8'));
        if (Array.isArray(cur.entries)) store = cur;
      } catch (_) { /* fresh */ }
      store.entries.push({ at: new Date().toISOString(), file: cand || null,
        budget, body_lines: 0, pointer_lines: 0, verdict: 'SKIP',
        action: 'subagent-stop skip', source: 'SubagentStop' });
      try {
        fs.mkdirSync(path.dirname(storeP), { recursive: true });
        fs.writeFileSync(storeP, JSON.stringify(store, null, 2) + '\n');
      } catch (_) { /* best effort */ }
      console.log('SKIP :: ' + why + ' (three-state, the stop is not blocked)');
      return 0;
    };
    if (!cand) return skip('no handback target in hook payload and no agent_id');
    file = path.isAbsolute(cand) ? cand : path.join(ROOT, cand);
    if (!fs.existsSync(file)) return skip('no handback file at ' + cand);
  }
  if (!file || !Number.isFinite(budget) || budget < 1) {
    process.stderr.write('usage: handback-check.js <handback-file> [--budget N] [--reject] | --subagent-stop\n');
    return 1;
  }
  let text;
  try { text = fs.readFileSync(path.resolve(file), 'utf8'); }
  catch (e) { process.stderr.write('cannot read handback file: ' + e.message + '\n'); return 1; }

  const lines = text.split(/\r?\n/);
  let body = 0, pointers = 0;
  lines.forEach((line) => {
    if (!line.trim()) return;
    if (isPointer(line)) { pointers++; return; }
    body++;
  });
  const verdict = body <= budget ? 'PASS' : 'FAIL';

  const storeP = p('docs/evidence/handback-check.json');
  let store = { schema: 'ai-project-ops.handback-check/1.0', entries: [] };
  try {
    const cur = JSON.parse(fs.readFileSync(storeP, 'utf8'));
    if (Array.isArray(cur.entries)) store = cur;
  } catch (_) { /* fresh */ }
  store.entries.push({ at: new Date().toISOString(), file, budget,
    body_lines: body, pointer_lines: pointers, verdict,
    source: subStop ? 'SubagentStop' : 'cli',
    action: reject && verdict === 'FAIL' ? 'rejected' : '' });
  try {
    fs.mkdirSync(path.dirname(storeP), { recursive: true });
    fs.writeFileSync(storeP, JSON.stringify(store, null, 2) + '\n');
  } catch (e) { process.stderr.write('verdict store write failed: ' + e.message + '\n'); }

  console.log(verdict + ' :: ' + file + ' :: body=' + body + '/' + budget +
    ' pointers_excluded=' + pointers);
  if (verdict === 'FAIL') {
    console.log('fix: trim the chat body to ' + budget + ' lines or move bulk evidence to a file and cite it via evidence_pointer');
    if (reject) recordIssue(file, body, budget);
    return 2;
  }
  return 0;
}

try { process.exit(main()); }
catch (e) {
  process.stderr.write('handback-check crashed (fail-open): ' + e.message + '\n');
  process.exit(1);
}
