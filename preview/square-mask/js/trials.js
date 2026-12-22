// Trial schedule and session state machine (no DOM, unit tested).
import { makePsi as defaultMakePsi } from './psi.js';

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function shuffle(arr, rng) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function speedLevels(min, max, levels) {
  return Array.from({ length: levels }, (_, k) => min + (max - min) * k / (levels - 1));
}

/** Balanced, randomized schedule: each level `reps` times, directions as balanced as possible
 *  within each level (+1 = clockwise, -1 = counter-clockwise), random order. */
export function buildSchedule({ min, max, levels, reps }, rng) {
  const out = [];
  for (const speed of speedLevels(min, max, levels)) {
    const dirs = [];
    for (let r = 0; r < reps; r++) dirs.push(r % 2 === 0 ? 1 : -1);
    if (reps % 2 === 1 && rng() < 0.5) dirs[dirs.length - 1] = -1; // random side gets the odd one
    for (const dir of dirs) out.push({ speed, dir });
  }
  shuffle(out, rng);
  return out.map((t, i) => ({ ...t, index: i + 1, startPhase: rng() * 360 }));
}

/** Session queue. Trials that time out, drop frames or are interrupted are re-queued at the
 *  end (at most cfg.maxRepeats per trial and cfg.maxExtra per session). A fixed schedule runs as given;
 *  IntervalSession (the default protocol since 0.1.17) adds its wheels as it goes. */
export class Session {
  constructor(schedule, cfg, rng = Math.random) {
    this.cfg = cfg;
    this.rng = rng;
    this.queue = schedule.map(t => ({ ...t, attempt: 1 }));
    this.attempts = [];   // every presentation, in order
    this.extraUsed = 0;
    this.nextIndex = schedule.length + 1;
  }
  /** Theoretical maximum step per display frame (deg/frame): half the dot spacing (Barna 2026-12-14, 0.1.17). */
  get ceiling() { return 180 / this.cfg.dots; }
  /** Called when the queue runs empty; returns true if trials were added. */
  extend() { return false; }
  get done() { return this.queue.length === 0; }
  next() { return this.queue[0] ?? null; }
  /** @param {object} outcome {response:'cw'|'ccw'|'timeout'|'aborted', rtMs, frames:{...}, frameOk:boolean} */
  record(outcome) {
    const t = this.queue.shift();
    if (!t) throw new Error('no trial pending');
    const responded = outcome.response === 'cw' || outcome.response === 'ccw';
    let reason = '';
    if (!responded) reason = outcome.response;              // timeout | aborted | interrupted | refresh_drop
    else if (!outcome.frameOk) reason = 'dropped_frames';
    const valid = reason === '';
    // this.flipped (0.1.29): the person uses the arrows the opposite way round, so every answer is read reversed
    const match = responded ? (((outcome.response === 'cw') === (t.dir === 1)) !== !!this.flipped ? 1 : 0) : null;
    const canRepeat = !valid && t.attempt <= this.cfg.maxRepeats && this.extraUsed < this.cfg.maxExtra;
    const rec = { ...t, ...outcome, match, flipped: !!this.flipped, valid, reason, order: this.attempts.length + 1,
      requeued: canRepeat, final: !canRepeat };
    this.attempts.push(rec);
    if (canRepeat) { this.extraUsed++; this.queue.push({ ...t, attempt: t.attempt + 1 }); }
    if (this.queue.length === 0) this.extend();
    return rec;
  }
  /** valid responses used for the fit */
  fitData() {
    const v = this.attempts.filter(a => a.valid);
    return { x: v.map(a => a.speed), y: v.map(a => a.match) };
  }
}

