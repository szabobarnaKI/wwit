// 0.1.49 (Barna 2026-12-16: "Add the TOJ test to the existing app: a run command option shall switch between the
// current test and the new one"): visual temporal order judgement (TOJ), test 2 of the app (?test=2). D44 had it as the
// second alternative after inspection time; design and literature: docs/design.md (TOJ section) and docs/it_design.md.
//
// Trial: bull's-eye fixation and two empty grey rings (placeholders) left and right -> one black disc appears in one
// ring, the other disc appears N display frames later (onset asynchrony, SOA) -> both stay on tojHoldMs -> both go
// together -> untimed answer: tap the half of the screen on the side whose disc came FIRST.
// Signed SOA s in frames: s > 0 = the LEFT disc came first, s < 0 = the right one. |s| >= 1 (no simultaneous trials).
//
// Observer model (yes/no on the sign, guess 1/2 only in lapses), P(answer "left first"):
//   P(L | s; j, m, lapse) = lapse/2 + (1 - lapse) * F(s),  F(s) = 1 / (1 + exp(-ln(3) (s - m) / j))
// m = point of subjective simultaneity (PSS, frames; > 0 means the left disc must lead to look simultaneous, i.e. a
// bias towards answering "right"; a pure side preference in answers also lands here). j = just noticeable difference
// (JND, frames): the SOA beyond the PSS at which F = 3/4 (half the 25-75% distance of F), the usual TOJ measure.
// Prior: log-uniform in j, uniform in m and over the lapse grid. Placement: Psi-marginal (Prins 2013) on j, lapse fixed
// at tojPsiLapse; the SIGN of each SOA comes from a balanced bag (left-first and right-first in random pairs, so the
// two sides are shown equally often), Psi picks the best magnitude for that sign. Result: posterior median of j with
// its 2.5 / 97.5% quantiles (95% credible interval), PSS likewise, lapse marginalised over tojLapses.
// Independent reference: tools/toj_ref.py (numpy), fixtures tests/fixtures/toj_cases.json.
import { Session, shuffle } from './trials.js';
import { ItFigure, logGrid } from './it.js';

const LN3 = Math.log(3);

export function pLeft(s, j, m, lapse) {
  const z = LN3 * (s - m) / j;
  const F = z >= 0 ? 1 / (1 + Math.exp(-z)) : Math.exp(z) / (1 + Math.exp(z));
  return lapse / 2 + (1 - lapse) * F;
}

const entropy = (p, n) => { let h = 0; for (let i = 0; i < n; i++) if (p[i] > 0) h -= p[i] * Math.log(p[i]); return h; };
export const linGrid = (lo, hi, step) => {
  const out = []; for (let v = lo; v <= hi + 1e-9; v += step) out.push(Math.round(v * 1e6) / 1e6);
  return Float64Array.from(out);
};
/** q-quantile of a gridded marginal: linear interpolation of v over the cumulative marginal (np.interp) */
function quantile(vals, m, q) {
  let c = 0; const cdf = Array.from(m, v => (c += v));
  if (q <= cdf[0]) return vals[0];
  for (let i = 1; i < cdf.length; i++) {
    if (q <= cdf[i]) return vals[i - 1] + (vals[i] - vals[i - 1]) * (q - cdf[i - 1]) / (cdf[i] - cdf[i - 1]);
  }
  return vals[vals.length - 1];
}

