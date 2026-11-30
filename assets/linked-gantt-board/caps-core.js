'use strict';
/**
 * BACKGROUND: Pure derivation core for the capabilities add-on registry (I-041
 * R39). Validates human PUT patches, derives the five row states, merges
 * job-owned probe facts into rows with a strict field-ownership split, flags
 * active conflicts, and builds the two ASCII exports (capabilities.json /
 * capabilities-active.md). Reads only its arguments: zero dependencies, no fs,
 * no SQLite - a verifier can call every export straight from a test.
 * CONDITIONS: Node >= 22.5; CommonJS; no I/O of any kind. All generated text
 * is ASCII (non-ASCII code units escape as \uXXXX per UTF-16 unit, so a CJK
 * runtime value round-trips through JSON.parse). House error style: vocab
 * refusals read "label must be one of: ..." so db.js surfaces HTTP 400.
 * VERSION: 1.0.0 - I-041 R39: validateCapPatch / deriveCapState /
 * mergeProbeIntoRows / conflictFlags / asciiJson / buildExportPayload /
 * buildActiveMd for the two add-on packs (skill pack + five-step check
 * template). ADD-ON RULE: every export is absence-safe - empty rows render
 * "No add-on capabilities enabled." and never assert a pack's presence.
 */

/* ---- Frozen vocabularies (mirror the capabilities DDL CHECK surface) ---- */
const KIND_VOCAB = ['skill-pack', 'methodology', 'module', 'check-item'];
const STRENGTH_VOCAB = ['enforce', 'advisory', 'reference'];
const DISP_VOCAB = ['bench', 'later', 'drop'];
const STATUS_VOCAB = ['', 'pending', 'doing', 'done'];
const CONFLICT_KIND_VOCAB = ['naming', 'directory', 'memory', 'verification',
  'state-machine', 'language', 'process', 'other'];
const CONFLICT_RESOLUTION_VOCAB = ['merge', 'precedence-ops', 'precedence-cap',
  'coexist', 'incompatible'];
/* OPS-rule conflicts warn only for these three resolutions; merge/coexist
   never warn anywhere (pair or OPS). */
const OPS_FLAG_RESOLUTIONS = ['incompatible', 'precedence-ops', 'precedence-cap'];

/* Human-owned fields: PUT-only. status is shared (importable for check-items
   only) and handled separately by the merge. */
const HUMAN_FIELDS = ['name', 'name_native', 'what', 'why', 'source_path',
  'provenance', 'prereq', 'usage', 'strength', 'enabled', 'disp', 'notes',
  'status', 'conflicts', 'audit_ref'];
const HUMAN_IGNORE_FIELDS = HUMAN_FIELDS.filter((f) => f !== 'status');
/* Job-owned fields: import-merge, partial updates allowed. */
const JOB_FIELDS = ['probe_count', 'last_run', 'ok', 'summary', 'verdict',
  'meter_delta', 'evidence_refs', 'tasklog_ref'];

/* Length ceilings (characters). */
const LENGTH_CAPS = {
  name: 80, what: 500, why: 500, source_path: 300, usage: 2000,
  notes: 2000, prereq: 500, audit_ref: 300,
};

const SCHEMA_ID = 'ai-project-ops.capabilities/1.0';

function present(obj, key) {
  return !!obj && Object.prototype.hasOwnProperty.call(obj, key)
    && obj[key] !== undefined;
}
function assertIn(v, vocab, label) {
  if (vocab.indexOf(String(v)) < 0) {
    throw new Error(label + ' must be one of: ' + vocab.join(', '));
  }
}
function capLen(v, max, label) {
  const s = v === undefined || v === null ? '' : String(v);
  if (s.length > max) throw new Error(label + ' too long (max ' + max + ')');
}
function oneLine(s) {
  return String(s === undefined || s === null ? '' : s).replace(/\s+/g, ' ').trim();
}

/** Parse a conflicts cell (JSON text, array, or junk) into an array. */
function parseConflicts(v) {
  if (Array.isArray(v)) return v;
  if (typeof v === 'string' && v) {
    try {
      const p = JSON.parse(v);
      return Array.isArray(p) ? p : [];
    } catch (_e) { return []; }
  }
  return [];
}

/** asof stamp: YYYY-MM-DDTHH:00 from any ISO-ish string (house local hour). */
function asofOf(nowIso) {
  const s = String(nowIso === undefined || nowIso === null ? '' : nowIso);
  return s.length >= 13 ? s.slice(0, 13) + ':00' : s;
}

/** Per-UTF-16-unit escape of every code unit > 0x7F (surrogates included). */
function asciiEsc(s) {
  const str = String(s === undefined || s === null ? '' : s);
  let out = '';
  for (let i = 0; i < str.length; i += 1) {
    const code = str.charCodeAt(i);
    out += code > 0x7F
      ? '\\u' + code.toString(16).padStart(4, '0')
      : str[i];
  }
  return out;
}

