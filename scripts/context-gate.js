#!/usr/bin/env node
/**
 * BACKGROUND: R1/E3 (human adjudication B-1, fact-lock A8/D). The context
 * numbers a hook can see are zero - hook payloads carry no token counts and
 * /context does not export. The one hard-measured source is the transcript's
 * per-call usage blocks (the context size on the wire), so this script is the
 * SHADOW probe: it records readings and NEVER intercepts.
 * CONDITIONS: Node >= 18, stdlib only. Root = AIOPS_ROOT or parent of scripts/.
 * Modes:
 *   (default)      hook JSON on stdin (Stop chain): reads transcript_path.
 *   --probe FILE   scripted/manual run on a transcript (relative paths resolve
 *                  against ROOT).
 *   --statusline   statusline JSON on stdin: renders one null-safe line and
 *                  logs a cross-check record (same formula as the meter).
 * Readouts (fact-lock D):
 *   measured   = input + cache_read + cache_creation of the LAST usage block
 *                (gate-grade; I11 gates on this after the E4 calibration).
 *   estimate   = L0/L1/L2 byte-ratio split - advisory ONLY, error-bound
 *                unknown (fact-lock D2; never gate on the split).
 *   advisory   = community ~22.5% autocompact buffer - UNVERIFIED, never
 *                gated, recorded so E4 can measure it.
 * Every run appends docs/evidence/enhance/context-probe/<ts>.json and updates
 * last.json. Always exits 0: a broken probe must never block a turn (I11 is
 * SHADOW / UNCERTAIN until a calibration report flips it).
 * VERSION: 1.0.0 - E3 shadow probe.
 */
'use strict';
const fs = require('fs');
const path = require('path');

const ROOT = process.env.AIOPS_ROOT || path.resolve(__dirname, '..');
const OUT = path.join(ROOT, 'docs/evidence/enhance/context-probe');
const SESSION = process.env.AIOPS_SESSION || null;

function readStdin() {
  try { return fs.readFileSync(0, 'utf8'); } catch (_) { return ''; }
}
/* Leak discipline (I-013 lesson): records never carry a personal absolute
   path - the home prefix collapses to <HOME>/ before archiving. */
