// Protocol defaults (design document section 5). Any value can be overridden for piloting
// with URL query parameters, e.g. index.html?rampStart=480&denseA=20 ; overrides are written to the CSV.
export const APP_VERSION = '0.1.62';

// 0.1.20 (Barna): "Upload to GitHub" button on the result screen -> proxy tools/upload-worker/worker.js.
// url '' hides the button. key is NOT a secret (this code is public); it only keeps junk out.
export const UPLOAD = Object.freeze({ url: 'https://wwit-upload.szabo-barna-md.workers.dev/', key: 'wwit-upload-1' });

export const DEFAULTS = Object.freeze({
  // Interval protocol (Barna 2026-12-14, 0.1.17; js/trials.js IntervalSession). All speeds in DEGREES PER FRAME
  // (Barna: primary measure); deg/s = deg/frame x the run's measured refresh rate. At 60 Hz 1 deg/frame = 10 rpm (120 Hz: 20 rpm).
  rampStart: 2,     // first ramp interval starts at 2 deg/frame
  rampWidth: 1,     // ramp intervals 1 deg/frame wide, going up
  rampWheels: 2,    // wheels per ramp interval (warm-up: few at low speeds)
  rampConfirm: 2,   // extra wheels in an interval with some non-match; >= 3/4 matches -> move up, else tipping point
  denseA: 15,       // wheels uniform in [tip interval - denseBelow, + denseAbove]
  denseBelow: 1,
  denseAbove: 1,
  resumeShare: 0.8, // dense A share matched >= this -> the tip was a lapse: resume the ramp above it
  maxResumes: 3,
  denseB: 15,       // wheels uniform in interim v50 +- denseHalf
  denseHalf: 0.75,
  // Bayesian placement (0.1.27, Barna 2026-12-14: "Do the bayesian placement"; js/psi.js, BayesSession): after the
  // ramp's tipping interval, psiWheels wheels each go to the step with the smallest expected posterior entropy
  // (Psi method) instead of dense A + dense B. bayes 0 = the 0.1.17 interval protocol (dense A/B) for comparison.
  bayes: 1,
  psiWheels: 30,    // = denseA + denseB, so the wheel count stays the same
  psiTarget: 1,     // 1 = entropy of v50 alone (Psi-marginal; narrower CIs in tools/sim_protocol.mjs); 0 = (v50, slope) jointly (Psi)
  psiLapse: 0.04,   // lapse rate assumed by the placement model (the Firth fit has none)
  psiMinX: 0.5,     // candidate steps psiMinX, + psiStep, ... below the ceiling (deg/frame)
  psiStep: 0.1,
  psiAlphaMin: 0.5, // v50 grid (deg/frame); prior uniform
  psiAlphaMax: 16,
  psiAlphaStep: 0.1,
  psiBetaMin: 0.3,  // slope grid (per deg/frame), log-spaced; prior log-uniform
  psiBetaMax: 30,
  psiBetaN: 16,
  // 0.1.29 (Barna 2026-12-14): swapped arrows detected and corrected automatically (no practice wheel). If the first
  // ramp interval ends with <= flipTrigger matched, flipCheck wheels at flipLo-flipHi deg/frame (far below any reversal);
  // <= flipShare matched there too -> answers are read reversed for the whole run (CSV response_flipped). 0 = off.
  flipCheck: 4,
  flipLo: 0.5,
  flipHi: 1,
  flipTrigger: 0.5, // first-interval match share at or below which the slow check runs
  flipShare: 0.25,  // slow-check match share at or below which the arrows count as swapped
  high: 6,          // Barna 2026-12-14 (0.1.18): wheels uniform in [v50 + highAbove, ceiling) after dense B, to tell
  highAbove: 1,     // reversal (match -> 0) from guessing (-> 0.5); not in the v50 fit; 0 = off
  highMinWidth: 1,  // the high window is at least this wide (deg/frame) below the ceiling
  probe: 6,         // 0.1.31 (Barna): leak-check wheels at exactly half the period per frame, after the high wheels; 0 = off
  contrast: 1,      // 0.1.31 (Barna): grating Michelson contrast in LUMINANCE (0 < c <= 1); lower = harder (thresholds drop)
  dots: 12,         // pattern periods per revolution (12 dots per ring / 20 grating cycles); sets the speed ceiling.
                    // Taken from the stimulus (STIMULI) unless given in the URL.
  // 0.1.31 (Barna 2026-12-15): stimulus. 1 = sinusoidal radial grating, 20 cycles (default; drawn procedurally after
  // Barna's AI-generated image, js/wheel.js GratingWheel); 0 = the 0.1.0-0.1.30 dot wheel variante-s (?stim=0).
  stim: 1,
  // 0.1.35 (Barna 2026-12-15: "Implement the masked IT approach for now"): test 0 = wagon wheel (unchanged default),
  // 1 = masked inspection time (js/it.js, docs/it_design.md). IT values are in display FRAMES.
  // Barna chose on a card 2026-12-15 13:33 UTC "Deploy with IT as default": IT is the default, ?test=0 = wheel.
  // 0.1.49: ?test=2 = temporal order judgement (TOJ, settings toj* below).
  test: 1,
  itLineMm: 3,        // 0.1.36 (Barna: lines "quite narrow, difficult to see" at 1.5 mm)
  itShortMm: 25,      // short leg (long leg 30 mm); closer to 30 = harder. 0.1.44 (Barna, card): 25 (20 left healthy runs at the 1-frame floor)
  // 0.1.39 (Barna 2026-12-15 21:01: "Use the center point and new shape as default"): itShape 1 and itFix 1 default.
  itShape: 1,         // 0.1.37 (Barna: parallel black lines hard to focus on): 0 = parallel legs (standard Pi), 1 = diverging (open Lambda)
  itTiltDeg: 12,      // itShape 1: each leg turned outwards by this angle
  // 0.1.59 (D66, Barna 2026-12-21 "Yes" to replacing the lightning mask, which can be read as SS runes): backward mask
  // 1 = random black/white check patch over the whole figure (checks = half the line width), 0 = two lightning bars (<= 0.1.58)
  // 0.1.61 (D68, Barna 2026-12-22: the 0.1.60 solid line strips "add a motion signal on the shorter arm (getting longer)";
  // "Even a black solid square would work"): 3 = one SOLID black rectangle over the whole figure (same size as the check
  // patch); it has no line-shaped part, so neither leg appears to grow. Default 3. (2 = 0.1.60 preview only, not in code.)
  itMask: 3,
  itFix: 1,           // 0.1.38 (Barna): 0 = small cross before the figure, 1 = 6 mm bull's-eye + cross hair for the whole trial
  // 0.1.46 (Barna 2026-12-16: "add either a tutorial task of 5-6 choices that is slow ..."): itPractice slow practice
  // trials with feedback before the test, durations from itPracticeStart down to itPracticeEnd frames (geometric);
  // not in the estimate (CSV protocol.practice = correct/n per round). 0 = no practice button.
  // 0.1.47 (Barna): only when the tester taps "Practice first" on the instructions; Start begins the test at once.
  itPractice: 6,
  itPracticeStart: 90,  // 1.5 s at 60 Hz
  itPracticeEnd: 24,    // = itWarmFrames, the slowest trial of the test
  itPracticeFeedbackMs: 2500,
  // 0.1.55 (D62, Barna 2026-12-18: "an animation, showing a hand that clicks at the appropriate side for a few turns"):
  // "Practice first" starts with `demo` example rounds (both tests): caption "Example i of n", fixation, the figure
  // slowly (practice start frames), then a hand moves to the correct side and taps it, caption "End of this example".
  // Then the practice. 0 = no demo.
  demo: 3,
  demoCaptionMs: 1400,  // round-start / end captions (practice too)
  demoAnswerMs: 2200,   // caption with the right answer after the hand's tap
  itWarmup: 2,        // 0.1.54 (Barna, D61; was 4): first trials at itWarmFrames (easy; let the person learn the task; in the estimate)
  itWarmFrames: 24,   // 400 ms at 60 Hz
  itTrials: 78,       // trials after the warm-up (0.1.54: 78, total still 80, about 4 min; sim: 60 gave SD ~30%, 80 ~18%)
  itEasyEvery: 16,    // 0.1.54 (Barna, D61; was 8): every 16th main trial is an easy one (6 easy of 80 incl. warm-up, was 13) (motivation, lapse rate); 0 = off
  itSideBalance: 1,  // 0.1.58 (Barna, D65): long side balanced at EVERY duration (left/right pair per frame count); 0 = over the run only (<= 0.1.57)
  itMaxFrames: 30,    // longest duration Psi may choose (500 ms at 60 Hz)
  itFixation: 1000,   // ms fixation cross before the figure
  itMaskMs: 500,      // ms backward mask after the figure
  itTimeout: 30000,   // ms to answer after the mask (re-queued after it); the answer is otherwise untimed
  itAlphaMin: 0.5,    // IT grid (frames), log-spaced
  itAlphaMax: 60,
  itAlphaN: 60,       // placement grid
  itFitAlphaN: 121,   // estimate grid
  itBetaMin: 1,       // slope on ln(frames), log-spaced (sim: 0.5-20 made the CI x6 wide, 1-10 x2.6)
  itBetaMax: 10,
  itBetaN: 16,
  itPsiLapse: 0.04,   // lapse assumed for placement
  itLapseMax: 0.06,   // estimate: lapse marginalised over 0, itLapseStep, ..., itLapseMax (0.1 biased IT -12%)
  itLapseStep: 0.01,
  itMinFit: 20,       // fewer valid trials -> no result shown
  // 0.1.49 (Barna 2026-12-16: "Add the TOJ test to the existing app: a run command option shall switch between the
  // current test and the new one"): test 2 = visual temporal order judgement (js/toj.js, docs/design.md). ?test=2.
  // Values in display FRAMES; SOA signed, > 0 = left disc first.
  // 0.1.50 (Barna chose on a card "Build a harder variant" after his first run felt "very easy in all steps", floor at
  // 1 frame): tojMode 1 = OFFSET order: both discs come on together, stay tojOnMs (+ up to tojOnJitterMs, uniform), then
  // one disappears and the other N frames later; the answer is the side that disappeared FIRST. 0 = onset order (0.1.49).
  tojMode: 0,
  tojOnMs: 600,
  tojOnJitterMs: 300,
  tojDiscMm: 10,      // black disc diameter
  tojOffsetMm: 20,    // disc centre to screen centre (horizontal)
  tojFixation: 1000,  // ms bull's-eye + empty rings before the first disc
  tojHoldMs: 500,     // ms both discs stay on after the second onset, then both go together
  tojTimeout: 30000,  // ms to answer after the discs go (re-queued after it); otherwise untimed
  tojPractice: 6,     // slow practice trials with feedback (own button, like IT D54); 0 = no practice button
  tojPracticeStart: 40, // |SOA| frames of the first practice trial (667 ms at 60 Hz) ...
  tojPracticeEnd: 15,   // ... and of the last (= tojWarmFrames)
  tojPracticeFeedbackMs: 2500,
  tojWarmup: 4,       // first trials at |SOA| tojWarmFrames (in the estimate)
  tojWarmFrames: 15,  // 250 ms at 60 Hz
  tojTrials: 76,      // trials after the warm-up (total 80; 0.1.52: 36, total 40; D60 back to 80)
  tojEasyEvery: 8,    // every 8th main trial is an easy one; 0 = off
  tojMaxFrames: 20,   // longest |SOA| Psi may choose (333 ms at 60 Hz)
  // 0.1.51 (Barna 2026-12-17: "the real aim should be to test whether short absolute duration is noticeable"; chose on a
  // card "Switch to absolute-delay threshold"): PRIMARY measure = |SOA| at 75% correct order, scored correct/incorrect
  // with the IT model (guess 1/2, log-logistic in |SOA|) and its Psi placement on the grids below. The JND/PSS fit of
  // 0.1.49 (grids tojJnd*/tojPss*) stays as a secondary result in the CSV (side bias).
  // 0.1.52 (D59, Barna chose on a card "Switch and cut to 40 trials"): the IT model's free slope (tojAlpha*/tojBeta*,
  // 0.1.51) is replaced by a ONE-parameter TOJ-shaped curve P(correct | |SOA|) = lapse/2 + (1-lapse)/(1+3^(-|SOA|/T)).
  tojThrMin: 0.25,    // threshold T grid (frames), log-spaced
  tojThrMax: 60,
  tojThrN: 60,        // placement grid
  tojFitThrN: 121,    // estimate grid
  tojJndMin: 0.25,    // JND grid (frames), log-spaced (secondary JND/PSS fit)
  tojJndMax: 40,
  tojJndN: 50,        // placement grid
  tojFitJndN: 121,    // estimate grid
  tojPssMax: 8,       // PSS grid -tojPssMax .. tojPssMax frames
  tojPssStep: 0.5,    // placement grid step
  tojFitPssStep: 0.25,  // estimate grid step
  tojPsiLapse: 0.04,  // lapse assumed for placement
  tojLapseMax: 0.06,  // estimate: lapse marginalised over 0, tojLapseStep, ..., tojLapseMax
  tojLapseStep: 0.01,
  tojMinFit: 20,      // fewer valid trials -> no result shown
  // 0.1.62 (D69, Barna 2026-12-24 "Yes, add these to the app"): pacing of the brief-target tests (IT, TOJ).
  bar: 1,             // neutral grey progress bar between trials (share of trials done, never right/wrong); 0 = trial number
  breaks: 2,          // self-paced breaks per run, cutting it into equal parts (80 trials: after 27 and 53); 0 = none
  breakReadyMs: 1000, // fixation mark alone after a break, before the next trial starts
  // repeat schedule: planRuns runs per person, each at least planGapDays calendar days after the last counted one
  // (js/plan.js). Shown, never enforced. 0 runs = no schedule.
  planRuns: 3,
  planGapDays: 1,
  timeout: 10000,   // ms, stimulus cap per trial
  fixation: 500,    // ms, fixation cross before each stimulus
  iti: 500,         // ms, blank after each response
  // 0.1.26 (Barna chose on a card, 2026-12-14: "Run the whole test at 60 Hz"): the Galaxy S22 falls from 120 to 60 Hz
  // about 3 s after the last touch, too short for elderly subjects; at a fixed 60 Hz (Samsung Motion smoothness:
  // Standard; iPhone Safari default) every wheel can run 10 s. Replaces D19 (120 Hz only). Screens measured outside
  // minHz..maxHz are refused, with a settings hint.
  targetHz: 60,
  minHz: 55,
  maxHz: 65,
  maxGapMs: 25,     // a frame interval above this (1.5 x 16.7 ms) means a 60 Hz frame was missed
  dropStop: 3,      // 0.1.25: this many missed frames in a row end the wheel (refresh_drop, shown again); 0 = off
  maxRepeats: 2,    // per scheduled trial, repeats after timeout / dropped frames / interruption
  maxExtra: 25,     // repeats per session in total
  seed: 0,          // 0 = random seed (the seed used is recorded)
});

