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
  assert.deepEqual(s.fitData().x, s.attempts.filter(a => a.valid && a.phase !== 'high').map(a => a.dpf));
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
