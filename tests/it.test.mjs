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
  const { cfg: c } = readConfig('?test=1&itMask=1');
  assert.equal(readConfig('?test=1').cfg.itMask, 4);   // 0.1.65 default: line pieces (same outline as the patch)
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
  assert.throws(() => readConfig('?test=1&itMask=2'));
});

test('IT solid square mask (0.1.61, D68): one black rectangle over the whole figure, no checks, same for both answers', async () => {
  const { ItFigure, itFigureFrom } = await import('../js/it.js');
  const { cfg: c } = readConfig('?test=1&itMask=3');
  for (const shape of [0, 1]) {
    const g = itFigureFrom({ ...c, itShape: shape });
    const drawn = [];
    for (const dir of [1, -1]) {
      const rects = [];
      const ctx = { fillStyle: '#000', setTransform() {}, save() {}, restore() {}, translate() {}, rotate() {}, beginPath() {}, arc() {}, fill() {},
        fillRect(x, y, w, h) { rects.push([this.fillStyle, x, y, w, h].join()); } };
      const fig = Object.create(ItFigure.prototype);
      Object.assign(fig, { o: { fig: g, background: '#fff' } });
      fig._g = () => ctx;
      fig.target(dir); rects.length = 0;
      fig.mask();
      const black = rects.filter(r => r.startsWith('#000,'));
      const big = black.filter(r => Math.abs(Number(r.split(',')[3]) - g.nx * g.cellMm) < 1e-9);
      assert.equal(big.length, 1, 'one rectangle of the patch size');
      assert.ok(black.length <= 4, `no checks drawn (${black.length} black fills)`);   // the rest: fixation mark parts
      drawn.push(rects.join('|'));
    }
    assert.equal(drawn[0], drawn[1]);   // identical whichever leg was longer
  }
});

test('IT line-piece mask (0.1.65, D72): about half black over the patch, reproducible, new per figure, same for both answers', async () => {
  const { ItFigure, itFigureFrom, LINE_MIN, LINE_MAX } = await import('../js/it.js');
  const { cfg: c } = readConfig('?test=1');
  assert.equal(c.itMask, 4);
  assert.throws(() => readConfig('?test=1&itMask=5'));
  const g = itFigureFrom(c), w = g.lineMm, x0 = -g.nx * g.cellMm / 2, y0 = g.noiseTopMm, W = g.nx * g.cellMm, H = g.ny * g.cellMm;
  const black = (pcs, X, Y) => pcs.some(p => {   // point inside a piece (rectangle w x len turned by deg about its centre)
    const t = p.deg * Math.PI / 180, dx = X - p.x, dy = Y - p.y;
    const u = dx * Math.cos(t) + dy * Math.sin(t), v = -dx * Math.sin(t) + dy * Math.cos(t);
    return Math.abs(u) <= w / 2 && Math.abs(v) <= p.len / 2;
  });
  const fake = { o: { fig: g } };
  const shares = [];
  for (let k = 0; k < 20; k++) {
    fake._lines = null;   // what target() does before each figure
    const pcs = ItFigure.prototype.linePieces.call(fake);
    assert.equal(pcs, ItFigure.prototype.linePieces.call(fake));   // same pieces on every frame of one mask
    assert.ok(pcs.every(p => p.len >= LINE_MIN && p.len <= LINE_MAX && p.deg >= 0 && p.deg < 180));
    let b = 0, n = 0;
    for (let i = 0; i < 40; i++) for (let j = 0; j < 40; j++) { n++; if (black(pcs, x0 + (i + 0.5) * W / 40, y0 + (j + 0.5) * H / 40)) b++; }
    shares.push(b / n);
  }
  const mean = shares.reduce((a, v) => a + v, 0) / shares.length;
  assert.ok(mean > 0.45 && mean < 0.65 && Math.min(...shares) > 0.35 && Math.max(...shares) < 0.75, `black shares ${shares.map(v => v.toFixed(2))}`);
  const first = ItFigure.prototype.linePieces.call({ o: { fig: g } }), again = ItFigure.prototype.linePieces.call({ o: { fig: g } });
  assert.deepEqual(first, again);   // the n-th mask of a run is always the same
  // drawing does not depend on which leg was longer
  const drawn = [];
  for (const dir of [1, -1]) {
    const ops = [];
    const ctx = { fillStyle: '#000', setTransform() {}, save() { ops.push('s'); }, restore() { ops.push('r'); }, beginPath() {}, rect() {}, clip() {}, arc() {}, fill() {},
      translate(x, y) { ops.push(`t${x.toFixed(3)},${y.toFixed(3)}`); }, rotate(a) { ops.push(`o${a.toFixed(4)}`); },
      fillRect(x, y, ww, h) { ops.push(`f${this.fillStyle}${x.toFixed(3)},${y.toFixed(3)},${ww.toFixed(3)},${h.toFixed(3)}`); } };
    const fig = Object.create(ItFigure.prototype);
    Object.assign(fig, { o: { fig: g, background: '#fff' } });
    fig._g = () => ctx;
    fig.target(dir); ops.length = 0; fig.mask();
    drawn.push(ops.join('|'));
  }
  assert.equal(drawn[0], drawn[1]);
});
