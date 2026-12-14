// Protocol defaults (design document section 5). Any value can be overridden for piloting
// with URL query parameters, e.g. index.html?rampStart=480&denseA=20 ; overrides are written to the CSV.
export const APP_VERSION = '0.1.29';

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
  dots: 12,         // dots per ring in the stimulus (js/wheel.js); used for the speed rule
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
  const pos = ['rampStart', 'rampWidth', 'rampWheels', 'denseA', 'denseB', 'denseHalf'];
  if (pos.some(k => !(cfg[k] > 0)) || cfg.rampConfirm < 0 || cfg.denseBelow < 0 || cfg.denseAbove < 0
    || cfg.dots < 2) {
    throw new Error('invalid protocol parameters in URL');
  }
  if (cfg.bayes && (!(cfg.psiWheels >= 1 && cfg.psiStep > 0 && cfg.psiAlphaStep > 0 && cfg.psiBetaMin > 0
    && cfg.psiBetaMax > cfg.psiBetaMin && cfg.psiBetaN >= 2 && cfg.psiLapse >= 0 && cfg.psiLapse < 1
    && cfg.psiAlphaMax > cfg.psiAlphaMin && cfg.psiMinX > 0 && cfg.psiMinX < halfSpacingDeg(cfg.dots)))) {
    throw new Error('invalid Bayesian placement parameters in URL');
  }
  if (!(cfg.rampStart < halfSpacingDeg(cfg.dots))) {
    throw new Error(`start step ${cfg.rampStart} deg/frame must stay below half the dot spacing `
      + `(${halfSpacingDeg(cfg.dots)} deg)`);
  }
  return { cfg, overrides };
}
