# wwit web app handoff
Updated 2026-12-14 05:50 UTC by thread "Analyse wagon wheel test run" (handed off at gauge yellow before a large task) (branch web-app, mirrored to main)
Versions: app 0.1.16
Tests: `npm test` 24/24 passed in container; headless Chrome smoke run (844x390@3 landscape, 4 trials) completed, CSV has max_gap_frame, no console errors.

## Goal of this phase
Static web app (no backend) implementing the Gemini design's test logic: 50 trials, rotating dot wheel,
Left/Right response, 10 s cap, Firth logit match~speed, v50=-b0/b1, QR/typed ID, CSV export instead of GreenLight.

## State
Confirmed (container):
- js/firth.js matches tools/firth_ref.py on 9 fixtures (rel 1e-6), incl. separation and all-match cases.
- Trial schedule balanced (10 levels x 5, cw/ccw 2-3 per level), seeded, reproducible.
Confirmed on Galaxy S22 (uploads/wwit_BARNA_2026-12-14T01-49-24-738Z_trials.csv, v0.1.0, 6 trials, landscape):
- Model detected (SM-S901B, android_table, 5.577 px/mm), 59.9 Hz, 0 dropped frames, max interval 16.9 ms, CSV download works.
Full 50-trial S22 run (v0.1.4): fit valid, v50 638.8 deg/s (95% CI 600.1-677.4); match 5/5 up to 573 deg/s,
2/5 at 647, 0/5 at 720; median RT 715 ms; 11 dropped-frame repeats (see Next steps 1).
Fixed in 0.1.1 after that run: progress counter drawn over the wheel centre in landscape; blank result plot.
Not yet confirmed: 5 cm ruler check, QR camera, iPhone Safari.

## Next steps, in order
0. FIRST ACTION for the successor: new speed protocol (Barna 2026-12-14 05:45, verbatim): "Change the random speeds
   protocol. Pick speed intervals increasingly, and take random direction and speed within the actual speed interval,
   until you reach the tipping point. Take fewer samples at low speeds, so the user gets accomodated, and more granular
   measurement in the interval of interest."
   Coordinator's reading: intervals in increasing order; per wheel a random speed (continuous, uniform within the
   interval) and random direction; few wheels per interval at low speeds (warm-up); once the reversal shows, sample
   densely and finer around it. Keep: 300 rpm cap (half-spacing rule per 120 Hz frame), 120 Hz requirement, missed
   frame -> invalid + re-queue, Firth fit, profile-likelihood CI (D24), CSV speed_rpm + speed_dps, level_phase.
   Propose concrete rules to Barna (interval width, wheels per interval, tipping-point detection, stop rule), then
   implement in js/trials.js (Session; replaces buildSchedule levels + extend()/refine, D20/D22/D23), and VALIDATE BY
   SIMULATION (Node script in tools/, simulated observers with logistic P(match), v50 e.g. 80-290 rpm, slopes like
   Barna's, lapse 2%): v50 bias ~0, CI coverage ~95%, mean wheel count vs 0.1.16 (Barna's runs: 70-92 wheels).
   Data for realistic observers: Barna's S22 runs in uploads/ (v50 224-240 rpm; fits in tests/fixtures, names s22_*).
   Sketch, not agreed: warm-up intervals 20 rpm wide from 40 rpm, 2 wheels each, move up while both match; tipping =
   first interval with a non-match (or share < 0.5); then dense phase: e.g. 30 wheels uniform in [tip-40, tip+20] rpm
   (clamped < 300), possibly re-centred on an interim Firth v50 after 15; stop on wheel count. Fit uses all valid
   wheels (continuous speeds are fine for the logit). Beware selection bias from adaptive stopping -> simulation.
