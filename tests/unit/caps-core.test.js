"use strict";
/**
 * Unit tests for assets/linked-gantt-board/caps-core.js (I-041 R39 pure
 * capabilities core). Node test runner + assert/strict, CommonJS require of
 * the source directly (no dist build, no fs/db inside the unit).
 * ADD-ON RULE: the empty / absent-registry paths are asserted here - no
 * export may throw or claim a pack is present when the registry is empty.
 * ASCII SOURCE RULE: every fixture below ships as \uXXXX escapes so the file
 * bytes stay pure ASCII (package CJK gate scans tests/ too) while the runtime
 * strings are still CJK for the round-trip assertions.
 */
const test = require("node:test");
const assert = require("node:assert/strict");
const caps = require("../../assets/linked-gantt-board/caps-core.js");

/* ---------- 1. deriveCapState: five states + KEEP_ENABLE probe case ----- */

test("deriveCapState: enabled truthy wins first", () => {
  assert.equal(caps.deriveCapState({ enabled: 1, verdict: "DELETE", probe_count: 9 }), "enabled");
  assert.equal(caps.deriveCapState({ enabled: 1, verdict: "", probe_count: 0 }), "enabled");
});

test("deriveCapState: verdict DELETE -> dropped, KEEP_DISABLED -> keep-disabled", () => {
  assert.equal(caps.deriveCapState({ enabled: 0, verdict: "DELETE", probe_count: 0 }), "dropped");
  assert.equal(caps.deriveCapState({ enabled: 0, verdict: "KEEP_DISABLED", probe_count: 0 }), "keep-disabled");
});

test("deriveCapState: probe_count > 0 -> probing; bare row -> registered", () => {
  assert.equal(caps.deriveCapState({ enabled: 0, verdict: "", probe_count: 3 }), "probing");
  assert.equal(caps.deriveCapState({ enabled: 0, verdict: "", probe_count: 0 }), "registered");
});

test("deriveCapState: KEEP_ENABLE with enabled=0 and probes > 0 lands probing", () => {
  assert.equal(
    caps.deriveCapState({ enabled: 0, verdict: "KEEP_ENABLE", probe_count: 2 }),
    "probing",
  );
  // Discrimination: same verdict with zero probes is still registered.
  assert.equal(
    caps.deriveCapState({ enabled: 0, verdict: "KEEP_ENABLE", probe_count: 0 }),
    "registered",
  );
});

/* ---------- 2. validateCapPatch: rejects + one full valid patch --------- */

test("validateCapPatch: rejects bad enabled values", () => {
  assert.throws(() => caps.validateCapPatch({ enabled: 2 }), /enabled must be one of: 0, 1/);
  assert.throws(() => caps.validateCapPatch({ enabled: true }), /enabled must be one of/);
  assert.throws(() => caps.validateCapPatch({ enabled: "1" }), /enabled must be one of/);
  // Discrimination: the two legal values pass.
  assert.deepEqual(caps.validateCapPatch({ enabled: 0 }), { enabled: 0 });
  assert.deepEqual(caps.validateCapPatch({ enabled: 1 }), { enabled: 1 });
});

test("validateCapPatch: rejects bad disp / strength / status vocab", () => {
  assert.throws(() => caps.validateCapPatch({ disp: "nope" }), /disp must be one of: bench, later, drop/);
  assert.throws(() => caps.validateCapPatch({ strength: "strong" }), /strength must be one of: enforce, advisory, reference/);
  assert.throws(() => caps.validateCapPatch({ status: "blocked" }), /status must be one of: , pending, doing, done/);
  // Discrimination: legal vocab values pass (status '' included).
  assert.deepEqual(caps.validateCapPatch({ disp: "bench", strength: "advisory", status: "" }),
    { disp: "bench", strength: "advisory", status: "" });
});

