import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { firthLogit } from '../js/firth.js';

const cases = JSON.parse(readFileSync(new URL('./fixtures/firth_cases.json', import.meta.url)));
const close = (a, b, rel, abs, msg) =>
  assert.ok(Math.abs(a - b) <= abs + rel * Math.abs(b), `${msg}: got ${a}, expected ${b}`);

for (const c of cases) {
  test(`firth matches independent reference: ${c.name}`, () => {
    const r = firthLogit(c.x, c.y);
    const e = c.expected;
    assert.ok(r.converged, 'converged');
    close(r.b0, e.b0, 1e-6, 1e-7, 'b0');
    close(r.b1, e.b1, 1e-6, 1e-9, 'b1');
    close(r.se0, e.se0, 1e-6, 1e-9, 'se0');
    close(r.se1, e.se1, 1e-6, 1e-11, 'se1');
    close(r.logLik, e.logLik, 1e-8, 1e-6, 'logLik');   // 1e-6: near-separated S22 run, reference optimizer precision
    close(r.penLogLik, e.penLogLik, 1e-8, 1e-6, 'penLogLik');
    if (c.name !== 'all_match') {
      close(r.v50, e.v50, 1e-6, 1e-6, 'v50');
      close(r.v50se, e.v50se, 1e-5, 1e-6, 'v50se');
    }
    if (r.validCurve) {   // profile penalized-likelihood CI (0.1.16); null in the reference = open side
      for (const [got, exp, nm] of [[r.v50lo, e.v50lo_profile, 'v50lo'], [r.v50hi, e.v50hi_profile, 'v50hi']]) {
        if (exp === null) assert.ok(Number.isNaN(got), `${nm} should be open, got ${got}`);
        else close(got, exp, 1e-5, 1e-4, nm);
      }
    }
  });
}

test('invalid curves are flagged', () => {
  const pos = cases.find(c => c.name === 'positive_slope');
  assert.equal(firthLogit(pos.x, pos.y).validCurve, false);
  const all = cases.find(c => c.name === 'all_match');
  assert.equal(firthLogit(all.x, all.y).validCurve, false);
  const typ = cases.find(c => c.name === 'typical_mid');
  assert.equal(firthLogit(typ.x, typ.y).validCurve, true);
});

test('input errors', () => {
  assert.throws(() => firthLogit([1, 1, 1], [0, 1, 0]));
  assert.throws(() => firthLogit([1, 2], [0, 1]));
});

test('profile CI: opt.crit widens the CI; lrAt equals the cut-off at each bound (0.1.28)', async () => {
  const { firthLogit } = await import('../js/firth.js');
  const x = [2, 3, 4, 5, 6, 7, 8, 9, 10, 10.5, 11, 11.5, 12, 12.5, 13, 14], y = [1, 1, 1, 1, 1, 1, 1, 1, 1, 0, 1, 0, 1, 0, 0, 0];
  const a = firthLogit(x, y), b = firthLogit(x, y, { crit: 4.5 });
  assert.ok(b.v50lo < a.v50lo && b.v50hi > a.v50hi);
  assert.ok(Math.abs(b.v50 - a.v50) < 1e-12);
  for (const v of [b.v50lo, b.v50hi]) assert.ok(Math.abs(firthLogit(x, y, { lrAt: v, bounds: false }).lrAt - 4.5) < 1e-6);
  assert.ok(Math.abs(firthLogit(x, y, { lrAt: a.v50, bounds: false }).lrAt) < 1e-9);
});