1. RESOLVED dropped frames: S22 run on 0.1.10 (uploads/wwit_B_2026-12-14T02-31-59-175Z_trials.csv) at 120 Hz:
   50/50 valid, 0 gaps > 25 ms, 6 trials with one missed 120 Hz frame (16.7 ms) mid-trial (max_gap_frame 5-71).
   Same S22: v50 639 deg/s at 60 Hz (0.1.4) vs 1121 (extrapolated, 49/50 match) at 120 Hz -> D19.
   0.1.13 S22 run DONE (uploads/wwit_B_2026-12-14T05-17-13-870Z_trials.csv; no frame log uploaded):
   119.0 Hz calib, mean 119.5-119.7 Hz; 92 wheels, 90 valid; 2 invalid (one missed 120 Hz frame each, 16.7 ms,
   trials 84 and 87, both repeated and then valid). Adaptive max added 8 levels (153.3-246.7 rpm); 5/5 match up to
   233.3, 0/5 at 246.7 (complete separation). v50 240.0 rpm (95% CI 233.8-246.2, Wald); matches tools/firth_ref.py
   to 1e-5; profile penalized-likelihood CI 233.9-245.8 (computed in container, not in app). CI width = level step.
   -> Barna said yes to both: done in 0.1.14 (D22). Next: Barna runs 0.1.14 on the S22 and uploads the CSV.
   Check: level_phase column, refine levels in the right bracket, total wheels (expected about 80 for him).
   S22 run 05-26 (still 0.1.13): 75/77 valid, 4/5 at 46.7, 3/5 at 206.7 -> extension stopped (any non-match),
   v50 unbracketed (fit 389 rpm, CI -54..831, meaningless) -> D23.
   Reproducibility (Barna asked), 120 Hz runs: 0.1.10 49/50 unbracketed; 0.1.13 #1 240 (234-246); #2 unbracketed.
   Update after runs 05-34 and 05-37 (0.1.15, 70/72 and 75/77 valid): bracketed v50 240.0 / 226.2 / 223.7 rpm,
   mean 230, SD 8.8 (95% CI of SD 4.6-55), CV 3.8%, repeatability coeff ~24 rpm; downward drift (fatigue?).
   Barna asked for 3-5 more runs on separate days. 05-37 confirmed D23 (3/5 at 226.7 -> continued to 240).
   Runs at 0.1.6 (120 Hz calib, heavy stalls, 3-4 valid) unusable; 60 Hz: one full run, 106.5 rpm (99-113).
2. Barna: 5 cm ruler check on the S22; QR camera test; iPhone Safari test.
3. Slow-motion video check of timing on a real phone.

## Decisions
- D24 2026-12-14 (Barna chose on a card, 0.1.16): app CI for v50 = profile penalized-likelihood (chi2(1) 3.84; slope
  profiled out; open side -> NaN, shown "open"). Wald kept in CSV v50_lo_wald_rpm/v50_hi_wald_rpm. Validated against
  tools/firth_ref.py profile_ci (scipy) on 13 fixtures incl. the four S22 05-xx runs (rel 1e-5). ~0.2 s per fit.
- D23 2026-12-14 (0.1.15, Barna chose on a card): adaptive max continues while match share at top >= 0.5 (was: stop at
  first non-match); adaptive min while share at bottom < 0.5. Guarantees a crossing pair for the refinement.
- D22 2026-12-14 (Barna "yes, both", 0.1.14): start range 80-200 rpm (480-1200 deg/s, 10 levels, step 13.3 rpm).
  Adaptive minimum mirrors the maximum (add slower level if no valid match at the bottom, > 0). Once the queue is
  empty and no range extension applies, ONE refinement: lowest neighbouring tested pair L<H (one step apart) with
  match share >= 0.5 at L and < 0.5 at H gets refineLevels (2) levels at L+step/3, L+2step/3 (4.4 rpm), reps each.
  Session.extend() in js/trials.js; CSV column level_phase (base|up|down|refine). Ceiling 300 rpm unchanged.
- D1 2026-12-14: web app instead of KMP; 60 Hz is enough. Validity per trial: any frame interval > 25 ms
  (a missed 60 Hz frame) or median rate < 57 Hz -> trial invalid and re-queued (max 2 repeats/trial, 25/session).
