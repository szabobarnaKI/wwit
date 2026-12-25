// 0.1.35 (Barna 2026-12-15: "Implement the masked IT approach for now, and mark the TOJ as a second alternative to
// explore thereafter"): masked inspection time (IT), a second test mode of the app (?test=1).
// Literature and the reasons for IT over the wagon wheel: docs/it_design.md.
//
// Trial: fixation -> Pi figure (two vertical legs joined at the top, one leg clearly longer) for N whole display frames
// -> backward mask (0.1.59: random black/white check patch over the whole figure; <= 0.1.58 and ?itMask=0: two
// "lightning" bars over both legs) -> untimed answer: tap the half of the screen on the side of
// the longer leg. The measure is the presentation time in FRAMES (and ms = frames x the run's measured frame time).
//
// Observer model (two-alternative forced choice, guess rate 1/2), x = frames shown (> 0):
//   P(correct | x; a, b, lapse) = 1/2 + (1/2 - lapse) * F(x),  F(x) = 1 / (1 + exp(-b (ln x - ln a)))
// a = inspection time: the duration at which F = 1/2, i.e. 75% correct without lapses. Prior: log-uniform in a and b,
// uniform over the lapse grid. Placement: Psi-marginal (Prins 2013) on a, lapse fixed at itPsiLapse. Result: posterior
// median of a with the 2.5% / 97.5% quantiles of its marginal (95% credible interval), lapse marginalised over
// itLapses. Independent reference: tools/it_ref.py (numpy), fixtures tests/fixtures/it_cases.json.
import { Session, shuffle } from './trials.js';
import { Wheel } from './wheel.js';
import { mulberry32 } from './trials.js';

export function logGrid(lo, hi, n) {
  return Float64Array.from({ length: n }, (_, k) => lo * Math.pow(hi / lo, n === 1 ? 0 : k / (n - 1)));
}

export function pCorrect(x, a, b, lapse) {
  const z = b * (Math.log(x) - Math.log(a));
  const F = z >= 0 ? 1 / (1 + Math.exp(-z)) : Math.exp(z) / (1 + Math.exp(z));
  return 0.5 + (0.5 - lapse) * F;
}

const entropy = (p, n) => { let h = 0; for (let i = 0; i < n; i++) if (p[i] > 0) h -= p[i] * Math.log(p[i]); return h; };