/** grid posterior over (j, m, lapse); index ((ij * nm) + im) * nl + il */
export class TojPosterior {
  constructor({ jnds, pss, lapses, xs = [] }) {
    Object.assign(this, { jnds, pss, lapses, xs: Float64Array.from(xs) });
    this.nj = jnds.length; this.nm = pss.length; this.nl = lapses.length; this.n = this.nj * this.nm * this.nl;
    this.post = new Float64Array(this.n).fill(1 / this.n);
    this.lik = new Float64Array(this.xs.length * this.n);   // P(left) for every candidate SOA
    for (let ix = 0; ix < this.xs.length; ix++) this._pl(this.xs[ix], this.lik, ix * this.n);
    this.nObs = 0;
  }
  _pl(s, out, off) {
    let k = off;
    for (let ij = 0; ij < this.nj; ij++)
      for (let im = 0; im < this.nm; im++)
        for (let il = 0; il < this.nl; il++) out[k++] = pLeft(s, this.jnds[ij], this.pss[im], this.lapses[il]);
  }
  /** s signed SOA (frames, > 0 = left first), left 1 = answered "left first" */
  update(s, left) {
    const p = new Float64Array(this.n); this._pl(s, p, 0);
    let t = 0;
    for (let k = 0; k < this.n; k++) { this.post[k] *= left ? p[k] : 1 - p[k]; t += this.post[k]; }
    for (let k = 0; k < this.n; k++) this.post[k] /= t;
    this.nObs++;
  }
  _margJ(w, s, out) {
    const m = this.nm * this.nl;
    for (let ij = 0; ij < this.nj; ij++) { let v = 0; for (let k = 0; k < m; k++) v += w[ij * m + k]; out[ij] = v / s; }
    return out;
  }
  _margM(w) {
    const out = new Float64Array(this.nm);
    let k = 0;
    for (let ij = 0; ij < this.nj; ij++) for (let im = 0; im < this.nm; im++) for (let il = 0; il < this.nl; il++) out[im] += w[k++];
    return out;
  }
  expectedEntropies() {
    const out = new Float64Array(this.xs.length), w1 = new Float64Array(this.n), w0 = new Float64Array(this.n);
    const buf = new Float64Array(this.nj);
    for (let ix = 0; ix < this.xs.length; ix++) {
      let p1 = 0;
      for (let k = 0; k < this.n; k++) { const l = this.lik[ix * this.n + k]; w1[k] = this.post[k] * l; w0[k] = this.post[k] * (1 - l); p1 += w1[k]; }
      const p0 = 1 - p1;
      out[ix] = (p1 > 0 ? p1 * entropy(this._margJ(w1, p1, buf), this.nj) : 0)
        + (p0 > 0 ? p0 * entropy(this._margJ(w0, p0, buf), this.nj) : 0);
    }
    return out;
  }
  /** candidate SOA of the given sign (+1 / -1; 0 = any) with the smallest expected entropy of the j marginal
   *  (first one in xs order on ties) */
  next(sign = 0) {
    const e = this.expectedEntropies();
    let best = -1;
    for (let ix = 0; ix < e.length; ix++) {
      if (sign && Math.sign(this.xs[ix]) !== sign) continue;
      if (best < 0 || e[ix] < e[best] - 1e-12) best = ix;
    }
    return { x: this.xs[best], index: best, expectedEntropy: e[best] };
  }
  summary() {
    let mlj = 0, mlj2 = 0, mm = 0, ml = 0, k = 0;
    for (let ij = 0; ij < this.nj; ij++)
      for (let im = 0; im < this.nm; im++)
        for (let il = 0; il < this.nl; il++) {
          const w = this.post[k++], lj = Math.log(this.jnds[ij]);
          mlj += w * lj; mlj2 += w * lj * lj; mm += w * this.pss[im]; ml += w * this.lapses[il];
        }
    const mj = this._margJ(this.post, 1, new Float64Array(this.nj)), mM = this._margM(this.post);
    const lj = Float64Array.from(this.jnds, Math.log);
    const qj = q => Math.exp(quantile(lj, mj, q));
    return { logJMean: mlj, logJSd: Math.sqrt(Math.max(mlj2 - mlj * mlj, 0)), pssMean: mm, lapseMean: ml,
      jMedian: qj(0.5), jLo: qj(0.025), jHi: qj(0.975),
      pssMedian: quantile(this.pss, mM, 0.5), pssLo: quantile(this.pss, mM, 0.025), pssHi: quantile(this.pss, mM, 0.975) };
  }
}

/** candidate SOAs: -tojMaxFrames .. -1, 1 .. tojMaxFrames */
export function tojCandidates(cfg) {
  const out = [];
  for (let s = -cfg.tojMaxFrames; s <= cfg.tojMaxFrames; s++) if (s !== 0) out.push(s);
  return out;
}

