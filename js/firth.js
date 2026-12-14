// Firth-penalized logistic regression with one covariate: logit P(y=1) = b0 + b1*x.
// Method: Firth (1993), Heinze & Schemper (2002). Newton-Raphson on the modified score
// U*(b) = X'(y + h(0.5 - p) - p), step-halving on the penalized log-likelihood
// l*(b) = l(b) + 0.5 log det I(b). The covariate is centred and scaled internally; Firth
// estimates are equivariant under affine transformations of x, so results are mapped back.

function sigmoid(eta) {
  if (eta >= 0) { const e = Math.exp(-eta); return 1 / (1 + e); }
  const e = Math.exp(eta); return e / (1 + e);
}

// log(p) and log(1-p) without overflow
function logPair(eta) {
  // log p = -log(1+exp(-eta)); log(1-p) = -log(1+exp(eta))
  const lp = eta >= 0 ? -Math.log1p(Math.exp(-eta)) : eta - Math.log1p(Math.exp(eta));
  const lq = eta >= 0 ? -eta - Math.log1p(Math.exp(-eta)) : -Math.log1p(Math.exp(eta));
  return [lp, lq];
}

function evaluate(b0, b1, z, y) {
  let i00 = 0, i01 = 0, i11 = 0, ll = 0;
  const n = z.length, p = new Float64Array(n), w = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    const eta = b0 + b1 * z[i];
    p[i] = sigmoid(eta);
    w[i] = p[i] * (1 - p[i]);
    i00 += w[i]; i01 += w[i] * z[i]; i11 += w[i] * z[i] * z[i];
    const [lp, lq] = logPair(eta);
    ll += y[i] ? lp : lq;
  }
  const det = i00 * i11 - i01 * i01;
  const pll = ll + 0.5 * Math.log(det);
  return { p, w, i00, i01, i11, det, ll, pll };
}

/**
 * @param {number[]} x covariate (e.g. speed in deg/s)
 * @param {number[]} y outcome 0/1
 * @param {object} [opt] {tol=1e-10, maxIter=200, maxHalf=30, maxStep=5, ci=true (false: skip the profile CI)}
 * @returns {{b0,b1,se0,se1,cov01,v50,v50se,v50lo,v50hi (profile likelihood),v50loWald,v50hiWald,converged,iterations,logLik,penLogLik,n,validCurve,warnings:string[]}}
 */