test("validateCapPatch: rejects malformed conflicts entries", () => {
  const base = { with: "cap.b", kind: "naming", resolution: "merge", winner: "", note: "" };
  assert.throws(() => caps.validateCapPatch({ conflicts: "[]", }), /conflicts must be an array/);
  assert.throws(() => caps.validateCapPatch({ conflicts: [Object.assign({}, base, { kind: "vibes" })] }),
    /conflicts\[0\]\.kind must be one of/);
  assert.throws(() => caps.validateCapPatch({ conflicts: [Object.assign({}, base, { resolution: "fight" })] }),
    /conflicts\[0\]\.resolution must be one of/);
  assert.throws(() => caps.validateCapPatch({ conflicts: [Object.assign({}, base, { winner: 42 })] }),
    /conflicts\[0\]\.winner must be a string/);
  assert.throws(() => caps.validateCapPatch({ conflicts: [Object.assign({}, base, { with: "" })] }),
    /conflicts\[0\]\.with must be a non-empty string/);
  assert.throws(() => caps.validateCapPatch({ conflicts: [Object.assign({}, base, { note: null })] }),
    /conflicts\[0\]\.note must be a string/);
  // Discrimination: a fully valid conflicts array passes through.
  assert.deepEqual(caps.validateCapPatch({ conflicts: [base] }), { conflicts: [base] });
});

test("validateCapPatch: rejects over-length fields, accepts a full valid patch", () => {
  assert.throws(() => caps.validateCapPatch({ name: "x".repeat(81) }), /name too long \(max 80\)/);
  assert.throws(() => caps.validateCapPatch({ what: "x".repeat(501) }), /what too long \(max 500\)/);
  assert.throws(() => caps.validateCapPatch({ why: "x".repeat(501) }), /why too long \(max 500\)/);
  assert.throws(() => caps.validateCapPatch({ source_path: "x".repeat(301) }), /source_path too long \(max 300\)/);
  assert.throws(() => caps.validateCapPatch({ usage: "x".repeat(2001) }), /usage too long \(max 2000\)/);
  assert.throws(() => caps.validateCapPatch({ notes: "x".repeat(2001) }), /notes too long \(max 2000\)/);
  assert.throws(() => caps.validateCapPatch({ prereq: "x".repeat(501) }), /prereq too long \(max 500\)/);
  assert.throws(() => caps.validateCapPatch({ audit_ref: "x".repeat(301) }), /audit_ref too long \(max 300\)/);
  // Boundary: exactly at the cap is legal.
  assert.equal(caps.validateCapPatch({ name: "x".repeat(80) }).name.length, 80);

  const conflict = { with: "OPS:naming", kind: "naming", resolution: "precedence-ops", winner: "ops", note: "floor wins" };
  const full = {
    name: "software-governance-kit",
    name_native: "",
    what: "Module toggles for governance checks.",
    why: "Deep integration when enabled.",
    source_path: "plugins/software-governance-kit",
    provenance: "WP2 seed",
    prereq: "none",
    usage: "Enable modules from the Capabilities view.",
    strength: "enforce",
    enabled: 1,
    disp: "bench",
    notes: "optional add-on",
    status: "done",
    conflicts: [conflict],
    audit_ref: "docs/CAPABILITY-CONFLICT-MATRIX.md",
  };
  const out = caps.validateCapPatch(full);
  assert.deepEqual(out, full);
  // Unknown keys are whitelisted out, never returned for the UPDATE.
  assert.deepEqual(caps.validateCapPatch({ id: "cap.x", sort: 9, name: "ok" }), { name: "ok" });
  assert.deepEqual(caps.validateCapPatch({}), {});
  assert.deepEqual(caps.validateCapPatch(null), {});
});

/* ---------- 3. mergeProbeIntoRows: field ownership split ---------------- */