/** grid posterior over (a, b, lapse); index ((ia * nb) + ib) * nl + il */
export class ItPosterior {
  constructor({ alphas, betas, lapses, xs = [] }) {
    Object.assign(this, { alphas, betas, lapses, xs: Float64Array.from(xs) });
    this.na = alphas.length; this.nb = betas.length; this.nl = lapses.length; this.n = this.na * this.nb * this.nl;
    this.post = new Float64Array(this.n).fill(1 / this.n);
    this.lik = new Float64Array(this.xs.length * this.n);   // P(correct) for every candidate duration
    for (let ix = 0; ix < this.xs.length; ix++) this._pc(this.xs[ix], this.lik, ix * this.n);
    this.nObs = 0;
  }
  _pc(x, out, off) {
    let k = off;
    for (let ia = 0; ia < this.na; ia++)
      for (let ib = 0; ib < this.nb; ib++)
        for (let il = 0; il < this.nl; il++) out[k++] = pCorrect(x, this.alphas[ia], this.betas[ib], this.lapses[il]);
  }
  update(x, correct) {
    const p = new Float64Array(this.n); this._pc(x, p, 0);
    let s = 0;
    for (let k = 0; k < this.n; k++) { this.post[k] *= correct ? p[k] : 1 - p[k]; s += this.post[k]; }
    for (let k = 0; k < this.n; k++) this.post[k] /= s;
    this.nObs++;
  }
  /** marginal over a of an (unnormalised) weight vector */
  _marg(w, s, out) {
    const m = this.nb * this.nl;
    for (let ia = 0; ia < this.na; ia++) { let v = 0; for (let j = 0; j < m; j++) v += w[ia * m + j]; out[ia] = v / s; }
    return out;
  }
  expectedEntropies() {
    const out = new Float64Array(this.xs.length), w1 = new Float64Array(this.n), w0 = new Float64Array(this.n);
    const buf = new Float64Array(this.na);
    for (let ix = 0; ix < this.xs.length; ix++) {
      let p1 = 0;
      for (let k = 0; k < this.n; k++) { const l = this.lik[ix * this.n + k]; w1[k] = this.post[k] * l; w0[k] = this.post[k] * (1 - l); p1 += w1[k]; }
      const p0 = 1 - p1;
      out[ix] = (p1 > 0 ? p1 * entropy(this._marg(w1, p1, buf), this.na) : 0)
        + (p0 > 0 ? p0 * entropy(this._marg(w0, p0, buf), this.na) : 0);
    }
    return out;
  }
  /** candidate duration with the smallest expected entropy of the a marginal (first one on ties) */
  next() {
    const e = this.expectedEntropies();
    let best = 0;
    for (let ix = 1; ix < e.length; ix++) if (e[ix] < e[best] - 1e-12) best = ix;
    return { x: this.xs[best], index: best, expectedEntropy: e[best] };
  }
  marginalA() { return this._marg(this.post, 1, new Float64Array(this.na)); }
  /** q-quantile of a: linear interpolation of ln a over the cumulative marginal (np.interp in the reference) */
  quantileA(q, m = this.marginalA()) {
    const la = Array.from(this.alphas, Math.log);
    let c = 0; const cdf = Array.from(m, v => (c += v));
    if (q <= cdf[0]) return this.alphas[0];
    for (let i = 1; i < cdf.length; i++) {
      if (q <= cdf[i]) return Math.exp(la[i - 1] + (la[i] - la[i - 1]) * (q - cdf[i - 1]) / (cdf[i] - cdf[i - 1]));
    }
    return this.alphas[this.na - 1];
  }
  summary() {
    let mla = 0, mla2 = 0, mlb = 0, ml = 0, k = 0;
    for (let ia = 0; ia < this.na; ia++)
      for (let ib = 0; ib < this.nb; ib++)
        for (let il = 0; il < this.nl; il++) {
          const w = this.post[k++], la = Math.log(this.alphas[ia]);
          mla += w * la; mla2 += w * la * la; mlb += w * Math.log(this.betas[ib]); ml += w * this.lapses[il];
        }
    const m = this.marginalA();
    return { logAMean: mla, logASd: Math.sqrt(Math.max(mla2 - mla * mla, 0)), logBMean: mlb, lapseMean: ml,
      aMedian: this.quantileA(0.5, m), aLo: this.quantileA(0.025, m), aHi: this.quantileA(0.975, m) };
  }
}

const range = (lo, hi, step) => { const out = []; for (let v = lo; v <= hi + 1e-9; v += step) out.push(Math.round(v * 1e6) / 1e6); return out; };

/** placement posterior: lapse fixed at itPsiLapse, candidates 1 .. itMaxFrames frames */
export function makeItPsi(cfg) {
  return new ItPosterior({ alphas: logGrid(cfg.itAlphaMin, cfg.itAlphaMax, cfg.itAlphaN),
    betas: logGrid(cfg.itBetaMin, cfg.itBetaMax, cfg.itBetaN), lapses: [cfg.itPsiLapse],
    xs: range(1, cfg.itMaxFrames, 1) });
}