export function firthLogit(x, y, opt = {}) {
  const tol = opt.tol ?? 1e-10, maxIter = opt.maxIter ?? 200, maxHalf = opt.maxHalf ?? 30;
  const maxStep = opt.maxStep ?? 5;
  const n = x.length;
  const warnings = [];
  if (n !== y.length) throw new Error('x and y differ in length');
  if (n < 3) throw new Error('need at least 3 observations');
  let mx = 0; for (const v of x) mx += v; mx /= n;
  let sx = 0; for (const v of x) sx += (v - mx) ** 2; sx = Math.sqrt(sx / n);
  if (!(sx > 0)) throw new Error('x has no variation');
  const z = x.map(v => (v - mx) / sx);
  const yy = y.map(v => (v ? 1 : 0));

  let b0 = 0, b1 = 0, cur = evaluate(b0, b1, z, yy), converged = false, it = 0;
  for (it = 1; it <= maxIter; it++) {
    const { p, w, i00, i01, i11, det } = cur;
    const inv00 = i11 / det, inv01 = -i01 / det, inv11 = i00 / det;
    let u0 = 0, u1 = 0;
    for (let i = 0; i < n; i++) {
      const h = w[i] * (inv00 + 2 * z[i] * inv01 + z[i] * z[i] * inv11);
      const r = yy[i] + h * (0.5 - p[i]) - p[i];
      u0 += r; u1 += r * z[i];
    }
    let d0 = inv00 * u0 + inv01 * u1, d1 = inv01 * u0 + inv11 * u1;
    const big = Math.max(Math.abs(d0), Math.abs(d1));
    if (big > maxStep) { d0 *= maxStep / big; d1 *= maxStep / big; }
    let nb0 = b0 + d0, nb1 = b1 + d1, next = evaluate(nb0, nb1, z, yy), half = 0;
    while (!(next.pll >= cur.pll - 1e-12) && half < maxHalf) {
      d0 /= 2; d1 /= 2; nb0 = b0 + d0; nb1 = b1 + d1; next = evaluate(nb0, nb1, z, yy); half++;
    }
    b0 = nb0; b1 = nb1; cur = next;
    if (Math.max(Math.abs(d0), Math.abs(d1)) < tol) { converged = true; break; }
  }
  if (!converged) warnings.push('Firth fit did not converge');

  // covariance on standardized scale
  const { i00, i01, i11, det } = cur;
  const c00 = i11 / det, c01 = -i01 / det, c11 = i00 / det;
  // back-transform: eta = a0 + a1*z = (a0 - a1*mx/sx) + (a1/sx)*x
  const B1 = b1 / sx, B0 = b0 - b1 * mx / sx;
  const v11 = c11 / (sx * sx);
  const v01 = c01 / sx - c11 * mx / (sx * sx);
  const v00 = c00 - 2 * c01 * mx / sx + c11 * (mx * mx) / (sx * sx);

  let validCurve = true;
  if (!(B1 < 0) || Math.abs(B1) < 1e-6) {
    validCurve = false;
    warnings.push('Slope is not negative: match rate does not fall with speed, so the 50% point is undefined');
  }
  let v50 = NaN, v50se = NaN, v50lo = NaN, v50hi = NaN;
  if (Math.abs(B1) > 0) {
    v50 = -B0 / B1;
    // delta method: g = (-1/B1, B0/B1^2)
    const g0 = -1 / B1, g1 = B0 / (B1 * B1);
    const var50 = g0 * g0 * v00 + 2 * g0 * g1 * v01 + g1 * g1 * v11;
    v50se = Math.sqrt(var50);
    v50lo = v50 - 1.959963984540054 * v50se;
    v50hi = v50 + 1.959963984540054 * v50se;
  }
  // Profile penalized-likelihood CI for v50 (Heinze & Schemper 2002; Barna 2026-12-14, 0.1.16). The Wald CI above
  // is too narrow when the data are (nearly) separated; it is kept as v50loWald/v50hiWald.
  const v50loWald = v50lo, v50hiWald = v50hi;
  let lrAt = NaN;
  if (validCurve && Number.isFinite(v50) && opt.ci !== false) {
    const w50 = (v50 - mx) / sx;
    const crit = opt.crit ?? 3.841458820694124;           // chi2(1) 0.95 unless calibrated (opt.crit)
    const top = cur.pll;
    const prof = w => {                                    // max over slope s>0 of pll(b0 = s*w, b1 = -s)
      const f = ls => { const t = Math.exp(ls); return evaluate(t * w, -t, z, yy).pll; };
      let best = -Infinity, bi = 0; const lo = -12, hi = 8, N = 160;
      for (let k = 0; k <= N; k++) { const v = f(lo + (hi - lo) * k / N); if (v > best) { best = v; bi = k; } }
      let a = lo + (hi - lo) * Math.max(0, bi - 1) / N, b = lo + (hi - lo) * Math.min(N, bi + 1) / N;
      const g = (Math.sqrt(5) - 1) / 2;
      let c = b - g * (b - a), d = a + g * (b - a), fc = f(c), fd = f(d);
      for (let k = 0; k < 80; k++) {
        if (fc > fd) { b = d; d = c; fd = fc; c = b - g * (b - a); fc = f(c); }
        else { a = c; c = d; fc = fd; d = a + g * (b - a); fd = f(d); }
      }
      return Math.max(best, fc, fd);
    };
    const dev = w => 2 * (top - prof(w)) - crit;
    const bound = dir => {                                 // walk outward, then bisect
      let inner = w50, step = 0.02, outer = NaN;
      for (let k = 0; k < 400; k++) {
        const w = inner + dir * step;
        if (dev(w) > 0) { outer = w; break; }
        inner = w; step *= 1.15;
        if (Math.abs(inner - w50) > 50) break;
      }
      if (!Number.isFinite(outer)) return NaN;
      for (let k = 0; k < 60; k++) { const m = (inner + outer) / 2; if (dev(m) > 0) outer = m; else inner = m; }
      return mx + sx * (inner + outer) / 2;
    };
    if (Number.isFinite(opt.lrAt)) lrAt = 2 * (top - prof((opt.lrAt - mx) / sx));   // LR statistic at a given v50
    if (opt.bounds === false) { v50lo = NaN; v50hi = NaN; }
    else { v50lo = bound(-1); v50hi = bound(1); }
    if (opt.bounds !== false && !Number.isFinite(v50lo) || !Number.isFinite(v50hi)) warnings.push('95% CI is open on one side (profile likelihood)');
  } else { v50lo = NaN; v50hi = NaN; }
  const xmin = Math.min(...x), xmax = Math.max(...x);
  if (validCurve && (v50 < xmin || v50 > xmax)) warnings.push('50% point lies outside the tested speed range (extrapolated)');

  return {
    b0: B0, b1: B1, se0: Math.sqrt(v00), se1: Math.sqrt(v11), cov01: v01,
    v50, v50se, v50lo, v50hi, v50loWald, v50hiWald, lrAt, converged, iterations: it,
    logLik: cur.ll, penLogLik: cur.pll + Math.log(sx), n, validCurve, warnings,
  };
}