test("mergeProbeIntoRows: human fields ignored+counted, job fields applied, input not mutated", () => {
  const rows = [
    { id: "cap.a", kind: "skill-pack", name: "A", enabled: 1, status: "", probe_count: 0, last_run: "", summary: "old", verdict: "" },
    { id: "cap.b", kind: "check-item", name: "B", enabled: 0, status: "pending", probe_count: 0, last_run: "", summary: "", verdict: "" },
    { id: "cap.c", kind: "module", name: "C", enabled: 0, status: "", probe_count: 0, last_run: "", summary: "", verdict: "" },
  ];
  const fileEntries = [
    { id: "cap.a", name: "HUMAN EDIT", enabled: 0, probe_count: 3, summary: "new" },
    { id: "cap.b", status: "done", probe_count: 1 },
    { id: "cap.c", status: "doing" },
    { id: "cap.ghost", probe_count: 9 },
  ];
  const res = caps.mergeProbeIntoRows(rows, fileEntries);

  // Unknown id skipped, never inserted.
  assert.deepEqual(res.skipped, ["cap.ghost"]);
  // merged = rows that received at least one applied field.
  assert.deepEqual(res.merged, ["cap.a", "cap.b"]);
  // Human fields counted per field, never applied.
  assert.ok(res.ignored.includes("name"));
  assert.ok(res.ignored.includes("enabled"));
  // status on a non-check-item row is not importable -> ignored, not applied.
  assert.ok(res.ignored.includes("status"));
  // Job fields applied; human fields on the row keep their SQLite values.
  const a = res.rows.find((r) => r.id === "cap.a");
  assert.equal(a.name, "A");
  assert.equal(a.enabled, 1);
  assert.equal(a.probe_count, 3);
  assert.equal(a.summary, "new");
  // Shared status applied on the check-item only.
  const b = res.rows.find((r) => r.id === "cap.b");
  assert.equal(b.status, "done");
  assert.equal(b.probe_count, 1);
  const c = res.rows.find((r) => r.id === "cap.c");
  assert.equal(c.status, "");
  // Input rows untouched (pure merge).
  assert.equal(rows[0].summary, "old");
  assert.equal(rows[1].status, "pending");
});

test("mergeProbeIntoRows: partial job update preserves the other job fields", () => {
  const rows = [{ id: "cap.a", kind: "module", name: "A", probe_count: 7, last_run: "2026-11-17T10:00", summary: "keep", verdict: "KEEP_ENABLE", ok: 1 }];
  const res = caps.mergeProbeIntoRows(rows, [{ id: "cap.a", probe_count: 8 }]);
  assert.deepEqual(res.merged, ["cap.a"]);
  const a = res.rows[0];
  assert.equal(a.probe_count, 8);
  assert.equal(a.last_run, "2026-11-17T10:00");
  assert.equal(a.summary, "keep");
  assert.equal(a.verdict, "KEEP_ENABLE");
  assert.equal(a.ok, 1);
});

test("mergeProbeIntoRows: empty registry / empty file are absence-safe", () => {
  assert.deepEqual(caps.mergeProbeIntoRows([], []), { rows: [], merged: [], skipped: [], ignored: [] });
  const res = caps.mergeProbeIntoRows([], [{ id: "cap.x", probe_count: 1, name: "n" }]);
  assert.deepEqual(res.skipped, ["cap.x"]);
  assert.deepEqual(res.merged, []);
  assert.deepEqual(res.ignored, []);
});

/* ---------- 4. asciiJson: CJK round-trip + ASCII bytes ------------------ */

test("asciiJson: CJK and surrogate pairs round-trip deep-equal, output is pure ASCII", () => {
  /* Fixtures are \uXXXX in source (ASCII file bytes); at runtime these are
     real CJK / accented / astral characters for the round-trip proof. */
  const obj = {
    name: "\u4e2d\u6587\u80fd\u529b",
    note: "line with \u00e9 accent",
    emoji: "\ud83d\ude00",
    nested: { list: ["\u6d4b\u8bd5", { deep: "\u5024" }] },
    n: 42,
    flag: true,
    none: null,
  };
  const out = caps.asciiJson(obj);
  // Every code unit below 0x80 (the package CJK gate rule for shipped text).
  for (let i = 0; i < out.length; i += 1) {
    assert.ok(out.charCodeAt(i) < 0x80, "non-ASCII at " + i);
  }
  assert.deepEqual(JSON.parse(out), obj);
  // Trailing newline is part of the contract.
  assert.ok(out.endsWith("\n"));
  // Discrimination: ASCII-only input is not mangled.
  assert.equal(caps.asciiJson({ a: "b" }), '{\n  "a": "b"\n}\n');
});