// Barna's rule (2026-12-14): the step per frame must be less than half the angle between adjacent dots on a ring, so the
// display itself never makes the direction ambiguous. Since 0.1.17 it is the absolute ceiling of every run, applied per
// frame of the refresh rate measured in that run (IntervalSession.setHz).
export const halfSpacingDeg = dots => 180 / dots;

// 0.1.31: stimuli. `periods` = repeats per revolution (the spatial period is 360/periods deg). The speed defaults above
// were set for the dot wheel (period 30 deg); for another stimulus every speed default is scaled by period/30 (and the
// slope grid by 30/period), so the protocol is the same in units of the pattern period (e.g. the grating, period
// 18 deg: ramp starts at 1.2 deg/frame, ceiling 9 deg/frame = 90 rpm at 60 Hz). URL values are never scaled.
export const STIMULI = Object.freeze({
  0: Object.freeze({ name: 'variante-s', periods: 12 }),
  1: Object.freeze({ name: 'grating20', periods: 20 }),
});
const REF_PERIOD = 30;
const SPEED_KEYS = ['rampStart', 'rampWidth', 'denseBelow', 'denseAbove', 'denseHalf', 'psiMinX', 'psiStep',
  'psiAlphaMin', 'psiAlphaMax', 'psiAlphaStep', 'flipLo', 'flipHi', 'highAbove', 'highMinWidth'];
