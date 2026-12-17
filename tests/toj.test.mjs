// js/toj.js (temporal order judgement, 0.1.49) against the independent numpy reference tools/toj_ref.py
// (fixtures tests/fixtures/toj_cases.json), plus the session flow.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { makeTojPsi, tojEstimate, tojResult, tojAbsEstimate, makeTojAbsPsi, pLeft, pAbs, TojSession } from '../js/toj.js';
import { DEFAULTS, readConfig } from '../js/config.js';
import { mulberry32 } from '../js/trials.js';

const F = JSON.parse(readFileSync(new URL('./fixtures/toj_cases.json', import.meta.url)));
const cfg = { ...DEFAULTS, ...F.cfg };

test('TOJ: placement entropies, chosen SOA per sign and estimate match tools/toj_ref.py', () => {
  for (const c of F.cases) {
    const psi = makeTojPsi(cfg);
    for (const [s, y] of c.data) psi.update(s, y);
    const e = psi.expectedEntropies();
    assert.equal(e.length, c.entropies.length);
    for (let i = 0; i < e.length; i++) assert.ok(Math.abs(e[i] - c.entropies[i]) < 1e-8, `entropy ${i}: ${e[i]} vs ${c.entropies[i]}`);
    for (const sg of [1, -1]) {
      const n = psi.next(sg);
      const ref = c.next[String(sg)], iRef = psi.xs.indexOf(ref);
      assert.ok(n.x === ref || Math.abs(e[n.index] - e[iRef]) < 1e-9, `next(${sg}) ${n.x} vs ${ref}`);
      assert.equal(Math.sign(n.x), sg);
    }
    const est = tojEstimate(c.data.map(d => d[0]), c.data.map(d => d[1]), cfg);
    for (const k of Object.keys(c.estimate)) {
      assert.ok(Math.abs(est[k] - c.estimate[k]) < 1e-7 * Math.max(1, Math.abs(c.estimate[k])), `${k} ${est[k]} vs ${c.estimate[k]}`);
    }
  }
});

test('TOJ: model is 1/2 at the PSS, 3/4 at PSS + JND without lapse, floor/ceiling lapse/2', () => {
  assert.equal(pLeft(2, 4, 2, 0), 0.5);
  assert.ok(Math.abs(pLeft(6, 4, 2, 0) - 0.75) < 1e-12);
  assert.ok(Math.abs(pLeft(-2, 4, 2, 0) - 0.25) < 1e-12);
  assert.ok(Math.abs(pLeft(1e4, 3, 0, 0.04) - 0.98) < 1e-9);
  assert.ok(Math.abs(pLeft(-1e4, 3, 0, 0.04) - 0.02) < 1e-9);
});

test('TOJ session (JND/PSS placement, 80 trials): 4 warm-up, 76 main (every 8th easy), sides balanced, recovers a simulated JND and PSS', () => {
  const { cfg: c } = readConfig('?test=2&tojTrials=76');
  const s = new TojSession(c, mulberry32(7), 60, makeTojPsi), sim = mulberry32(99);
  while (!s.done) {
    const t = s.next();
    const left = sim() < pLeft(t.soa, 5, 1.5, 0.02);
    s.record({ frameOk: true, rtMs: 800, frames: {}, response: left ? 'cw' : 'ccw' });
  }
  const ph = p => s.attempts.filter(a => a.phase === p);
  assert.equal(ph('warmup').length, 4); assert.equal(ph('easy').length, 9); assert.equal(ph('psi').length, 67);
  assert.ok([...ph('warmup'), ...ph('easy')].every(a => a.tojFrames === 15));
  assert.ok(s.attempts.every(a => Number.isInteger(a.soa) && a.soa !== 0 && Math.abs(a.soa) <= 20 && Math.sign(a.soa) === a.dir));
  const nLeft = s.attempts.filter(a => a.dir === 1).length;
  assert.equal(nLeft, 40);
  const { x, y, signed, left } = s.fitData();
  assert.deepEqual(signed, s.attempts.map(a => a.soa));
  assert.deepEqual(x, s.attempts.map(a => Math.abs(a.soa)));
  const est = tojEstimate(signed, left, c);
  assert.ok(est.validCurve && est.jndLo < 5 && est.jndHi > 5, JSON.stringify(est));
  assert.ok(est.pssLo < 1.5 && est.pssHi > 1.5, JSON.stringify(est));
});

