# CI coverage under Bayesian placement, and the calibrated cut-off (0.1.28, 2026-12-14)

Barna (2026-12-14): "fix coverage if incorrect" (after docs/sim_0.1.27.md showed 90-94% in some cells).

## 1. Is coverage below 95%? Yes, slightly, without lapses
`SIM_LAPSE=0 SIM_CONDS=... node tools/sim_protocol.mjs 400`, 6 cells x 400 runs per protocol (profile CI, cut-off 3.84):
psi-marg 92.0 / 92.5 / 93.3 / 94.8 / 93.8 / 93.3% (pooled 93.3%, SE 0.5), interval (0.1.26) 93.8-97.5% (pooled 95.5%).
Misses are on both sides (e.g. 14/18, 11/19, 14/13 low/high), so it is not a bias but a too-narrow interval.
Spreading the wheels does not fix it: joint Psi pooled ~93.7%, alternating joint/marginal ~94.2%.
Cause: data-dependent placement (each wheel's step depends on the earlier answers) puts the steps where the likelihood
is most informative for this run's data; the chi2(1) approximation of the profile LR is then slightly liberal.

## 2. Calibration: `node tools/sim_lr.mjs 400` (SIM_PROT=psi-marg / interval)
For each run the penalized LR statistic at the TRUE v50 (LR <= c  <=>  the CI with cut-off c covers v50).
36 cells (v50 4 / 7 / 10.7 / 13.5 x slope 1 / 3 / 8 x observer lapse 0 / 0.04 / 0.10) x 400 runs = 14,400 runs.
Pooled coverage at cut-offs 3.841 / 4.2 / 4.5 / 4.8 / 5.0 / 5.5, and the empirical 95th percentile of LR:

| protocol | observer lapse | LR q95 | 3.841 | 4.2 | 4.5 | 4.8 | 5.0 | 5.5 |
|---|---|---|---|---|---|---|---|---|
| psi-marg | 0 | 4.28 | 93.5 | 94.8 | 95.7 | 96.3 | 96.6 | 97.3 |
| psi-marg | 0.04 | 4.04 | 94.7 | 95.4 | 96.2 | 97.0 | 97.3 | 97.6 |
| psi-marg | 0.1 | 3.51 | 95.8 | 96.7 | 97.2 | 97.7 | 97.9 | 98.3 |
| interval | 0 | 3.46 | 96.1 | 96.8 | 97.6 | 97.9 | 98.1 | 98.6 |
| interval | 0.04 | 3.40 | 96.2 | 97.0 | 97.6 | 98.1 | 98.3 | 98.9 |
| interval | 0.1 | 3.18 | 97.0 | 97.6 | 98.0 | 98.3 | 98.4 | 98.9 |

Worst single cells for psi-marg at 4.5 (400 runs each, SE ~1.1 points): v50 4 slope 1 lapse 0.04 93.3%, v50 10.7 slope 1
lapse 0 93.8%; all slope-1 (shallow) observers. The old interval protocol was conservative (96-97% at 3.84).

Decision (D36): cut-off 4.5 for the profile CI when bayes = 1 (cfg.ciCrit; bayes = 0 keeps 3.84). Pooled coverage
95.7 / 96.2 / 97.2% (lapse 0 / 0.04 / 0.10).
Measured cost (`node tools/sim_protocol.mjs 300`, lapse 0.04, psi-marg with 4.5 vs 0.1.26 interval with 3.84, median
CI width): v50 7 slope 3 0.78 vs 0.75; v50 10.7 slope 3 0.88 vs 0.86; v50 7 slope 1 1.87 vs 1.88; v50 10.7 slope 8
0.38 vs 0.52 (-27%). Coverage 95.7 / 95.0 / 94.0 / 97.7%. So at a valid 95% the CI is about as wide as 0.1.26 for
typical and shallow observers and ~25-30% narrower for steep ones; the profile is not quadratic, so the widening is
~15-20%, not sqrt(4.5/3.84) = 8%. The v50 ESTIMATE itself stays more precise (RMSE 0.148 vs 0.165 at 7/3, 0.174 vs
0.210 at 10.7/3, 0.132 vs 0.166 at 10.7/8), and runs need 1-4 fewer wheels.

## 3. The wider CIs with 10% lapses
Re-run with 400 runs (`SIM_LAPSE=0.1 SIM_CONDS='[[10.7,3],[13.5,8]]'`):
- v50 10.7 slope 3: interval 1.34, psi-marg 1.31 (median width, cut-off 3.84): the +35% in sim_0.1.27 was noise.
- v50 13.5 slope 8: interval 1.74, psi-marg 2.82, open CI 4.5% vs 0%; SD of v50 equal (0.43 / 0.46), coverage 98%.
  Real, but only for a steep observer with v50 near the 15 deg/frame ceiling AND many lapses: few steps exist above
  v50, so lapses there leave the slope (and the CI) poorly pinned. Not fixed; watch for open CIs near the ceiling.

## 4. Other intervals tried (lapse 0 / 0.04 / 0.10, 400 runs per cell, 6 cells)
- Wald CI of the Firth fit: 85.8-93.3% without lapses -> worse than the profile CI. Rejected.
- Bayesian posterior (grid) mean +- 1.96 SD: 93.0-98.0%, widths similar to or wider than the calibrated profile CI
  (e.g. 0.79 at 7/3, 0.75 at 10.7/3, 0.37 at 10.7/8), and it depends on the grid and the assumed lapse. Rejected.
- Spreading the wheels (joint Psi, alternating): pooled ~93.7 / ~94.2% at 3.84; not enough. Rejected.
