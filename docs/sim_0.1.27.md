# Simulation check of the 0.1.27 Bayesian placement (2026-12-14)

Question (Barna 2026-12-14): does Bayesian adaptive placement narrow the v50 CI compared with the 0.1.17-0.1.26
interval protocol (ramp + dense A 15 + dense B 15), with the same observers and the same number of wheels?

Command: `node tools/sim_protocol.mjs 200` (lapse 0.04, 200 runs per row) and `SIM_LAPSE=0 ...` / `SIM_LAPSE=0.1 ...`
with 100 runs per row. 60 Hz, everything in deg/frame. Observer P(match) = lapse/2 + (1-lapse)/(1+exp(slope (x - v50))).
Both protocols: same ramp (2 deg/frame up, 1 deg/frame intervals), then 30 wheels, then 6 high wheels (not in the fit).
Interval = dense A/B (0.1.26). Psi-marg = 30 wheels each at the step that minimises the expected entropy of the v50
posterior (Prins 2013); placement model lapse 0.04, v50 grid 0.5-16 step 0.1, slope grid 0.3-30 log, 16 values.
Reported estimate in both: Firth fit + profile-likelihood 95% CI (unchanged). Errors and widths in deg/frame.
Cells: interval / psi-marg. Width change = median CI width psi-marg vs interval.

