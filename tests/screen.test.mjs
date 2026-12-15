import { test } from 'node:test';
import assert from 'node:assert/strict';
import { androidLookup, androidPxPerMm, iphoneKey, IPHONE_CSS_PPI } from '../js/screensize.js';
import { readConfig, DEFAULTS, halfSpacingDeg } from '../js/config.js';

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
  assert.equal(halfSpacingDeg(DEFAULTS.dots), 15);   // absolute ceiling, deg/frame (IntervalSession.ceiling)
  assert.doesNotThrow(() => readConfig('?stim=0&rampStart=14.9'));
  assert.throws(() => readConfig('?stim=0&rampStart=15'), /half the dot spacing/);
  assert.throws(() => readConfig('?rampStart=9'), /half the dot spacing/);           // grating: 18 deg period
  assert.doesNotThrow(() => readConfig('?rampStart=8.9'));
  assert.throws(() => readConfig('?rampStart=8&dots=24'), /half the dot spacing/); // 7.5 deg ceiling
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

test('0.1.31 stimuli: grating default (20 cycles, ceiling 9 deg/frame), dot wheel with stim=0, speeds scaled by period', () => {
  const g = readConfig('').cfg, d = readConfig('?stim=0').cfg;
  assert.equal(g.stim, 1); assert.equal(g.dots, 20); assert.equal(halfSpacingDeg(g.dots), 9);
  assert.equal(d.dots, 12); assert.equal(halfSpacingDeg(d.dots), 15);
  for (const k of ['rampStart', 'rampWidth', 'denseBelow', 'denseAbove', 'denseHalf', 'psiMinX', 'psiStep', 'psiAlphaMin',
    'psiAlphaMax', 'psiAlphaStep', 'flipLo', 'flipHi', 'highAbove', 'highMinWidth']) {
    assert.equal(d[k], DEFAULTS[k], k);
    assert.ok(Math.abs(g[k] - DEFAULTS[k] * 0.6) < 1e-9, k);           // 18 / 30
  }
  assert.ok(Math.abs(g.psiBetaMax - DEFAULTS.psiBetaMax / 0.6) < 1e-6);
  assert.equal(g.rampStart, 1.2);
  // the same speeds in pattern periods per frame
  assert.ok(Math.abs(g.rampStart / 18 - d.rampStart / 30) < 1e-12);
  // URL values are taken as given, not scaled
  assert.equal(readConfig('?rampStart=2').cfg.rampStart, 2);
  assert.throws(() => readConfig('?stim=7'), /unknown stimulus/);
});

test('0.1.31 grating: 20 luminance cycles per turn, sinusoidal', async () => {
  globalThis.window ??= {};
  const { gratingLum, GRATING } = await import('../js/wheel.js');
  assert.equal(GRATING.cycles, 20);
  const N = 3600, v = Array.from({ length: N }, (_, i) => gratingLum(2 * Math.PI * i / N));
  const amp = h => Math.hypot(...[Math.cos, Math.sin].map(f => v.reduce((s, x, i) => s + x * f(2 * Math.PI * h * i / N), 0) * 2 / N));
  assert.ok(Math.abs(amp(20) - 0.5) < 1e-9);
  for (const h of [10, 19, 21, 40, 60]) assert.ok(amp(h) < 1e-9, `harmonic ${h}`);
  // period 18 deg: luminance repeats every 18 deg, and is mirrored at 9 deg (half a period = darkest)
  assert.ok(Math.abs(gratingLum(Math.PI / 10) - gratingLum(0)) < 1e-12);
  assert.ok(Math.abs(gratingLum(Math.PI / 20)) < 1e-12);
});

test('0.1.34 dim mode: lum scales the grating, contrast stays', async () => {
  globalThis.window ??= {};
  const { gratingLum, GRATING } = await import('../js/wheel.js');
  const g = { ...GRATING, lum: 0.05 };
  const hi = gratingLum(0, g), lo = gratingLum(Math.PI / 20, g);
  assert.ok(Math.abs(hi - 0.05) < 1e-12 && Math.abs(lo) < 1e-12);         // black to 5% white: Michelson 1
  assert.equal(readConfig('?lum=0.05').cfg.lum, 0.05);
  assert.throws(() => readConfig('?lum=0')); assert.throws(() => readConfig('?lum=2'));
});
