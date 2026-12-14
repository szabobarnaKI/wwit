# wwit web app handoff
Updated 2026-12-14 05:50 UTC by thread "Analyse wagon wheel test run" (handed off at gauge yellow before a large task) (branch web-app, mirrored to main)
Versions: app 0.1.16
Tests: `npm test` 24/24 passed in container; headless Chrome smoke run (844x390@3 landscape, 4 trials) completed, CSV has max_gap_frame, no console errors.

## Goal of this phase
Static web app (no backend) implementing the Gemini design's test logic: 50 trials, rotating dot wheel,
Left/Right response, 10 s cap, Firth logit match~speed, v50=-b0/b1, QR/typed ID, CSV export instead of GreenLight.

## State
Confirmed (container): js/firth.js (estimates + profile CI) matches tools/firth_ref.py on 13 fixtures; 32/32 tests.
Confirmed on Galaxy S22 (SM-S901B detected, 5.577 px/mm): 120 Hz runs with ~2-3% missed-frame repeats; CSV works.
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
1. S22 runs (uploads/, details in docs/journal.md): 120 Hz bracketed v50 240.0 (05-17, 0.1.13), 226.2 (05-34),
   223.7 (05-37, both 0.1.15) rpm: mean 230, SD 8.8 (95% CI of SD 4.6-55), repeatability coeff ~24 rpm, downward
   drift within 20 min. 05-26 unbracketed (old stop rule). 60 Hz (0.1.4): 106.5 rpm, different condition.
   Barna to add 3-5 runs on separate days.
2. Barna: 5 cm ruler check on the S22; QR camera test; iPhone Safari test.
3. Slow-motion video check of timing on a real phone.

## Decisions
- Superseded (see docs/journal.md): D1/D2 60 Hz thresholds (-> D19), D6 (-> D10), D7/D13/D14/D17 ranges (-> D21/D22), D20 stop rule (-> D23).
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
- D3 2026-12-14 (Barna's image variante-s.png, 250 px): vector redraw in js/wheel.js RINGS: 10 rings x 12 black dots
  on white, 30 deg apart within a ring, successive rings offset 15 deg (spiral look), radii/dot sizes measured from the
  image (scipy.ndimage). Mean abs pixel difference vs image 3.3/255. Outer dot edge diameter = 50 mm. No fixation dot
  during the stimulus; black cross only in the 500 ms before it. tools/render_stimulus.html renders it at image size.
- D4 2026-12-14: NO user screen-size calibration (Barna rejected it). Scale from device: iPhone table by CSS size+dpr
  (js/screensize.js), Android model via UA Client Hints + ANDROID_PPI table, fallback 160 CSS px/in (+-15%).
- D5 2026-12-14: timeouts / dropped frames / interruptions re-queued at end (design 5.3 recommendation).
- D8 2026-12-14: Galaxy S22 (SM-S901*) in ANDROID_PPI: 425 ppi, 1080 px short side (GSMArena spec).
- D9 2026-12-14 (Barna): landscape only during trials, big bent-arrow buttons filling the strips beside the wheel
  (SVG in js/app.js bentArrowSvg). Portrait shows "turn the phone sideways" before the next trial; Android also
  locks landscape in fullscreen. Rotation/resize mid-trial -> response "interrupted", trial re-queued.
- D10 2026-12-14 (Barna: "swap the direction arrows; radius = distance from image centre"): LEFT button = CLOCKWISE,
  RIGHT = COUNTER-CLOCKWISE. Each arrow is an arc concentric with the wheel, through the middle of its side strip,
  both pointing up (the way that side of the wheel moves). js/app.js drawArrows/arcArrowPath.
- D11 2026-12-14 (Barna: robust for elderly patients): solid black thick arcs hugging the wheel, big heads; tap
  target = whole left/right half of the screen except the wheel disc; first tap per trial only, then both arrows
  grey until the next wheel (double taps cannot answer the next trial); chosen arrow turns blue + 40 ms vibration.
- D21 2026-12-14 (Barna, "yes" to both): half-spacing rule per 120 Hz frame -> ceiling < 1800 deg/s (300 rpm),
  ruleHz in config; CSV in rpm: speed_rpm (speed_dps kept), fit done in rpm (b1_per_rpm, v50_rpm, CI in rpm).
  Protocol JSON (min/max) stays deg/s.
- D19 2026-12-14 (Barna chose on a card: "Fixed 120 Hz updates"): test runs only at 115-125 Hz; 60 Hz phones are
  refused at the display check (Samsung hint: Motion smoothness). Missed 120 Hz frame (> 12.5 ms) -> trial invalid.
  Supersedes D1/D2 thresholds. iPhone Safari caps rAF at 60 Hz by default -> iPhones likely refused.
- D18 2026-12-14 (Barna): speeds SHOWN in rpm (result, plot axis, history; 1 rpm = 6 deg/s). Internals and CSV
  superseded for the CSV by D21.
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