const SLOPE_KEYS = ['psiBetaMin', 'psiBetaMax'];

export function readConfig(search = (typeof location !== 'undefined' ? location.search : '')) {
  const cfg = { ...DEFAULTS };
  const overrides = {};
  const q = new URLSearchParams(search);
  for (const k of Object.keys(DEFAULTS)) {
    if (q.has(k)) {
      const v = Number(q.get(k));
      if (Number.isFinite(v)) { cfg[k] = v; overrides[k] = v; }
    }
  }
  const stim = STIMULI[cfg.stim];
  if (!stim) throw new Error(`unknown stimulus ${cfg.stim}`);
  if (!('dots' in overrides)) cfg.dots = stim.periods;
  const k = (360 / stim.periods) / REF_PERIOD;
  if (k !== 1) {
    const r6 = v => Math.round(v * 1e6) / 1e6;
    for (const key of SPEED_KEYS) if (!(key in overrides)) cfg[key] = r6(cfg[key] * k);
    for (const key of SLOPE_KEYS) if (!(key in overrides)) cfg[key] = r6(cfg[key] / k);
  }
  const pos = ['rampStart', 'rampWidth', 'rampWheels', 'denseA', 'denseB', 'denseHalf'];
  if (pos.some(k => !(cfg[k] > 0)) || cfg.rampConfirm < 0 || cfg.denseBelow < 0 || cfg.denseAbove < 0
    || cfg.dots < 2 || !(cfg.contrast > 0 && cfg.contrast <= 1) || cfg.probe < 0) {
    throw new Error('invalid protocol parameters in URL');
  }
  if (cfg.bayes && (!(cfg.psiWheels >= 1 && cfg.psiStep > 0 && cfg.psiAlphaStep > 0 && cfg.psiBetaMin > 0
    && cfg.psiBetaMax > cfg.psiBetaMin && cfg.psiBetaN >= 2 && cfg.psiLapse >= 0 && cfg.psiLapse < 1
    && cfg.psiAlphaMax > cfg.psiAlphaMin && cfg.psiMinX > 0 && cfg.psiMinX < halfSpacingDeg(cfg.dots)))) {
    throw new Error('invalid Bayesian placement parameters in URL');
  }
  if (!(Number.isInteger(cfg.demo) && cfg.demo >= 0 && cfg.demo <= 10)) throw new Error('invalid demo count in URL');
  const whole = (v, hi) => Number.isInteger(v) && v >= 0 && v <= hi;
  if (!((cfg.bar === 0 || cfg.bar === 1) && whole(cfg.breaks, 10) && cfg.breakReadyMs >= 0 && whole(cfg.planRuns, 20)
    && whole(cfg.planGapDays, 60))) throw new Error('invalid break or schedule parameters in URL');
  if (cfg.test !== 0 && cfg.test !== 1 && cfg.test !== 2) throw new Error(`unknown test ${cfg.test}`);
  const int = v => Number.isInteger(v);
  if (cfg.test === 2 && !(cfg.tojWarmup >= 0 && cfg.tojTrials >= 1 && int(cfg.tojWarmFrames) && cfg.tojWarmFrames >= 1
    && int(cfg.tojMaxFrames) && cfg.tojMaxFrames >= 2
    && cfg.tojThrMin > 0 && cfg.tojThrMax > cfg.tojThrMin && cfg.tojThrN >= 2 && cfg.tojFitThrN >= 2 && cfg.tojJndMin > 0 && cfg.tojJndMax > cfg.tojJndMin
    && cfg.tojJndN >= 2 && cfg.tojFitJndN >= 2 && cfg.tojPssMax > 0 && cfg.tojPssStep > 0 && cfg.tojFitPssStep > 0
    && cfg.tojPsiLapse >= 0 && cfg.tojPsiLapse < 1 && cfg.tojLapseMax >= 0 && cfg.tojLapseMax < 1 && cfg.tojLapseStep > 0
    && cfg.tojEasyEvery >= 0 && cfg.tojDiscMm > 0 && cfg.tojDiscMm <= 20 && cfg.tojOffsetMm > cfg.tojDiscMm / 2
    && (cfg.tojMode === 0 || cfg.tojMode === 1) && cfg.tojOnMs >= 0 && cfg.tojOnJitterMs >= 0
    && cfg.tojPractice >= 0 && int(cfg.tojPracticeStart) && int(cfg.tojPracticeEnd) && cfg.tojPracticeEnd >= 1)) {
    throw new Error('invalid temporal-order parameters in URL');
  }
  if (cfg.test === 1 && !(cfg.itWarmup >= 0 && cfg.itTrials >= 1 && cfg.itWarmFrames >= 1 && cfg.itMaxFrames >= 2
    && Number.isInteger(cfg.itWarmFrames) && Number.isInteger(cfg.itMaxFrames) && cfg.itAlphaMin > 0
    && cfg.itAlphaMax > cfg.itAlphaMin && cfg.itAlphaN >= 2 && cfg.itFitAlphaN >= 2 && cfg.itBetaMin > 0
    && cfg.itBetaMax > cfg.itBetaMin && cfg.itBetaN >= 2 && cfg.itPsiLapse >= 0 && cfg.itPsiLapse < 0.5
    && (cfg.itShape === 0 || cfg.itShape === 1) && (cfg.itFix === 0 || cfg.itFix === 1) && (cfg.itMask === 0 || cfg.itMask === 1 || cfg.itMask === 3) && cfg.itTiltDeg >= 0 && cfg.itTiltDeg <= 30 && cfg.itLineMm > 0 && cfg.itLineMm <= 6 && cfg.itShortMm > 0 && cfg.itShortMm < 30
    && cfg.itLapseMax >= 0 && cfg.itLapseMax < 0.5 && cfg.itLapseStep > 0 && cfg.itEasyEvery >= 0
    && (cfg.itSideBalance === 0 || cfg.itSideBalance === 1))) {
    throw new Error('invalid inspection-time parameters in URL');
  }
  if (!(cfg.rampStart < halfSpacingDeg(cfg.dots))) {
    throw new Error(`start step ${cfg.rampStart} deg/frame must stay below half the dot spacing `
      + `(${halfSpacingDeg(cfg.dots)} deg)`);
  }
  return { cfg, overrides };
}
