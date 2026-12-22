// js/it.js (masked inspection time, 0.1.35) against the independent numpy reference tools/it_ref.py
// (fixtures tests/fixtures/it_cases.json), plus the session flow.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { makeItPsi, itEstimate, pCorrect, ItSession } from '../js/it.js';
import { DEFAULTS, readConfig } from '../js/config.js';
import { mulberry32 } from '../js/trials.js';

const F = JSON.parse(readFileSync(new URL('./fixtures/it_cases.json', import.meta.url)));
const cfg = { ...DEFAULTS, ...F.cfg };

test('IT: placement entropies, chosen duration and estimate match tools/it_ref.py', () => {
  for (const c of F.cases) {
    const psi = makeItPsi(cfg);
    for (const [x, y] of c.data) psi.update(x, y);
    const e = psi.expectedEntropies();
    assert.equal(e.length, c.entropies.length);
    for (let i = 0; i < e.length; i++) assert.ok(Math.abs(e[i] - c.entropies[i]) < 1e-8, `entropy ${i}: ${e[i]} vs ${c.entropies[i]}`);
    const n = psi.next();
    assert.ok(n.x === c.nextX || Math.abs(c.entropies[n.index] - c.minEntropy) < 1e-9, `next ${n.x} vs ${c.nextX}`);
    const est = itEstimate(c.data.map(d => d[0]), c.data.map(d => d[1]), cfg);
    for (const k of Object.keys(c.estimate)) {
      assert.ok(Math.abs(est[k] - c.estimate[k]) < 1e-7 * Math.max(1, Math.abs(c.estimate[k])), `${k} ${est[k]} vs ${c.estimate[k]}`);
    }
  }
});

test('IT: model has guess 1/2, 75% at a without lapse, ceiling 1 - lapse', () => {
  assert.equal(pCorrect(5, 5, 3, 0), 0.75);
  assert.ok(Math.abs(pCorrect(0.01, 5, 3, 0.04) - 0.5) < 1e-6);
  assert.ok(Math.abs(pCorrect(1e4, 5, 3, 0.04) - 0.96) < 1e-6);
});

test('IT session (0.1.54): 2 warm-up, 78 main trials (every 16th easy), long side balanced, recovers a simulated IT', () => {
  const { cfg: c } = readConfig('?test=1');
  const rng = mulberry32(7), sim = mulberry32(99);
  const s = new ItSession(c, rng, 60);
  while (!s.done) {
    const t = s.next();
    const correct = sim() < pCorrect(t.itFrames, 7, 4, 0.02);
    s.record({ frameOk: true, rtMs: 800, frames: {}, response: correct === (t.dir === 1) ? 'cw' : 'ccw' });
  }
  const ph = p => s.attempts.filter(a => a.phase === p);
  assert.equal(ph('warmup').length, 2); assert.equal(ph('easy').length, 4); assert.equal(ph('psi').length, 74);
  assert.ok(ph('warmup').every(a => a.itFrames === 24));
  assert.ok(ph('psi').every(a => Number.isInteger(a.itFrames) && a.itFrames >= 1 && a.itFrames <= 30));
  const left = s.attempts.filter(a => a.dir === 1).length;
  assert.ok(Math.abs(left - 40) <= 2, `left ${left}`);   // 0.1.58: balanced per duration, run total 40 +- 2
  const { x, y } = s.fitData();
  const est = itEstimate(x, y, c);
  assert.ok(est.validCurve && est.itLo < 7 && est.itHi > 7, JSON.stringify(est));
});

