#!/usr/bin/env node
/**
 * BACKGROUND: R4/E8 (human ruling D-5; fact-lock C4). Four memory surfaces
 * feed a session's context: CLAUDE.md files, auto memory (MEMORY.md index +
 * topic files), .claude/agent-memory/ (per-subagent MEMORY.md indexes) and
 * .claude/workflows/ (dynamic .js workflows that spawn subagents). The
 * platform loads only the first 200 lines / 25KB of an index MEMORY.md,
 * whichever comes first; topic files are read on demand with no such cap;
 * a CLAUDE.md is whole-read up to 4 MiB. This audit inventories the four
 * surfaces and turns any over-cap index into a compression-queue suggestion
 * (invariant I14, ADVISORY). It never blocks and never copies memory
 * contents - metrics and file names only.
 * CONDITIONS: Node >= 18, stdlib only. Root = --root or AIOPS_ROOT or the
 * parent of scripts/. Home = --home or os.homedir(). The auto-memory dir is
 * derived as <home>/.claude/projects/<slug>/memory with slug = every root
 * character outside [A-Za-z0-9_-] replaced by '-' (live evidence:
 * f:\Papaer\ai-project-ops -> f--Papaer-ai-project-ops). Read-only over
 * every surface; the only write is the report, itself key-pattern gated
 * (E3/E5 write-boundary precedent): any hit -> REFUSED stub carrying
 * pattern name + line numbers only, never a value. Paths redact to
 * <ROOT>/<HOME>. Advisory outcomes all exit 0; tool errors exit 1.
 * Modes:
 *   (default)        audit + write docs/evidence/enhance/memory-audit.md
 *   --root DIR       package root
 *   --home DIR       user home (fixture isolation)
 *   --memory-dir DIR auto-memory dir override
 *   --out FILE       report path (default <root>/docs/evidence/enhance/memory-audit.md)
 * VERSION: 1.0.0 - E8 four-surface memory audit + I14 advisory compression
 * queue (index cap 200 lines / 25KB; never blocks).
 */
'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');

