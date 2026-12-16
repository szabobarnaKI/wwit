"""Independent reference for js/toj.js (visual temporal order judgement, 0.1.49): grid posterior, Psi-marginal
placement and the reported estimate, in numpy. Written from the method, not from the JS:
  signed SOA s in frames (> 0 = left disc first), answer "left first":
    P(L | s; j, m, lapse) = lapse/2 + (1 - lapse) * expit(ln(3) (s - m) / j)
  j = JND (F = 3/4 at s = m + j), m = PSS. Prior: uniform over a log-spaced j grid, a linear m grid and the lapse grid.
  Psi-marginal placement (Prins 2013, J Vis 13(7):3): candidate SOA (of the sign drawn for the trial) minimising the
  expected entropy of the j marginal.
  Estimate: median and 2.5 / 97.5% quantiles of the j marginal (linear interpolation of ln j over the cumulative
  marginal, np.interp) and of the m marginal (interpolation of m).
Usage: python3 tools/toj_ref.py  -> writes tests/fixtures/toj_cases.json (replayed by tests/toj.test.mjs)
"""
import json
from pathlib import Path

import numpy as np
from scipy.special import expit

CFG = dict(tojJndMin=0.25, tojJndMax=40.0, tojJndN=50, tojFitJndN=121, tojPssMax=8.0, tojPssStep=0.5,
           tojFitPssStep=0.25, tojPsiLapse=0.04, tojLapseMax=0.06, tojLapseStep=0.01, tojMaxFrames=20)


def p_left(s, J, M, L):
    return L / 2 + (1 - L) * expit(np.log(3) * (s - M) / J)


def lin(lo, hi, step):
    return np.round(np.arange(lo, hi + 1e-9, step), 6)


def posterior(j, m, lapses, data):
    J, M, L = np.meshgrid(j, m, lapses, indexing='ij')
    logp = np.zeros(J.shape)
    for s, y in data:
        p = p_left(s, J, M, L)
        logp += np.log(p if y else 1 - p)
    w = np.exp(logp - logp.max())
    return w / w.sum(), J, M, L


def h(p):
    p = p[p > 0]
    return -(p * np.log(p)).sum()


def placement(cfg, data):
    j = np.geomspace(cfg['tojJndMin'], cfg['tojJndMax'], cfg['tojJndN'])
    m = lin(-cfg['tojPssMax'], cfg['tojPssMax'], cfg['tojPssStep'])
    post, J, M, L = posterior(j, m, np.array([cfg['tojPsiLapse']]), data)
    n = cfg['tojMaxFrames']
    xs = np.array([s for s in range(-n, n + 1) if s != 0], dtype=float)
    ent = []
    for s in xs:
        p = p_left(s, J, M, L)
        w1, w0 = post * p, post * (1 - p)
        p1 = w1.sum(); p0 = 1 - p1
        ent.append(p1 * h(w1.sum(axis=(1, 2)) / p1) + p0 * h(w0.sum(axis=(1, 2)) / p0))
    return xs, np.array(ent)


def estimate(cfg, data):
    j = np.geomspace(cfg['tojJndMin'], cfg['tojJndMax'], cfg['tojFitJndN'])
    m = lin(-cfg['tojPssMax'], cfg['tojPssMax'], cfg['tojFitPssStep'])
    lap = lin(0, cfg['tojLapseMax'], cfg['tojLapseStep'])
    post, J, M, L = posterior(j, m, lap, data)
    mj = post.sum(axis=(1, 2)); cj = np.cumsum(mj); lj = np.log(j)
    mm = post.sum(axis=(0, 2)); cm = np.cumsum(mm)
    qj = lambda v: float(np.exp(np.interp(v, cj, lj)))
    qm = lambda v: float(np.interp(v, cm, m))
    lJ = np.log(J)
    mlj = float((post * lJ).sum())
    return dict(jnd=qj(0.5), jndLo=qj(0.025), jndHi=qj(0.975), logJndMean=mlj,
                logJndSd=float(np.sqrt(max((post * lJ ** 2).sum() - mlj ** 2, 0))),
                pss=qm(0.5), pssLo=qm(0.025), pssHi=qm(0.975), pssMean=float((post * M).sum()),
                lapse=float((post * L).sum()))


def simulate(rng, j, m, lapse, xs):
    return [(float(s), int(rng.random() < lapse / 2 + (1 - lapse) * expit(np.log(3) * (s - m) / j))) for s in xs]


def main():
    rng = np.random.default_rng(20261216)
    cases = []
    for (j, m, lapse, n) in [(2, 0, 0.0, 30), (5, 1.5, 0.03, 60), (9, -2, 0.05, 60), (3, 0.5, 0.0, 12), (15, 3, 0.02, 60)]:
        mag = rng.integers(1, 21, n)
        sign = np.where(rng.random(n) < 0.5, -1, 1)
        data = simulate(rng, j, m, lapse, mag * sign)
        xs, ent = placement(CFG, data)
        nxt = {}
        for sg in (1, -1):
            idx = np.where(np.sign(xs) == sg)[0]
            nxt[str(sg)] = float(xs[idx[int(np.argmin(ent[idx]))]])
        cases.append(dict(data=data, entropies=ent.tolist(), next=nxt, estimate=estimate(CFG, data)))
    out = Path(__file__).resolve().parent.parent / 'tests' / 'fixtures' / 'toj_cases.json'
    out.write_text(json.dumps(dict(cfg=CFG, cases=cases)))
    print(f'wrote {out} ({len(cases)} cases)')


if __name__ == '__main__':
    main()