/**
 * Validate a human PUT patch. Whitelisted fields only - unknown keys are
 * ignored (they never reach the UPDATE). Present values must pass their
 * vocabulary / type / length rules or the call throws with the house
 * "label must be one of: ..." message. Returns a new object holding only the
 * present, validated whitelisted fields (normalized: nothing coerced except
 * conflicts kept as given).
 */
function validateCapPatch(patch) {
  const out = {};
  if (!patch || typeof patch !== 'object') return out;
  Object.keys(LENGTH_CAPS).forEach((k) => {
    if (present(patch, k)) {
      capLen(patch[k], LENGTH_CAPS[k], k);
      out[k] = patch[k] === null ? '' : String(patch[k]);
    }
  });
  ['name_native', 'provenance'].forEach((k) => {
    if (present(patch, k)) out[k] = patch[k];
  });
  if (present(patch, 'enabled')) {
    if (patch.enabled !== 0 && patch.enabled !== 1) {
      throw new Error('enabled must be one of: 0, 1');
    }
    out.enabled = patch.enabled;
  }
  if (present(patch, 'strength')) {
    assertIn(patch.strength, STRENGTH_VOCAB, 'strength');
    out.strength = String(patch.strength);
  }
  if (present(patch, 'disp')) {
    assertIn(patch.disp, DISP_VOCAB, 'disp');
    out.disp = String(patch.disp);
  }
  if (present(patch, 'status')) {
    assertIn(patch.status, STATUS_VOCAB, 'status');
    out.status = String(patch.status);
  }
  if (present(patch, 'conflicts')) {
    if (!Array.isArray(patch.conflicts)) {
      throw new Error('conflicts must be an array');
    }
    patch.conflicts.forEach((c, i) => {
      if (!c || typeof c !== 'object' || Array.isArray(c)) {
        throw new Error('conflicts[' + i + '] must be an object');
      }
      if (typeof c.with !== 'string' || !c.with.trim()) {
        throw new Error('conflicts[' + i + '].with must be a non-empty string');
      }
      assertIn(c.kind, CONFLICT_KIND_VOCAB, 'conflicts[' + i + '].kind');
      assertIn(c.resolution, CONFLICT_RESOLUTION_VOCAB, 'conflicts[' + i + '].resolution');
      if (typeof c.winner !== 'string') {
        throw new Error('conflicts[' + i + '].winner must be a string');
      }
      if (typeof c.note !== 'string') {
        throw new Error('conflicts[' + i + '].note must be a string');
      }
    });
    out.conflicts = patch.conflicts;
  }
  return out;
}

/**
 * Five-state derivation (order pinned):
 *   enabled truthy -> enabled; verdict DELETE -> dropped;
 *   verdict KEEP_DISABLED -> keep-disabled; probe_count > 0 -> probing;
 *   else registered. KEEP_ENABLE with enabled=0 and probes lands probing.
 */
function deriveCapState(row) {
  const r = row || {};
  if (r.enabled) return 'enabled';
  const verdict = String(r.verdict || '');
  if (verdict === 'DELETE') return 'dropped';
  if (verdict === 'KEEP_DISABLED') return 'keep-disabled';
  if (Number(r.probe_count || 0) > 0) return 'probing';
  return 'registered';
}

/**
 * Import-merge with strict field ownership. Matches file entries by id:
 * unknown ids are skipped; job-owned fields apply when present (partial
 * updates preserve the rest); shared status applies only to check-item rows;
 * any human-owned field present in the entry is counted into ignored[] and
 * never applied. Input rows are not mutated.
 */
function mergeProbeIntoRows(rows, fileEntries) {
  const outRows = (Array.isArray(rows) ? rows : []).map((r) => Object.assign({}, r));
  const byId = new Map();
  outRows.forEach((r) => byId.set(String(r.id), r));
  const merged = [];
  const skipped = [];
  const ignored = [];
  (Array.isArray(fileEntries) ? fileEntries : []).forEach((entry) => {
    if (!entry || typeof entry !== 'object') return;
    const id = entry.id === undefined || entry.id === null ? '' : String(entry.id);
    const row = id ? byId.get(id) : undefined;
    if (!row) { skipped.push(id); return; }
    let applied = false;
    JOB_FIELDS.forEach((f) => {
      if (entry[f] !== undefined) { row[f] = entry[f]; applied = true; }
    });
    if (entry.status !== undefined) {
      if (String(row.kind || '') === 'check-item') {
        row.status = entry.status;
        applied = true;
      } else {
        ignored.push('status');
      }
    }
    HUMAN_IGNORE_FIELDS.forEach((f) => {
      if (entry[f] !== undefined) ignored.push(f);
    });
    if (applied) merged.push(id);
  });
  return { rows: outRows, merged, skipped, ignored };
}

/** Normalize one conflict into the flag shape. */
function flagOf(c) {
  return {
    with: String(c.with || ''),
    kind: String(c.kind || ''),
    resolution: String(c.resolution || ''),
    winner: String(c.winner || ''),
    note: String(c.note || ''),
  };
}

