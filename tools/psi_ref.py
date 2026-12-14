"""Independent reference for js/psi.js (Bayesian placement, 0.1.27): grid posterior and Psi placement in numpy.

Written from the method papers, not from the JS: Kontsevich & Tyler (1999) Vision Res 39:2729 (Psi: choose the
stimulus minimising the expected entropy of the (threshold, slope) posterior) and Prins (2013) J Vis 13(7):3
(Psi-marginal: entropy of the threshold marginal only). Observer model (deg/frame, decreasing):
    P(match | x; a, b) = lapse/2 + (1 - lapse) * expit(-b (x - a))
Prior: uniform over the a grid, uniform over the log-spaced b grid (= log-uniform in b).

Usage: python3 tools/psi_ref.py            -> writes tests/fixtures/psi_cases.json (cases + expected values)
The JS test tests/psi.test.mjs replays each case and compares the posterior summary, the expected-entropy curve
and the chosen step.
"""
import json
import sys
from pathlib import Path

import numpy as np
from scipy.special import expit
from scipy.stats import entropy as sp_entropy

DEFAULT = dict(psiMinX=0.5, psiStep=0.1, psiAlphaMin=0.5, psiAlphaMax=16.0, psiAlphaStep=0.1,
               psiBetaMin=0.3, psiBetaMax=30.0, psiBetaN=16, psiLapse=0.04, ceiling=15.0)


def grids(cfg):
    xs = np.round(np.arange(cfg['psiMinX'], cfg['ceiling'] - 1e-9, cfg['psiStep']), 6)
    xs = xs[xs < cfg['ceiling']]
    na = int(round((cfg['psiAlphaMax'] - cfg['psiAlphaMin']) / cfg['psiAlphaStep'])) + 1
    a = np.linspace(cfg['psiAlphaMin'], cfg['psiAlphaMax'], na)
    b = np.geomspace(cfg['psiBetaMin'], cfg['psiBetaMax'], cfg['psiBetaN'])
    return xs, a, b


def p_match(x, A, B, lapse):
    return lapse / 2 + (1 - lapse) * expit(-B * (x - A))


def posterior(cfg, data):
    xs, a, b = grids(cfg)
    A, B = np.meshgrid(a, b, indexing='ij')            # shape (na, nb)
    logp = np.zeros_like(A)
    for x, y in data:
        p = p_match(x, A, B, cfg['psiLapse'])
        logp += np.log(p if y else 1 - p)
    post = np.exp(logp - logp.max())
    return xs, a, b, A, B, post / post.sum()


def expected_entropy(cfg, data, target):
    xs, a, b, A, B, post = posterior(cfg, data)
    out = []
    for x in xs:
        l1 = p_match(x, A, B, cfg['psiLapse'])
        h = 0.0
        for w in (post * l1, post * (1 - l1)):
            pr = w.sum()
            if pr <= 0:
                continue
            q = w / pr
            if target == 'alpha':
                q = q.sum(axis=1)
            h += pr * sp_entropy(q.ravel())       # natural log
        out.append(h)
    return xs, np.array(out), a, b, A, B, post


def summary(a_grid, A, B, post):
    ma = (post * A).sum()
    lb = np.log(B)
    mb = (post * lb).sum()
    return dict(alphaMean=ma, alphaSd=float(np.sqrt((post * (A - ma) ** 2).sum())),
                logBetaMean=mb, logBetaSd=float(np.sqrt((post * (lb - mb) ** 2).sum())))


def make_cases():
    rng = np.random.default_rng(20261214)
    cases = []
    specs = [(10.7, 3.0, 12), (10.7, 3.0, 40), (4.0, 1.0, 25), (13.5, 8.0, 30), (7.0, 0.5, 20)]
    for v50, slope, n in specs:
        x = np.round(rng.uniform(1, 14.9, n), 4)
        y = (rng.uniform(size=n) < p_match(x, v50, slope, 0.04)).astype(int)
        cases.append(dict(data=[[float(xi), int(yi)] for xi, yi in zip(x, y)]))
    cases.append(dict(data=[]))                        # flat prior
    cases.append(dict(data=[[2.5, 1], [3.5, 1], [4.2, 1], [5.9, 1], [6.1, 0], [6.4, 0]]))
    out = []
    for c in cases:
        for target in ('joint', 'alpha'):
            xs, e, a, b, A, B, post = expected_entropy(DEFAULT, c['data'], target)
            k = int(np.argmin(e))
            out.append(dict(target=target, data=c['data'], nextX=float(xs[k]), minEntropy=float(e[k]),
                            entropies=[float(v) for v in e], **summary(a, A, B, post)))
    return dict(cfg=DEFAULT, cases=out)


if __name__ == '__main__':
    path = Path(sys.argv[1]) if len(sys.argv) > 1 else Path(__file__).resolve().parent.parent / 'tests/fixtures/psi_cases.json'
    path.write_text(json.dumps(make_cases()))
    print('wrote', path)