/** the reported estimate from all valid trials (x frames, y correct 0/1) */
export function itEstimate(x, y, cfg) {
  if (!x.length) throw new Error('no valid trials');
  const p = new ItPosterior({ alphas: logGrid(cfg.itAlphaMin, cfg.itAlphaMax, cfg.itFitAlphaN),
    betas: logGrid(cfg.itBetaMin, cfg.itBetaMax, cfg.itBetaN), lapses: range(0, cfg.itLapseMax, cfg.itLapseStep) });
  for (let i = 0; i < x.length; i++) p.update(x[i], y[i]);
  const s = p.summary();
  const warnings = [];
  if (s.aHi >= cfg.itMaxFrames) warnings.push('upper credible limit at or above the longest duration shown');
  if (s.aLo <= cfg.itAlphaMin * 1.05) warnings.push('lower credible limit at the bottom of the grid (faster than 1 frame)');
  return { units: 'itframes', n: x.length, nCorrect: y.reduce((a, b) => a + b, 0), it: s.aMedian, itLo: s.aLo, itHi: s.aHi,
    logItMean: s.logAMean, logItSd: s.logASd, slope: Math.exp(s.logBMean), lapse: s.lapseMean,
    validCurve: x.length >= cfg.itMinFit, warnings };
}

/** Session: itWarmup easy trials (itWarmFrames), then itTrials trials: every itEasyEvery-th an easy one (keeps elderly
 *  participants motivated and informs the lapse rate), the rest placed by Psi-marginal.
 *  Long side: 0.1.58 (D65, Barna 2026-12-21 "Implement alternative 4"): balanced PER DURATION. Each planned frame count
 *  has its own bag of one left + one right in random order, so at every duration the two sides differ by at most one
 *  trial and a side bias cannot fall unevenly on the durations Psi uses most. itSideBalance 0 = one bag for the whole
 *  run (0.1.57 and earlier: balanced over the run only). Re-shown invalid trials keep their side.
 *  dir +1 = longer leg on the LEFT (left half = button 'cw' in app.js), -1 = right. Invalid trials (dropped frame
 *  during the target, timeout, interruption) are shown again at the end (base Session). */
export class ItSession extends Session {
  constructor(cfg, rng = Math.random, hz = 60, psiFactory = makeItPsi) {
    super([], cfg, rng);
    this.hz = hz; this.psi = psiFactory(cfg); this.used = 0; this.placed = 0; this.bags = new Map();
    this.total = cfg.itWarmup + cfg.itTrials;
    for (let i = 0; i < cfg.itWarmup; i++) this.add(cfg.itWarmFrames, 'warmup');
  }
  get ceiling() { return Infinity; }
  setHz(hz) { if (!(hz > 0)) throw new Error('refresh rate must be positive'); this.hz = hz; }
  dir(frames) {
    const key = this.cfg.itSideBalance === 0 ? 'all' : frames;
    let bag = this.bags.get(key);
    if (!bag || !bag.length) {
      // a new pair opens with the side that is behind over the whole run (random when level), so the run total
      // stays close to half and half as well
      const d = this.queue.concat(this.attempts.filter(a => a.attempt === 1)).reduce((n, t) => n + t.dir, 0);
      bag = d === 0 || key === 'all' ? shuffle([1, -1], this.rng) : (d > 0 ? [1, -1] : [-1, 1]);
      this.bags.set(key, bag);
    }
    return bag.pop();
  }
  add(frames, phase) {
    const s = this.psi.nObs ? this.psi.summary() : null;
    this.queue.push({ itFrames: frames, dir: this.dir(frames), index: this.nextIndex++, attempt: 1, added: true, phase,
      startPhase: 0, psiMean: s ? Math.exp(s.logAMean) : undefined, psiSd: s ? s.logASd : undefined });
    this.placed++;
  }
  /** feed valid answers not yet in the placement posterior */
  sync() {
    for (; this.used < this.attempts.length; this.used++) {
      const a = this.attempts[this.used];
      if (a.valid) this.psi.update(a.shownFrames ?? a.itFrames, a.match);   // 0.1.45: duration actually shown
    }
  }
  extend() {
    this.sync();
    if (this.placed >= this.total) return false;
    const k = this.placed - this.cfg.itWarmup + 1;   // 1-based number among the main trials
    if (this.cfg.itEasyEvery > 0 && k % this.cfg.itEasyEvery === 0) this.add(this.cfg.itWarmFrames, 'easy');
    else this.add(this.psi.next().x, 'psi');
    return true;
  }
  fitData() {
    const v = this.attempts.filter(a => a.valid);
    return { x: v.map(a => a.shownFrames ?? a.itFrames), y: v.map(a => a.match) };
  }
}

