# Masked inspection time (IT) mode, 0.1.35

Barna 2026-12-15: "Implement the masked IT approach for now, and mark the TOJ as a second alternative to explore
thereafter." Why IT replaces the wagon wheel as the candidate measure, with citations: Claude Doc "Phone tests of
temporal vision: ranked alternatives to the wagon wheel" (https://claude.ai/artifact/PRt7HBCkVgHA8xLfWzX98E).
Short version: a 60 Hz phone shows temporal frequencies only up to 30 Hz, so "up to which rate can you still see X"
tests (wagon wheel, flicker fusion) sit at ceiling for healthy people; "how short an exposure do you need" tests do
not, because older adults' thresholds are many frames long.

## How to run
Default since 2026-12-15 13:33 UTC (Barna: "Deploy with IT as default"): the plain link runs IT; `?test=0` = wagon wheel. All IT settings in js/config.js (it*), URL-overridable.

## Trial
1. Fixation cross 1000 ms (itFixation). Response halves already active, answers accepted only from mask onset.
2. Pi figure for exactly N display frames: cross bar 16 mm, legs 30 mm and 20 mm, line 1.5 mm, black on white,
   centred; long leg left or right (balanced in pairs). Sizes in mm from the device scale (no calibration, D4).
3. Backward mask 500 ms (itMaskMs): two identical zig-zag ("lightning") bars, 4.5 mm stroke, over both legs along
   the full long-leg length, so no length cue is left.
4. Blank; untimed answer (timeout 30 s, then shown again): tap the left or right half of the screen (each half shows
   a small Pi figure with the long leg on that side). Taps within 10 mm of the centre are ignored.
5. Duration (0.1.45, Barna): the duration actually shown is used, not the planned one: figure on screen from the
   2nd frame callback to the callback after the mask, in whole frames (CSV it_frames_shown, it_shown_ms). A dropped
   frame no longer invalidates the trial (before 0.1.45 it did, and the trial was shown again).

## Protocol (80 trials, about 5 min)
- 4 warm-up trials at 24 frames (400 ms), then 76 main trials: every 8th an easy one at 24 frames (motivation for
  elderly participants and information on lapses), the rest placed by Psi-marginal (Prins 2013) on the IT, from
  1 to 30 frames (500 ms at 60 Hz).
- Model (2AFC, guess 1/2): P(correct) = 1/2 + (1/2 - lapse) / (1 + exp(-b (ln x - ln a))), x = frames.
  IT = a = the duration giving 75% correct without lapses.
- Estimate: grid posterior, a log-uniform on 0.5-60 frames (121 points), slope b log-uniform 1-10 (16), lapse
  uniform on 0, 0.01, ..., 0.06. Reported: posterior median of a and its 2.5 / 97.5% quantiles (95% credible
  interval), in frames and in ms (x 1000 / measured Hz). Above 30 frames the screen shows "> 30 frames".
- Independent reference: tools/it_ref.py (numpy) -> tests/fixtures/it_cases.json, replayed by tests/it.test.mjs
  (placement entropies, chosen duration and estimate agree to 1e-7).

## Simulation (60 simulated runs per cell, true slope 3 unless noted, lapse 0.02)
| Setting | coverage | bias | SD of log(IT) | CI width (ratio hi/lo) |
|---|---|---|---|---|
| 60 trials, slope prior 0.5-20, lapse 0-0.1 | 93-98% | -11 to -15% | 0.26-0.30 | x4.5-7.5 |
| 80 trials, slope 1-10, lapse 0-0.1 | 95-98% | -9 to -11% | 0.18-0.21 | x2.8-2.9 |
| 80 trials, slope 1-10, lapse 0-0.06 (chosen) | 95-98% | -6 to -8% | 0.17-0.20 | x2.6-2.7 |
Chosen setting by true slope: 1.5 -> SD 0.33, CI x3.5; 6 -> SD 0.11, CI x2.1. True lapse 0 -> bias -9%, 0.05 ->
-1%, 0.08 -> +5%. The small negative bias is the lapse prior (higher assumed lapse -> shorter IT); it is the same
for every IT level, so it shifts all results by the same factor. Simulation script was throwaway; rerun by replaying
ItSession with pCorrect as observer (see tests/it.test.mjs, third test).

## Headless check (Chrome, 844x390 @3, 60 Hz)
Full 80-trial run: 80/80 trials frame-exact (it_shown_ms = frames x 16.7 ms), no console errors. All five languages:
instructions and result fit without scrolling. Wagon wheel mode unchanged (instructions, check, first wheels).

## Known risks (to check on phones and in the pilot)
- Brief targets: a dropped frame changes the duration; handled by the validity rule, but the invalid rate per phone
  must be watched (CSV invalid_reason).
- LCD vs OLED pixel response differs; norms per display type or one study phone model.
- Apparent-motion cue: when the mask appears, people may see movement at the short leg and learn to use it. Ask
  testers after the run; if common, change to the "flash" mask variants used in the IT literature.
- Young fast observers may reach 1-2 frames (floor); not the target group.

## Next alternative: visual temporal order judgement (TOJ), not built
Barna: explore after IT. Two high-contrast discs left and right, onset gap N frames, tap the side that came first
(same two-button screen). Young thresholds about 1-2 frames (floor), older adults clearly more (Busey et al. 2010;
Ulbrich et al. 2008; Feher da Silva et al. 2015). Needs a bias (PSS) term in the model.
