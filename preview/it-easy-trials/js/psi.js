// Bayesian adaptive placement (0.1.27, Barna 2026-12-14: "Do the bayesian placement").
// Psi method (Kontsevich & Tyler 1999, Vision Res 39:2729) on a grid posterior; Psi-marginal variant (Prins 2013,
// J Vis 13(7):3) optional. Observer model in DEGREES PER FRAME (x), decreasing because faster wheels reverse:
//   P(match | x; a, b) = lapse/2 + (1 - lapse) / (1 + exp(b * (x - a)))
// a = v50 (deg/frame), b = slope (> 0, per deg/frame), lapse fixed. Prior: a uniform on its grid, b log-uniform.
// Each next wheel goes to the candidate step x that minimises the expected posterior entropy after its answer:
// over (a, b) jointly ('joint', Psi) or over a alone ('alpha', Psi-marginal). Reported result stays the Firth fit;
// this only chooses where to put the wheels. Independent reference: tools/psi_ref.py (numpy), fixtures in
// tests/fixtures/psi_cases.json.

export function grid(lo, hi, n) {
  return Float64Array.from({ length: n }, (_, k) => (n === 1 ? lo : lo + (hi - lo) * k / (n - 1)));
}
export function logGrid(lo, hi, n) {
  return Float64Array.from({ length: n }, (_, k) => lo * Math.pow(hi / lo, n === 1 ? 0 : k / (n - 1)));
}

export function pMatch(x, a, b, lapse) {
  const z = b * (x - a);
  const s = z >= 0 ? Math.exp(-z) / (1 + Math.exp(-z)) : 1 / (1 + Math.exp(z));   // 1/(1+exp(z)) without overflow
  return lapse / 2 + (1 - lapse) * s;
}

const entropy = (p, n) => { let h = 0; for (let i = 0; i < n; i++) if (p[i] > 0) h -= p[i] * Math.log(p[i]); return h; };

export class PsiPosterior {
  /** opt: alphas, betas (Float64Array grids), lapse, xs (candidate steps, deg/frame), target 'joint' | 'alpha' */
  constructor({ alphas, betas, lapse, xs, target = 'joint' }) {
    Object.assign(this, { alphas, betas, lapse, xs, target });
    this.na = alphas.length; this.nb = betas.length; this.n = this.na * this.nb;
    this.post = new Float64Array(this.n).fill(1 / this.n);     // index ia * nb + ib
    // likelihood of a match for every candidate step: lik[ix * n + k]
    this.lik = new Float64Array(xs.length * this.n);
    for (let ix = 0; ix < xs.length; ix++)
      for (let ia = 0; ia < this.na; ia++)
        for (let ib = 0; ib < this.nb; ib++)
          this.lik[ix * this.n + ia * this.nb + ib] = pMatch(xs[ix], alphas[ia], betas[ib], lapse);
    this.nObs = 0;
  }
  /** Bayes update with one valid answer at step x (any x, not only a candidate) */
  update(x, match) {
    let s = 0;
    for (let ia = 0; ia < this.na; ia++)
      for (let ib = 0; ib < this.nb; ib++) {
        const k = ia * this.nb + ib, p = pMatch(x, this.alphas[ia], this.betas[ib], this.lapse);
        this.post[k] *= match ? p : 1 - p; s += this.post[k];
      }
    for (let k = 0; k < this.n; k++) this.post[k] /= s;
    this.nObs++;
  }
  /** entropy of the posterior (joint) or of its alpha marginal, for an unnormalised weight vector w with sum s */
  _entropy(w, s, buf) {
    if (this.target === 'alpha') {
      for (let ia = 0; ia < this.na; ia++) { let m = 0; for (let ib = 0; ib < this.nb; ib++) m += w[ia * this.nb + ib]; buf[ia] = m / s; }
      return entropy(buf, this.na);
    }
    for (let k = 0; k < this.n; k++) buf[k] = w[k] / s;
    return entropy(buf, this.n);
  }
  /** expected posterior entropy for each candidate step (Float64Array, same order as xs) */
  expectedEntropies() {
    const out = new Float64Array(this.xs.length);
    const w1 = new Float64Array(this.n), w0 = new Float64Array(this.n), buf = new Float64Array(this.n);
    for (let ix = 0; ix < this.xs.length; ix++) {
      let p1 = 0;
      for (let k = 0; k < this.n; k++) {
        const l = this.lik[ix * this.n + k];
        w1[k] = this.post[k] * l; w0[k] = this.post[k] * (1 - l); p1 += w1[k];
      }
      const p0 = 1 - p1;
      out[ix] = (p1 > 0 ? p1 * this._entropy(w1, p1, buf) : 0) + (p0 > 0 ? p0 * this._entropy(w0, p0, buf) : 0);
    }
    return out;
  }
  /** candidate step with the smallest expected entropy (first one on ties) */
  next() {
    const e = this.expectedEntropies();
    let best = 0;
    for (let ix = 1; ix < e.length; ix++) if (e[ix] < e[best] - 1e-12) best = ix;
    return { x: this.xs[best], index: best, expectedEntropy: e[best] };
  }
  /** posterior mean and SD of alpha (v50) and of log beta */
  summary() {
    let ma = 0, ma2 = 0, mb = 0, mb2 = 0;
    for (let ia = 0; ia < this.na; ia++)
      for (let ib = 0; ib < this.nb; ib++) {
        const w = this.post[ia * this.nb + ib], a = this.alphas[ia], lb = Math.log(this.betas[ib]);
        ma += w * a; ma2 += w * a * a; mb += w * lb; mb2 += w * lb * lb;
      }
    return { alphaMean: ma, alphaSd: Math.sqrt(Math.max(ma2 - ma * ma, 0)), logBetaMean: mb,
      logBetaSd: Math.sqrt(Math.max(mb2 - mb * mb, 0)) };
  }
}

/** Grids from the protocol settings (cfg values in deg/frame); candidates stop below the ceiling. */
export function makePsi(cfg, ceiling) {
  const step = cfg.psiStep;
  const nx = Math.floor((ceiling - 1e-9 - cfg.psiMinX) / step) + 1;
  const xs = Float64Array.from({ length: nx }, (_, k) => +(cfg.psiMinX + k * step).toFixed(6)).filter(x => x < ceiling);
  const na = Math.round((cfg.psiAlphaMax - cfg.psiAlphaMin) / cfg.psiAlphaStep) + 1;
  return new PsiPosterior({
    alphas: grid(cfg.psiAlphaMin, cfg.psiAlphaMax, na),
    betas: logGrid(cfg.psiBetaMin, cfg.psiBetaMax, cfg.psiBetaN),
    lapse: cfg.psiLapse, xs, target: cfg.psiTarget === 1 ? 'alpha' : 'joint' });
}
