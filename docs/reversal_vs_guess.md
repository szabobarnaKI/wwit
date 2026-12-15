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

# 2026-12-15 re-check for the new grating stimulus (thread "Add new default wheel image", 0.1.31)

Data: every run in wwit-data runs/ (Barna S22 and second tester SZABO iPhone), speeds in deg/frame. Script for the
geometry: tools/dot_wheel_geometry.py.

## What the dot-wheel runs show
| run | stimulus speeds near/above v50 | v50 (deg/frame) | high check |
|---|---|---|---|
| Barna 120 Hz 05-17, 05-34, 05-37, 10-14 | 0.10-0.50 matched at 11.5-12.5; 0/10 above 12.5 (10-14) | 12.0, 11.3, 11.3, 11.7 | 0/6 (10-14) |
| Barna 60 Hz 15-43 (0.1.26) | 0.17 at 12.5-13.5, 0/15 at 13.5-15 | 12.2 | 0/6 |
| SZABO 60 Hz 18-56, 19-39 (0.1.27) | 0.48 / 0.58 at 11.5-12.5, 0/13 above | 11.9, 12.0 | 0/6, 0/6 |
| **Barna 60 Hz 2026-12-15 10-34 (0.1.30)** | **62/62 matched, 31 of them at 14.9** | none (no fall) | **6/6 matched** |

1. Until yesterday both testers, both phones, 60 and 120 Hz gave the same v50, 11.3-12.2 deg/frame, with fast,
   confident non-matches above it (reversal, not guessing; LR test in the section above).
2. That value is predicted by the stimulus geometry alone: the rings are offset by 15 deg (spiral), so after one frame
   the nearest dot is the neighbouring ring's dot, displaced by s - 15 deg (backwards) and 27% in radius, from about
   12.4-12.8 deg/frame on the main rings (tools/dot_wheel_geometry.py), well below half the dot spacing (15).
   The reversal was real but made by the spiral layout, so it is the same for everyone: it cannot grade people.
3. Today's run breaks the pattern: every wheel matched, including 31 Psi wheels at 14.9 deg/frame, where the dot
   wheel is physically almost ambiguous (+14.9 vs -15.1 deg). The first of those answers were slow (1.1-3.0 s), later
   ones fast (0.5-0.9 s): a cue was learned. The likely cue: the pattern is roughly self-similar (15 deg turn ~ x1.27
   scale), so near 15 deg/frame the wheel looks like zooming in or out, and the zoom direction gives away the turn
   direction. Not confirmed; ask Barna what he saw.
   Barna's answer (2026-12-15 11:18 UTC): no difference was noticed, but this time he watched the movement inside the image
   rather than the outer border. That fits the geometry better than the zoom idea: the neighbouring-ring match starts at
   12.4-12.8 deg/frame on the middle and outer rings (outermost 12.7), at 14.3 on ring 3, and never below 15 on the two
   innermost rings. Looking at the inner rings therefore shows the true direction up to the ceiling. The dot wheel's
   result depends on where a person looks; the grating's does not (same period at every radius, no rings).

## What to expect from the grating (0.1.31 default)
- Pure sinusoid, 20 cycles (period 18 deg), no radial structure: the only competing match is s - 18, so up to the
  ceiling (9 deg/frame) every physical motion signal points the true way; at 9 exactly both ways are equal.
- So below the ceiling a person who loses the direction should GUESS (match -> 0.5), not reverse. Reversal would need
  s > 9, which the app never shows (half-period rule).
- The fit (Firth logit, P from 1 to 0, v50 = 50% point) and the Psi model assume reversal. With guessing, the curve
  stops at 0.5, and v50 comes out at or beyond the ceiling. The high check (6 wheels near the ceiling) shows which:
  match share ~0 = reversal, ~0.5 = guessing.
- Pilot runs decide whether the outcome must change to a guessing model (P from 1 to 0.5, threshold = 75% point).
- The image's "~10 Hz optimal" label is about the CONTINUOUS wagon-wheel illusion (steady light, bistable, needs
  seconds of viewing). The app shows each wheel until the first answer (median ~0.6 s), so it measures sampled-motion
  direction, not that illusion. 10 Hz on the grating = 3 deg/frame = 30 rpm at 60 Hz.
