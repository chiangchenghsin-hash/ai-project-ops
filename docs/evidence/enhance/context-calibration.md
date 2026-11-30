# E4 context-gate calibration - pre-registration and report

Status: PRE-REGISTERED (window open). The report section appends at window close.
Rule (B-1): I11 flips UNCERTAIN -> HARD only via the judged report below. Nothing
in this file may be edited after the first case adjudication except the Report
section; the Pre-registration block is frozen at the timestamp line.

## Pre-registration (frozen 2026-11-28, before any adjudication)

Window: 2026-11-28 .. 2026-12-12 (14 days; starts at the W22 live shadow runs -
the probe has been archiving one record per Stop since 2026-11-28).

T1 (fire condition, what a HARD I11 would act on):
- measured total (input + cache_read + cache_creation of the last transcript
  usage block - the gate-grade formula, fact-lock D1) >= 85% of the configured
  context window.
- Window source order: statusline context_window.context_window_size, then the
  model's documented window; when both are absent the case is excluded from
  adjudication (recorded as window-unknown, never counted as a miss).

T2 (flip rule, judged once at window close):
- (a) >= 25 archived probe records inside the window;
- (b) every would-fire case adjudicated by a human; false-block rate <= 2%;
- (c) zero cases where firing would have destroyed work (fail-safe holds);
- (d) >= 1 adjudicated TRUE positive (the reading was right to warn).
- If (d) fails: verdict = "insufficient signal", window extends 2 weeks, I11
  stays UNCERTAIN. Any (b)/(c) failure: verdict = "no flip", threshold goes
  back to pre-registration.
- Split (L0/L1/L2) and the 22.5% buffer stay advisory forever; the flip covers
  the measured total only.

Red lines carried: the probe never blocks (exit 0 always); no threshold is
hard-coded in any gate before the flip; per-case verdicts cite record file names,
never transcript paths (leak rule: home prefix collapses to <HOME>/).

## Retention (frozen policy; execution gated)

- Probe records under docs/evidence/enhance/context-probe/ stay intact until the
  window closes and this report is filed (calibration needs every record).
- After the report: prune keeps last.json + the adjudicated case records + one
  per-day sample; the rest may be deleted ONLY when a git commit carrying them
  exists (R-4 backstop). No git, no prune.

## Adjudication procedure (frozen 2026-11-28 at window open)

- Sweep cadence: every 3 days the main session reads the new probe records
  (docs/evidence/enhance/context-probe/, source != 'probe' preferred but all
  sources count) and classifies each against T1.
- Window join rule: a record's window comes from the nearest PRECEDING
  statusline crosscheck record (crosscheck.window) in the same session; else
  the session-known window; else the record is window-unknown and EXCLUDED
  from adjudication (per T1) but still counted in the totals.
- Case table (append rows under Report while the window runs):

  | record file | at | measured | window | pct | would-fire | verdict | note |

  would-fire = pct >= 85 (T1). verdict = TRUE | FALSE | pending, human-set.
- The first sweep over the 22 archived records is the procedure smoke
  (E4-LOCK acceptance 4): its counts prove the classification computes.

## Report (append at window close; empty until then)

(see T2 verdict, per-case table, and the I11 flip decision here)

### Sweep S1 (2026-11-30, due 2026-12-01) - records accrued since window open

Window join: no statusline crosscheck records -> session-known 1,000,000
(model mimo-v2.6-pro[1m]). T1 threshold 850,000 (85%).
Counts: records=5 would-fire=0 safe=5 window-unknown=0. The 22 scripted
archives were classified in the E4-OPEN procedure smoke (22 safe / 0
would-fire) and are not re-listed.

| record file | at | measured | window | pct | would-fire | verdict | note |
|---|---|---|---|---|---|---|---|
| 2026-11-28T06-02-04-067Z.json | 2026-11-28T06:02:04Z | 273178 | 1000000 | 27.3% | no | - | first live stop-hook record (hooks armed at E4-OPEN) |
| 2026-11-28T09-18-33-236Z.json | 2026-11-28T09:18:33Z | 301556 | 1000000 | 30.2% | no | - | E5 round turn |
| 2026-11-28T09-26-27-339Z.json | 2026-11-28T09:26:27Z | 326467 | 1000000 | 32.6% | no | - | E5/E6 round turn |
| 2026-11-28T09-31-00-408Z.json | 2026-11-28T09:31:00Z | 333322 | 1000000 | 33.3% | no | - | E8 round turn |
| 2026-11-30T02-41-28-144Z.json | 2026-11-30T02:41:28Z | 215826 | 1000000 | 21.6% | no | - | E8 round close (accrual verified live) |
