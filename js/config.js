// Protocol defaults (design document section 5). Any value can be overridden for piloting
// with URL query parameters, e.g. index.html?max=450&levels=8 ; overrides are written to the CSV.
export const APP_VERSION = '0.1.12';

export const DEFAULTS = Object.freeze({
  min: 120,         // slowest speed, deg/s (Barna 2026-12-14: 120-840)
  max: 840,         // fastest speed, deg/s (14 deg per 60 Hz frame, rule: < 15)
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
  seed: 0,          // 0 = random seed (the seed used is recorded)
});

// Barna's rule (2026-12-14): at 60 Hz the step per frame must be less than half the angle between
// adjacent dots on a ring, so the display itself never makes the direction ambiguous.
export const maxStepDeg = speed => speed / 60;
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
  if (!(maxStepDeg(cfg.max) < halfSpacingDeg(cfg.dots))) {
    throw new Error(`max speed ${cfg.max} deg/s moves ${maxStepDeg(cfg.max)} deg per 60 Hz frame; `
      + `it must stay below half the dot spacing (${halfSpacingDeg(cfg.dots)} deg)`);
  }
  return { cfg, overrides };
}