/** Interval protocol (Barna 2026-12-14, 0.1.17): "Pick speed intervals increasingly, and take random direction and
 *  speed within the actual speed interval, until you reach the tipping point. Take fewer samples at low speeds, so the
 *  user gets accommodated, and more granular measurement in the interval of interest." Barna (0.1.17): the primary
 *  measure is degrees per frame (dpf); all protocol values are in deg/frame. Each wheel keeps its step `dpf`; its speed
 *  in deg/s (`speed`, what the wheel draws) = dpf x the refresh rate measured for this run (setHz, called at the start
 *  and after every re-check), so no wheel exceeds the absolute ceiling of half the dot spacing per frame.
 *  1. ramp: intervals [lo, lo + rampWidth) from rampStart upwards; rampWheels wheels each (directions balanced, random
 *     order), speed uniform in the interval. All matched -> next interval. None matched -> tipping interval. Some
 *     matched -> rampConfirm more wheels in the same interval; match share >= 0.75 -> next interval, else this interval is the tipping interval. Reaching
 *     the ceiling also ends the ramp (the top interval is the tip).
 *  2. dense A: denseA wheels uniform in [tipLo - denseBelow, tipHi + denseAbove] (clamped to (0, ceiling)).
 *     If >= resumeShare of the dense A wheels matched, the tip was a lapse: resume the ramp above the tip interval
 *     (at most maxResumes times; the dense A wheels stay in the fit).
 *  3. dense B: interim Firth fit (estimates only) of all valid wheels; denseB wheels uniform in v50 +- denseHalf
 *     (interim v50 clamped to the dense A window).
 *  4. high (0.1.18): `high` wheels uniform in [v50 + highAbove, ceiling) to tell reversal (match -> 0) from guessing
 *     (match -> 0.5) per person; NOT used in the v50 fit (fitData). Then stop. The final fit uses every valid wheel. */