| v50 | slope | lapse | wheels | SD of v50 | CI coverage | open CI | median CI width | width change |
|---|---|---|---|---|---|---|---|---|
| 4 | 1 | 0.04 | 45.3 / 42.8 | 3.665 / 0.378 | 95.5% / 95.5% | 29.5% / 8.0% | 1.71 / 1.62 | -6% |
| 4 | 3 | 0.04 | 43.8 / 43.2 | 0.175 / 0.153 | 95.0% / 91.0% | 1.0% / 0.0% | 0.74 / 0.65 | -12% |
| 4 | 8 | 0.04 | 42.9 / 42.8 | 0.098 / 0.060 | 97.0% / 96.5% | 0.0% / 0.0% | 0.45 / 0.28 | -38% |
| 7 | 1 | 0.04 | 52.4 / 49.0 | 0.574 / 0.370 | 95.0% / 93.0% | 6.5% / 1.5% | 1.88 / 1.64 | -13% |
| 7 | 3 | 0.04 | 50.2 / 49.2 | 0.176 / 0.128 | 96.5% / 95.0% | 0.0% / 0.0% | 0.75 / 0.66 | -12% |
| 7 | 8 | 0.04 | 49.2 / 48.9 | 0.109 / 0.073 | 98.0% / 98.0% | 0.0% / 0.0% | 0.48 / 0.31 | -35% |
| 10.7 | 1 | 0.04 | 60.0 / 56.6 | 0.374 / 0.395 | 97.5% / 95.0% | 0.0% / 0.5% | 2.08 / 1.86 | -10% |
| 10.7 | 3 | 0.04 | 57.7 / 56.9 | 0.217 / 0.167 | 97.0% / 92.5% | 0.0% / 0.5% | 0.86 / 0.74 | -14% |
| 10.7 | 8 | 0.04 | 57.5 / 56.5 | 0.150 / 0.143 | 98.0% / 96.0% | 0.0% / 1.0% | 0.52 / 0.32 | -38% |
| 13.5 | 1 | 0.04 | 65.8 / 61.9 | 0.537 / 0.422 | 96.0% / 94.0% | 1.0% / 0.5% | 2.60 / 2.06 | -21% |
| 13.5 | 3 | 0.04 | 63.5 / 62.8 | 0.246 / 0.169 | 95.5% / 97.5% | 0.0% / 0.0% | 0.93 / 0.94 | +1% |
| 13.5 | 8 | 0.04 | 62.9 / 62.5 | 0.283 / 0.206 | 98.5% / 96.0% | 0.0% / 0.5% | 0.52 / 0.36 | -31% |
| 4 | 1 | 0 | 44.9 / 42.8 | 0.444 / 0.375 | 95.0% / 91.0% | 20.0% / 3.0% | 1.76 / 1.55 | -12% |
| 4 | 3 | 0 | 43.7 / 43.1 | 0.152 / 0.142 | 97.0% / 94.0% | 0.0% / 0.0% | 0.67 / 0.64 | -4% |
| 4 | 8 | 0 | 42.6 / 42.7 | 0.090 / 0.055 | 97.0% / 94.0% | 0.0% / 0.0% | 0.41 / 0.25 | -38% |
| 7 | 1 | 0 | 53.0 / 49.2 | 0.445 / 0.315 | 95.0% / 95.0% | 4.0% / 0.0% | 1.74 / 1.63 | -6% |
| 7 | 3 | 0 | 50.1 / 49.3 | 0.146 / 0.125 | 96.0% / 90.0% | 0.0% / 0.0% | 0.66 / 0.59 | -9% |
| 7 | 8 | 0 | 48.5 / 48.6 | 0.103 / 0.059 | 96.0% / 93.0% | 0.0% / 0.0% | 0.41 / 0.26 | -38% |
| 10.7 | 1 | 0 | 61.2 / 56.5 | 0.364 / 0.317 | 95.0% / 91.0% | 0.0% / 0.0% | 1.90 / 1.73 | -9% |
| 10.7 | 3 | 0 | 56.9 / 56.5 | 0.153 / 0.139 | 96.0% / 91.0% | 0.0% / 0.0% | 0.66 / 0.60 | -9% |
| 10.7 | 8 | 0 | 56.9 / 56.1 | 0.091 / 0.060 | 98.0% / 94.0% | 0.0% / 0.0% | 0.40 / 0.25 | -37% |
| 13.5 | 1 | 0 | 64.7 / 62.0 | 0.349 / 0.352 | 97.0% / 95.0% | 0.0% / 0.0% | 1.79 / 1.73 | -3% |
| 13.5 | 3 | 0 | 62.3 / 62.0 | 0.164 / 0.131 | 93.0% / 93.0% | 0.0% / 0.0% | 0.71 / 0.67 | -6% |
| 13.5 | 8 | 0 | 62.0 / 61.5 | 0.089 / 0.057 | 94.0% / 92.0% | 0.0% / 0.0% | 0.39 / 0.24 | -38% |
| 4 | 1 | 0.1 | 46.6 / 42.5 | 0.786 / 0.387 | 93.0% / 95.0% | 28.0% / 13.0% | 1.80 / 1.72 | -4% |
| 4 | 3 | 0.1 | 44.7 / 43.1 | 0.172 / 0.177 | 98.0% / 91.0% | 2.0% / 0.0% | 0.84 / 0.77 | -9% |
| 4 | 8 | 0.1 | 43.3 / 42.9 | 0.116 / 0.068 | 100.0% / 98.0% | 0.0% / 0.0% | 0.59 / 0.35 | -42% |
| 7 | 1 | 0.1 | 53.6 / 48.9 | 6.460 / 0.419 | 96.0% / 95.0% | 10.0% / 5.0% | 2.10 / 1.94 | -7% |
| 7 | 3 | 0.1 | 51.4 / 49.4 | 0.205 / 0.183 | 95.0% / 97.0% | 0.0% / 0.0% | 0.94 / 0.90 | -4% |
| 7 | 8 | 0.1 | 50.5 / 48.9 | 0.150 / 0.115 | 100.0% / 97.0% | 0.0% / 2.0% | 0.74 / 0.44 | -40% |
| 10.7 | 1 | 0.1 | 63.1 / 56.9 | 0.592 / 0.526 | 100.0% / 93.0% | 3.0% / 2.0% | 2.69 / 2.41 | -11% |
| 10.7 | 3 | 0.1 | 59.5 / 57.0 | 0.206 / 0.198 | 99.0% / 99.0% | 0.0% / 1.0% | 1.17 / 1.59 | +35% |
| 10.7 | 8 | 0.1 | 59.3 / 56.5 | 0.258 / 0.206 | 98.0% / 95.0% | 0.0% / 2.0% | 1.19 / 0.56 | -53% |
| 13.5 | 1 | 0.1 | 68.6 / 60.6 | 0.636 / 1.234 | 98.0% / 97.0% | 1.0% / 9.0% | 3.39 / 2.78 | -18% |
| 13.5 | 3 | 0.1 | 66.4 / 62.2 | 0.415 / 0.468 | 100.0% / 97.0% | 0.0% / 2.0% | 2.73 / 2.66 | -2% |
| 13.5 | 8 | 0.1 | 64.5 / 62.2 | 0.463 / 0.378 | 99.0% / 98.0% | 0.0% / 3.0% | 1.43 / 2.46 | +72% |
Psi with the joint (v50, slope) entropy (psiTarget 0), lapse 0.04, 200 runs: median CI widths 1.81 / 0.66 / 0.30
(v50 4), 1.70 / 0.65 / 0.30 (v50 7), 1.91 / 0.73 / 0.30 (v50 10.7), 2.03 / 0.82 / 0.35 (v50 13.5) for slopes 1 / 3 / 8:
close to psi-marg but slightly wider and with a larger SD in most cells, so psi-marg is the default.

Reading:
- Typical observers (slope 3 per deg/frame = 0.3 per rpm at 60 Hz): CI about 10-15% narrower (0 to 14%).
- Steep observers (slope 8, like Barna's S22 runs, b1 about 2-10 per deg/frame): CI 31-42% narrower, SD 30-45% smaller.
- Shallow observers (slope 1): 5-20% narrower and far fewer open CIs (v50 4: 8% vs 29.5%).
- About 1-4 fewer wheels per run (the interval protocol's resume rule for false tips is not needed).
- Costs: CI coverage of the profile CI falls to 90-94% in several cells (interval 95-98%): with adaptive placement the
  nominal 95% CI is slightly liberal (a known effect of data-dependent designs). With 10% lapses (model assumes 4%)
  two cells had wider median CIs (v50 10.7 slope 3: +35%; v50 13.5 slope 8: +72%).
- Python reference tools/psi_ref.py (numpy/scipy, written from the papers) reproduces js/psi.js posterior means/SDs,
  all expected entropies (1e-8) and the chosen step on 14 cases (tests/psi.test.mjs).