/* ---------- 5. conflictFlags: activation matrix ------------------------- */

function pairRows(aEnabled, bEnabled) {
  return new Map([
    ["cap.a", {
      id: "cap.a",
      enabled: aEnabled ? 1 : 0,
      conflicts: JSON.stringify([{ with: "cap.b", kind: "naming", resolution: "incompatible", winner: "cap.a", note: "n" }]),
    }],
    ["cap.b", { id: "cap.b", enabled: bEnabled ? 1 : 0, conflicts: "[]" }],
  ]);
}

test("conflictFlags: pair conflict active iff BOTH rows enabled", () => {
  const both = pairRows(true, true);
  const flags = caps.conflictFlags(both.get("cap.a"), both);
  assert.equal(flags.length, 1);
  assert.equal(flags[0].with, "cap.b");
  assert.equal(flags[0].winner, "cap.a");
  // One side off -> silent.
  const oneOff = pairRows(true, false);
  assert.deepEqual(caps.conflictFlags(oneOff.get("cap.a"), oneOff), []);
  const selfOff = pairRows(false, true);
  assert.deepEqual(caps.conflictFlags(selfOff.get("cap.a"), selfOff), []);
  // Unknown counterpart id -> silent.
  const orphan = new Map([["cap.a", {
    id: "cap.a", enabled: 1,
    conflicts: '[{"with":"cap.missing","kind":"memory","resolution":"incompatible","winner":"","note":""}]',
  }]]);
  assert.deepEqual(caps.conflictFlags(orphan.get("cap.a"), orphan), []);
});

test("conflictFlags: OPS rules fire when enabled for precedence/incompatible only", () => {
  const mk = (resolution, enabled) => new Map([["cap.a", {
    id: "cap.a",
    enabled: enabled ? 1 : 0,
    conflicts: JSON.stringify([{ with: "OPS:naming", kind: "naming", resolution, winner: "ops", note: "floor" }]),
  }]]);
  for (const resolution of ["incompatible", "precedence-ops", "precedence-cap"]) {
    const m = mk(resolution, true);
    const flags = caps.conflictFlags(m.get("cap.a"), m);
    assert.equal(flags.length, 1, resolution + " should flag when enabled");
    assert.equal(flags[0].winner, "ops");
    const off = mk(resolution, false);
    assert.deepEqual(caps.conflictFlags(off.get("cap.a"), off), [], resolution + " silent when disabled");
  }
  // merge / coexist never flag - OPS or pair, enabled or not.
  for (const resolution of ["merge", "coexist"]) {
    const m = mk(resolution, true);
    assert.deepEqual(caps.conflictFlags(m.get("cap.a"), m), [], resolution + " OPS must not flag");
  }
  const pairMerge = new Map([["cap.a", {
    id: "cap.a", enabled: 1,
    conflicts: '[{"with":"cap.b","kind":"process","resolution":"merge","winner":"","note":""}]',
  }], ["cap.b", { id: "cap.b", enabled: 1, conflicts: "[]" }]]);
  assert.deepEqual(caps.conflictFlags(pairMerge.get("cap.a"), pairMerge), []);
});

/* ---------- 6. buildActiveMd: precedence + enabled + template ------------ */

