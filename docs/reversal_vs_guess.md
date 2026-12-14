# Reversal or guessing above the tipping point? (2026-12-14, Barna's question)

Data: valid trials of the S22 runs 02-06 (60 Hz), 05-17, 05-26, 05-34, 05-37 (120 Hz) in uploads/, speed in deg/frame
(speed_dps / calib_hz). 02-31 never reached the tip (max 7.1 deg/frame) and is left out; 0.1.0/0.1.6 runs have < 7 valid trials.
Script: tools/reversal_vs_guess.py.

## Match share by distance from each run's v50 (pooled)
| distance (deg/frame) | n | match | RT median ms (IQR) |
|---|---|---|---|
| < -3 | 210 | 1.00 | 413 (372-495) |
| -3 to -1 | 70 | 0.99 | 522 (416-729) |
| -1 to -0.25 | 25 | 1.00 | 572 (413-689) |
| -0.25 to +0.25 | 35 | 0.63 | 739 (601-1396); non-match 1351, match 706 |
| > +0.25 (up to +1.0) | 20 | 0.00 | 485 (420-759) |

## Models (common floor f = P(match) far above v50, run-specific v50 and slope, top 0.995)
- floor 0: -logL 29.63; floor free: f = 0.000 (same logL); floor 0.5: -logL 43.16.
- LR floor 0.5 vs free = 27.1, p = 2e-7. Profile 95% upper bound of f about 0.10.

## Reading
Above the tipping point the percept turns: 0 of 20 wheels matched, and responses there are as fast as well below the
tip (485 vs 413-572 ms), while slow, mixed responses occur only in a narrow band of about +-0.25 deg/frame around v50.
That is the pattern of a confident reversed percept, not of guessing (which would give about 50% and slow responses).
Limits: one observer (Barna), 5 runs, only 20 wheels above the tip, all within about 1 deg/frame of v50; nothing
sampled between about 12.5 and 15 deg/frame.
