"""Independent reference for js/it.js (masked inspection time, 0.1.35): grid posterior, Psi-marginal placement and
the reported estimate, in numpy. Written from the method, not from the JS:
  two-alternative forced choice, guess 1/2:  P(correct | x; a, b, lapse) = 1/2 + (1/2 - lapse) * expit(b (ln x - ln a))
  prior log-uniform in a and b (uniform over their log-spaced grids), uniform over the lapse grid;
  Psi-marginal placement (Prins 2013, J Vis 13(7):3): candidate minimising the expected entropy of the a marginal;
  estimate: median and 2.5 / 97.5% quantiles of the a marginal, quantiles by linear interpolation of ln a over the
  cumulative marginal (np.interp).
Usage: python3 tools/it_ref.py  -> writes tests/fixtures/it_cases.json (replayed by tests/it.test.mjs)
"""
import json
from pathlib import Path

import numpy as np
from scipy.special import expit

CFG = dict(itAlphaMin=0.5, itAlphaMax=60.0, itAlphaN=60, itFitAlphaN=121, itBetaMin=0.5, itBetaMax=20.0, itBetaN=16,
           itPsiLapse=0.04, itLapseMax=0.1, itLapseStep=0.02, itMaxFrames=30)


def p_correct(x, A, B, L):
    return 0.5 + (0.5 - L) * expit(B * (np.log(x) - np.log(A)))


def posterior(a, b, lapses, data):
    A, B, L = np.meshgrid(a, b, lapses, indexing='ij')
    logp = np.zeros(A.shape)
    for x, y in data:
        p = p_correct(x, A, B, L)
        logp += np.log(p if y else 1 - p)
    w = np.exp(logp - logp.max())
    return w / w.sum(), A, B, L


def h(p):
    p = p[p > 0]
    return -(p * np.log(p)).sum()


def placement(cfg, data):
    a = np.geomspace(cfg['itAlphaMin'], cfg['itAlphaMax'], cfg['itAlphaN'])
    b = np.geomspace(cfg['itBetaMin'], cfg['itBetaMax'], cfg['itBetaN'])
    post, A, B, L = posterior(a, b, np.array([cfg['itPsiLapse']]), data)
    xs = np.arange(1, cfg['itMaxFrames'] + 1, dtype=float)
    ent = []
    for x in xs:
        p = p_correct(x, A, B, L)
        w1, w0 = post * p, post * (1 - p)
        p1 = w1.sum(); p0 = 1 - p1
        ent.append(p1 * h(w1.sum(axis=(1, 2)) / p1) + p0 * h(w0.sum(axis=(1, 2)) / p0))
    ent = np.array(ent)
    return xs, ent


def estimate(cfg, data):
    a = np.geomspace(cfg['itAlphaMin'], cfg['itAlphaMax'], cfg['itFitAlphaN'])
    b = np.geomspace(cfg['itBetaMin'], cfg['itBetaMax'], cfg['itBetaN'])
    lap = np.round(np.arange(0, cfg['itLapseMax'] + 1e-9, cfg['itLapseStep']), 6)
    post, A, B, L = posterior(a, b, lap, data)
    m = post.sum(axis=(1, 2)); cdf = np.cumsum(m); la = np.log(a)
    q = lambda v: float(np.exp(np.interp(v, cdf, la)))
    lA = np.log(A)
    mla = float((post * lA).sum())
    return dict(it=q(0.5), itLo=q(0.025), itHi=q(0.975), logItMean=mla,
                logItSd=float(np.sqrt(max((post * lA ** 2).sum() - mla ** 2, 0))),
                slope=float(np.exp((post * np.log(B)).sum())), lapse=float((post * L).sum()))


def simulate(rng, a, b, lapse, xs):
    return [(float(x), int(rng.random() < 0.5 + (0.5 - lapse) * expit(b * (np.log(x) - np.log(a))))) for x in xs]


def main():
    rng = np.random.default_rng(20261215)
    cases = []
    for (a, b, lapse, n) in [(3, 3, 0.0, 30), (8, 4, 0.03, 60), (14, 2, 0.05, 60), (6, 8, 0.0, 12), (25, 3, 0.02, 60)]:
        xs = rng.integers(1, 31, n)
        data = simulate(rng, a, b, lapse, xs)
        xs_c, ent = placement(CFG, data)
        cases.append(dict(data=data, entropies=ent.tolist(), nextX=float(xs_c[int(np.argmin(ent))]),
                          minEntropy=float(ent.min()), estimate=estimate(CFG, data)))
    out = Path(__file__).resolve().parent.parent / 'tests' / 'fixtures' / 'it_cases.json'
    out.write_text(json.dumps(dict(cfg=CFG, cases=cases)))
    print(f'wrote {out} ({len(cases)} cases)')


if __name__ == '__main__':
    main()