/**
 * Active conflict flags for one row.
 *   pair (with = another capability id): active iff BOTH rows enabled=1;
 *   OPS-rule (with starts "OPS:"): active iff row enabled=1 and resolution in
 *     {incompatible, precedence-ops, precedence-cap};
 *   merge / coexist resolutions never flag (pair or OPS).
 */
function conflictFlags(row, rowsById) {
  const r = row || {};
  const flags = [];
  if (Number(r.enabled) !== 1) return flags;
  parseConflicts(r.conflicts).forEach((c) => {
    if (!c || typeof c !== 'object') return;
    const resolution = String(c.resolution || '');
    if (resolution === 'merge' || resolution === 'coexist') return;
    const withId = String(c.with || '');
    if (withId.indexOf('OPS:') === 0) {
      if (OPS_FLAG_RESOLUTIONS.indexOf(resolution) >= 0) flags.push(flagOf(c));
      return;
    }
    let other;
    if (rowsById instanceof Map) other = rowsById.get(withId);
    else if (rowsById) other = rowsById[withId];
    if (other && Number(other.enabled) === 1) flags.push(flagOf(c));
  });
  return flags;
}

/**
 * ASCII JSON: JSON.stringify(obj, null, 2), every code unit > 0x7F escaped
 * per UTF-16 unit as \uXXXX (surrogate pairs escape unit-by-unit), trailing
 * newline. JSON.parse of the result deep-equals the input.
 */
function asciiJson(obj) {
  return asciiEsc(JSON.stringify(obj, null, 2)) + '\n';
}

/** Export document: schema marker, generated flag, hour-truncated asof. */
function buildExportPayload(rows, nowIso) {
  return {
    schema: SCHEMA_ID,
    generated: true,
    source: 'sqlite-export',
    asof: asofOf(nowIso),
    capabilities: (Array.isArray(rows) ? rows : []).map((r) => {
      const o = Object.assign({}, r);
      o.conflicts = parseConflicts(r.conflicts);
      return o;
    }),
  };
}

/**
 * ASCII markdown export. Header (schema, asof) + the standing precedence
 * block, then every enabled non-check-item row (usage line + active conflict
 * chips naming the winner + source path), else a single
 * "No add-on capabilities enabled." line. The planning-template block counts
 * done/total over ALL check-item rows and lists status | name | note.
 */
function buildActiveMd(rows, nowIso) {
  const list = Array.isArray(rows) ? rows : [];
  const lines = [];
  lines.push('schema: ' + SCHEMA_ID);
  if (nowIso !== undefined && nowIso !== null && nowIso !== '') {
    lines.push('asof: ' + asofOf(nowIso));
  }
  lines.push('');
  lines.push('## Standing precedence');
  lines.push('');
  lines.push('1. OPS floor always wins - I1-I10 (docs/DISCIPLINE-INVARIANTS.md), TASK-LOG PDCA format, project-level hooks, loopback trust boundary, ASCII-shipped-text rule; a capability may add stricter checks, never weaken these.');
  lines.push('2. On a direct contradiction the per-capability conflict line names the winner.');
  lines.push('3. Unaudited capabilities (audit_ref empty) are advisory until docs/CAPABILITY-CONFLICT-MATRIX.md covers them.');
  lines.push('');
  const byId = new Map(list.map((r) => [String(r.id), r]));
  const enabled = list.filter((r) => Number(r.enabled) === 1
    && String(r.kind || '') !== 'check-item');
  if (!enabled.length) {
    lines.push('No add-on capabilities enabled.');
    lines.push('');
  } else {
    lines.push('## Enabled add-on capabilities');
    lines.push('');
    enabled.forEach((r) => {
      lines.push('- ' + oneLine(r.name) + ' [' + oneLine(r.strength) + ']');
      const usage = oneLine(r.usage);
      if (usage) lines.push('  usage: ' + usage);
      conflictFlags(r, byId).forEach((f) => {
        lines.push('  conflict: ' + oneLine(f.with) + ' ('
          + oneLine(f.resolution) + ', winner=' + oneLine(f.winner) + ')');
      });
      const src = oneLine(r.source_path);
      if (src) lines.push('  source: ' + src);
    });
    lines.push('');
  }
  const checks = list.filter((r) => String(r.kind || '') === 'check-item');
  if (checks.length) {
    const done = checks.filter((r) => String(r.status || '') === 'done').length;
    lines.push('five-step planning check template: ' + done + '/' + checks.length + ' done');
    checks.forEach((r) => {
      lines.push(oneLine(r.status) + ' | ' + oneLine(r.name) + ' | ' + oneLine(r.notes));
    });
    lines.push('');
  }
  return asciiEsc(lines.join('\n') + '\n');
}

module.exports = {
  validateCapPatch,
  deriveCapState,
  mergeProbeIntoRows,
  conflictFlags,
  asciiJson,
  buildExportPayload,
  buildActiveMd,
  /* Shared constants for db.js (field ownership + vocab). */
  HUMAN_FIELDS,
  JOB_FIELDS,
  KIND_VOCAB,
  STRENGTH_VOCAB,
  DISP_VOCAB,
  STATUS_VOCAB,
  SCHEMA_ID,
};