/** placement posterior: lapse fixed at tojPsiLapse */
export function makeTojPsi(cfg) {
  return new TojPosterior({ jnds: logGrid(cfg.tojJndMin, cfg.tojJndMax, cfg.tojJndN),
    pss: linGrid(-cfg.tojPssMax, cfg.tojPssMax, cfg.tojPssStep), lapses: [cfg.tojPsiLapse], xs: tojCandidates(cfg) });
}

/** the reported estimate from all valid trials (s signed SOA in frames, left 0/1 = answered "left first") */
export function tojEstimate(s, left, cfg) {
  if (!s.length) throw new Error('no valid trials');
  const p = new TojPosterior({ jnds: logGrid(cfg.tojJndMin, cfg.tojJndMax, cfg.tojFitJndN),
    pss: linGrid(-cfg.tojPssMax, cfg.tojPssMax, cfg.tojFitPssStep), lapses: linGrid(0, cfg.tojLapseMax, cfg.tojLapseStep) });
  for (let i = 0; i < s.length; i++) p.update(s[i], left[i]);
  const r = p.summary();
  const warnings = [];
  if (r.jHi >= cfg.tojMaxFrames) warnings.push('upper credible limit at or above the longest SOA shown');
  if (r.jLo <= cfg.tojJndMin * 1.05) warnings.push('lower credible limit at the bottom of the grid');
  if (Math.abs(r.pssMedian) > 0.8 * cfg.tojPssMax) warnings.push('PSS near the edge of its grid (strong side bias)');
  const nCorrect = s.reduce((n, v, i) => n + ((v > 0) === !!left[i] ? 1 : 0), 0);
  return { units: 'tojframes', n: s.length, nCorrect, jnd: r.jMedian, jndLo: r.jLo, jndHi: r.jHi,
    logJndMean: r.logJMean, logJndSd: r.logJSd, pss: r.pssMedian, pssLo: r.pssLo, pssHi: r.pssHi, pssMean: r.pssMean,
    lapse: r.lapseMean, validCurve: s.length >= cfg.tojMinFit, warnings };
}

// ---------- primary measure: threshold on the absolute delay ----------
// 0.1.51 (D58, Barna 2026-12-17: "the real aim should be to test whether short absolute duration is noticeable or not,
// rather than left-to-right and right-to-left are balanced"): each trial is scored correct / incorrect order against
// x = |SOA|. 0.1.51 fitted the IT model (free log-logistic slope, js/it.js); its free slope was the main systematic
// error (bias -9..-17%, coverage 80-93%; project file wwit/analysis/toj_error_sources_2026-12-17.md).
// 0.1.52 (D59, Barna chose on a card "Switch and cut to 40 trials"): ONE-parameter TOJ-shaped curve on x = |SOA|,
//   P(correct | x; T, lapse) = lapse/2 + (1 - lapse) / (1 + 3^(-x/T))
// i.e. the 0.1.49 TOJ observer (pLeft) with PSS 0, scored correct/incorrect; T = |SOA| at 75% correct without lapses
// (= the JND of a PSS-0 observer). The slope is fixed by the shape (ln 3 / T), so only T and the lapse are fitted.
// Prior: log-uniform in T, uniform over the lapse grid. Placement: Psi-marginal on T, lapse fixed at tojPsiLapse, over
// |SOA| 1 .. tojMaxFrames. Result: posterior median of T and its 2.5 / 97.5% quantiles (np.interp of ln T).
// Independent reference: tools/toj_ref.py (abs_* functions), fixtures tests/fixtures/toj_cases.json (absCases).
export function pAbs(x, T, lapse) {
  const z = LN3 * x / T;   // x >= 0, so z >= 0
  return lapse / 2 + (1 - lapse) / (1 + Math.exp(-z));
}

