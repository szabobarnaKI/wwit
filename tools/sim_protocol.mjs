// Simulation check of the speed protocol (0.1.17 interval protocol; optionally the 0.1.16 level protocol).
// Simulated observer: P(match) = lapse/2 + (1 - lapse) / (1 + exp(slope * (rpm - v50))), display at SIM_HZ (default 120;
// 1 deg/frame = 20 rpm). Fit: Firth logit with the profile-likelihood CI, as in the app (the app fits in deg/frame; the
// estimates are equivariant, so they are reported here in rpm for comparison with 0.1.16). Usage: node tools/sim_protocol.mjs [reps] [path/to/old_trials.mjs]
// Env: SIM_CFG='{"denseHalf":1}' overrides protocol settings; SIM_ONLY='230,0.05' runs one condition.
import { DEFAULTS } from '../js/config.js';
import { IntervalSession, mulberry32 } from '../js/trials.js';
import { firthLogit } from '../js/firth.js';

const reps = Number(process.argv[2] || 200);
const oldPath = process.argv[3];
const old = oldPath ? await import(new URL(oldPath, `file://${process.cwd()}/`)) : null;
const OLD = { ...DEFAULTS, min: 480, max: 1200, levels: 10, reps: 5, adaptLevels: 11, refineLevels: 2 };
const interim = (x, y) => ({ v50: firthLogit(x, y, { ci: false }).v50 });
const HZ = Number(process.env.SIM_HZ || 120);

function run(make, v50, slope, lapse, rng) {
  const s = make(rng);
  while (!s.done) {
    const t = s.next(), r = t.speed / 6;
    const p = lapse / 2 + (1 - lapse) / (1 + Math.exp(slope * (r - v50)));
    const match = rng() < p;
    s.record({ response: match === (t.dir === 1) ? 'cw' : 'ccw', frameOk: true, rtMs: 500, frames: {} });
  }
  const { x, y } = s.fitData();
  const toRpm = s instanceof IntervalSession ? v => v * s.hz / 6 : v => v / 6;   // deg/frame or deg/s -> rpm
  const f = firthLogit(x.map(toRpm), y);
  return { n: s.attempts.length, v50: f.v50, lo: f.v50lo, hi: f.v50hi };
}

const NEW = { ...DEFAULTS, ...JSON.parse(process.env.SIM_CFG || '{}') };
const protocols = { '0.1.17': rng => new IntervalSession(NEW, rng, interim, HZ) };
if (old) protocols['0.1.16'] = rng => new old.Session(old.buildSchedule(OLD, rng), OLD, rng);
const conds = [];
for (const v50 of [80, 150, 230, 290]) for (const slope of [0.1, 0.3]) conds.push({ v50, slope, lapse: 0.02 });
conds.push({ v50: 150, slope: 0.05, lapse: 0.02 }, { v50: 230, slope: 0.05, lapse: 0.05 });

if (process.env.SIM_ONLY) { const [v, sl] = process.env.SIM_ONLY.split(',').map(Number);
  conds.splice(0, conds.length, ...conds.filter(c => c.v50 === v && c.slope === sl)); }
const med = a => { const b = [...a].sort((p, q) => p - q); return b[Math.floor(b.length / 2)]; };
console.log('protocol v50 slope lapse | wheels | bias(mean) bias(median) | SD | RMSE | CI coverage | open CI | median CI width');
for (const [name, make] of Object.entries(protocols)) {
  for (const c of conds) {
    const rng = mulberry32(1234 + c.v50 * 7 + Math.round(c.slope * 1000));
    const R = []; for (let i = 0; i < reps; i++) R.push(run(make, c.v50, c.slope, c.lapse, rng));
    const ok = R.filter(r => Number.isFinite(r.v50));
    const e = ok.map(r => r.v50 - c.v50);
    const mean = e.reduce((a, b) => a + b, 0) / e.length;
    const sd = Math.sqrt(e.reduce((a, b) => a + (b - mean) ** 2, 0) / (e.length - 1));
    const rmse = Math.sqrt(e.reduce((a, b) => a + b * b, 0) / e.length);
    const cov = R.filter(r => !(r.lo > c.v50) && !(r.hi < c.v50)).length / R.length;  // open side counts as covering
    const open = R.filter(r => !Number.isFinite(r.lo) || !Number.isFinite(r.hi)).length / R.length;
    const w = med(R.filter(r => Number.isFinite(r.lo) && Number.isFinite(r.hi)).map(r => r.hi - r.lo));
    console.log(`${name} ${c.v50} ${c.slope} ${c.lapse} | ${(R.reduce((a, r) => a + r.n, 0) / R.length).toFixed(1)} | `
      + `${mean.toFixed(2)} ${med(e).toFixed(2)} | ${sd.toFixed(2)} | ${rmse.toFixed(2)} | ${(100 * cov).toFixed(1)}% | `
      + `${(100 * open).toFixed(1)}% | ${w?.toFixed(1)}`);
  }
}
