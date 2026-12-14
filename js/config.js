// Protocol defaults (design document section 5). Any value can be overridden for piloting
// with URL query parameters, e.g. index.html?max=450&levels=8 ; overrides are written to the CSV.
export const APP_VERSION = '0.1.0';

export const DEFAULTS = Object.freeze({
  min: 60,          // slowest speed, deg/s
  max: 720,         // fastest speed, deg/s
  levels: 10,       // number of equally spaced speed levels
  reps: 5,          // repetitions per level (levels*reps = trials)
  dots: 12,         // dots on the ring
  timeout: 10000,   // ms, stimulus cap per trial
  fixation: 500,    // ms, fixation cross before each stimulus
  iti: 500,         // ms, blank after each response
  minHz: 57,        // calibration below this refuses to start (59.94 Hz panels pass)
  maxGapMs: 25,     // a frame interval above this (1.5 x 16.7 ms) means a 60 Hz frame was missed
  maxRepeats: 2,    // per scheduled trial, repeats after timeout / dropped frames / interruption
  maxExtra: 25,     // repeats per session in total
  seed: 0,          // 0 = random seed (the seed used is recorded)
});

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
  return { cfg, overrides };
}
