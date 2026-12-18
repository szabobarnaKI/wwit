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

## 2026-12-14 Second tester SZABO (iPhone 375x667, 0.1.27) and swapped-arrow detection (0.1.29)
- Runs 18:56 / 19:39: v50 11.93 [11.87, 11.97] / 11.97 [11.91, 12.05] deg/frame, slope -24 / -16, 0/6 high matched.
- Run 18:52: every answer non-match (0.6-2.6 deg/frame): arrows swapped; Psi then put 26 wheels at 0.6. -> D37, 0.1.29.
- Barna chose to keep 0.1.27 live (not 0.1.28 calibrated CI, branch ci-calibration).

## 2026-12-15 Grating stimulus (thread "Add new default wheel image", 0.1.31, branch grating-stimulus)
- Barna's AI-generated image: 20 cycles (FFT at 5 radii, crossings 18.0 +- 0.2 deg), grating 0.235-1 of outer radius.
- 0.1.31: GratingWheel (procedural, luminance sinusoid), default; ?stim=0 dot wheel; speeds x0.6; ceiling 9 deg/frame.
- Headless render check: harmonic 20 amplitude 0.50, harmonics 40/60 < 0.0002, rotation by 7.3 deg exact. npm test 53/53.
- Re-analysis (docs/reversal_vs_guess.md): dot-wheel v50 11.3-12.2 for both testers = spiral nearest-neighbour crossover
  12.4-12.8 (tools/dot_wheel_geometry.py). Barna 2026-12-15 10:34 (0.1.30): 62/62 matched, 31 at 14.9: learned cue (zoom?).
- Barna run 2026-12-15 11:18 UTC (0.1.31 grating, S22, 59.9 Hz, 64 wheels, 62 valid): ramp matched everything up to the
  ceiling (27/27 to 8.77), then Psi put every wheel at 8.6-8.94: 8.94 -> 16/20 matched, 8.6-8.7 -> 10/10, high 5/6.
  No reversal; matching stays well above chance at 8.94, where both directions are almost equally near (8.94 vs 9.06).
  Frame steps steady (SD 0.03 deg, all < 9). Fit: v50 12.97 extrapolated, CI open (>= 8.98) -> no threshold: ceiling effect.
  Ceiling = half period per frame = 30 Hz temporal frequency at 60 Hz for ANY periodic stimulus.
- 0.1.32 (Barna "both"): 6 frame-locked probe wheels at exactly half period (leak check), ?contrast= for the grating. 54/54.
- Barna run 2026-12-15 11:29 UTC (0.1.32, grating, contrast 1): ramp all matched to 8.94; Psi phase in STREAKS: 12 non-
  matches in a row (8.94 -> 8.04), then 10 matches in a row (incl. 5 at 8.94), then 4 non-matches at 8.94; high 1/6.
  Runs test over the 37 psi+high answers: 9 runs vs 18.4 expected, z -3.3 (clustered). Same speed (8.94) gives 5/5 then 0/4:
  bistable, sticky percept near the ceiling, not a stable threshold. Fit v50 8.53 [7.89, 9.59]. Probe (exactly 9) 4/6 =
  0.67 (n 6: no evidence of a leak, p 0.34). Compare 11:18 run: 80% matched at 8.94.
- Barna run 2026-12-15 11:35 UTC (0.1.32, grating, contrast 0.15): ramp 26/26 to 8.78; 8.94 -> 16/20 (non-matches in two
  pairs, otherwise steady), 8.58-8.7 -> 10/10, high 6/6; probe 4/6 (pooled with 11:29: 8/12, p 0.19 one-sided). Fit v50
  12.86 extrapolated, CI open: ceiling again. Contrast 0.15 did not bring the threshold below 9 deg/frame (= 30 Hz).
- 0.1.33: ?stimMs= brief presentation (Barna: contrast 0.15 barely visible). Branch grating-stimulus.

## 2026-12-17 thread "Switch TOJ to 40-trial curve scoring" (0.1.52, D59)
- Implemented the one-parameter TOJ curve on |SOA| (js/toj.js TojAbsPosterior etc.), tojTrials 76 -> 36, removed tojAlpha*/tojBeta*.
- tools/toj_ref.py: abs_* reference, absCases fixtures (old JND/PSS cases unchanged). npm test 71/71.
- JS sim 40 runs/cell (JND/PSS 1.5/0, 3/0, 3/1.5, 6/0, 10/1): bias -8/-15/-11/-4/-4%, SD log 0.26-0.33, coverage 93-100%, CI x3.8-4.5.
- Headless Chrome (CDP, 844x390, S22 UA, random answers): 40/40 valid, phases 4/32/4, shown = planned, measure abs75toj, no errors, no scroll.
- Rebased toj onto main b8f9daa (other thread's docs paragraph on the curve name kept).

## 2026-12-18 same thread: 0.1.53 (D60) TOJ back to 80 trials
- Barna asked after older testers' 40-trial runs (repeats 8.6/2.5 and 3.2/1.6/4.7 frames). tojTrials 36 -> 76; test updated; npm test 71/71; headless 80/80 valid, phases 4/67/9, no errors.