function mdFixture() {
  return [
    {
      id: "pack.kit", parent_id: "", kind: "skill-pack", name: "software-governance-kit",
      strength: "enforce", enabled: 1, usage: "Enable the modules you need.",
      source_path: "plugins/software-governance-kit", audit_ref: "", notes: "",
      status: "", probe_count: 0, verdict: "",
      conflicts: '[{"with":"OPS:naming","kind":"naming","resolution":"precedence-ops","winner":"ops","note":"floor"}]',
    },
    {
      id: "mod.disabled", parent_id: "pack.kit", kind: "module", name: "disabled-module",
      strength: "advisory", enabled: 0, usage: "DISABLED-MARKER-USAGE",
      source_path: "plugins/x", audit_ref: "docs/CAPABILITY-CONFLICT-MATRIX.md", notes: "",
      status: "", probe_count: 0, verdict: "",
    },
    { id: "pack.five-step", parent_id: "", kind: "methodology", name: "five-step method", strength: "reference", enabled: 0, usage: "", source_path: "", audit_ref: "", notes: "", status: "", probe_count: 0, verdict: "", conflicts: "[]" },
    { id: "chk.sense", parent_id: "pack.five-step", kind: "check-item", name: "Sense facts", strength: "advisory", enabled: 0, usage: "", source_path: "", audit_ref: "", notes: "collect", status: "done", probe_count: 0, verdict: "", conflicts: "[]" },
    { id: "chk.structure", parent_id: "pack.five-step", kind: "check-item", name: "Structure relations", strength: "advisory", enabled: 0, usage: "", source_path: "", audit_ref: "", notes: "link", status: "done", probe_count: 0, verdict: "", conflicts: "[]" },
    { id: "chk.verify", parent_id: "pack.five-step", kind: "check-item", name: "Verify cross-validation", strength: "advisory", enabled: 0, usage: "", source_path: "", audit_ref: "", notes: "", status: "doing", probe_count: 0, verdict: "", conflicts: "[]" },
    { id: "chk.act", parent_id: "pack.five-step", kind: "check-item", name: "Act execution", strength: "advisory", enabled: 0, usage: "", source_path: "", audit_ref: "", notes: "", status: "pending", probe_count: 0, verdict: "", conflicts: "[]" },
    { id: "chk.calibrate", parent_id: "pack.five-step", kind: "check-item", name: "Calibrate acceptance", strength: "advisory", enabled: 0, usage: "", source_path: "", audit_ref: "", notes: "", status: "pending", probe_count: 0, verdict: "", conflicts: "[]" },
  ];
}

test("buildActiveMd: precedence block, enabled-only usage, conflict winner, template N/5", () => {
  const md = caps.buildActiveMd(mdFixture(), "2026-11-18T12:34:56");
  // Header + standing precedence block (the three pinned rules).
  assert.ok(md.startsWith("schema: ai-project-ops.capabilities/1.0\n"));
  assert.ok(md.includes("asof: 2026-11-18T12:00"));
  assert.ok(md.includes("OPS floor always wins - I1-I10 (docs/DISCIPLINE-INVARIANTS.md)"));
  assert.ok(md.includes("TASK-LOG PDCA format"));
  assert.ok(md.includes("loopback trust boundary"));
  assert.ok(md.includes("ASCII-shipped-text rule"));
  assert.ok(md.includes("per-capability conflict line names the winner"));
  assert.ok(md.includes("docs/CAPABILITY-CONFLICT-MATRIX.md"));
  // Enabled-only usage line; the disabled module's usage never appears.
  assert.ok(md.includes("Enable the modules you need."));
  assert.ok(!md.includes("DISABLED-MARKER-USAGE"));
  // Active conflict chip names the winner.
  assert.ok(md.includes("conflict: OPS:naming (precedence-ops, winner=ops)"));
  assert.ok(md.includes("source: plugins/software-governance-kit"));
  // Template progress counts done/total over ALL check rows (2/5) and lists
  // every row, not only the done ones.
  assert.ok(md.includes("five-step planning check template: 2/5 done"));
  assert.ok(md.includes("done | Sense facts | collect"));
  assert.ok(md.includes("doing | Verify cross-validation |"));
  assert.ok(md.includes("pending | Act execution |"));
  assert.ok(!md.includes("No add-on capabilities enabled."));
  // Always ASCII.
  for (let i = 0; i < md.length; i += 1) assert.ok(md.charCodeAt(i) < 0x80, "non-ASCII at " + i);
});