test('IT session (0.1.58, D65): long side balanced at every duration, run total within 40 +- 2', () => {
  for (const seed of [3, 11, 25, 40]) {
    const { cfg: c } = readConfig('?test=1');
    const s = new ItSession(c, mulberry32(seed), 60), sim = mulberry32(seed + 500);
    while (!s.done) {
      const t = s.next();
      const right = sim() < (t.dir === -1 ? 0.75 : 0.45);   // biased toward answering right
      s.record({ frameOk: true, rtMs: 700, frames: {}, response: right ? 'ccw' : 'cw' });
    }
    const lv = new Map();
    for (const a of s.attempts) lv.set(a.itFrames, (lv.get(a.itFrames) ?? 0) + a.dir);
    for (const [f, d] of lv) assert.ok(Math.abs(d) <= 1, `seed ${seed}: ${f} frames left-right ${d}`);
    const left = s.attempts.filter(a => a.dir === 1).length;
    assert.ok(Math.abs(left - 40) <= 2, `seed ${seed}: left ${left}`);
  }
  const { cfg: c0 } = readConfig('?test=1&itSideBalance=0');   // old behaviour: exact 40/40 over the run
  const s0 = new ItSession(c0, mulberry32(3), 60);
  while (!s0.done) s0.record({ frameOk: true, rtMs: 700, frames: {}, response: 'ccw' });
  assert.equal(s0.attempts.filter(a => a.dir === 1).length, 40);
  assert.throws(() => readConfig('?test=1&itSideBalance=2'));
});

test('IT session: invalid trials are shown again, not counted', () => {
  const { cfg: c } = readConfig('?test=1&itTrials=8&itWarmup=2');
  const s = new ItSession(c, mulberry32(1), 60);
  s.record({ frameOk: false, rtMs: 500, frames: {}, response: 'cw' });   // dropped frame
  let n = 1;
  while (!s.done) { s.record({ frameOk: true, rtMs: 500, frames: {}, response: 'cw' }); n++; }
  assert.equal(n, 11); assert.equal(s.fitData().x.length, 10);
});

test('IT session (0.1.45): a trial with a dropped frame counts at the duration actually shown', () => {
  const { cfg: c } = readConfig('?test=1&itTrials=4&itWarmup=1');
  const s = new ItSession(c, mulberry32(2), 60);
  const t = s.next();
  s.record({ frameOk: true, shownFrames: t.itFrames + 1, rtMs: 500, frames: { gaps: 1 }, response: 'cw' });
  assert.equal(s.attempts[0].valid, true);
  assert.equal(s.fitData().x[0], t.itFrames + 1);
  assert.equal(s.psi.nObs, 1);
});

test('IT noise mask (0.1.59, D66): covers both legs and the bar, new seeded pattern per figure, same within a mask', async () => {
  const { itFigureFrom, ItFigure } = await import('../js/it.js');
  const { cfg: c } = readConfig('?test=1');
  assert.equal(c.itMask, 2);   // 0.1.60 default
  for (const shape of [0, 1]) {
    const g = itFigureFrom({ ...c, itShape: shape });
    const x0 = -g.nx * g.cellMm / 2, x1 = -x0, y0 = g.noiseTopMm, y1 = y0 + g.ny * g.cellMm;
    const a = g.tiltDeg * Math.PI / 180, w = g.lineMm;
    for (const side of [-1, 1]) for (const along of [0, g.longMm]) for (const across of [-w / 2, w / 2]) {
      // leg frame (js/it.js _leg): origin at side*gap/2, -long/2, rotated by -side*tilt; point (across, along)
      const r = -side * a, px = side * g.gapMm / 2 + across * Math.cos(r) - along * Math.sin(r);
      const py = -g.longMm / 2 + across * Math.sin(r) + along * Math.cos(r);
      assert.ok(px > x0 + 1 && px < x1 - 1 && py > y0 + 1 && py < y1 - 1, `shape ${shape} leg corner ${px},${py} outside the mask`);
    }
    assert.ok(-g.longMm / 2 > y0 + 1 && g.gapMm / 2 + w / 2 < x1 - 1, 'cross bar outside the mask');
  }
  const g = itFigureFrom(c);
  const fake = { o: { fig: g } };
  const m1 = ItFigure.prototype.noiseCells.call(fake), m1b = ItFigure.prototype.noiseCells.call(fake);
  assert.equal(m1, m1b);                       // same pattern on every frame of one mask
  fake._noise = null;                          // what target() does
  const m2 = ItFigure.prototype.noiseCells.call(fake);
  assert.notDeepEqual(m1, m2);                 // new pattern after the next figure
  const share = m2.reduce((s, v) => s + v, 0) / m2.length;
  assert.ok(share > 0.4 && share < 0.6, `black share ${share}`);
  const again = ItFigure.prototype.noiseCells.call({ o: { fig: g } });
  assert.deepEqual(again, m1);                 // reproducible: the n-th mask of a run is always the same
  assert.equal(itFigureFrom({ ...c, itMask: 0 }).mask, 0);
  assert.throws(() => readConfig('?test=1&itMask=3'));
});

