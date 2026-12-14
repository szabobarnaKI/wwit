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
