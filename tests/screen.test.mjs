import { test } from 'node:test';
import assert from 'node:assert/strict';
import { androidLookup, androidPxPerMm, iphoneKey, IPHONE_CSS_PPI } from '../js/screensize.js';
import { readConfig, DEFAULTS, maxStepDeg, halfSpacingDeg } from '../js/config.js';

test('Galaxy S22 lookup and scale', () => {
  for (const m of ['SM-S901B', 'SM-S901U1', 'SM-S901E/DS']) assert.equal(androidLookup(m).name, 'Galaxy S22');
  assert.equal(androidLookup('SM-S908B'), null);
  const e = androidLookup('SM-S901B');
  // default 360x780 CSS: 5 cm should be 50 * 360*425/1080/25.4 = 278.9 CSS px
  assert.ok(Math.abs(50 * androidPxPerMm(e, 360, 780) - 278.9) < 0.1);
  // screen zoom changes CSS width; physical mm per CSS px follows
  assert.ok(Math.abs(androidPxPerMm(e, 412, 892) / androidPxPerMm(e, 360, 780) - 412 / 360) < 1e-12);
});

test('iPhone keys', () => {
  assert.equal(iphoneKey(844, 390, 3), '390x844@3');
  assert.equal(IPHONE_CSS_PPI['390x844@3'], 153.3);
});

test('speed rule: step per 120 Hz frame below half the dot spacing', () => {
  assert.ok(maxStepDeg(DEFAULTS.max) < halfSpacingDeg(DEFAULTS.dots)); // 7 < 15
  assert.doesNotThrow(() => readConfig('?max=1799'));
  assert.throws(() => readConfig('?max=1800'), /half the dot spacing/);
  assert.throws(() => readConfig('?max=900&ruleHz=60'), /half the dot spacing/);
  assert.throws(() => readConfig('?max=1000&dots=24'), /half the dot spacing/); // 8.3 > 7.5
});

test('stimulus geometry: 10 rings x 12 dots, 30 deg within ring, 15 deg between rings', async () => {
  globalThis.window ??= {};
  const { wheelGeometry, RINGS, DOTS_PER_RING } = await import('../js/wheel.js');
  const g = wheelGeometry();
  assert.equal(g.length, 120); assert.equal(DOTS_PER_RING, DEFAULTS.dots);
  const ang = p => (Math.atan2(p.y, p.x) * 180 / Math.PI + 360) % 360;
  assert.ok(Math.abs(((ang(g[1]) - ang(g[0]) + 360) % 360) - 30) < 1e-9);
  assert.ok(Math.abs(((ang(g[12]) - ang(g[0]) + 360) % 360) - 15) < 1e-9);
  const outer = Math.max(...g.map(p => Math.hypot(p.x, p.y) + p.r));
  assert.ok(Math.abs(outer - 1) < 1e-12);
  for (let k = 1; k < RINGS.length; k++) assert.ok(RINGS[k][0] > RINGS[k - 1][0] && RINGS[k][1] > RINGS[k - 1][1]);
});