// ---------- stimulus ----------
// 0.1.36 (Barna's first run: "The lines were quite narrow, difficult to see"): lines 3 mm (was 1.5), set by itLineMm;
// short leg itShortMm (a smaller difference makes the task harder at the same contrast). The mask stroke always covers
// the line wherever the zig-zag swings (0.1.35 left a 0.1 mm edge of the leg at the swing peaks).
export const ZIG_MM = 1.6;
// 0.1.65 (D72) line-piece mask: piece length range (mm), margin around the patch for centres (mm), summed piece area per
// unit area (0.8 gives about 55% black after overlaps, measured in tests/it.test.mjs)
export const LINE_MIN = 5, LINE_MAX = 14, LINE_PAD = 6, LINE_DENSITY = 0.8;
export function itFigureFrom(cfg = {}) {
  const lineMm = cfg.itLineMm ?? 3, shortMm = cfg.itShortMm ?? 25, tiltDeg = cfg.itShape === 1 ? (cfg.itTiltDeg ?? 12) : 0, fix = cfg.itFix ?? 0;
  const mask = cfg.itMask ?? 0, cellMm = lineMm / 2;
  // 0.1.59 (D66) noise mask: one rectangle of square checks (cellMm, black with p 1/2) covering both legs, the cross bar
  // and a margin of noiseMarginMm; whole cells, symmetric about the screen centre's vertical axis in size (not pattern).
  const legX = 16 / 2 + 30 * Math.sin(tiltDeg * Math.PI / 180) + lineMm / 2, legY = 30 * Math.cos(tiltDeg * Math.PI / 180);
  const noiseMarginMm = 2, nx = 2 * Math.ceil((legX + noiseMarginMm) / cellMm), ny = Math.ceil((legY + lineMm + 2 * noiseMarginMm) / cellMm);
  return Object.freeze({ gapMm: 16, longMm: 30, shortMm, lineMm, tiltDeg, fix, fixMm: 6, maskMm: 2 * (ZIG_MM + lineMm / 2 + 0.8), ignoreMm: 10,
    mask, cellMm, nx, ny, noiseTopMm: -30 / 2 - lineMm / 2 - noiseMarginMm });
}
export const IT_FIGURE = itFigureFrom();

/** Pi figure and mask on the full-screen canvas; black on white, sizes in mm from the device scale (no calibration).
 *  Inherits resize / fit / clear(fixation cross) from Wheel. */
