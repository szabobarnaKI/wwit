# wwit web app handoff
Updated 2026-12-14 by thread "Fix dropped frames in wagon wheel test" (branch web-app, mirrored to main)
Versions: app 0.1.7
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
1. Barna: full run on the S22 with 0.1.7, then upload BOTH CSVs (trials + frame log) to uploads/ with a made-up ID.
   Claude: check gaps_over_25ms and max_gap_frame (2 = drop at wheel onset, n_frames = just before the tap).
   Background: v0.1.4 S22 run lost exactly one frame in 11/61 presentations (max 33.4 ms), short and long trials
   alike. 0.1.7 fix (untested on a phone): button/progress style changes moved to fixation onset; fixation cross
   redrawn every frame; one hidden warm-up wheel draw before the first frame; Wheel.fit() reads layout only after
   a resize (ResizeObserver), not every frame. If drops persist, the max_gap_frame pattern says where to look next.
2. Barna: 5 cm ruler check on the S22; QR camera test; iPhone Safari test.
3. Slow-motion video check of timing on a real phone.

## Decisions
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
- D14 2026-12-14 (Barna: "same maximum, twice as high minimum"): speed range 240-720 deg/s (10 levels, step 53.3).
  Supersedes D13. The 0.1.4 S22 run used 60-720; the 0.1.6 range was 120-720.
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
