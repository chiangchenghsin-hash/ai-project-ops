#!/usr/bin/env node
/**
 * BACKGROUND: The human reported that the AI "refuses to update the issue
 * ledger every time". Prose instructions inside SKILL.md were never executed
 * because nothing injected them at session start. This UserPromptSubmit hook
 * writes a pre-session snapshot and emits a short reminder into context, so the
 * ledger and the mandatory closing actions are visible BEFORE any work starts.
 * CONDITIONS: Node >= 18. Root = AIOPS_ROOT or parent of scripts/. Reads stdin
 * JSON but does not depend on it (hooks may pass an empty stream). Output is
 * kept compact by design: the reminder block is unchanged, the additive lines
 * are absent-safe, and the replies line trims 3 -> 1 under budget pressure so
 * the block never grows unbounded. Never blocks: always exits 0, even on error.
 * AIOPS_SESSION overrides the session id. Writes docs/evidence/session.json.
 * VERSION: 1.2.0 - snapshot gains plan_digest (sha256 over milestone-plan
 * status/progress cells, first 16 hex); the I17 shadow compares it at Stop.
 * 1.1.0 - additive CAPABILITIES echo + REPLIES push line (CAPS-01
 * WP3 / BUGFIX-01 WP3 addition). Both lines are absence-safe: no enabled
 * capability rows / no filled replies -> no line, byte-identical to 1.0.0.
 * 1.0.0 - initial start-of-turn injection (C5 discipline layer).
 */
'use strict';
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const ROOT = process.env.AIOPS_ROOT || path.resolve(__dirname, '..');
const EVID = path.join(ROOT, 'docs/evidence');
const CAPS_DIR = path.join(ROOT, 'assets/linked-gantt-board/data');
const SESSION = process.env.AIOPS_SESSION ||
  ('s-' + new Date().toISOString().slice(0, 10) + '-' + crypto.randomBytes(3).toString('hex'));

function count(pattern, file) {
  const p = path.join(ROOT, file);
  if (!fs.existsSync(p)) return 0;
  return (fs.readFileSync(p, 'utf8').match(pattern) || []).length;
}
function openIssues() {
  const p = path.join(EVID, 'issues.json');
  if (!fs.existsSync(p)) return -1;
  try {
    return JSON.parse(fs.readFileSync(p, 'utf8')).issues.filter(i => i.status !== 'done').length;
  } catch (_) { return -1; }
}
/* E15: digest of the WBS status/progress cells (milestone-plan.json). The I17
   shadow compares it at Stop; the algorithm must stay byte-identical to the
   one in discipline-gate.js. Absent/unreadable -> 'absent'. */
function planDigest() {
  const p = path.join(ROOT, 'assets/linked-gantt-board/data/milestone-plan.json');
  if (!fs.existsSync(p)) return 'absent';
  try {
    const d = JSON.parse(fs.readFileSync(p, 'utf8'));
    const cells = (d.milestones || []).map(m => m.id + ':' + m.status).join(',') + '|' +
      (d.work_units || []).map(w => w.id + ':' + w.status + ':' + w.progress).join(',');
    return crypto.createHash('sha256').update(cells).digest('hex').slice(0, 16);
  } catch (_) { return 'absent'; }
}

/* ---- CAPABILITIES echo (CAPS-01 WP3, ADD-ON RULE) ----------------------
 * One line only when the derived active file exists AND at least one row is
 * enabled. Count source: the capabilities.json export when readable, else the
 * active markdown (bullet count). Absent / zero enabled -> '' (no line). */
function capsLine() {
  const active = path.join(CAPS_DIR, 'capabilities-active.md');
  if (!fs.existsSync(active)) return '';
  let n = 0;
  try {
    const exp = path.join(CAPS_DIR, 'capabilities.json');
    if (fs.existsSync(exp)) {
      const d = JSON.parse(fs.readFileSync(exp, 'utf8'));
      n = (Array.isArray(d.capabilities) ? d.capabilities : [])
        .filter(r => r && Number(r.enabled) === 1).length;
    } else {
      const md = fs.readFileSync(active, 'utf8');
      n = md.indexOf('No add-on capabilities enabled.') >= 0
        ? 0 : (md.match(/^- .+\[[^\]]+\]$/gm) || []).length;
    }
  } catch (_) { return ''; }
  if (n < 1) return '';
  return 'CAPABILITIES: ' + n +
    ' enabled -> read assets/linked-gantt-board/data/capabilities-active.md\n';
}

