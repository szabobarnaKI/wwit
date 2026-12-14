// Simulation check of the speed protocols, in DEGREES PER FRAME (the app's primary measure, 0.1.17+), at 60 Hz (D34).
// Simulated observer: P(match) = lapse/2 + (1 - lapse) / (1 + exp(slope * (dpf - v50))), slope per deg/frame
// (at 60 Hz 1 deg/frame = 10 rpm, so slope 1 / deg/frame = 0.1 / rpm). Fit: Firth logit with the profile-likelihood CI,
// as in the app, on every valid wheel except the 6 high wheels. Same observers (same seeds) for every protocol.
// Protocols: 'interval' = 0.1.17-0.1.26 ramp + dense A/B; 'psi' = 0.1.27 ramp + Bayesian placement (Psi, joint);
// 'psi-marg' = Psi-marginal (entropy of v50 alone). Usage: node tools/sim_protocol.mjs [reps]
// Env: SIM_CFG='{"psiWheels":40}' overrides settings for every protocol; SIM_ONLY='10.7,3' runs one condition;
// SIM_PROT='psi,interval' picks protocols; SIM_LAPSE='0.1' changes the observers' lapse.
import { DEFAULTS } from '../js/config.js';
import { IntervalSession, BayesSession, mulberry32 } from '../js/trials.js';
import { firthLogit } from '../js/firth.js';

const reps = Number(process.argv[2] || 200);
const HZ = 60;
const interim = (x, y) => ({ v50: firthLogit(x, y, { ci: false }).v50 });
const BASE = { ...DEFAULTS, ...JSON.parse(process.env.SIM_CFG || '{}') };
const all = {
  interval: rng => new IntervalSession(BASE, rng, interim, HZ),
  psi: rng => new BayesSession({ ...BASE, psiTarget: 0 }, rng, interim, HZ),
  'psi-marg': rng => new BayesSession({ ...BASE, psiTarget: 1 }, rng, interim, HZ),
  'psi-alt': rng => new BayesSession({ ...BASE, psiTarget: 2 }, rng, interim, HZ),
};
const names = (process.env.SIM_PROT || 'interval,psi,psi-marg').split(',');

function run(make, v50, slope, lapse, rng) {
  const s = make(rng);
  while (!s.done) {
    const t = s.next();
    const p = lapse / 2 + (1 - lapse) / (1 + Math.exp(slope * (t.dpf - v50)));
    const match = rng() < p;
    s.record({ response: match === (t.dir === 1) ? 'cw' : 'ccw', frameOk: true, rtMs: 500, frames: {} });
  }
  const { x, y } = s.fitData();
  const f = firthLogit(x, y, { crit: s instanceof BayesSession ? BASE.ciCrit : 3.841458820694124 });   // as js/app.js
  return { n: s.attempts.length, v50: f.v50, lo: f.v50lo, hi: f.v50hi, ps: s.psiSummary };
}

const lapse = Number(process.env.SIM_LAPSE || 0.04);
const conds = [];
for (const v50 of [4, 7, 10.7, 13.5]) for (const slope of [1, 3, 8]) conds.push({ v50, slope, lapse });
if (process.env.SIM_CONDS) conds.splice(0, conds.length, ...JSON.parse(process.env.SIM_CONDS).map(([v50, slope]) => ({ v50, slope, lapse })));
if (process.env.SIM_ONLY) { const [v, sl] = process.env.SIM_ONLY.split(',').map(Number);
  conds.splice(0, conds.length, ...conds.filter(c => c.v50 === v && c.slope === sl)); }
const med = a => { const b = [...a].sort((p, q) => p - q); return b[Math.floor(b.length / 2)]; };
console.log('protocol v50 slope lapse | wheels | bias(mean) bias(median) | SD | RMSE | CI coverage | open CI | median CI width | miss low/high');
for (const name of names) {
  for (const c of conds) {
    const rng = mulberry32(1234 + Math.round(c.v50 * 70) + Math.round(c.slope * 1000));
    const R = []; for (let i = 0; i < reps; i++) R.push(run(all[name], c.v50, c.slope, c.lapse, rng));
    const ok = R.filter(r => Number.isFinite(r.v50));
    const e = ok.map(r => r.v50 - c.v50);
    const mean = e.reduce((a, b) => a + b, 0) / e.length;
    const sd = Math.sqrt(e.reduce((a, b) => a + (b - mean) ** 2, 0) / (e.length - 1));
    const rmse = Math.sqrt(e.reduce((a, b) => a + b * b, 0) / e.length);
    const cov = R.filter(r => !(r.lo > c.v50) && !(r.hi < c.v50)).length / R.length;  // open side counts as covering
    const open = R.filter(r => !Number.isFinite(r.lo) || !Number.isFinite(r.hi)).length / R.length;
    const w = med(R.filter(r => Number.isFinite(r.lo) && Number.isFinite(r.hi)).map(r => r.hi - r.lo));
    console.log(`${name} ${c.v50} ${c.slope} ${c.lapse} | ${(R.reduce((a, r) => a + r.n, 0) / R.length).toFixed(1)} | `
      + `${mean.toFixed(3)} ${med(e).toFixed(3)} | ${sd.toFixed(3)} | ${rmse.toFixed(3)} | ${(100 * cov).toFixed(1)}% | `
      + `${(100 * open).toFixed(1)}% | ${w?.toFixed(3)} | ${R.filter(r => r.hi < c.v50).length}/${R.filter(r => r.lo > c.v50).length}`);
  }
}