function redactPath(p) {
  if (!p) return p;
  return String(p).replace(/^[A-Za-z]:[\\/](Users|home|Users\\[^\\/]+)[\\/][^\\/]+/i, '<HOME>')
    .replace(/^\/(Users|home)\/[^/]+/i, '<HOME>')
    .replace(/\\+/g, '/');
}
function findUsage(o, depth) {
  if (!o || typeof o !== 'object' || depth > 5) return null;
  if (typeof o.input_tokens === 'number' &&
      (typeof o.cache_read_input_tokens === 'number' ||
       typeof o.cache_creation_input_tokens === 'number')) return o;
  for (const k of Object.keys(o)) {
    const r = findUsage(o[k], depth + 1);
    if (r) return r;
  }
  return null;
}
function analyzeTranscript(file) {
  const out = { file, exists: false, measured: null, estimate: null };
  if (!file || !fs.existsSync(file)) return out;
  out.exists = true;
  const text = fs.readFileSync(file, 'utf8');
  const lines = text.split('\n').filter((l) => l.trim());
  out.lines = lines.length;
  let l0Bytes = 0;
  for (const l of lines) {
    try {
      const o = JSON.parse(l);
      if (o && (o.type === 'system' || Array.isArray(o.tools) ||
          (o.message && Array.isArray(o.message.tools)))) l0Bytes += l.length;
    } catch (_) { /* skip malformed lines */ }
  }
  /* measured: LAST usage block wins (most recent API response). */
  for (let i = lines.length - 1; i >= 0; i--) {
    let u = null;
    try { u = findUsage(JSON.parse(lines[i]), 0); } catch (_) { /* skip */ }
    if (u) {
      out.measured = {
        input: u.input_tokens || 0,
        cache_read: u.cache_read_input_tokens || 0,
        cache_creation: u.cache_creation_input_tokens || 0,
        output: u.output_tokens || 0,
        total: (u.input_tokens || 0) + (u.cache_read_input_tokens || 0) +
          (u.cache_creation_input_tokens || 0),
        formula: 'input + cache_read + cache_creation',
      };
      break;
    }
  }
  /* estimate: byte-ratio split, advisory only (fact-lock D2). */
  try {
    const stateBytes = ['docs/evidence/session-state.json',
      'docs/evidence/compact-events.json', 'docs/evidence/issues.json']
      .reduce((n, f) => n + (fs.existsSync(path.join(ROOT, f))
        ? fs.statSync(path.join(ROOT, f)).size : 0), 0);
    const l1Bytes = Math.max(0, text.length - l0Bytes);
    out.estimate = {
      grade: 'ADVISORY-ONLY (never gated)',
      chars_per_token: 4,
      L0_bytes: l0Bytes, L1_bytes: l1Bytes, L2_bytes: stateBytes,
      L0_tokens_est: Math.round(l0Bytes / 4),
      L1_tokens_est: Math.round(l1Bytes / 4),
      L2_tokens_est: Math.round(stateBytes / 4),
    };
  } catch (_) { out.estimate = null; }
  return out;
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

function main(argv) {
  const mode = argv.indexOf('--statusline') !== -1 ? 'statusline'
    : argv.indexOf('--probe') !== -1 ? 'probe' : 'hook';
  const at = new Date().toISOString();

  if (mode === 'statusline') {
    let j = {};
    try { j = JSON.parse(readStdin() || '{}') || {}; } catch (_) { j = {}; }
    const cw = j.context_window || {};
    const total = typeof cw.total_input_tokens === 'number' ? cw.total_input_tokens : null;
    const size = typeof cw.context_window_size === 'number' ? cw.context_window_size : null;
    const pct = typeof cw.used_percentage === 'number' ? cw.used_percentage : null;
    const rec = {
      schema: 'ai-project-ops.context-probe/1.0', at, source: 'statusline',
      session_id: SESSION, measured: null,
      crosscheck: {
        statusline_total: total, statusline_pct: pct, window: size,
        formula: 'input + cache_read + cache_creation (same as the meter)',
        note: 'null-safe: absent fields render as dashes (fact-lock G1)',
      },
      verdict: 'SHADOW',
    };
    writeRecord(rec);
    process.stdout.write('ctx ' + (pct === null ? '-' : pct + '%') + ' ' +
      (total === null ? '-' : total) + '/' + (size === null ? '-' : size) + ' tok\n');
    return 0;
  }

  let transcript = null, sessionFromHook = SESSION, source = 'probe';
  if (mode === 'probe') {
    const i = argv.indexOf('--probe');
    const arg = argv[i + 1] || '';
    transcript = path.isAbsolute(arg) ? arg : path.join(ROOT, arg);
  } else {
    source = 'stop-hook';
    let j = {};
    try { j = JSON.parse(readStdin() || '{}') || {}; } catch (_) { j = {}; }
    transcript = j.transcript_path || null;
    if (j.session_id) sessionFromHook = String(j.session_id);
  }

  const a = analyzeTranscript(transcript);
  const rec = {
    schema: 'ai-project-ops.context-probe/1.0', at, source,
    session_id: sessionFromHook, hook: mode === 'hook',
    transcript: redactPath(a.file), transcript_exists: a.exists, lines: a.lines || 0,
    measured: a.measured,
    estimate: a.estimate,
    advisory: {
      autocompact_buffer_estimate_pct: 22.5,
      grade: 'UNVERIFIED-community (never gated; E4 measures it)',
    },
    verdict: 'SHADOW',
  };
  writeRecord(rec);
  const m = rec.measured;
  console.log('CONTEXT-PROBE SHADOW :: ' + (m
    ? 'total=' + m.total + ' (' + m.input + '+' + m.cache_read + '+' + m.cache_creation + ')'
    : 'no usage block found') + ' :: archived (never blocks)');
  return 0;
}

try { process.exit(main(process.argv.slice(2))); }
catch (e) {
  try {
    fs.mkdirSync(OUT, { recursive: true });
    fs.writeFileSync(path.join(OUT, 'error.json'),
      JSON.stringify({ at: new Date().toISOString(), error: e.message }, null, 2) + '\n');
  } catch (_) { /* best effort */ }
  process.exit(0); /* fail-open: shadow NEVER blocks */
}