/* ---- REPLIES push line (BUGFIX-01 WP3 addition) ------------------------
 * Source order: panel.db (node:sqlite, read-only, node >= 22.5) first, then
 * docs/evidence/issues.json fallback. Emits only when at least one filled
 * reply exists: up to 3 entries `ID=first30 [open|done]` (open rows first)
 * plus open/answered counts. No data / zero filled -> '' (no line). */
function replyRows() {
  const dbPath = path.join(CAPS_DIR, 'panel.db');
  if (fs.existsSync(dbPath)) {
    try {
      const { DatabaseSync } = require('node:sqlite');
      const db = new DatabaseSync(dbPath, { readOnly: true });
      try {
        return db.prepare('SELECT id, reply, status FROM issues ORDER BY id').all()
          .map(r => ({ id: String(r.id), reply: String(r.reply || ''),
            status: String(r.status || 'open') }));
      } finally { db.close(); }
    } catch (_) { /* fall through to issues.json */ }
  }
  try {
    const p = path.join(EVID, 'issues.json');
    if (!fs.existsSync(p)) return null;
    const d = JSON.parse(fs.readFileSync(p, 'utf8'));
    if (!Array.isArray(d.issues)) return null;
    return d.issues.map(i => ({ id: String((i && i.id) || ''),
      reply: String((i && i.reply) || ''), status: String((i && i.status) || 'open') }));
  } catch (_) { return null; }
}
function repliesLine(maxN) {
  const rows = replyRows();
  if (!rows) return '';
  const filled = rows.filter(r => r.reply.trim());
  if (!filled.length) return '';
  const open = rows.filter(r => r.status !== 'done').length;
  const answered = rows.length - open;
  filled.sort((a, b) => {
    const ao = a.status === 'done' ? 1 : 0;
    const bo = b.status === 'done' ? 1 : 0;
    return ao - bo || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
  });
  const show = filled.slice(0, maxN).map(r => {
    const txt = r.reply.replace(/\s+/g, ' ').trim().slice(0, 30);
    return r.id + '=' + txt + ' [' + (r.status === 'done' ? 'done' : 'open') + ']';
  });
  return 'REPLIES: ' + show.join(' | ') +
    ' (open ' + open + ' / answered ' + answered + ')\n';
}

try {
  fs.mkdirSync(EVID, { recursive: true });
  const snap = {
    schema: 'ai-project-ops.session-snapshot/1.0',
    session_id: SESSION,
    started_at: new Date().toISOString(),
    pdca_entries: count(/^### /gm, 'docs/TASK-LOG.md'),
    pdca_bytes: fs.existsSync(path.join(ROOT, 'docs/TASK-LOG.md'))
      ? fs.statSync(path.join(ROOT, 'docs/TASK-LOG.md')).size : 0,
    open_issues: openIssues(),
    plan_digest: planDigest(),
    templates_present: ['docs/TASK-LOG.md', 'docs/PLAN.md'].filter(f =>
      fs.existsSync(path.join(ROOT, f))),
  };
  fs.writeFileSync(path.join(EVID, 'session.json'), JSON.stringify(snap, null, 2) + '\n');
  const n = snap.open_issues < 0 ? 'UNKNOWN' : String(snap.open_issues);
  const reminder =
    '<discipline-gate-reminder>\n' +
    'OPEN ISSUES: ' + n + '. Before ending this turn you MUST:\n' +
    '1. Run `node scripts/issue.js list`; then add/update an issue, or run `no-new --reason ...`.\n' +
    '2. Append ONE PDCA entry to docs/TASK-LOG.md with pasted Check evidence.\n' +
    '3. Ensure docs/PLAN.md exists (run `node scripts/scaffold.js` if absent).\n' +
    'The Stop hook runs discipline-gate.js. Missing steps BLOCK the turn.\n' +
    '</discipline-gate-reminder>\n';
  /* Additive lines: each is '' when its data is absent, so the reminder block
     alone is byte-identical to 1.0.0. Trim order under budget pressure:
     replies 3 -> 1 first; the reminder itself never shrinks. */
  let caps = '';
  let replies = '';
  try { caps = capsLine(); } catch (_) { /* absence-safe */ }
  try { replies = repliesLine(3); } catch (_) { /* absence-safe */ }
  if (replies && reminder.length + caps.length + replies.length > 1100) {
    try { replies = repliesLine(1); } catch (_) { replies = ''; }
  }
  process.stdout.write(reminder + caps + replies);
} catch (e) {
  process.stderr.write('session-start degraded: ' + e.message + '\n');
}
process.exit(0);