export class IntervalSession extends Session {
  constructor(cfg, rng = Math.random, fit = null, hz = 120) {
    super([], cfg, rng);
    this.fit = fit;            // (x, y) -> {v50} in deg/frame, for dense B; injected to keep this module DOM- and fit-free
    this.hz = hz;
    this.stage = 'ramp';
    this.lo = cfg.rampStart;
    this.confirming = false;
    this.resumes = 0;
    this.addInterval(this.lo, this.hi, cfg.rampWheels, 'ramp');
  }
  get hi() { return Math.min(this.lo + this.cfg.rampWidth, this.ceilingSpeed); }
  /** largest step actually drawn: just below the ceiling (deg/frame) */
  get ceilingSpeed() { return this.ceiling * (1 - 1e-6); }
  /** n wheels with speeds uniform in [a, b], directions balanced (odd one random), random order */
  addInterval(a, b, n, phase) {
    const dirs = [];
    for (let r = 0; r < n; r++) dirs.push(r % 2 === 0 ? 1 : -1);
    if (n % 2 === 1 && this.rng() < 0.5) dirs[n - 1] = -1;
    shuffle(dirs, this.rng);
    for (const dir of dirs) {
      const dpf = a + (b - a) * this.rng();
      this.queue.push({ dpf, speed: dpf * this.hz, dir, index: this.nextIndex++, startPhase: this.rng() * 360,
        attempt: 1, added: true, phase, intLo: a, intHi: b });
    }
  }
  /** refresh rate (Hz) measured for this run: sets deg/s of every wheel not yet shown */
  setHz(hz) {
    if (!(hz > 0)) throw new Error('refresh rate must be positive');
    this.hz = hz;
    for (const t of this.queue) t.speed = t.dpf * hz;
  }
  /** valid responses used for the fit, in deg/frame (the high-check wheels are left out) */
  fitData() {
    const v = this.attempts.filter(a => a.valid && a.phase !== 'high' && a.phase !== 'probe');
    return { x: v.map(a => a.dpf), y: v.map(a => a.match) };
  }
  /** 0.1.31 (Barna 2026-12-15): leak check after the high wheels. `probe` wheels at EXACTLY half the pattern period
   *  per frame, drawn frame-locked (app.js), so both directions give identical frames: the match share must be ~0.5;
   *  more means the direction leaks by some other route. Not in the fit, not in the Psi posterior. */
  addProbe() {
    const c = this.cfg;
    if (!(c.probe > 0)) return false;
    this.stage = 'probe';
    const dirs = [];
    for (let r = 0; r < c.probe; r++) dirs.push(r % 2 === 0 ? 1 : -1);
    if (c.probe % 2 === 1 && this.rng() < 0.5) dirs[c.probe - 1] = -1;
    shuffle(dirs, this.rng);
    const dpf = this.ceiling;
    for (const dir of dirs) {
      this.queue.push({ dpf, speed: dpf * this.hz, dir, index: this.nextIndex++, startPhase: this.rng() * 360,
        attempt: 1, added: true, phase: 'probe', intLo: dpf, intHi: dpf, frameLocked: true });
    }
    return true;
  }
  /** valid wheels of the current ramp interval */
  rampValid() { return this.attempts.filter(t => t.valid && t.phase === 'ramp' && t.intLo === this.lo); }
  /** the ramp found its tipping interval this.tip: start dense A */
  afterRamp() {
    const c = this.cfg;
    this.windowA = [Math.max(this.lo - c.denseBelow, 1e-6), Math.min(this.hi + c.denseAbove, this.ceilingSpeed)];
    this.stage = 'denseA';
    this.addInterval(...this.windowA, c.denseA, 'denseA');
    return true;
  }
  extend() {
    const c = this.cfg;
    if (this.stage === 'probe') return false;
    if (this.stage === 'high') return this.addProbe();
    if (this.stage === 'ramp') {
      const v = this.rampValid(), m = v.reduce((s, t) => s + t.match, 0);
      if (v.length && m === v.length || this.confirming && v.length && m / v.length >= 0.75) {
        if (this.hi < this.ceilingSpeed) {       // next interval
          this.lo = this.hi; this.confirming = false;
          this.addInterval(this.lo, this.hi, c.rampWheels, 'ramp');
          return true;
        }
      } else if (!this.confirming && v.length && m > 0) {   // some but not all matched: confirm in the same interval
        this.confirming = true;
        this.addInterval(this.lo, this.hi, c.rampConfirm, 'ramp');
        return true;
      } else if (!v.length) {                     // every wheel of the interval invalid: try it again
        if (this.attempts.length > 400) return false;
        this.addInterval(this.lo, this.hi, c.rampWheels, 'ramp');
        return true;
      }
      // 0.1.29 (Barna 2026-12-14: "Identify when arrows are used in the opposite way and correct for it
      // automatically"): a tip in the very first interval with <= flipTrigger matched is checked at very slow steps,
      // where nobody sees a reversal; mostly non-match there too -> the arrows are swapped: re-read every answer and
      // restart the ramp.
      if (c.flipCheck > 0 && !this.flipChecked && this.lo === c.rampStart && v.length && m / v.length <= c.flipTrigger) {
        this.flipChecked = true;
        this.stage = 'flipcheck';
        this.addInterval(c.flipLo, c.flipHi, c.flipCheck, 'flipcheck');
        return true;
      }
      this.tip = [this.lo, this.hi];
      return this.afterRamp();
    }
    if (this.stage === 'flipcheck') {
      const v = this.attempts.filter(t => t.valid && t.phase === 'flipcheck');
      if (!v.length && this.attempts.length < 400) { this.addInterval(c.flipLo, c.flipHi, c.flipCheck, 'flipcheck'); return true; }
      const m = v.reduce((s, t) => s + t.match, 0);
      this.stage = 'ramp';
      if (v.length && m / v.length <= c.flipShare) {           // swapped: re-read all answers, start the ramp again
        this.flipped = true;
        for (const a of this.attempts) if (a.match !== null) { a.match = 1 - a.match; a.flipped = true; }
        this.confirming = false; this.lo = c.rampStart;
        this.addInterval(this.lo, this.hi, c.rampWheels, 'ramp');
        return true;
      }
      this.tip = [this.lo, this.hi];                          // genuine: the first interval is the tipping interval
      return this.afterRamp();
    }
    if (this.stage === 'denseA') {
      // false tip (lapses in the ramp): dense A matched almost everywhere -> resume the ramp above the tip interval
      const a = this.attempts.filter(t => t.valid && t.phase === 'denseA' && t.intLo === this.windowA[0]);
      const share = a.length ? a.reduce((n, t) => n + t.match, 0) / a.length : NaN;
      if (share >= c.resumeShare && this.tip[1] < this.ceilingSpeed && this.resumes < c.maxResumes) {
        this.resumes++;
        this.stage = 'ramp'; this.confirming = false; this.lo = this.tip[1];
        this.addInterval(this.lo, this.hi, c.rampWheels, 'ramp');
        return true;
      }
      this.stage = 'denseB';
      const { x, y } = this.fitData();
      let v50 = NaN;
      try { if (this.fit) v50 = this.fit(x, y).v50; } catch { v50 = NaN; }
      const [lo, hi] = this.windowA;
      this.interimV50 = Number.isFinite(v50) ? v50 : NaN;
      const centre = Number.isFinite(v50) ? Math.min(Math.max(v50, lo), hi) : (this.tip[0] + this.tip[1]) / 2;
      this.windowB = [Math.max(centre - c.denseHalf, 1e-6), Math.min(centre + c.denseHalf, this.ceilingSpeed)];
      this.addInterval(...this.windowB, c.denseB, 'denseB');
      return true;
    }
    if (this.stage === 'denseB' && c.high > 0) {
      // high check (Barna 2026-12-14, 0.1.18): reversal (match -> 0) or guessing (-> 0.5) well above v50?
      this.stage = 'high';
      let v50 = NaN;
      try { if (this.fit) v50 = this.fit(...Object.values(this.fitData())).v50; } catch { v50 = NaN; }
      const base = Number.isFinite(v50) ? Math.min(Math.max(v50, this.windowB[0]), this.windowB[1]) : this.windowB[1];
      const top = this.ceilingSpeed;
      this.windowHigh = [Math.min(base + c.highAbove, top - c.highMinWidth), top];
      this.addInterval(...this.windowHigh, c.high, 'high');
      return true;
    }
    return false;
  }
}