/** grid posterior over (T, lapse); index it * nl + il */
export class TojAbsPosterior {
  constructor({ thrs, lapses, xs = [] }) {
    Object.assign(this, { thrs, lapses, xs: Float64Array.from(xs) });
    this.nt = thrs.length; this.nl = lapses.length; this.n = this.nt * this.nl;
    this.post = new Float64Array(this.n).fill(1 / this.n);
    this.lik = new Float64Array(this.xs.length * this.n);   // P(correct) for every candidate |SOA|
    for (let ix = 0; ix < this.xs.length; ix++) this._pc(this.xs[ix], this.lik, ix * this.n);
    this.nObs = 0;
  }
  _pc(x, out, off) {
    let k = off;
    for (let it = 0; it < this.nt; it++) for (let il = 0; il < this.nl; il++) out[k++] = pAbs(x, this.thrs[it], this.lapses[il]);
  }
  /** x = |SOA| shown (frames), correct 0/1 */
  update(x, correct) {
    const p = new Float64Array(this.n); this._pc(x, p, 0);
    let t = 0;
    for (let k = 0; k < this.n; k++) { this.post[k] *= correct ? p[k] : 1 - p[k]; t += this.post[k]; }
    for (let k = 0; k < this.n; k++) this.post[k] /= t;
    this.nObs++;
  }
  _marg(w, s, out) {
    for (let it = 0; it < this.nt; it++) { let v = 0; for (let il = 0; il < this.nl; il++) v += w[it * this.nl + il]; out[it] = v / s; }
    return out;
  }
  expectedEntropies() {
    const out = new Float64Array(this.xs.length), w1 = new Float64Array(this.n), w0 = new Float64Array(this.n);
    const buf = new Float64Array(this.nt);
    for (let ix = 0; ix < this.xs.length; ix++) {
      let p1 = 0;
      for (let k = 0; k < this.n; k++) { const l = this.lik[ix * this.n + k]; w1[k] = this.post[k] * l; w0[k] = this.post[k] * (1 - l); p1 += w1[k]; }
      const p0 = 1 - p1;
      out[ix] = (p1 > 0 ? p1 * entropy(this._marg(w1, p1, buf), this.nt) : 0)
        + (p0 > 0 ? p0 * entropy(this._marg(w0, p0, buf), this.nt) : 0);
    }
    return out;
  }
  /** candidate |SOA| with the smallest expected entropy of the T marginal (first one on ties) */
  next() {
    const e = this.expectedEntropies();
    let best = 0;
    for (let ix = 1; ix < e.length; ix++) if (e[ix] < e[best] - 1e-12) best = ix;
    return { x: this.xs[best], index: best, expectedEntropy: e[best] };
  }
  summary() {
    let mlt = 0, mlt2 = 0, ml = 0, k = 0;
    for (let it = 0; it < this.nt; it++) {
      const lt = Math.log(this.thrs[it]);
      for (let il = 0; il < this.nl; il++) { const w = this.post[k++]; mlt += w * lt; mlt2 += w * lt * lt; ml += w * this.lapses[il]; }
    }
    const m = this._marg(this.post, 1, new Float64Array(this.nt)), lt = Float64Array.from(this.thrs, Math.log);
    const q = v => Math.exp(quantile(lt, m, v));
    return { logTMean: mlt, logTSd: Math.sqrt(Math.max(mlt2 - mlt * mlt, 0)), lapseMean: ml,
      tMedian: q(0.5), tLo: q(0.025), tHi: q(0.975) };
  }
}

