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
    // adaptive top speed (Barna 2026-12-14): see extendIfNoReversal()
    this.topSpeed = schedule.length ? Math.max(...schedule.map(t => t.speed)) : NaN;
    this.step = cfg.levels > 1 ? (cfg.max - cfg.min) / (cfg.levels - 1) : NaN;
    this.addedLevels = 0;
    this.nextIndex = schedule.length + 1;
  }
  /** Fastest speed allowed: the step per display frame must stay below half the dot spacing. */
  get ceiling() { return (180 / this.cfg.dots) * this.cfg.ruleHz; }
  /** Called when the queue runs empty. If no valid trial at the current top speed was a non-match, add one
   *  more level (top + one level step, cfg.reps trials, directions balanced) so that v50 is bracketed;
   *  stops after cfg.adaptLevels added levels or at the ceiling. Returns true if a level was added. */
  extendIfNoReversal() {
    const c = this.cfg;
    if (!(c.adaptLevels > 0) || this.addedLevels >= c.adaptLevels) return false;
    const top = this.attempts.filter(a => a.valid && a.speed === this.topSpeed);
    if (top.some(a => a.match === 0)) return false;
    const v = this.topSpeed + this.step;
    if (!(v < this.ceiling)) return false;
    const dirs = [];
    for (let r = 0; r < c.reps; r++) dirs.push(r % 2 === 0 ? 1 : -1);
    if (c.reps % 2 === 1 && this.rng() < 0.5) dirs[dirs.length - 1] = -1;
    shuffle(dirs, this.rng);
    for (const dir of dirs) {
      this.queue.push({ speed: v, dir, index: this.nextIndex++, startPhase: this.rng() * 360, attempt: 1,
        added: true });
    }
    this.topSpeed = v; this.addedLevels++;
    return true;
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
    if (this.queue.length === 0) this.extendIfNoReversal();
    return rec;
  }
  /** valid responses used for the fit */
  fitData() {
    const v = this.attempts.filter(a => a.valid);
    return { x: v.map(a => a.speed), y: v.map(a => a.match) };
  }
}
