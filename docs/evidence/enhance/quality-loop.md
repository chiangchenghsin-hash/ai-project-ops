# Quality loop (R7): job registration + monthly reports

R7 is the 30-day re-check that keeps the discipline honest after a landing.
This file registers the job and archives one report section per cycle (newest
first). The two promotion-gate pre-req slots (A5 version-drift re-verify,
crash-recovery drill) share this home because the gate keys on both.

## Job registration (presence-gated)

| field | value |
|---|---|
| job | R7 30-day re-check |
| cadence | 30 days; cycle 1 = 2026-11-30, next due 2026-12-30 |
| presence gate | bound to [references/panel.md](../../../references/panel.md#presence-gate): run only while the human is active (transcript or tracked-file mtime inside PRESENCE_HOURS); absent -> record `skipped: not present`, exit 0, never spend |
| owner | main session, human-activated; zero-token by default |
| checklist | battery (selftest / plan-sync --check / prd-to-action / localize / validate_skill / discipline-gate) + `node scripts/memory-audit.js` (I14 queue) + emergence recount from the three stores + E4 window and E5 recon status lines |
| report | append one `## Cycle N - date` section below; slot evidence belongs in the cycle that runs it |

## Promotion gate (SHUT)

Opening requires BOTH: the R7 first number (cycle 1 below) AND a real
crash-recovery drill screenshot. Status at cycle 1: number **landed**;
screenshot form **pending** -> gate stays **SHUT**. No external narrative
before the gate opens; the banned claims stay banned ("20-40% token savings",
"30k agents").

## Cycle 1 - 2026-11-30

Snapshot numbers (dated facts, not live claims; full command output is pasted
in the ledger E9 entry):

| signal | value (2026-11-30) |
|---|---|
| scoreboard | PASS 61 / FAIL 1 (frozen offset -14/0) |
| PDCA entries | 138 in docs/TASK-LOG.md |
| issues | 45 registered / 43 done / 2 open (I-021 standing, I-044 R-4 hold) |
| battery | selftest 65/65; plan-sync 45/45; prd-to-action 10/10; CJK=0; broken=0 leaks=0; gate PASS (10 hard / 6 soft) |
| emergence | 2/31 attributed (W30, W31 -> discovered_by W19) = 6.5% |
| E4 window | open 2026-11-28..2026-12-12; accrual live (5 stop-hook records); sweep S1 = 5 safe / 0 would-fire |
| E5 recon | ALARM rows=2 (rollup grain lags per-request 93-99%; per-request is the audit grain) |
| E8 memory | queue=0; surfaces=1/4 (auto memory only) |
| rework route | PASS->rework chain exercised in-window: GAPFIX batch 2026-11-28 (review found the landed scoreboard unreproducible from the ledger, G9 -> rework LOCK/judged entries + K8 negative control + frozen offset) and the W25 close gap (judged -> un-flipped status found at close -> Addendum + re-flip) |

### A5 version-drift re-verify slot - evidence (2026-11-30)

- Observed: `claude --version` = 2.1.330, equal to the fact-lock C matrix BIN
  row (no drift observed); the harness billing header carries 2.1.332.cf6 on
  the extension channel - recorded as an observation, matrix unchanged.
- Re-run on the running engine: compression drill leg A green (write 138 ms /
  verify 7/7 MATCH 136 ms) plus the full selftest 65/65 (J1-J8 compression
  cases inside).

### Crash-recovery drill slot - evidence (2026-11-30)

- Leg 0 (real tree): the live compact event 2026-11-28T09:34Z was restored at
  2026-11-30T02:22:38Z -> `VERIFIED 7/7 MATCH` (`compact-state.js --verify`
  against the real state, no fixture).
- Leg B (scripted, throwaway root - live state untouched, E14 red line):
  tamper scoreboard -> `VERIFIED 6/7 MATCH` + exit 2 (drift caught, field
  named) -> rebuild `--write` -> `VERIFIED 7/7 MATCH`.
- Promotion-gate screenshot form: PENDING (a captured real-crash moment is
  required at promotion time) -> gate stays shut.

### E4 sweep S1 (run 2026-11-30, due 2026-12-01)

Case rows recorded in [context-calibration.md](context-calibration.md):
5 new stop-hook records, window join session-known 1,000,000 ->
5 safe / 0 would-fire / 0 window-unknown (T1 threshold 850,000).