export class ItFigure extends Wheel {
  _g() {
    this.fit();
    const k = (this.pxPerMm || 5.5) * this.dpr, ctx = this.ctx;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = this.o.background; ctx.fillRect(0, 0, this.c.width, this.c.height);
    ctx.setTransform(k, 0, 0, k, this.c.width / 2, this.c.height / 2);   // mm, origin at the screen centre
    ctx.fillStyle = '#000';
    return ctx;
  }
  /** 0.1.38 (Barna: a fixation mark that makes it easier to look at the screen's distance): fig.fix 1 = bull's-eye
   *  with a cross hair (Thaler et al. 2013 Vision Res 76:31-42, doi:10.1016/j.visres.2012.10.012: black disc, white
   *  cross, black centre dot), fixMm across, at the screen centre, on screen for the WHOLE trial (fixation, figure,
   *  mask, answer), drawn on top of everything. fix 0 = the small cross, shown only before the figure. */
  _fix(ctx, g) {
    const R = g.fixMm / 2;
    ctx.fillStyle = '#000'; ctx.beginPath(); ctx.arc(0, 0, R, 0, 2 * Math.PI); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.fillRect(-R, -R / 6, 2 * R, R / 3); ctx.fillRect(-R / 6, -R, R / 3, 2 * R);
    ctx.fillStyle = '#000'; ctx.beginPath(); ctx.arc(0, 0, R / 5, 0, 2 * Math.PI); ctx.fill();
  }
  clear(fix = false) {
    const g = this.o.fig ?? IT_FIGURE;
    if (!g.fix) return super.clear(fix);
    this._fix(this._g(), g);
  }
  /** dir +1: longer leg on the left. 0.1.37: with fig.tiltDeg > 0 the legs diverge (open Lambda; Barna: parallel
   *  black lines are hard to focus on with both eyes). Each leg is drawn in its own frame: origin at its top, y along
   *  the leg; the left leg turns clockwise on screen (its foot goes left), the right leg counter-clockwise. */
  _leg(ctx, g, side, fn) {
    ctx.save(); ctx.translate(side * g.gapMm / 2, -g.longMm / 2); ctx.rotate(-side * g.tiltDeg * Math.PI / 180);
    fn(); ctx.restore();
  }
  target(dir) {
    this._noise = null; this._lines = null;   // a new noise / line pattern for the mask that follows this figure
    const g = this.o.fig ?? IT_FIGURE, ctx = this._g(), w = g.lineMm;
    const len = { [-1]: dir === 1 ? g.longMm : g.shortMm, [1]: dir === 1 ? g.shortMm : g.longMm };
    ctx.fillRect(-g.gapMm / 2 - w / 2, -g.longMm / 2, g.gapMm + w, w);   // cross bar
    for (const side of [-1, 1]) this._leg(ctx, g, side, () => ctx.fillRect(-w / 2, 0, w, len[side]));
    if (g.fix) this._fix(ctx, g);
  }
  /** backward mask. fig.mask 1 (0.1.59, D66): a rectangle of random black/white checks over the whole figure; the
   *  same pattern on every frame of one mask, a new one (seeded, reproducible per run) after every figure. The mask
   *  does not depend on which leg is longer, so it carries no answer cue. fig.mask 3 (0.1.61, D68, default): the same
   *  rectangle in solid black (no line-shaped part, so no apparent growth of the short leg; no white gaps for the
   *  line's trace). fig.mask 0 (<= 0.1.58): lightning bars. */
  mask() {
    const g = this.o.fig ?? IT_FIGURE;
    if (g.mask === 1 || g.mask === 3) return this._noiseMask(g);
    if (g.mask === 4) return this._lineMask(g);
    const ctx = this._g(), top = -1, bot = g.longMm + 2, h = (bot - top) / 6;
    ctx.lineWidth = g.maskMm; ctx.lineJoin = 'miter'; ctx.strokeStyle = '#000';
    for (const side of [-1, 1]) this._leg(ctx, g, side, () => {
      ctx.beginPath(); ctx.moveTo(0, top);
      for (let i = 1; i <= 6; i++) ctx.lineTo((i % 2 ? ZIG_MM : -ZIG_MM) * (i < 6 ? 1 : 0), top + i * h);
      ctx.stroke();
    });
    if (g.fix) this._fix(ctx, g);
  }
  /** 0/1 cells of the current noise pattern, row-major (ny rows of nx) */
  noiseCells() {
    const g = this.o.fig ?? IT_FIGURE;
    if (!this._noise) {
      this._noiseN = (this._noiseN ?? 0) + 1;
      const rng = mulberry32(0x5eed + this._noiseN);
      this._noise = Uint8Array.from({ length: g.nx * g.ny }, () => (rng() < 0.5 ? 1 : 0));
    }
    return this._noise;
  }
  /** 0.1.65 (D72) line pieces of the current mask: [{x, y, len, deg}] in mm (centre, length, angle from vertical).
   *  Width = the figure's line width; length uniform LINE_MIN-LINE_MAX mm; angle uniform 0-180 deg; centres uniform over
   *  the patch rectangle grown by LINE_PAD mm (so the edges are as dense as the middle). New pattern after every figure,
   *  seeded per mask number in the run (reproducible), same on every frame of one mask, independent of the answer. */
  linePieces() {
    const g = this.o.fig ?? IT_FIGURE;
    if (!this._lines) {
      this._lineN = (this._lineN ?? 0) + 1;
      const rng = mulberry32(0x11ae + this._lineN), W = g.nx * g.cellMm + 2 * LINE_PAD, H = g.ny * g.cellMm + 2 * LINE_PAD;
      const x0 = -g.nx * g.cellMm / 2 - LINE_PAD, y0 = g.noiseTopMm - LINE_PAD;
      const n = Math.round(LINE_DENSITY * W * H / (g.lineMm * (LINE_MIN + LINE_MAX) / 2));
      this._lines = Array.from({ length: n }, () => ({ x: x0 + rng() * W, y: y0 + rng() * H,
        len: LINE_MIN + rng() * (LINE_MAX - LINE_MIN), deg: rng() * 180 }));
    }
    return this._lines;
  }
  _lineMask(g) {
    const ctx = this._g(), c = g.cellMm, x0 = -g.nx * c / 2, y0 = g.noiseTopMm, w = g.lineMm;
    ctx.save(); ctx.beginPath(); ctx.rect(x0, y0, g.nx * c, g.ny * c); ctx.clip();
    ctx.fillStyle = '#000';
    for (const p of this.linePieces()) {
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.deg * Math.PI / 180); ctx.fillRect(-w / 2, -p.len / 2, w, p.len); ctx.restore();
    }
    ctx.restore();
    if (g.fix) {   // white ring so the fixation mark stays visible on the pattern
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(0, 0, g.fixMm / 2 + 0.8, 0, 2 * Math.PI); ctx.fill();
      this._fix(ctx, g);
    }
  }
  _noiseMask(g) {
    const ctx = this._g(), cells = this.noiseCells(), c = g.cellMm, x0 = -g.nx * c / 2, y0 = g.noiseTopMm;
    ctx.fillStyle = '#000';
    if (g.mask === 3) ctx.fillRect(x0, y0, g.nx * c, g.ny * c);   // 0.1.61 (D68): solid black rectangle, no checks
    else for (let j = 0; j < g.ny; j++) for (let i = 0; i < g.nx; i++) {
      if (cells[j * g.nx + i]) ctx.fillRect(x0 + i * c, y0 + j * c, c + 0.02, c + 0.02);   // +0.02 mm: no hairline seams
    }
    if (g.fix) {   // white ring so the fixation mark stays visible on the noise
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(0, 0, g.fixMm / 2 + 0.8, 0, 2 * Math.PI); ctx.fill();
      this._fix(ctx, g);
    }
  }
  draw() { /* the wheel's draw(angle) is not used in IT mode */ }
}

