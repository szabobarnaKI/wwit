# Swapped-arrow detection (0.1.29, 2026-12-14)

Barna (2026-12-14, after SZABO's iPhone run 18:52 answered every wheel the wrong way, even at 0.6 deg/frame): "Do not
add a practice wheel. Identify when arrows are used in the opposite way and correct for it automatically."

Rule (js/trials.js IntervalSession, also used by BayesSession; config flip*): if the FIRST ramp interval (2-3 deg/frame)
ends with <= flipTrigger (0.5) matched, show flipCheck (4) wheels at 0.5-1 deg/frame, far below any reversal. If <=
flipShare (0.25) of those match, the arrows are swapped: every answer of the run is read reversed (match = 1 - match,
also for all later wheels), and the ramp starts again at 2 deg/frame. Otherwise the run goes on as before. The slow
wheels stay in the fit. Silent for the participant; CSV column response_flipped, phase 'flipcheck'. SZABO 18:52 would
have been caught (2/2 non-match at 2.5, then non-match at 0.6-0.8).

`node tools/sim_flip.mjs 500` (trigger 0.25) and `FLIP_CONDS='[[2.5,3],[4,3],[10.7,1]]' node tools/sim_flip.mjs 300`
(trigger 0.5, the chosen setting). Error = |posterior v50 - true v50| in deg/frame (median).

| arrows | v50 | slope | lapse | runs flipped | slow check shown | median error |
|---|---|---|---|---|---|---|
| swapped | 1 / 1.5 | 3 | 0.04-0.1 | 0 / 1-1.4% | | ~14 (not caught) |
| swapped | 2.5 | 3 | 0.04 / 0.1 | 66.7 / 62.0% (trigger 0.25: 44 / 39%) | | 0.18 / 0.21 |
| swapped | 4 | 3 | 0.04 / 0.1 | 99.7 / 98.3% | | 0.09 / 0.11 |
| swapped | 10.7 | 3 | 0.04 / 0.1 | 99.6 / 98.2% (trigger 0.25) | | 0.10 / 0.11 |
| swapped | 10.7 | 1 | 0.04 / 0.1 | 99.7 / 97.3% | | 0.29 / 0.33 |
| normal | 1 | 3 | 0.04 / 0.1 | 10.8 / 11.2% (false) | 99% | |
| normal | 1.5 | 3 | 0.04 / 0.1 | 0 / 0.4% | 94-97% | |
| normal | 2.5 | 3 | 0.04 / 0.1 | 0 / 0% | 58-65% | |
| normal | >= 4 | 1-3 | 0.04 / 0.1 | 0% | 0-1.3% | |

Limits: a swapped person with v50 below ~2 deg/frame (20 rpm at 60 Hz) cannot be told from a normal one by this rule
(at the first interval they already look normal); a normal person with v50 ~1 deg/frame is wrongly flipped ~11%.
Both need a v50 far below anything seen so far (11-12 deg/frame).