const absCandidates = cfg => Array.from({ length: cfg.tojMaxFrames }, (_, i) => i + 1);
/** placement posterior: lapse fixed at tojPsiLapse, candidates |SOA| 1 .. tojMaxFrames */
export function makeTojAbsPsi(cfg) {
  return new TojAbsPosterior({ thrs: logGrid(cfg.tojThrMin, cfg.tojThrMax, cfg.tojThrN), lapses: [cfg.tojPsiLapse],
    xs: absCandidates(cfg) });
}
/** threshold T from |SOA| (frames) and correct 0/1 */
export function tojAbsEstimate(x, y, cfg) {
  if (!x.length) throw new Error('no valid trials');
  const p = new TojAbsPosterior({ thrs: logGrid(cfg.tojThrMin, cfg.tojThrMax, cfg.tojFitThrN),
    lapses: linGrid(0, cfg.tojLapseMax, cfg.tojLapseStep) });
  for (let i = 0; i < x.length; i++) p.update(x[i], y[i]);
  const s = p.summary(), warnings = [];
  if (s.tHi >= cfg.tojMaxFrames) warnings.push('upper credible limit at or above the longest delay shown');
  if (s.tLo <= cfg.tojThrMin * 1.05) warnings.push('lower credible limit at the bottom of the grid (below 1 frame)');
  return { n: x.length, nCorrect: y.reduce((a, b) => a + b, 0), thr: s.tMedian, thrLo: s.tLo, thrHi: s.tHi,
    logThrMean: s.logTMean, logThrSd: s.logTSd, lapse: s.lapseMean, validCurve: x.length >= cfg.tojMinFit, warnings };
}
/** primary result (frames) from |SOA| and correct 0/1, plus the secondary JND/PSS fit from signed data.
 *  measure 'abs75toj' (0.1.52; no slope); 0.1.51 records carry measure 'abs75' and a slope (IT model). */
export function tojResult(abs, correct, signed, left, cfg) {
  const e = tojAbsEstimate(abs, correct, cfg);
  let sec = {};
  try { const s = tojEstimate(signed, left, cfg); sec = { jnd: s.jnd, jndLo: s.jndLo, jndHi: s.jndHi, logJndSd: s.logJndSd,
    pss: s.pss, pssLo: s.pssLo, pssHi: s.pssHi, pssMean: s.pssMean, jndLapse: s.lapse }; } catch { /* no data */ }
  return { units: 'tojframes', measure: 'abs75toj', ...e, ...sec };
}

/** Session: tojWarmup easy trials (|SOA| tojWarmFrames), then tojTrials trials: every tojEasyEvery-th an easy one, the
 *  rest placed by Psi-marginal (0.1.52: on the threshold T over |SOA|; 0.1.51: IT Psi; 0.1.49-0.1.50: on the JND, makeTojPsi). First side balanced in pairs. Trial: soa (signed, planned), dir = sign (+1 = LEFT disc
 *  first = left half = button 'cw' in app.js, so the base Session's match = correct order), tojFrames = |soa|.
 *  Invalid trials (incomplete, timeout, interruption, wrong refresh rate) are shown again at the end (base Session). */
export class TojSession extends Session {
  constructor(cfg, rng = Math.random, hz = 60, psiFactory = makeTojAbsPsi) {
    super([], cfg, rng);
    this.hz = hz; this.psi = psiFactory(cfg); this.used = 0; this.placed = 0; this.bag = [];
    this.total = cfg.tojWarmup + cfg.tojTrials;
    for (let i = 0; i < cfg.tojWarmup; i++) this.add(cfg.tojWarmFrames, this.side(), 'warmup');
  }
  get ceiling() { return Infinity; }
  setHz(hz) { if (!(hz > 0)) throw new Error('refresh rate must be positive'); this.hz = hz; }
  side() {
    if (!this.bag.length) this.bag = shuffle([1, -1], this.rng);
    return this.bag.pop();
  }
  add(frames, dir, phase) {
    const s = this.psi.nObs ? this.psi.summary() : null;
    const abs = s && s.logTMean !== undefined;   // 0.1.52 threshold posterior (T) or 0.1.49 JND/PSS posterior
    const onMs = this.cfg.tojMode === 1 ? this.cfg.tojOnMs + this.cfg.tojOnJitterMs * this.rng() : undefined;
    this.queue.push({ soa: dir * frames, tojFrames: frames, dir, tojOnMs: onMs, index: this.nextIndex++, attempt: 1, added: true, phase,
      startPhase: 0, psiMean: s ? Math.exp(abs ? s.logTMean : s.logJMean) : undefined, psiSd: s ? (abs ? s.logTSd : s.logJSd) : undefined,
      psiPss: s && !abs ? s.pssMean : undefined });
    this.placed++;
  }
  static signedShown(a) { return a.dir * (a.shownFrames ?? a.tojFrames); }
  sync() {
    for (; this.used < this.attempts.length; this.used++) {
      const a = this.attempts[this.used];
      if (!a.valid) continue;
      if (this.psi instanceof TojPosterior) this.psi.update(TojSession.signedShown(a), a.response === 'cw' ? 1 : 0);
      else this.psi.update(Math.abs(TojSession.signedShown(a)), a.match);
    }
  }
  extend() {
    this.sync();
    if (this.placed >= this.total) return false;
    const k = this.placed - this.cfg.tojWarmup + 1;
    const dir = this.side();
    if (this.cfg.tojEasyEvery > 0 && k % this.cfg.tojEasyEvery === 0) this.add(this.cfg.tojWarmFrames, dir, 'easy');
    else this.add(Math.abs(this.psi instanceof TojPosterior ? this.psi.next(dir).x : this.psi.next().x), dir, 'psi');
    return true;
  }
  /** primary data (0.1.51 on): x = |SOA| shown, y = correct order; signed / left = the secondary JND/PSS data */
  fitData() {
    const v = this.attempts.filter(a => a.valid);
    return { x: v.map(a => Math.abs(TojSession.signedShown(a))), y: v.map(a => a.match),
      signed: v.map(TojSession.signedShown), left: v.map(a => (a.response === 'cw' ? 1 : 0)) };
  }
}

