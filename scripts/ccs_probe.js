#!/usr/bin/env node
/**
 * BACKGROUND: R5/E5 (human rulings B-1/B-2; fact-lock B1/B3/B5 + H2). The
 * local cc-switch router DB (~/.cc-switch/cc-switch.db) is the second token
 * source next to transcript usage blocks. This probe reconciles the router's
 * own two grains (daily rollups vs per-request logs) per provider over a date
 * window and stamps providers (B-2), so same-window token/cost totals are
 * auditable at row level. It never builds routing or transport - it reads.
 * CONDITIONS: Node >= 22.5 (node:sqlite), stdlib only. Root = AIOPS_ROOT or
 * parent of scripts/. The cc-switch DB is opened READ-ONLY and is never
 * copied, backed up, or sent anywhere (red line: no panel-API egress).
 * Modes:
 *   --recon [--db FILE] [--from YYYY-MM-DD] [--to YYYY-MM-DD]
 *     default window = last 30 days; default db = ~/.cc-switch/cc-switch.db
 * Read-only by construction. Output is archived only after a key-pattern scan
 * of the serialized payload passes (write-boundary redaction, E3 lesson):
 * any hit -> the payload is REFUSED and only pattern name + payload line
 * numbers are recorded - never a value. Paths redact to <HOME>/.
 * Tolerance (pre-registered in the E5-LOCK): token delta > 1% or cost delta
 * > $0.01 between the two grains -> ALARM, else OK. Both exit 0; tool
 * errors (db unreadable) exit 1. I15 reports the verdict SHADOW-only.
 * VERSION: 1.0.0 - E5 reconciliation probe (rollup vs per-request, provider
 * stamp, write-boundary key gate).
 */
'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
const { DatabaseSync } = require('node:sqlite');

const ROOT = process.env.AIOPS_ROOT || path.resolve(__dirname, '..');
const OUT = path.join(ROOT, 'docs/evidence/enhance/ccs-recon');
const DEFAULT_DB = path.join(os.homedir(), '.cc-switch', 'cc-switch.db');