const KEY_PATTERNS = [
  ['sk-openai-style', /\bsk-[A-Za-z0-9_-]{16,}/g],
  ['aws-access-key', /\bAKIA[0-9A-Z]{8,}/g],
  ['github-token', /\bghp_[A-Za-z0-9]{16,}/g],
  ['slack-token', /\bxox[baprs]-[A-Za-z0-9-]{8,}/g],
  ['bearer-token', /\bBearer\s+[A-Za-z0-9._-]{16,}/g],
  ['key-assign', /\b(?:key|token|secret|api_key|apikey)["']?\s*[:=]\s*["']?[A-Za-z0-9_-]{16,}/gi],
];
const INDEX_LINES_CAP = 200;
const INDEX_BYTES_CAP = 25 * 1024;
const CLAUDE_MD_BYTES_CAP = 4 * 1024 * 1024;

function arg(argv, name, dflt) {
  const i = argv.indexOf(name);
  return i !== -1 && argv[i + 1] ? argv[i + 1] : dflt;
}
function slugFor(root) {
  return root.split('').map((c) => (/[A-Za-z0-9_-]/.test(c) ? c : '-')).join('');
}
function scanKeys(serialized) {
  const hits = [];
  const lines = serialized.split('\n');
  for (const [name, re] of KEY_PATTERNS) {
    for (let i = 0; i < lines.length; i++) {
      re.lastIndex = 0;
      if (re.test(lines[i])) hits.push({ pattern: name, line: i + 1 });
    }
  }
  return hits;
}

function makeRedactor(root, home) {
  const r = String(root || '');
  const h = String(home || '');
  return function redact(p) {
    if (!p) return p;
    let s = String(p);
    if (r && s.toLowerCase().startsWith(r.toLowerCase())) s = '<ROOT>' + s.slice(r.length);
    else if (h && s.toLowerCase().startsWith(h.toLowerCase())) s = '<HOME>' + s.slice(h.length);
    s = s.replace(/^[A-Za-z]:[\\/](Users|home)[\\/][^\\/]+/i, '<HOME>')
      .replace(/^\/(Users|home)\/[^/]+/i, '<HOME>');
    return s.replace(/\\+/g, '/');
  };
}

function fileInfo(p) {
  try {
    const st = fs.statSync(p);
    if (!st.isFile()) return { path: p, exists: false, reason: 'not-a-file' };
    const text = fs.readFileSync(p, 'utf8');
    const lines = text === '' ? 0
      : text.split('\n').length - (text.endsWith('\n') ? 1 : 0);
    return { path: p, exists: true, lines, bytes: st.size };
  } catch (e) {
    return { path: p, exists: false, reason: e.code || 'error' };
  }
}

function dirInventory(p) {
  try {
    const st = fs.statSync(p);
    if (!st.isDirectory()) return { path: p, exists: false, reason: 'not-a-directory' };
    const files = [];
    const walk = (rel) => {
      const abs = rel ? path.join(p, rel) : p;
      for (const e of fs.readdirSync(abs, { withFileTypes: true })) {
        const r = rel ? rel + '/' + e.name : e.name;
        if (e.isDirectory()) walk(r);
        else if (e.isFile()) {
          try {
            files.push({ name: r, bytes: fs.statSync(path.join(abs, e.name)).size });
          } catch (_) { /* unreadable entry: count it, size unknown */ files.push({ name: r, bytes: -1 }); }
        }
      }
    };
    walk('');
    return { path: p, exists: true, files };
  } catch (e) {
    return { path: p, exists: false, reason: e.code || 'error' };
  }
}

function indexQueueRow(info, label, redact) {
  if (!info.exists) return null;
  const over = [];
  if (info.lines > INDEX_LINES_CAP) over.push('lines=' + info.lines + '>' + INDEX_LINES_CAP);
  if (info.bytes > INDEX_BYTES_CAP) over.push('bytes=' + info.bytes + '>' + INDEX_BYTES_CAP);
  if (!over.length) return null;
  return {
    file: redact(info.path), lines: info.lines, bytes: info.bytes,
    over: over.join(','), suggest: 'compress index to <=' + INDEX_LINES_CAP + ' lines / <=25KB',
  };
}

function fmtInfo(info, redact, capsNote) {
  const p = redact(info.path);
  if (!info.exists) return '- ' + p + ' :: absent';
  return '- ' + p + ' :: present lines=' + info.lines + ' bytes=' + info.bytes +
    (capsNote ? ' ' + String(capsNote).trim() : '');
}

function main(argv) {
  const at = new Date().toISOString();
  const root = path.resolve(arg(argv, '--root',
    process.env.AIOPS_ROOT || path.resolve(__dirname, '..')));
  const home = path.resolve(arg(argv, '--home', os.homedir()));
  const memDir = path.resolve(arg(argv, '--memory-dir',
    path.join(home, '.claude', 'projects', slugFor(root), 'memory')));
  const out = path.resolve(arg(argv, '--out',
    path.join(root, 'docs/evidence/enhance/memory-audit.md')));
  const redact = makeRedactor(root, home);
  const queue = [];
  const sections = [];

  /* Surface 1: CLAUDE.md (package root + user-global). */
  const claudeLines = [];
  let claudePresent = 0;
  for (const p of [path.join(root, 'CLAUDE.md'), path.join(home, '.claude', 'CLAUDE.md')]) {
    const info = fileInfo(p);
    if (info.exists) claudePresent++;
    let note = '';
    if (info.exists) {
      const notes = [];
      if (info.lines > INDEX_LINES_CAP) notes.push('(advisory: over ' + INDEX_LINES_CAP + ' lines - compliance suggestion)');
      if (info.bytes > CLAUDE_MD_BYTES_CAP) notes.push('(platform whole-read skipped: over 4 MiB)');
      note = notes.length ? ' ' + notes.join(' ') : ' (ok)';
    }
    claudeLines.push(fmtInfo(info, redact, note));
  }
  sections.push({ title: '## 1. CLAUDE.md', body: claudeLines });

  /* Surface 2: auto memory (MEMORY.md index + topic files). */
  const autoLines = [];
  let autoPresent = 0;
  const idx = fileInfo(path.join(memDir, 'MEMORY.md'));
  const qIdx = indexQueueRow(idx, redact(path.join(memDir, 'MEMORY.md')), redact);
  if (qIdx) queue.push(qIdx);
  if (idx.exists) autoPresent++;
  autoLines.push(fmtInfo(idx, redact, idx.exists
    ? (qIdx ? ' -> QUEUE (' + qIdx.over + ')' : ' -> OK (caps ' + INDEX_LINES_CAP + ' lines / ' + INDEX_BYTES_CAP + ' bytes)') : ''));
  const memInv = dirInventory(memDir);
  const topics = (memInv.files || []).filter((f) => f.name !== 'MEMORY.md');
  const topicBytes = topics.reduce((a, f) => a + Math.max(f.bytes, 0), 0);
  autoLines.push('- topic files: n=' + topics.length + ' bytes=' + topicBytes + ' (uncapped; names only, contents never copied)');
  for (const f of topics) autoLines.push('  - ' + f.name + ' (' + f.bytes + ' bytes)');
  sections.push({ title: '## 2. auto memory', body: autoLines });

  /* Surface 3: .claude/agent-memory/ (package + user roots). */
  const amLines = [];
  let amPresent = 0;
  for (const p of [path.join(root, '.claude', 'agent-memory'), path.join(home, '.claude', 'agent-memory')]) {
    const inv = dirInventory(p);
    if (inv.exists) amPresent++;
    if (!inv.exists) {
      amLines.push('- ' + redact(p) + ' :: absent');
      continue;
    }
    const idxs = (inv.files || []).filter((f) => /(^|\/)MEMORY\.md$/i.test(f.name));
    amLines.push('- ' + redact(p) + ' :: present files=' + (inv.files || []).length +
      ' memory-indexes=' + idxs.length);
    for (const f of idxs) {
      const info = fileInfo(path.join(p, f.name.split('/').join(path.sep)));
      const q = indexQueueRow(info, redact(info.path), redact);
      if (q) queue.push(q);
      amLines.push('  - ' + f.name + ' :: lines=' + (info.lines || 0) + ' bytes=' + (info.bytes || 0) +
        (q ? ' -> QUEUE (' + q.over + ')' : ' -> OK'));
    }
  }
  sections.push({ title: '## 3. agent-memory/', body: amLines });

  /* Surface 4: .claude/workflows/ (dynamic workflows = subagent spawners). */
  const wfLines = [];
  let wfPresent = 0;
  for (const p of [path.join(root, '.claude', 'workflows'), path.join(home, '.claude', 'workflows')]) {
    const inv = dirInventory(p);
    if (inv.exists) wfPresent++;
    if (!inv.exists) {
      wfLines.push('- ' + redact(p) + ' :: absent');
      continue;
    }
    const js = (inv.files || []).filter((f) => f.name.toLowerCase().endsWith('.js'));
    wfLines.push('- ' + redact(p) + ' :: present files=' + (inv.files || []).length + ' js-workflows=' + js.length +
      ' (each .js is a dynamic workflow - subagent spawner inventory, names only)');
    for (const f of js) wfLines.push('  - ' + f.name + ' (' + f.bytes + ' bytes)');
  }
  sections.push({ title: '## 4. workflows/', body: wfLines });

  /* Compression queue (I14 advisory - never blocks). */
  const qLines = ['| file | lines | bytes | over | suggest |', '|---|---|---|---|---|'];
  if (!queue.length) qLines.push('(none)');
  for (const q of queue) {
    qLines.push('| ' + q.file + ' | ' + q.lines + ' | ' + q.bytes + ' | ' + q.over + ' | ' + q.suggest + ' |');
  }
  const surfacesPresent = [claudePresent, autoPresent, amPresent, wfPresent]
    .filter((n) => n > 0).length;
  const verdict = 'Verdict: ' + (queue.length ? 'QUEUE' : 'OK') + ' - queue=' + queue.length +
    ' surfaces=' + surfacesPresent + '/4 (advisory, never blocks)';

  const report = ['# Memory audit (E8 / I14 advisory)', '',
    'Run: ' + at + ' | root: <ROOT> | home: ' + redact(home), '',
    'Rules (advisory): index load cap ' + INDEX_LINES_CAP + ' lines / ' + INDEX_BYTES_CAP +
    ' bytes (over cap -> compression queue, never blocks); topic files read on demand, uncapped;',
    'CLAUDE.md whole-read cap 4 MiB (platform skips over), ' + INDEX_LINES_CAP + '-line compliance suggestion.', ''];
  for (const s of sections) {
    report.push(s.title);
    for (const l of s.body) report.push(l);
    report.push('');
  }
  report.push('## Compression queue (I14 advisory - never blocks)');
  for (const l of qLines) report.push(l);
  report.push('');
  report.push(verdict);
  const text = report.join('\n') + '\n';

  /* Write-boundary key gate (E3/E5 precedent): refuse the body on any hit. */
  const hits = scanKeys(text);
  let payload = text;
  if (hits.length) {
    payload = ['# Memory audit - REFUSED (write-boundary gate)', '',
      'hits: ' + hits.map((h) => h.pattern + ' line ' + h.line).join('; '),
      '(report body not archived; pattern name + line numbers only, never values)', ''].join('\n');
  }
  try {
    fs.mkdirSync(path.dirname(out), { recursive: true });
    fs.writeFileSync(out, payload);
  } catch (e) {
    console.error('MEMORY-AUDIT :: write failed :: ' + e.message);
    return 1;
  }
  if (hits.length) {
    console.log('MEMORY-AUDIT :: REFUSED :: hits=' + JSON.stringify(hits) +
      ' (body not archived) report=' + redact(out));
  } else {
    console.log('MEMORY-AUDIT :: ' + (queue.length ? 'QUEUE' : 'OK') + ' :: queue=' + queue.length +
      ' surfaces=' + surfacesPresent + '/4 (advisory, never blocks) report=' + redact(out));
  }
  return 0;
}

process.exit(main(process.argv.slice(2)));
