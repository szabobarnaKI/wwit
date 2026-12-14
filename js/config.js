// Protocol defaults (design document section 5). Any value can be overridden for piloting
// with URL query parameters, e.g. index.html?max=1350&levels=8 ; overrides are written to the CSV.
export const APP_VERSION = '0.1.16';

export const DEFAULTS = Object.freeze({
  min: 480,         // slowest speed, deg/s = 80 rpm (Barna 2026-12-14, 0.1.14: higher start, was 120-840)
  max: 1200,        // fastest speed, deg/s = 200 rpm (step 80 deg/s = 13.3 rpm, as before)
  levels: 10,       // number of equally spaced speed levels
  reps: 5,          // repetitions per level (levels*reps = trials)
  dots: 12,         // dots per ring in the stimulus (js/wheel.js); used for the speed rule
  timeout: 10000,   // ms, stimulus cap per trial
  fixation: 500,    // ms, fixation cross before each stimulus
  iti: 500,         // ms, blank after each response
  // Barna 2026-12-14: the test runs only at 120 Hz (v50 depends on the refresh rate: the same S22 gave 639 deg/s
  // at 60 Hz and > 840 at 120 Hz), so every phone shows the same stimulus. 60 Hz screens are refused.
  minHz: 115,       // calibration outside minHz..maxHz refuses to start
  maxHz: 125,
  maxGapMs: 12.5,   // a frame interval above this (1.5 x 8.33 ms) means a 120 Hz frame was missed
  maxRepeats: 2,    // per scheduled trial, repeats after timeout / dropped frames / interruption
  maxExtra: 25,     // repeats per session in total
  adaptLevels: 11,  // Barna: while >= half the trials at the top speed match (0.1.15), add faster levels (one level step
                    // each, `reps` trials) at the end, at most this many; 0 = off
  refineLevels: 2,  // Barna 2026-12-14 (0.1.14): once the range is bracketed, add this many finer levels (`reps`
                    // trials each) between the two neighbouring levels where the match share falls below 0.5
                    // (step 80/3 deg/s = 4.4 rpm); 0 = off. Adaptive minimum: same as the maximum, downwards.
  ruleHz: 120,      // Barna 2026-12-14: the half-spacing rule applies per 120 Hz frame: < 15 deg per frame,
                    // i.e. < 1800 deg/s (300 rpm); added levels stop below this (highest 1760 = 293.3 rpm)
  seed: 0,          // 0 = random seed (the seed used is recorded)
});

// Barna's rule (2026-12-14, per 120 Hz frame since 0.1.13): the step per frame must be less than half the angle between
// adjacent dots on a ring, so the display itself never makes the direction ambiguous.
export const maxStepDeg = (speed, hz = DEFAULTS.ruleHz) => speed / hz;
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
  if (!(cfg.max > cfg.min) || cfg.levels < 2 || cfg.reps < 1 || cfg.dots < 2) {
    throw new Error('invalid protocol parameters in URL');
  }
  if (!(maxStepDeg(cfg.max, cfg.ruleHz) < halfSpacingDeg(cfg.dots))) {
    throw new Error(`max speed ${cfg.max} deg/s moves ${maxStepDeg(cfg.max, cfg.ruleHz)} deg per ${cfg.ruleHz} Hz frame; `
      + `it must stay below half the dot spacing (${halfSpacingDeg(cfg.dots)} deg)`);
  }
  return { cfg, overrides };
}