test("buildActiveMd: nothing enabled -> single No-add-on line after precedence", () => {
  const md = caps.buildActiveMd(mdFixture().map((r) => Object.assign({}, r, { enabled: 0 })), "2026-11-18T09:05");
  assert.ok(md.includes("No add-on capabilities enabled."));
  assert.ok(!md.includes("Enable the modules you need."));
  assert.ok(!md.includes("## Enabled add-on capabilities"));
  // Precedence block still present before the line.
  const idx = md.indexOf("No add-on capabilities enabled.");
  assert.ok(idx > md.indexOf("OPS floor always wins"));
  // Template block still renders (check rows exist regardless of enablement).
  assert.ok(md.includes("five-step planning check template: 2/5 done"));
});

test("buildActiveMd: empty registry is absence-safe (no throw, no pack claim)", () => {
  const md = caps.buildActiveMd([], "2026-11-18T09:00");
  assert.ok(md.includes("schema: ai-project-ops.capabilities/1.0"));
  assert.ok(md.includes("OPS floor always wins"));
  assert.ok(md.includes("No add-on capabilities enabled."));
  assert.ok(!md.includes("five-step planning check template"));
  assert.ok(!md.includes("software-governance-kit"));
  for (let i = 0; i < md.length; i += 1) assert.ok(md.charCodeAt(i) < 0x80);
});

test("buildActiveMd: CJK runtime values escape to ASCII", () => {
  const md = caps.buildActiveMd([{
    id: "cap.cjk", parent_id: "", kind: "skill-pack", name: "\u4e2d\u6587\u80fd\u529b",
    strength: "advisory", enabled: 1, usage: "\u7528\u4e00\u4e0b", source_path: "",
    audit_ref: "", notes: "", status: "", probe_count: 0, verdict: "", conflicts: "[]",
  }], "2026-11-18T09:00");
  for (let i = 0; i < md.length; i += 1) assert.ok(md.charCodeAt(i) < 0x80);
  // The escaped form appears in the output; the raw CJK runtime value never does.
  assert.ok(md.includes("\\u4e2d\\u6587"));
  assert.ok(!md.includes("\u4e2d\u6587\u80fd\u529b"));
});

/* ---------- 7. buildExportPayload: schema / generated / asof ------------ */

test("buildExportPayload: schema marker, generated true, hour-truncated asof", () => {
  const rows = [{ id: "cap.a", name: "A", enabled: 1, conflicts: '[{"with":"OPS:language","kind":"language","resolution":"coexist","winner":"","note":""}]' }];
  const payload = caps.buildExportPayload(rows, "2026-11-18T12:34:56.789Z");
  assert.equal(payload.schema, "ai-project-ops.capabilities/1.0");
  assert.equal(payload.generated, true);
  assert.equal(payload.source, "sqlite-export");
  assert.equal(payload.asof, "2026-11-18T12:00");
  assert.equal(payload.capabilities.length, 1);
  // conflicts exported as a parsed array, not the SQLite text cell.
  assert.ok(Array.isArray(payload.capabilities[0].conflicts));
  assert.equal(payload.capabilities[0].conflicts[0].resolution, "coexist");
  // asof already at :00 stays stable; empty registry still builds.
  assert.equal(caps.buildExportPayload([], "2026-11-18T09:00").asof, "2026-11-18T09:00");
  const empty = caps.buildExportPayload([], "2026-11-18T09:00");
  assert.deepEqual(empty.capabilities, []);
  // The payload is asciiJson-able and round-trips.
  assert.deepEqual(JSON.parse(caps.asciiJson(payload)), payload);
});