const KEY_PATTERNS = [
  ['sk-openai-style', /\bsk-[A-Za-z0-9_-]{16,}/g],
  ['aws-access-key', /\bAKIA[0-9A-Z]{8,}/g],
  ['github-token', /\bghp_[A-Za-z0-9]{16,}/g],
  ['slack-token', /\bxox[baprs]-[A-Za-z0-9-]{8,}/g],
  ['bearer-token', /\bBearer\s+[A-Za-z0-9._-]{16,}/g],
  ['key-assign', /\b(?:key|token|secret|api_key|apikey)["']?\s*[:=]\s*["']?[A-Za-z0-9_-]{16,}/gi],
];

function redactPath(p) {
  if (!p) return p;
  return String(p)
    .replace(/^[A-Za-z]:[\\/](Users|home)[\\/][^\\/]+/i, '<HOME>')
    .replace(/^\/(Users|home)\/[^/]+/i, '<HOME>')
    .replace(/\\+/g, '/');
}
function scanKeys(serialized) {
  const hits = [];
  const lines = serialized.split('\n');
  for (const [name, re] of KEY_PATTERNS) {
    re.lastIndex = 0;
    for (let i = 0; i < lines.length; i++) {
      re.lastIndex = 0;
      if (re.test(lines[i])) hits.push({ pattern: name, line: i + 1 });
    }
  }
  return hits;
}
function writeRecord(rec) {
  try {
    fs.mkdirSync(OUT, { recursive: true });
    const ts = (rec.at || new Date().toISOString()).replace(/[:.]/g, '-');
    fs.writeFileSync(path.join(OUT, ts + '.json'), JSON.stringify(rec, null, 2) + '\n');
    fs.writeFileSync(path.join(OUT, 'last.json'), JSON.stringify(rec, null, 2) + '\n');
    return true;
  } catch (e) { rec.write_error = e.message; return false; }
}
function arg(argv, name, dflt) {
  const i = argv.indexOf(name);
  return i !== -1 && argv[i + 1] ? argv[i + 1] : dflt;
}

function main(argv) {
  const at = new Date().toISOString();
  const dbPath = path.resolve(arg(argv, '--db', DEFAULT_DB));
  const to = arg(argv, '--to', new Date().toISOString().slice(0, 10));
  const from = arg(argv, '--from',
    new Date(Date.now() - 30 * 86400000).toISOString().slice(0, 10));
  const fromEpoch = Math.floor(Date.parse(from + 'T00:00:00Z') / 1000);
  const toEpoch = Math.floor(Date.parse(to + 'T00:00:00Z') / 1000) + 86400;

  if (!fs.existsSync(dbPath)) {
    console.log('CCS-PROBE :: db not found :: ' + redactPath(dbPath));
    return 1;
  }
  const mtimeBefore = fs.statSync(dbPath).mtimeMs;
  const db = new DatabaseSync(dbPath, { readOnly: true });

  const prov = new Map();
  for (const r of db.prepare('SELECT id, name, is_current FROM providers').all()) {
    prov.set(r.id, { name: r.name, is_current: r.is_current });
  }
  const cols = db.prepare('PRAGMA table_info(usage_daily_rollups)').all()
    .map((c) => c.name);
  const tokCols = ['input_tokens', 'output_tokens', 'cache_read_tokens',
    'cache_creation_tokens'].filter((c) => cols.indexOf(c) !== -1);
  const tokSum = tokCols.map((c) => 'SUM(' + c + ')').join('+') || '0';

  const roll = db.prepare(
    'SELECT provider_id, SUM(request_count) reqs, ' + tokSum + ' tok, ' +
    'SUM(total_cost_usd) cost FROM usage_daily_rollups ' +
    'WHERE date >= ? AND date <= ? GROUP BY provider_id').all(from, to);
  const perReq = db.prepare(
    'SELECT provider_id, COUNT(*) reqs, ' + tokSum + ' tok, ' +
    'SUM(total_cost_usd) cost FROM proxy_request_logs ' +
    'WHERE created_at >= ? AND created_at < ? GROUP BY provider_id')
    .all(fromEpoch, toEpoch);
  const sessCount = db.prepare(
    'SELECT COUNT(DISTINCT session_id) n FROM proxy_request_logs ' +
    'WHERE created_at >= ? AND created_at < ?').get(fromEpoch, toEpoch).n;
  const syncRows = db.prepare('SELECT COUNT(*) n FROM session_log_sync').get().n;
  db.close();

  const byId = new Map();
  for (const r of roll) byId.set(r.provider_id, { roll: r, req: null });
  for (const r of perReq) {
    const e = byId.get(r.provider_id) || { roll: null, req: null };
    e.req = r; byId.set(r.provider_id, e);
  }
  const rows = [];
  for (const [id, e] of byId) {
    const rt = Number((e.roll && e.roll.tok) || 0);
    const qt = Number((e.req && e.req.tok) || 0);
    const rc = Number((e.roll && e.roll.cost) || 0);
    const qc = Number((e.req && e.req.cost) || 0);
    const tokDeltaPct = Math.max(rt, qt) === 0 ? 0
      : Math.abs(rt - qt) / Math.max(rt, qt) * 100;
    const costDeltaAbs = Math.abs(rc - qc);
    rows.push({
      provider_id: id,
      provider_name: (prov.get(id) || {}).name || null,
      is_current: (prov.get(id) || {}).is_current || 0,
      rollup: { requests: Number((e.roll && e.roll.reqs) || 0), tokens: rt, cost_usd: rc },
      per_request: { requests: Number((e.req && e.req.reqs) || 0), tokens: qt, cost_usd: qc },
      delta: { tokens_pct: Math.round(tokDeltaPct * 100) / 100, cost_usd_abs: costDeltaAbs },
      verdict: (tokDeltaPct > 1 || costDeltaAbs > 0.01) ? 'ALARM' : 'OK',
    });
  }
  const overall = rows.some((r) => r.verdict === 'ALARM') ? 'ALARM' : 'OK';
  const rec = {
    schema: 'ai-project-ops.ccs-recon/1.0', at,
    db: redactPath(dbPath), window: { from, to },
    tolerance: 'tokens delta > 1% or cost delta > $0.01 -> ALARM (pre-registered)',
    rows, overall,
    cross_check: { distinct_sessions_in_window: Number(sessCount), session_log_sync_rows: Number(syncRows) },
    mtime_unchanged: fs.statSync(dbPath).mtimeMs === mtimeBefore,
    verdict: 'RECON',
  };
  const serialized = JSON.stringify(rec, null, 2) + '\n';
  const hits = scanKeys(serialized);
  if (hits.length) {
    writeRecord({
      schema: 'ai-project-ops.ccs-recon/1.0', at, db: redactPath(dbPath),
      refused: true, reason: 'key-pattern gate (write-boundary redaction)',
      hits, /* pattern name + payload line numbers only - never values */
      verdict: 'REFUSED',
    });
    console.log('CCS-PROBE RECON :: REFUSED by key gate :: patterns=' +
      hits.map((h) => h.pattern + '@' + h.line).join(','));
    return 0;
  }
  writeRecord(rec);
  console.log('CCS-PROBE RECON :: ' + overall + ' :: rows=' + rows.length +
    ' window=' + from + '..' + to + ' :: archived (key gate clean, db read-only)');
  return 0;
}

try { process.exit(main(process.argv.slice(2))); }
catch (e) {
  try {
    fs.mkdirSync(OUT, { recursive: true });
    fs.writeFileSync(path.join(OUT, 'error.json'),
      JSON.stringify({ at: new Date().toISOString(), error: e.message }, null, 2) + '\n');
  } catch (_) { /* best effort */ }
  console.log('CCS-PROBE :: tool error :: ' + e.message);
  process.exit(1);
}
