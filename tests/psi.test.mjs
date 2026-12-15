// js/psi.js against the independent numpy reference tools/psi_ref.py (fixtures tests/fixtures/psi_cases.json).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { makePsi, pMatch } from '../js/psi.js';
import { DEFAULTS } from '../js/config.js';
import { BayesSession, mulberry32 } from '../js/trials.js';

const F = JSON.parse(readFileSync(new URL('./fixtures/psi_cases.json', import.meta.url)));

test('psi: posterior, expected entropies and chosen step match tools/psi_ref.py', () => {
  for (const c of F.cases) {
    const psi = makePsi({ ...DEFAULTS, ...F.cfg, psiTarget: c.target === 'alpha' ? 1 : 0 }, F.cfg.ceiling);
    for (const [x, y] of c.data) psi.update(x, y);
    const s = psi.summary();
    for (const k of ['alphaMean', 'alphaSd', 'logBetaMean', 'logBetaSd'])
      assert.ok(Math.abs(s[k] - c[k]) < 1e-8, `${c.target} n=${c.data.length} ${k} ${s[k]} vs ${c[k]}`);
    const e = psi.expectedEntropies();
    assert.equal(e.length, c.entropies.length);
    for (let i = 0; i < e.length; i++) assert.ok(Math.abs(e[i] - c.entropies[i]) < 1e-8, `entropy ${i}`);
    const n = psi.next();   // same step, or a tie within rounding (the flat prior is symmetric)
    assert.ok(n.x === c.nextX || Math.abs(c.entropies[n.index] - c.minEntropy) < 1e-9, `${c.target} n=${c.data.length}`);
  }
});

test('psi: model is decreasing in the step and keeps the lapse floor', () => {
  assert.ok(pMatch(2, 10, 3, 0.04) > 0.97 && pMatch(14, 10, 3, 0.04) < 0.03);
  assert.equal(pMatch(10, 10, 3, 0.04), 0.5);
  assert.ok(pMatch(1e6, 10, 30, 0.04) >= 0.02 - 1e-15);
});

test('Bayesian protocol: ramp as before, then psiWheels Psi wheels below the ceiling, then 6 high wheels', () => {
  const s = new BayesSession(DEFAULTS, mulberry32(3), null, 60);
  while (!s.done) { const t = s.next(); s.record({ frameOk: true, rtMs: 500, frames: {},
    response: (t.dpf < 11) === (t.dir === 1) ? 'cw' : 'ccw' }); }
  const ph = p => s.attempts.filter(a => a.phase === p);
  assert.deepEqual([...new Set(ph('ramp').map(a => a.intLo))], [2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);
  assert.equal(ph('psi').length, DEFAULTS.psiWheels); assert.equal(ph('high').length, DEFAULTS.high);
  assert.equal(ph('denseA').length + ph('denseB').length, 0);
  assert.ok(ph('psi').every(a => a.dpf > 0 && a.dpf < 15 && Math.abs(a.speed - a.dpf * 60) < 1e-9));
  const d = ph('psi').map(a => a.dir); assert.ok(Math.abs(d.filter(v => v === 1).length - d.length / 2) <= 1);
  assert.ok(ph('psi').every(a => Math.abs(a.dpf - 11) < 1.5), 'Psi wheels near the step edge');
  assert.ok(Math.abs(s.psiSummary.alphaMean - 11) < 0.3);
  assert.ok(ph('high').every(a => a.dpf >= s.windowHigh[0] && a.dpf < 15));
  assert.equal(ph('probe').length, DEFAULTS.probe);
  assert.deepEqual(s.fitData().x, s.attempts.filter(a => a.valid && !['high', 'probe'].includes(a.phase)).map(a => a.dpf));
});

test('Bayesian protocol: an invalid Psi wheel is shown again and not counted in the posterior', () => {
  const s = new BayesSession({ ...DEFAULTS, rampStart: 13 }, mulberry32(4), null, 60);
  const ans = t => (t.dpf < 13.5) === (t.dir === 1) ? 'cw' : 'ccw';
  while (s.stage === 'ramp') { const t = s.next(); s.record({ frameOk: true, frames: {}, response: ans(t) }); }
  const t = s.next(); assert.equal(t.phase, 'psi');
  s.record({ frameOk: false, frames: {}, response: ans(t) });
  assert.equal(s.next().dpf, t.dpf); assert.equal(s.next().attempt, 2);
  const seen = s.psi.nObs;
  s.record({ frameOk: true, frames: {}, response: ans(s.next()) });
  assert.equal(s.psi.nObs, seen + 1);
});

// 0.1.29 (Barna 2026-12-14): swapped arrows detected and corrected automatically
const answer = (s, pMatch, rng, swapped) => { const t = s.next(); const m = rng() < pMatch(t.dpf);
  const cw = (m === (t.dir === 1)) !== swapped; return s.record({ frameOk: true, frames: {}, response: cw ? 'cw' : 'ccw' }); };

test('swapped arrows: detected at the slow check, all answers re-read, ramp restarted, v50 recovered', () => {
  const s = new BayesSession(DEFAULTS, mulberry32(11), null, 60), rng = mulberry32(12);
  while (!s.done) answer(s, x => (x < 11 ? 1 : 0), rng, true);
  assert.equal(s.flipped, true);
  const fc = s.attempts.filter(a => a.phase === 'flipcheck');
  assert.equal(fc.length, 4); assert.ok(fc.every(a => a.dpf >= 0.5 && a.dpf < 1 && a.match === 1));
  assert.ok(s.attempts.every(a => a.flipped && a.match === (a.dpf < 11 ? 1 : 0)));
  assert.ok(Math.abs(s.psiSummary.alphaMean - 11) < 0.3);
  assert.equal(s.attempts.filter(a => a.phase === 'ramp' && a.intLo === 2).length, 4);   // first interval shown twice
});

test('not swapped: a genuine very low v50 (1.5 deg/frame) passes the slow check and is not flipped', () => {
  const s = new BayesSession(DEFAULTS, mulberry32(13), null, 60), rng = mulberry32(14);
  while (!s.done) answer(s, x => 0.02 + 0.96 / (1 + Math.exp(6 * (x - 1.5))), rng, false);
  assert.ok(!s.flipped); assert.equal(s.attempts.filter(a => a.phase === 'flipcheck').length, 4);
  assert.ok(s.attempts.every(a => !a.flipped));
  assert.ok(Math.abs(s.psiSummary.alphaMean - 1.5) < 0.4, `${s.psiSummary.alphaMean}`);
});

test('normal observer: no slow check at all', () => {
  const s = new BayesSession(DEFAULTS, mulberry32(15), null, 60), rng = mulberry32(16);
  while (!s.done) answer(s, x => (x < 9 ? 1 : 0), rng, false);
  assert.equal(s.attempts.filter(a => a.phase === 'flipcheck').length, 0); assert.ok(!s.flipped);
});
