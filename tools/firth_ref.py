"""Independent reference for js/firth.js.

Source: Firth (1993) Biometrika 80:27-38, eq. for the Jeffreys-penalized likelihood
    l*(b) = l(b) + 0.5 * log det I(b),  I(b) = X' W X,  W = diag(p(1-p)).
This script maximizes l*(b) directly with a general-purpose optimizer (Nelder-Mead, then
BFGS on finite differences, then a finite-difference Newton polish). It does not use the
modified-score / hat-matrix formulation that js/firth.js uses.

Usage: python3 -I tools/firth_ref.py  -> writes tests/fixtures/firth_cases.json
"""
import json, os
import numpy as np
from scipy.optimize import minimize

def pen_ll(b, x, y):
    eta = b[0] + b[1] * x
    ll = np.sum(y * -np.logaddexp(0, -eta) + (1 - y) * -np.logaddexp(0, eta))
    p = 1 / (1 + np.exp(-eta)); w = p * (1 - p)
    X = np.column_stack([np.ones_like(x), x])
    sign, logdet = np.linalg.slogdet(X.T @ (w[:, None] * X))
    return ll + 0.5 * logdet, ll, X.T @ (w[:, None] * X)

def fd_grad(f, b, h):
    g = np.zeros(2)
    for k in range(2):
        e = np.zeros(2); e[k] = h
        g[k] = (f(b + e) - f(b - e)) / (2 * h)
    return g

def fit(x, y):
    x = np.asarray(x, float); y = np.asarray(y, float)
    # optimize on a standardized covariate for conditioning; map back exactly
    m, s = x.mean(), x.std()
    z = (x - m) / s
    f = lambda b: -pen_ll(b, z, y)[0]
    r = minimize(f, [0.0, 0.0], method='Nelder-Mead', options=dict(xatol=1e-12, fatol=1e-14, maxiter=20000))
    r = minimize(f, r.x, method='BFGS', options=dict(gtol=1e-11))
    b = r.x
    for _ in range(20):  # finite-difference Newton polish
        h = 1e-4
        g = fd_grad(f, b, h)
        H = np.zeros((2, 2))
        for k in range(2):
            e = np.zeros(2); e[k] = h
            H[:, k] = (fd_grad(f, b + e, h) - fd_grad(f, b - e, h)) / (2 * h)
        step = np.linalg.solve(H, g)
        b = b - step
        if np.max(np.abs(step)) < 1e-12: break
    a0, a1 = b
    B1 = a1 / s; B0 = a0 - a1 * m / s
    pll, ll, I = pen_ll(np.array([B0, B1]), x, y)
    V = np.linalg.inv(I)
    v50 = -B0 / B1
    g = np.array([-1 / B1, B0 / B1**2])
    v50se = float(np.sqrt(g @ V @ g))
    lo, hi = profile_ci(x, y, v50, pll) if B1 < 0 else (None, None)
    return dict(b0=B0, b1=B1, se0=float(np.sqrt(V[0, 0])), se1=float(np.sqrt(V[1, 1])),
                v50=v50, v50se=v50se, logLik=ll, penLogLik=pll, v50lo_profile=lo, v50hi_profile=hi)

def profile_ci(x, y, v50, pll, level_chi2=3.841458820694124):
    """Profile penalized-likelihood CI for v50 (Heinze & Schemper 2002): eta = s*(v - x), s > 0 profiled out by a
    log-grid plus bounded Brent search; bounds by Brent root finding. None if the bound is not reached within
    +-50 SD of x. Independent of js/firth.js (different optimizer and root finder)."""
    from scipy.optimize import minimize_scalar, brentq
    m, s = x.mean(), x.std(); z = (x - m) / s; w50 = (v50 - m) / s
    def prof(w):
        f = lambda ls: -pen_ll(np.array([np.exp(ls) * w, -np.exp(ls)]), z, y)[0]
        grid = np.linspace(-12, 8, 401); vals = [f(g) for g in grid]; k = int(np.argmin(vals))
        r = minimize_scalar(f, bounds=(grid[max(k - 1, 0)], grid[min(k + 1, 400)]), method='bounded',
                            options=dict(xatol=1e-10))
        return -min(r.fun, vals[k])
    top = prof(w50)          # = the maximum of the penalized log-likelihood (v50 is the estimate)
    g = lambda w: 2 * (top - prof(w)) - level_chi2
    out = []
    for d in (-1, 1):
        inner, step, outer = w50, 0.02, None
        while abs(inner - w50) < 50:
            if g(inner + d * step) > 0: outer = inner + d * step; break
            inner += d * step; step *= 1.15
        out.append(None if outer is None else float(m + s * brentq(g, min(inner, outer), max(inner, outer), xtol=1e-12)))
    return out

def psychometric(rng, speeds, reps, v50, slope):
    x, y = [], []
    for v in speeds:
        for _ in range(reps):
            p = 1 / (1 + np.exp(-(slope * (v50 - v))))
            x.append(float(v)); y.append(int(rng.random() < p))
    return x, y

cases = []
rng = np.random.default_rng(20261214)
speeds = list(np.linspace(60, 720, 10))
for name, v50, slope in [('typical_mid', 400, 0.02), ('steep', 300, 0.08), ('shallow', 500, 0.006),
                         ('low_threshold', 150, 0.03)]:
    x, y = psychometric(rng, speeds, 5, v50, slope)
    cases.append(dict(name=name, x=x, y=y))
# complete separation: match below 400, mismatch above
x = [float(v) for v in speeds for _ in range(5)]
cases.append(dict(name='complete_separation', x=x, y=[1 if v < 400 else 0 for v in x]))
# quasi-complete separation
y = [1 if v < 400 else 0 for v in x]; y[25] = 1
cases.append(dict(name='quasi_separation', x=x, y=y))
# small n
cases.append(dict(name='small_n', x=[100, 200, 300, 400, 500, 600], y=[1, 1, 0, 1, 0, 0]))
# all ones (MLE does not exist; Firth does)
cases.append(dict(name='all_match', x=x, y=[1] * len(x)))
# positive slope (invalid curve)
xx, yy = psychometric(rng, speeds, 5, 400, -0.02)
cases.append(dict(name='positive_slope', x=xx, y=yy))

# Barna's S22 runs at 120 Hz (speeds in rpm), uploads/ 2026-12-14
import csv as _csv, glob as _glob
for f in sorted(_glob.glob(os.path.join(os.path.dirname(__file__), '..', 'uploads', 'wwit_B_2026-12-14T05-*_trials.csv'))):
    rows = [r for r in _csv.DictReader(open(f)) if r['valid'] == '1']
    cases.append(dict(name='s22_' + f.split('T05-')[1][:5], x=[float(r['speed_rpm']) for r in rows],
                      y=[int(r['match']) for r in rows]))
for c in cases:
    c['expected'] = fit(c['x'], c['y'])
    c['source'] = 'tools/firth_ref.py (direct maximization of Firth 1993 penalized likelihood)'
out = os.path.join(os.path.dirname(__file__), '..', 'tests', 'fixtures', 'firth_cases.json')
with open(out, 'w') as fh:
    json.dump(cases, fh, indent=1)
for c in cases:
    e = c['expected']; print(f"{c['name']:22s} b0={e['b0']:.8f} b1={e['b1']:.10f} v50={e['v50']:.4f}")
