// Trial schedule and session state machine (no DOM, unit tested).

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
 *  end (at most cfg.maxRepeats per trial and cfg.maxExtra per session). */
export class Session {
  constructor(schedule, cfg, rng = Math.random) {
    this.cfg = cfg;
    this.rng = rng;
    this.queue = schedule.map(t => ({ ...t, attempt: 1 }));
    this.attempts = [];   // every presentation, in order
    this.extraUsed = 0;
    // adaptive range and refinement (Barna 2026-12-14): see extend()
    const speeds = schedule.map(t => t.speed);
    this.topSpeed = speeds.length ? Math.max(...speeds) : NaN;
    this.bottomSpeed = speeds.length ? Math.min(...speeds) : NaN;
    this.step = cfg.levels > 1 ? (cfg.max - cfg.min) / (cfg.levels - 1) : NaN;
    this.addedLevels = 0;       // faster levels added (adaptive maximum)
    this.addedLowLevels = 0;    // slower levels added (adaptive minimum)
    this.refined = false;       // fine levels near the reversal added
    this.nextIndex = schedule.length + 1;
  }
  /** Fastest speed allowed: the step per display frame must stay below half the dot spacing. */
  get ceiling() { return (180 / this.cfg.dots) * this.cfg.ruleHz; }
  /** Push `reps` trials at speed v (directions balanced, random order) to the end of the queue. */
  addLevel(v, phase) {
    const c = this.cfg, dirs = [];
    for (let r = 0; r < c.reps; r++) dirs.push(r % 2 === 0 ? 1 : -1);
    if (c.reps % 2 === 1 && this.rng() < 0.5) dirs[dirs.length - 1] = -1;
    shuffle(dirs, this.rng);
    for (const dir of dirs) {
      this.queue.push({ speed: v, dir, index: this.nextIndex++, startPhase: this.rng() * 360, attempt: 1,
        added: true, phase });
    }
  }
  validAt(v) { return this.attempts.filter(a => a.valid && Math.abs(a.speed - v) < 1e-6); }
  /** Share of valid trials at speed v that matched (NaN if none). */
  shareAt(v) { const t = this.validAt(v); return t.length ? t.reduce((n, a) => n + a.match, 0) / t.length : NaN; }
  /** Adaptive maximum: while at least half of the valid trials at the current top speed matched, add one faster
   *  level (top + one level step), at most cfg.adaptLevels times and only below the ceiling (0.1.15: was "until any
   *  non-match", which stopped at 3/5 and left v50 unbracketed). Returns true if a level was added. */
  extendIfNoReversal() {
    const c = this.cfg;
    if (!(c.adaptLevels > 0) || this.addedLevels >= c.adaptLevels) return false;
    if (!(this.shareAt(this.topSpeed) >= 0.5)) return false;
    const v = this.topSpeed + this.step;
    if (!(v < this.ceiling)) return false;
    this.addLevel(v, 'up');
    this.topSpeed = v; this.addedLevels++;
    return true;
  }
  /** Adaptive minimum (mirror of the maximum): while fewer than half of the valid trials at the current bottom speed
   *  matched, add one slower level (bottom - one level step, must stay > 0), at most cfg.adaptLevels times. */
  extendIfNoMatchAtBottom() {
    const c = this.cfg;
    if (!(c.adaptLevels > 0) || this.addedLowLevels >= c.adaptLevels) return false;
    if (!(this.shareAt(this.bottomSpeed) < 0.5)) return false;
    const v = this.bottomSpeed - this.step;
    if (!(v > 1e-6)) return false;
    this.addLevel(v, 'down');
    this.bottomSpeed = v; this.addedLowLevels++;
    return true;
  }
  /** Fine levels near the reversal (once per session): find the lowest pair of neighbouring tested levels L < H
   *  (one level step apart) where the match share falls from >= 0.5 at L to < 0.5 at H, and add cfg.refineLevels
   *  equally spaced levels strictly between them (step / (refineLevels + 1)), cfg.reps trials each. */
  refineNearReversal() {
    const c = this.cfg;
    if (this.refined || !(c.refineLevels > 0)) return false;
    this.refined = true;
    const lv = [...new Set(this.attempts.filter(a => a.valid && a.phase !== 'refine').map(a => a.speed))]
      .sort((x, y) => x - y);
    const share = v => this.shareAt(v);
    for (let i = 0; i + 1 < lv.length; i++) {
      const L = lv[i], H = lv[i + 1];
      if (Math.abs(H - L - this.step) > 1e-6) continue;
      if (share(L) >= 0.5 && share(H) < 0.5) {
        const d = (H - L) / (c.refineLevels + 1);
        for (let k = 1; k <= c.refineLevels; k++) this.addLevel(L + k * d, 'refine');
        this.refineBracket = [L, H];
        return true;
      }
    }
    return false;
  }
  /** Called when the queue runs empty: adaptive maximum first, then adaptive minimum, then (once) the fine
   *  levels near the reversal. Returns true if trials were added. */
  extend() {
    return this.extendIfNoReversal() || this.extendIfNoMatchAtBottom() || this.refineNearReversal();
  }
  get done() { return this.queue.length === 0; }
  get scheduled() { return this.queue.length + this.attempts.filter(a => a.final).length; }
  next() { return this.queue[0] ?? null; }
  /** @param {object} outcome {response:'cw'|'ccw'|'timeout'|'aborted', rtMs, frames:{...}, frameOk:boolean} */
  record(outcome) {
    const t = this.queue.shift();
    if (!t) throw new Error('no trial pending');
    const responded = outcome.response === 'cw' || outcome.response === 'ccw';
    let reason = '';
    if (!responded) reason = outcome.response;              // timeout | aborted
    else if (!outcome.frameOk) reason = 'dropped_frames';
    const valid = reason === '';
    const match = responded ? ((outcome.response === 'cw') === (t.dir === 1) ? 1 : 0) : null;
    const canRepeat = !valid && t.attempt <= this.cfg.maxRepeats && this.extraUsed < this.cfg.maxExtra;
    const rec = { ...t, ...outcome, match, valid, reason, order: this.attempts.length + 1,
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