/** response icon for one half: a small figure with the long leg on that side (SVG path, CSS sets the fill) */
export function itIconPath(cx, cy, s, longLeft, g = IT_FIGURE) {
  const w = g.lineMm * s * 1.2, x = g.gapMm / 2 * s, top = cy - g.longMm / 2 * s, a = g.tiltDeg * Math.PI / 180;
  const f = v => v.toFixed(1);
  const bar = `M${f(cx - x - w / 2)},${f(top)}h${f(2 * x + w)}v${f(w)}h${f(-2 * x - w)}Z`;
  const leg = (side, len) => {   // rectangle w x len from the leg top, turned outwards by the tilt
    const dx = side * Math.sin(a), dy = Math.cos(a);   // unit vector along the leg (foot outwards)
    const px = dy, py = -dx, x0 = cx + side * x, y0 = top;   // perpendicular
    const pts = [[x0 - px * w / 2, y0 - py * w / 2], [x0 + px * w / 2, y0 + py * w / 2],
      [x0 + px * w / 2 + dx * len, y0 + py * w / 2 + dy * len], [x0 - px * w / 2 + dx * len, y0 - py * w / 2 + dy * len]];
    return 'M' + pts.map(p => `${f(p[0])},${f(p[1])}`).join('L') + 'Z';
  };
  return bar + leg(-1, (longLeft ? g.longMm : g.shortMm) * s) + leg(1, (longLeft ? g.shortMm : g.longMm) * s);
}