test('IT solid mask (0.1.60, D67): every pixel of either figure is black under the mask, mask identical for both answers', async () => {
  const { ItFigure, itFigureFrom } = await import('../js/it.js');
  // minimal canvas: records filled rectangles in mm after the transform stack (translate + rotate) of _leg
  class Ctx {
    constructor() { this.m = [1, 0, 0, 1, 0, 0]; this.stack = []; this.rects = []; this.fillStyle = '#000'; this.mode = 'target'; }
    setTransform(a, b, c, d, e, f) { this.m = [a, b, c, d, e, f]; }
    save() { this.stack.push(this.m.slice()); } restore() { this.m = this.stack.pop(); }
    translate(x, y) { const [a, b, c, d, e, f] = this.m; this.m = [a, b, c, d, e + a * x + c * y, f + b * x + d * y]; }
    rotate(t) { const [a, b, c, d, e, f] = this.m, co = Math.cos(t), si = Math.sin(t); this.m = [a * co + c * si, b * co + d * si, -a * si + c * co, -b * si + d * co, e, f]; }
    fillRect(x, y, w, h) { if (this.fillStyle === '#000') this.rects.push({ m: this.m.slice(), x, y, w, h }); }
    beginPath() {} arc() {} fill() {} moveTo() {} lineTo() {} stroke() {}
  }
  const inside = (r, X, Y) => {   // is screen-mm point (X, Y) inside rect r (inverse of its transform)?
    const [a, b, c, d, e, f] = r.m, det = a * d - b * c, x = (d * (X - e) - c * (Y - f)) / det, y = (-b * (X - e) + a * (Y - f)) / det;
    return x >= r.x - 1e-9 && x <= r.x + r.w + 1e-9 && y >= r.y - 1e-9 && y <= r.y + r.h + 1e-9;
  };
  const { cfg: c } = readConfig('?test=1');
  for (const shape of [0, 1]) {
    const g = itFigureFrom({ ...c, itShape: shape, itFix: 0 });
    const masks = [];
    for (const dir of [1, -1]) {
      const ctx = new Ctx();
      const fig = Object.create(ItFigure.prototype);
      Object.assign(fig, { o: { fig: g, background: '#fff' }, ctx, c: { width: 1, height: 1 }, pxPerMm: 1, dpr: 1, fit() {} });
      fig._g = () => { ctx.setTransform(1, 0, 0, 1, 0, 0); return ctx; };
      fig.target(dir); const tgt = ctx.rects.splice(0);
      fig.mask(); const msk = ctx.rects.splice(0);
      masks.push(JSON.stringify(msk.filter(r => r.w > g.cellMm + 0.1)));   // solid parts (checks are cell sized)
      const solid = msk.filter(r => r.w > g.cellMm + 0.1);
      for (const t of tgt) for (let i = 0; i <= 10; i++) for (let j = 0; j <= 10; j++) {
        // sample points of each target rectangle in screen mm
        const x = t.x + t.w * i / 10, y = t.y + t.h * j / 10, [a, b, cc, d, e, f] = t.m;
        const X = a * x + cc * y + e, Y = b * x + d * y + f;
        assert.ok(solid.some(r => inside(r, X, Y)), `shape ${shape} dir ${dir}: figure point ${X.toFixed(2)},${Y.toFixed(2)} not solidly masked`);
      }
    }
    assert.equal(masks[0], masks[1]);   // the solid part does not depend on the answer
  }
});