- D2 2026-12-14: start refused if measured rate < 57 Hz (59.94 Hz panels pass).
- D3 2026-12-14 (Barna's image variante-s.png, 250 px): vector redraw in js/wheel.js RINGS: 10 rings x 12 black dots
  on white, 30 deg apart within a ring, successive rings offset 15 deg (spiral look), radii/dot sizes measured from the
  image (scipy.ndimage). Mean abs pixel difference vs image 3.3/255. Outer dot edge diameter = 50 mm. No fixation dot
  during the stimulus; black cross only in the 500 ms before it. tools/render_stimulus.html renders it at image size.
- D4 2026-12-14: NO user screen-size calibration (Barna rejected it). Scale from device: iPhone table by CSS size+dpr
  (js/screensize.js), Android model via UA Client Hints + ANDROID_PPI table, fallback 160 CSS px/in (+-15%).
- D5 2026-12-14: timeouts / dropped frames / interruptions re-queued at end (design 5.3 recommendation).
- D7 2026-12-14 (Barna): at 60 Hz the per-frame step must be < half the dot spacing (15 deg for 12 dots),
  i.e. max speed < 900 deg/s; enforced in js/config.js. Default 60-720 deg/s (12 deg/frame) complies.
- D8 2026-12-14: Galaxy S22 (SM-S901*) in ANDROID_PPI: 425 ppi, 1080 px short side (GSMArena spec).
- D6 (superseded by D10) left = counter-clockwise.
- D9 2026-12-14 (Barna): landscape only during trials, big bent-arrow buttons filling the strips beside the wheel
  (SVG in js/app.js bentArrowSvg). Portrait shows "turn the phone sideways" before the next trial; Android also
  locks landscape in fullscreen. Rotation/resize mid-trial -> response "interrupted", trial re-queued.
- D10 2026-12-14 (Barna: "swap the direction arrows; radius = distance from image centre"): LEFT button = CLOCKWISE,
  RIGHT = COUNTER-CLOCKWISE. Each arrow is an arc concentric with the wheel, through the middle of its side strip,
  both pointing up (the way that side of the wheel moves). js/app.js drawArrows/arcArrowPath.
- D11 2026-12-14 (Barna: robust for elderly patients): solid black thick arcs hugging the wheel, big heads; tap
  target = whole left/right half of the screen except the wheel disc; first tap per trial only, then both arrows
  grey until the next wheel (double taps cannot answer the next trial); chosen arrow turns blue + 40 ms vibration.
- D13 2026-12-14 (Barna): speed range 120-720 deg/s (10 levels, step 66.7). Earlier S22 runs used 60-720.
- D14 2026-12-14: 0.1.7 wrongly set 240-720 (Barna's "twice as high minimum" had already been applied in 0.1.6:
  60 -> 120). 0.1.8 restores 120-720; D13 stands.
- D20 2026-12-14 (Barna): adaptive top speed. When the queue runs empty and no valid trial at the current top
  speed was a non-match, add one level (top + 80 deg/s, 5 trials, balanced dirs) at the end; repeat up to
  adaptLevels (11) or below the ceiling. CSV column added_level. Session.extendIfNoReversal in js/trials.js.
- D21 2026-12-14 (Barna, "yes" to both): half-spacing rule per 120 Hz frame -> ceiling < 1800 deg/s (300 rpm),
  ruleHz in config; CSV in rpm: speed_rpm (speed_dps kept), fit done in rpm (b1_per_rpm, v50_rpm, CI in rpm).
  Protocol JSON (min/max) stays deg/s.
- D19 2026-12-14 (Barna chose on a card: "Fixed 120 Hz updates"): test runs only at 115-125 Hz; 60 Hz phones are
  refused at the display check (Samsung hint: Motion smoothness). Missed 120 Hz frame (> 12.5 ms) -> trial invalid.
  Supersedes D1/D2 thresholds. iPhone Safari caps rAF at 60 Hz by default -> iPhones likely refused.
- D18 2026-12-14 (Barna): speeds SHOWN in rpm (result, plot axis, history; 1 rpm = 6 deg/s). Internals and CSV
  superseded for the CSV by D21.
- D17 2026-12-14 (Barna: "upper limit somewhat higher"): speed range 120-840 deg/s (10 levels, step 80;
  max = 14 deg per 60 Hz frame, rule < 15). Supersedes D13/D14.
- D16 2026-12-14 (Barna: counter stood still for 6+ trials): counter = wheels shown so far + 1 / (wheels shown +
  queued); a re-queued wheel adds one to the total, so the counter moves on every wheel.
- D15 2026-12-14: progress counter now visible only in the 500 ms blank after each response (hidden from fixation
  onset), and the arrows turn active at fixation onset; taps before the wheel appears are still ignored.
- D12 2026-12-14 (Barna): every screen fits landscape without scrolling (two-column grid); result screen shows only
  plot + v50 + 95% CI (+ export buttons); b0/b1/SEs/warnings only in the CSV. Wheel canvas re-sizes its backing
  store every frame if its on-screen size changed (fixed oval check image after rotation).

## Definitions
- match: response direction equals physical direction (1/0). v50: speed where P(match)=0.5.
- gaps_over_25ms: frame intervals > 25 ms during a stimulus (missed 60 Hz frame).
- max_gap_frame: frame number (1-based) that ends the longest interval; 2 = first interval after wheel onset.

## Do not retry
- Credit-card size calibration: rejected by Barna.

## Open questions for Barna
- Further study phone models after the S22 (add to ANDROID_PPI).


## Files
- index.html, css/app.css, js/app.js: UI flow. js/wheel.js stimulus. js/screensize.js physical scale.
- js/trials.js schedule+session, js/framestats.js, js/firth.js, js/csv.js, js/qrpayload.js, js/config.js.
- tests/*.test.mjs, tests/fixtures/firth_cases.json; tools/firth_ref.py (reference: Firth 1993 penalized likelihood),
  tools/firth_check.do (optional Stata check). vendor/jsQR.js (Apache-2.0) for iPhone QR.