/** Bayesian placement (0.1.27, Barna 2026-12-14: "Do the bayesian placement"; js/psi.js). The warm-up ramp of
 *  IntervalSession runs unchanged until the tipping interval. Then, instead of dense A + dense B, `psiWheels` wheels are
 *  placed one at a time at the step (deg/frame, below the ceiling) with the smallest expected posterior entropy
 *  (Psi method); the posterior starts flat and takes every valid wheel so far, ramp included, so a false tip from a
 *  lapse needs no resume rule. Directions balanced in pairs. Then the `high` wheels as before (not in the fit).
 *  The reported v50 and CI are still the Firth fit of every valid non-high wheel. */
export class BayesSession extends IntervalSession {
  constructor(cfg, rng = Math.random, fit = null, hz = 120, makePsi = null) {
    super(cfg, rng, fit, hz);
    this.makePsi = makePsi ?? defaultMakePsi;    // (cfg, ceiling) -> PsiPosterior
    this.dirBlock = [];
  }
  nextDir() {
    if (!this.dirBlock.length) this.dirBlock = shuffle([1, -1], this.rng);
    return this.dirBlock.pop();
  }
  /** feed the posterior every valid wheel it has not seen yet */
  syncPsi() {
    const v = this.attempts.filter(a => a.valid && a.phase !== 'high' && a.phase !== 'probe');
    for (const a of v.slice(this.psiSeen)) this.psi.update(a.dpf, a.match);
    this.psiSeen = v.length;
  }
  addPsiWheel() {
    this.syncPsi();
    const { x } = this.psi.next();
    const dpf = Math.min(x, this.ceilingSpeed);
    const { alphaMean, alphaSd } = this.psi.summary();    // posterior of v50 when this wheel was placed (CSV)
    this.queue.push({ dpf, speed: dpf * this.hz, dir: this.nextDir(), index: this.nextIndex++,
      startPhase: this.rng() * 360, attempt: 1, added: true, phase: 'psi', intLo: dpf, intHi: dpf,
      psiMean: alphaMean, psiSd: alphaSd });
    this.psiAdded++;
  }
  /** the ramp found its tipping interval: start the Bayesian phase instead of dense A */
  afterRamp() {
    this.stage = 'psi';
    this.psi = this.makePsi(this.cfg, this.ceiling);
    this.psiSeen = 0; this.psiAdded = 0;
    this.addPsiWheel();
    return true;
  }
  extend() {
    const c = this.cfg;
    if (this.stage === 'high') return this.addProbe();
    if (this.stage !== 'psi') return super.extend();
    if (this.stage === 'psi') {
      if (this.psiAdded < c.psiWheels) { this.addPsiWheel(); return true; }
      this.syncPsi();
      this.psiSummary = this.psi.summary();
      if (!(c.high > 0)) return false;
      this.stage = 'high';
      let v50 = NaN;
      try { if (this.fit) v50 = this.fit(...Object.values(this.fitData())).v50; } catch { v50 = NaN; }
      const base = Number.isFinite(v50) && v50 > 0 && v50 < this.ceiling ? v50 : this.psiSummary.alphaMean;
      const top = this.ceilingSpeed;
      this.windowHigh = [Math.min(base + c.highAbove, top - c.highMinWidth), top];
      this.addInterval(...this.windowHigh, c.high, 'high');
      return true;
    }
    return false;
  }
}
