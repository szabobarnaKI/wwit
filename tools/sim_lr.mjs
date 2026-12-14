// Calibration of the profile-likelihood CI cut-off under adaptive placement (0.1.28 question, Barna 2026-12-14: "fix
// coverage if incorrect"). For each simulated run: the penalized likelihood-ratio statistic at the TRUE v50,
// LR = 2 (max pll - profile pll(v50_true)). The 95% CI covers v50_true exactly when LR <= cut-off, so
// coverage(c) = share of runs with LR <= c, and the empirical 95th percentile of LR is the cut-off that gives 95%.
// Usage: node tools/sim_lr.mjs [reps] ; env SIM_PROT (interval | psi-marg | psi | psi-alt), SIM_LAPSES='0,0.04,0.1'.
import { DEFAULTS } from '../js/config.js';
import { IntervalSession, BayesSession, mulberry32 } from '../js/trials.js';
import { firthLogit } from '../js/firth.js';

const reps = Number(process.argv[2] || 300), HZ = 60;
const interim = (x, y) => ({ v50: firthLogit(x, y, { ci: false }).v50 });
const BASE = { ...DEFAULTS, ...JSON.parse(process.env.SIM_CFG || '{}') };
const make = { interval: r => new IntervalSession(BASE, r, interim, HZ),
  'psi-marg': r => new BayesSession({ ...BASE, psiTarget: 1 }, r, interim, HZ),
  psi: r => new BayesSession({ ...BASE, psiTarget: 0 }, r, interim, HZ),
  'psi-alt': r => new BayesSession({ ...BASE, psiTarget: 2 }, r, interim, HZ) }[process.env.SIM_PROT || 'psi-marg'];
const lapses = (process.env.SIM_LAPSES || '0,0.04,0.1').split(',').map(Number);
const q = (a, p) => { const b = [...a].sort((u, v) => u - v); return b[Math.min(b.length - 1, Math.floor(p * b.length))]; };
const cuts = [3.841, 4.2, 4.5, 4.8, 5.0, 5.5];
console.log(`protocol ${process.env.SIM_PROT || 'psi-marg'}; columns: v50 slope lapse | n | LR q95 | coverage at ${cuts.join(' / ')}`);
const pooled = {};
for (const lapse of lapses) for (const v50 of [4, 7, 10.7, 13.5]) for (const slope of [1, 3, 8]) {
  const rng = mulberry32(99 + Math.round(v50 * 70) + Math.round(slope * 1000) + Math.round(lapse * 1e4));
  const L = [];
  for (let i = 0; i < reps; i++) {
    const s = make(rng);
    while (!s.done) { const t = s.next(); const p = lapse / 2 + (1 - lapse) / (1 + Math.exp(slope * (t.dpf - v50)));
      const m = rng() < p; s.record({ response: m === (t.dir === 1) ? 'cw' : 'ccw', frameOk: true, rtMs: 500, frames: {} }); }
    const { x, y } = s.fitData();
    const f = firthLogit(x, y, { lrAt: v50, bounds: false });
    L.push(Number.isFinite(f.lrAt) ? f.lrAt : Infinity);
  }
  (pooled[lapse] ??= []).push(...L);
  console.log(`${v50} ${slope} ${lapse} | ${L.length} | ${q(L, 0.95).toFixed(2)} | `
    + cuts.map(c => (100 * L.filter(v => v <= c).length / L.length).toFixed(1)).join(' / '));
}
for (const [l, L] of Object.entries(pooled)) console.log(`pooled lapse ${l} | ${L.length} | ${q(L, 0.95).toFixed(2)} | `
  + cuts.map(c => (100 * L.filter(v => v <= c).length / L.length).toFixed(1)).join(' / '));