test('TOJ session: match = correct order; shown SOA keeps the sign; invalid trials shown again', () => {
  const { cfg: c } = readConfig('?test=2&tojTrials=6&tojWarmup=2');
  const s = new TojSession(c, mulberry32(3), 60);
  const t = s.next();
  s.record({ frameOk: true, shownFrames: t.tojFrames + 1, rtMs: 500, frames: {}, response: t.dir === 1 ? 'cw' : 'ccw' });
  assert.equal(s.attempts[0].match, 1);
  assert.equal(s.fitData().signed[0], t.dir * (t.tojFrames + 1));
  assert.equal(s.fitData().x[0], t.tojFrames + 1);
  s.record({ frameOk: false, rtMs: 500, frames: {}, response: 'cw' });
  let n = 2;
  while (!s.done) { s.record({ frameOk: true, rtMs: 500, frames: {}, response: 'ccw' }); n++; }
  assert.equal(n, 9); assert.equal(s.fitData().x.length, 8);
});

test('config: ?test=2 accepted, bad TOJ values refused, test 3 unknown', () => {
  assert.equal(readConfig('?test=2').cfg.test, 2);
  assert.throws(() => readConfig('?test=2&tojMaxFrames=1.5'));
  assert.throws(() => readConfig('?test=3'));
});

test('TOJ CSV: test = toj, signed SOA planned and shown, JND / PSS columns, IT and wheel columns blank', async () => {
  const { trialRows, TRIAL_COLS, toCsv } = await import('../js/csv.js');
  const { cfg: c } = readConfig('?test=2&tojTrials=30&tojWarmup=2');
  const s = new TojSession(c, mulberry32(5), 60), sim = mulberry32(6);
  while (!s.done) {
    const t = s.next();
    s.record({ frameOk: true, shownFrames: t.tojFrames, stimMs: t.tojFrames * 1000 / 60, rtMs: 700, frames: {},
      response: sim() < pLeft(t.soa, 4, 0, 0.02) ? 'cw' : 'ccw' });
  }
  const { signed, left } = s.fitData();
  const fit = { ...tojEstimate(signed, left, c), hz: 60 };
  const meta = { sessionId: 's', userId: 'u', deviceId: 'd', appVersion: 'v', startedAt: 'x', protocol: '{}', calibHz: 60 };
  const rows = trialRows(meta, s.attempts, fit);
  for (const r of rows) {
    assert.equal(r.test, 'toj');
    assert.equal(r.toj_soa_shown_frames, r.toj_soa_frames);
    assert.equal(r.first_side, r.toj_soa_frames > 0 ? 'left' : 'right');
    assert.ok(Math.abs(r.toj_soa_shown_ms - r.toj_soa_frames * 1000 / 60) < 1e-9);
    assert.equal(r.toj_jnd_frames, fit.jnd); assert.ok(Math.abs(r.toj_jnd_ms - fit.jnd * 1000 / 60) < 1e-9);
    for (const k of ['it_frames', 'it_frames_shown', 'it_est_frames', 'long_side', 'psi_v50_mean_dpf', 'v50_dpf']) assert.equal(r[k], undefined, k);
  }
  assert.equal(toCsv(TRIAL_COLS, rows).split('\r\n')[0].split(',').length, TRIAL_COLS.length);
});

test('TOJ offset mode (0.1.50): config, on-time per trial within the jitter, CSV mode column', async () => {
  const { trialRows } = await import('../js/csv.js');
  const { cfg: c } = readConfig('?test=2&tojMode=1&tojTrials=10&tojWarmup=2');
  assert.throws(() => readConfig('?test=2&tojMode=2'));
  const s = new TojSession(c, mulberry32(4), 60);
  while (!s.done) s.record({ frameOk: true, rtMs: 500, frames: {}, response: s.next().dir === 1 ? 'cw' : 'ccw' });
  assert.ok(s.attempts.every(a => a.tojOnMs >= 600 && a.tojOnMs <= 900));
  const rows = trialRows({ calibHz: 60 }, s.attempts, { units: 'tojframes', hz: 60 });
  assert.ok(rows.every(r => r.toj_mode === 1 && r.toj_on_ms === s.attempts[0].tojOnMs || r.toj_mode === 1));
  const s0 = new TojSession(readConfig('?test=2').cfg, mulberry32(4), 60);
  assert.equal(s0.next().tojOnMs, undefined);
});

