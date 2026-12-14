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

test('speed rule: step per 60 Hz frame below half the dot spacing', () => {
  assert.ok(maxStepDeg(DEFAULTS.max) < halfSpacingDeg(DEFAULTS.dots)); // 12 < 15
  assert.doesNotThrow(() => readConfig('?max=899'));
  assert.throws(() => readConfig('?max=900'), /half the dot spacing/);
  assert.throws(() => readConfig('?dots=24'), /half the dot spacing/); // 12 > 7.5
});
