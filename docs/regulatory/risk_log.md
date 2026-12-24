# Risk log (in the spirit of ISO 14971; living, not a risk management file yet)

| ID | Hazardous situation | Cause | Control | Verified by |
| --- | --- | --- | --- | --- |
| R1 | Wrong threshold from mistimed stimuli | dropped frames, adaptive refresh, slow phone | per-trial frame times; shown duration used (D51); FRAME_TIMING / REFRESH_RATE fail run | tests/qc.test.mjs, tests/it.test.mjs; photodiode check per model (open) |
| R2 | Wrong stimulus size | phone model not in table, display zoom | model tables; SIZE_ESTIMATED warn; scale method in CSV | tests/screen.test.mjs; ruler check (open) |
| R3 | Result from a non-standard protocol | URL overrides left in a study link | overrides in CSV; SETTINGS_CHANGED warn; frozen release URLs | tests/qc.test.mjs |
| R4 | Result cannot be traced to the code | root URL changes with each push | build_hash + app_version in every CSV row; release folders | tests/build.test.mjs |
| R5 | Person did not understand the task or lapsed | elderly, attention | hand demo, practice, easy trials; EASY_ERRORS fail | tests/qc.test.mjs; older testers (formative) |
| R6 | Strong side guessing biases estimate | response bias | SIDE_BIAS warn; sides balanced at every duration (D65) | tests/qc.test.mjs, tests/it.test.mjs |
| R11 | Runs of one person are mixed up in order, or practice effects are read as change | several runs per person, extra runs, breaks of different length | run_no, plan_run, prev_run_h, break_before_ms in the CSV; plan per ID, test and app copy (D69). Limit: runs on another phone are not seen | tests/pacing.test.mjs |
| R12 | Progress display influences the answers | feedback, distraction during the stimulus | bar independent of correctness and hidden from fixation to answer (D69) | tests/pacing.test.mjs; headless check 0.1.62 |
| R7 | Estimate at the 60 Hz floor read as normal | 1-frame resolution limit | FLOOR warn | tests/qc.test.mjs |
| R8 | Data mixed up between persons or phones | typed IDs, shared phones | phone ID, session ID, ID/phone folders; QR session codes (0.1.56 branch) | tests/upload.test.mjs |
| R10 | Mask gives an answer cue or lets the figure show through, so IT is too low or display-dependent | white checks over a line (0.1.59: iPhones ~2x easier); line-shaped mask parts that continue the short leg (0.1.60: apparent growth) | solid rectangle without line-shaped parts or gaps (D68) | tests/it.test.mjs "solid square mask"; ABBA re-pilot vs bars on iPhone and S22 (open) |
| R9 | Clinical decision made on a research result | misuse | "research use only" on start and result screens | headless check 0.1.57 |
| R10 | Personal data exposed | public repo, uploads | pseudonymous IDs; private wwit-data; no names in repo | review (open: DPIA) |
| R9 | Testers or reviewers offended by the stimulus; tester stops | lightning mask could be read as SS runes | noise mask (D66); symbol check of all stimuli before a new country | it_symbol_check_2026-12-21 (project files); re-check when a stimulus changes |