test('TOJ 0.1.52: one-parameter curve on |SOA|: placement entropies, chosen |SOA| and estimate match tools/toj_ref.py', () => {
  for (const c of F.absCases) {
    const psi = makeTojAbsPsi(cfg);
    for (const [x, y] of c.data) psi.update(x, y);
    const e = psi.expectedEntropies();
    assert.equal(e.length, c.entropies.length);
    for (let i = 0; i < e.length; i++) assert.ok(Math.abs(e[i] - c.entropies[i]) < 1e-8, `entropy ${i}: ${e[i]} vs ${c.entropies[i]}`);
    const n = psi.next(), iRef = psi.xs.indexOf(c.next);
    assert.ok(n.x === c.next || Math.abs(e[n.index] - e[iRef]) < 1e-9, `next ${n.x} vs ${c.next}`);
    const est = tojAbsEstimate(c.data.map(d => d[0]), c.data.map(d => d[1]), cfg);
    for (const k of Object.keys(c.estimate)) {
      assert.ok(Math.abs(est[k] - c.estimate[k]) < 1e-7 * Math.max(1, Math.abs(c.estimate[k])), `${k} ${est[k]} vs ${c.estimate[k]}`);
    }
  }
});

test('TOJ 0.1.52: pAbs = 1/2 at 0, 3/4 at T without lapse, equals pLeft with PSS 0 for the correct side', () => {
  assert.equal(pAbs(0, 3, 0), 0.5);
  assert.ok(Math.abs(pAbs(3, 3, 0) - 0.75) < 1e-12);
  assert.ok(Math.abs(pAbs(1e4, 3, 0.04) - 0.98) < 1e-9);
  for (const x of [1, 2, 5, 13]) assert.ok(Math.abs(pAbs(x, 4, 0.03) - pLeft(x, 4, 0, 0.03)) < 1e-12);
});

test('TOJ 0.1.52: 40 trials (4 warm-up, 4 easy, 32 Psi), placement on |SOA| 1-20, recovers a simulated threshold', () => {
  const { cfg: c } = readConfig('?test=2');
  const s = new TojSession(c, mulberry32(11), 60), sim = mulberry32(12);
  while (!s.done) { const t = s.next(); s.record({ frameOk: true, rtMs: 1, frames: {}, response: sim() < pLeft(t.soa, 4, 0, 0.02) ? 'cw' : 'ccw' }); }
  const ph = p => s.attempts.filter(a => a.phase === p).length;
  assert.equal(s.attempts.length, 40); assert.equal(ph('warmup'), 4); assert.equal(ph('easy'), 4); assert.equal(ph('psi'), 32);
  assert.ok(s.attempts.every(a => a.tojFrames >= 1 && a.tojFrames <= 20 && Number.isInteger(a.tojFrames)));
  assert.equal(s.attempts.filter(a => a.dir === 1).length, 20);
  assert.ok(s.attempts.filter(a => a.phase === 'psi').every(a => Number.isFinite(a.psiMean) && a.psiPss === undefined));
  const d = s.fitData(), r = tojResult(d.x, d.y, d.signed, d.left, c);
  const e = tojAbsEstimate(d.x, d.y, c);
  assert.equal(r.thr, e.thr); assert.equal(r.thrLo, e.thrLo); assert.equal(r.thrHi, e.thrHi);
  assert.equal(r.units, 'tojframes'); assert.equal(r.measure, 'abs75toj'); assert.equal(r.slope, undefined);
  assert.ok(Number.isFinite(r.jnd) && Number.isFinite(r.pss));   // secondary fit kept
  // true |SOA| at 75% correct for JND 4, PSS 0 = 4
  assert.ok(r.validCurve && r.thrLo < 4 && r.thrHi > 4, JSON.stringify(r));
});

test('TOJ 0.1.52 CSV: threshold columns filled, slope blank', async () => {
  const { trialRows } = await import('../js/csv.js');
  const { cfg: c } = readConfig('?test=2');
  const s = new TojSession(c, mulberry32(21), 60), sim = mulberry32(22);
  while (!s.done) { const t = s.next(); s.record({ frameOk: true, shownFrames: t.tojFrames, rtMs: 1, frames: {}, response: sim() < pLeft(t.soa, 3, 0, 0.02) ? 'cw' : 'ccw' }); }
  const d = s.fitData(), fit = { ...tojResult(d.x, d.y, d.signed, d.left, c), hz: 60 };
  const rows = trialRows({ calibHz: 60 }, s.attempts, fit);
  assert.ok(rows.every(r => r.toj_thr_frames === fit.thr && r.toj_thr_slope === undefined && r.toj_thr_lapse === fit.lapse));
});