// ---------- stimulus ----------
export function tojFigureFrom(cfg = {}) {
  return Object.freeze({ discMm: cfg.tojDiscMm ?? 10, offsetMm: cfg.tojOffsetMm ?? 20, ringMm: 0.6, fix: 1, fixMm: 6,
    ignoreMm: 10 });
}
export const TOJ_FIGURE = tojFigureFrom();

/** two placeholder rings, bull's-eye fixation, black discs; black on white, sizes in mm from the device scale */
export class TojFigure extends ItFigure {
  _scene(left, right) {
    const g = this.o.fig ?? TOJ_FIGURE, ctx = this._g(), R = g.discMm / 2;
    for (const [side, on] of [[-1, left], [1, right]]) {
      const x = side * g.offsetMm;
      ctx.beginPath(); ctx.arc(x, 0, R + g.ringMm, 0, 2 * Math.PI);
      ctx.lineWidth = g.ringMm; ctx.strokeStyle = '#777'; ctx.stroke();   // placeholder ring, just outside the disc
      if (on) { ctx.fillStyle = '#000'; ctx.beginPath(); ctx.arc(x, 0, R, 0, 2 * Math.PI); ctx.fill(); }
    }
    this._fix(ctx, g);
  }
  /** fixation screen: rings + bull's-eye (always on, so nothing but the discs changes during a trial) */
  clear() { this._scene(false, false); }
  /** both discs on (offset mode: before the first disc goes) */
  both() { this._scene(true, true); }
  /** the SOA interval. dir +1 = the LEFT disc is first: onset mode (o.mode 0) shows only the left disc, offset mode
   *  (o.mode 1) only the right one (the left has already gone) */
  target(dir) { const s = this.o.mode === 1 ? -dir : dir; this._scene(s === 1, s === -1); }
  /** from the second event on: onset mode both discs, offset mode none */
  mask() { this.o.mode === 1 ? this.clear() : this.both(); }
}

/** response icon for one half: a light grey disc with a dark "1" (= this side came first). Kept light so it never
 *  looks like a stimulus disc (black) during the trial. SVG with its own fills (not the CSS arrow fill). */
export function tojIconSvg(cx, cy, r) {
  return `<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${r.toFixed(1)}" fill="#e4e4e4" stroke="#999" stroke-width="2"/>`
    + `<text x="${cx.toFixed(1)}" y="${(cy + r * 0.38).toFixed(1)}" text-anchor="middle" font-size="${(r * 1.1).toFixed(1)}" `
    + `font-weight="700" fill="#222" stroke="none" font-family="system-ui, sans-serif">1</text>`;
}
