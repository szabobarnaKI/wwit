// 0.1.29 swapped-arrow detection (Barna 2026-12-14): how often a run is flipped, for swapped and normal observers.
// Observer P(match) = lapse/2 + (1-lapse)/(1+exp(slope (x - v50))); a swapped observer presses the other arrow.
// Usage: node tools/sim_flip.mjs [reps]
import { DEFAULTS } from '../js/config.js';
import { BayesSession, mulberry32 } from '../js/trials.js';
import { firthLogit } from '../js/firth.js';
const reps = Number(process.argv[2] || 1000);
const interim = (x, y) => ({ v50: firthLogit(x, y, { ci: false }).v50 });
console.log('swapped v50 slope lapse | runs flipped | slow check shown | median |v50 error| (deg/frame) | wheels');
for (const swapped of [true, false]) for (const lapse of [0.04, 0.1]) for (const [v50, slope] of JSON.parse(process.env.FLIP_CONDS || "[[1,3],[1.5,3],[2.5,3],[4,3],[10.7,3],[10.7,1]]")) {
  const rng = mulberry32(5 + Math.round(v50 * 100) + slope * 7 + Math.round(lapse * 1000) + (swapped ? 1e5 : 0));
  let flipped = 0, checked = 0, wheels = 0; const err = [];
  for (let i = 0; i < reps; i++) {
    const s = new BayesSession({ ...DEFAULTS, high: 0 }, rng, interim, 60);
    while (!s.done) { const t = s.next(); const m = rng() < lapse / 2 + (1 - lapse) / (1 + Math.exp(slope * (t.dpf - v50)));
      s.record({ frameOk: true, frames: {}, response: (m === (t.dir === 1)) !== swapped ? 'cw' : 'ccw' }); }
    flipped += !!s.flipped; checked += s.flipChecked ? 1 : 0; wheels += s.attempts.length;
    err.push(Math.abs(s.psiSummary.alphaMean - v50));
  }
  err.sort((a, b) => a - b);
  console.log(`${swapped} ${v50} ${slope} ${lapse} | ${(100 * flipped / reps).toFixed(1)}% | ${(100 * checked / reps).toFixed(1)}% | `
    + `${err[Math.floor(reps / 2)].toFixed(2)} | ${(wheels / reps).toFixed(1)}`);
}
