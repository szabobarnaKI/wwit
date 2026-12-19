# Run quality-control limits (js/qc.js)

A run is NOT valid when any 'fail' flag is set; the result screen then says "repeat the test". 'warn' flags are
recorded only. Limits are pre-specified constants; they are provisional until the validation study fixes them.

## QC_VERSION 1 (0.1.57, 2026-12-18, D64)
| Flag | Level | Rule | Why |
| --- | --- | --- | --- |
| INCOMPLETE | fail | > 15% of attempts repeated (timeout, interruption, refresh drop) | run disturbed |
| FRAME_TIMING | fail | < 90% of valid trials shown for exactly the planned frames (wheel: without a dropped frame) | phone could not time the test (D51 keeps such trials at the shown duration) |
| TIMING_OUTLIER | warn | any trial >= 2 frames off the plan | single large timing error |
| REFRESH_RATE | fail | median refresh of the run outside 55-65 Hz | wrong display mode |
| EASY_ERRORS | fail | > 1/3 of easy (warm-up + easy) trials wrong | lapses, task not understood |
| EASY_ERROR | warn | any easy trial wrong | attention lapse |
| EASY_FEW | warn | < 3 valid easy trials | lapse check not possible |
| SIDE_BIAS | warn | left-answer share outside 0.2-0.8 | strong guessing bias (seen in older testers) |
| ANSWERS_SWAPPED | warn | swapped-answer correction applied (wheel, D37) | |
| NO_ESTIMATE | fail | no valid fit | |
| FLOOR | warn | estimate < 1 frame | limited by the 60 Hz frame, not the person |
| CEILING | warn | estimate > longest duration offered | extrapolated |
| SIZE_ESTIMATED | warn | screen scale not from a model table | stimulus size uncertain |
| SETTINGS_CHANGED | warn | URL overrides other than ?test= / ?tojMode= | not the locked protocol |
| BUILD_UNKNOWN | warn | run has no build hash (before 0.1.57) | traceability |

Open: the fail limits are judgement, not data. Check them against all pilot runs (how many would have failed) before
the first study; any change = QC_VERSION 2.
