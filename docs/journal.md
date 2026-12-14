# wwit journal (append only; search, do not read whole)

2026-12-14 thread "Build wagon wheel web app": built v0.1.0-0.1.5 (web app, Firth validated vs Python, stimulus
redraw from variante-s.png, S22 scale, landscape + arc arrows, elderly-friendly taps, no-scroll layout). Two S22 CSVs
in repo root/uploads. Handed off at gauge red (6 rounds) with the dropped-frame investigation as next action.

2026-12-14 thread "Fix dropped frames in wagon wheel test": 0.1.7. Speed range 240-720 (Barna). Dropped-frame
mitigation (style changes at fixation onset, per-frame fixation redraw, warm-up draw, no per-frame layout read) and
max_gap_frame column; awaiting Barna's S22 run with frame log to confirm.
0.1.8: range restored to 120-720 (0.1.7 had doubled the minimum a second time); frame fixes kept.
0.1.9: Barna's two S22 CSVs were 0.1.6 at 120 Hz, one 75-85 ms stall per trial; blank also redrawn per frame; counter counts every wheel.
0.1.10: speed range 120-840 (Barna).
S22 0.1.10 run: 120 Hz, no stalls, 50/50 valid; v50 1121 vs 639 at 60 Hz -> refresh-rate dependence raised with Barna.
0.1.11: speeds shown in rpm (CSV unchanged). Branch fixed-60hz holds the 60 Hz update option.
0.1.12: 120 Hz required (Barna), gap threshold 12.5 ms.
0.1.13: adaptive top speed (added levels until a non-match at the top), rule per 120 Hz frame (<1800 deg/s), CSV + fit in rpm.
S22 0.1.13 run analysed: 90/92 valid, adaptive max +8 levels, v50 240.0 rpm (233.8-246.2); fit verified vs Python. Stray root CSV moved to uploads/.
0.1.14: start range 80-200 rpm, adaptive minimum, two fine levels (4.4 rpm) near the reversal, CSV level_phase (Barna: yes to both).
0.1.15: adaptive max/min stop on majority (share < 0.5 / >= 0.5) instead of first non-match; S22 run 05-26 had stopped at 3/5. Reproducibility review: only one bracketed 120 Hz run.
0.1.16: profile-likelihood CI for v50 (Barna); fixtures add S22 runs; reproducibility update (3 bracketed runs, SD 8.8 rpm).
0.1.17 (thread "Redesign wagon wheel speed protocol"): interval protocol (Barna's request): ramp in 1 deg/frame intervals with 2 random wheels each, confirm on a non-match, tip, dense A (15 wheels, tip +-1), false-tip resume, dense B (15 wheels, interim v50 +-0.75). Then Barna: degrees per frame is the primary measure, absolute ceiling half the dot spacing per frame at the run's measured Hz. Sim 200 runs/condition: unbiased, coverage 94-98%, 37-58 wheels vs 60-94 (docs/sim_0.1.17.md). Old adaptive-level code removed (in git history before 0.1.17).
Reversal vs guessing analysis (Barna's question): S22 runs show perceived reversal above the tip (0/20 matches, LR vs 0.5 floor 27, p 2e-7, fast RTs); docs/reversal_vs_guess.md, tools/reversal_vs_guess.py.
0.1.18: 6 high wheels (v50+1 to <15 deg/frame) after dense B, out of the v50 fit, CSV high_n/high_match_share (Barna chose on a card). Thread handed off at gauge red.
Thread "Start validation study question journal": docs/study_questions.md started (groups A-H, development observations O1-O6, checked references).
Same thread: Barna answered D1 (grading severity of neural effects of heart disease, no reference standard) and H3 (research first, MDR later possible); D revised (D5 dropped, D7 convergent/discriminant, D8 responsiveness, D9 clinical value), H5 MDR preparation added.
Same thread: B7 added (dark display: bright dots on black vs standard, Barna).

## 2026-12-14 Bayesian placement (thread "Add Bayesian wheel placement", 0.1.27, branch bayes-placement)
- js/psi.js (grid posterior, Psi / Psi-marginal), BayesSession in js/trials.js (ramp -> 30 Psi wheels -> 6 high), config psi*.
- tools/psi_ref.py independent numpy/scipy reference; 14 fixture cases match to 1e-8 (tests/psi.test.mjs). npm test 45/45.
- tools/sim_protocol.mjs rewritten for deg/frame at 60 Hz, protocols interval / psi / psi-marg. Results docs/sim_0.1.27.md.
- Headless browser smoke run for 0.1.27 was blocked in this session (auto mode); app.js change is 3 lines (protocol choice).

## 2026-12-14 S22 run 15:43 UTC (0.1.26, 60 Hz; wwit-data runs/BARNA/5PABFPWX/..._2026-12-14T15-43-10-215Z)
- 64 wheels (62 valid: 1 dropped_frames, 1 aborted), median 59.76 Hz, 1 wheel with a frame gap > 25 ms: 60 Hz holds.
- v50 12.23 deg/frame (122.1 rpm), profile CI 11.27-12.69, b1 -1.93/dpf; tools/firth_ref.py gives the same to 1e-8.
- High check 0/6 matched: reversal, as before.
- vs 120 Hz runs in deg/frame (12.0, 11.3, 11.2, 11.7; mean 11.55, SD 0.37): +0.7 deg/frame, CI overlaps 3 of 4. One run: no
  evidence yet that deg/frame differs between 60 and 120 Hz. The 0.1.4 60 Hz run (10.7, CI 10.0-11.3) used an old protocol.
- Placement: the ramp matched up to 13.3, tip interval 13-14, so dense A (12-15) and dense B (12.3-13.5) put 30 wheels
  where 27 were non-match; below v50 only ramp wheels -> lopsided CI (-0.96 / +0.46). This is what 0.1.27 Psi addresses.

## 2026-12-14 CI coverage fix (0.1.28, thread "Add Bayesian wheel placement")
- 0.1.27 coverage confirmed low without lapses (93.3% pooled, 2400 runs); spreading wheels did not fix it.
- tools/sim_lr.mjs: LR at the true v50, 14,400 runs per protocol -> cut-off 4.5 (cfg.ciCrit). firth.js opt.crit/lrAt/bounds.
- Python firth_ref profile_ci(level_chi2=4.5) on the S22 15:43 run = js (11.158-12.723). npm test 46/46.
- Honest net effect at valid 95%: typical observers ~same CI width as 0.1.26, steep -25-30%; RMSE of v50 15-20% lower.
