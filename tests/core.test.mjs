import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildSchedule, Session, IntervalSession, BayesSession, mulberry32, speedLevels } from '../js/trials.js';
import { frameStats } from '../js/framestats.js';
import { parseQrPayload, cleanId } from '../js/qrpayload.js';
import { toCsv, trialRows, TRIAL_COLS } from '../js/csv.js';
import { DEFAULTS, readConfig } from '../js/config.js';

// fixed level schedule (protocol up to 0.1.16; buildSchedule kept for piloting / tests)
const cfg = { ...DEFAULTS, min: 480, max: 1200, levels: 10, reps: 5 };

test('schedule: 50 trials, 10 levels x 5, directions balanced per level', () => {
  for (let seed = 1; seed < 200; seed++) {
    const s = buildSchedule(cfg, mulberry32(seed));
    assert.equal(s.length, 50);
    const lv = speedLevels(cfg.min, cfg.max, 10);
    assert.equal(lv[0], 480); assert.equal(lv[9], 1200);   // 80-200 rpm (0.1.14)
    for (const v of lv) {
      const at = s.filter(t => t.speed === v);
      assert.equal(at.length, 5);
      const cw = at.filter(t => t.dir === 1).length;
      assert.ok(cw === 2 || cw === 3, `cw=${cw}`);
    }
    assert.deepEqual(s.map(t => t.index), Array.from({ length: 50 }, (_, i) => i + 1));
  }
});

test('schedule is reproducible from seed', () => {
  assert.deepEqual(buildSchedule(cfg, mulberry32(7)), buildSchedule(cfg, mulberry32(7)));
  assert.notDeepEqual(buildSchedule(cfg, mulberry32(7)), buildSchedule(cfg, mulberry32(8)));
});

test('session: match scoring and requeue rules', () => {
  const sched = [{ index: 1, speed: 100, dir: 1 }, { index: 2, speed: 200, dir: -1 }];
  const s = new Session(sched, { maxRepeats: 2, maxExtra: 25 });
  let r = s.record({ response: 'cw', frameOk: true });
  assert.equal(r.match, 1); assert.equal(r.valid, true); assert.equal(r.final, true);
  r = s.record({ response: 'timeout', frameOk: true });
  assert.equal(r.valid, false); assert.equal(r.reason, 'timeout'); assert.equal(r.match, null);
  assert.equal(s.next().index, 2); assert.equal(s.next().attempt, 2);
  r = s.record({ response: 'cw', frameOk: false });
  assert.equal(r.reason, 'dropped_frames'); assert.equal(r.match, 0); assert.equal(r.requeued, true);
  r = s.record({ response: 'aborted', frameOk: true });
  assert.equal(r.attempt, 3); assert.equal(r.requeued, false); assert.equal(r.final, true);
  assert.ok(s.done);
  assert.deepEqual(s.fitData(), { x: [100], y: [1] });
});

test('session: global repeat cap', () => {
  const sched = Array.from({ length: 5 }, (_, i) => ({ index: i + 1, speed: 100, dir: -1 }));
  const s = new Session(sched, { maxRepeats: 2, maxExtra: 3 });
  let n = 0;
  while (!s.done) { s.record({ response: 'timeout', frameOk: true }); n++; }
  assert.equal(n, 8);
  const r = new Session([{ index: 1, speed: 1, dir: -1 }], { maxRepeats: 2, maxExtra: 9 });
  assert.equal(r.record({ response: 'ccw', frameOk: true }).match, 1);
});

test('frame stats: dropped frames and 60 Hz gaps', () => {
  const ts = [0, 16.7, 33.4, 66.8, 83.5, 100.2];
  const f = frameStats(ts, 16.7, 25);
  assert.equal(f.nFrames, 6); assert.equal(f.dropped, 1); assert.equal(f.gaps, 1);
  assert.ok(Math.abs(f.medianMs - 16.7) < 1e-9);
  const t120 = Array.from({ length: 13 }, (_, i) => i * 8.333);
  t120.splice(5, 1); // one missed 120 Hz frame: interval 16.7 ms, still within 60 Hz
  const g = frameStats(t120, 8.333, 25);
  assert.equal(g.dropped, 1); assert.equal(g.gaps, 0);
});

test('QR payloads', () => {
  assert.equal(parseQrPayload(' SUBJ-0042 '), 'SUBJ-0042');
  assert.equal(parseQrPayload('https://x.org/g?study=W&pid=SUBJ-0042&token=z'), 'SUBJ-0042');
  assert.equal(parseQrPayload('{"pid":"S_1","url":"https://x"}'), 'S_1');
  assert.equal(parseQrPayload('bad id with spaces'), null);
  assert.equal(parseQrPayload('{oops'), null);
  assert.equal(cleanId(''), null);
  assert.equal(cleanId('a'.repeat(65)), null);
});

test('CSV quoting and columns', () => {
  const csv = toCsv(['a', 'b', 'c'], [{ a: 'x,y', b: 'he said "hi"', c: NaN }, { a: 1.123456789012, b: true, c: null }]);
  assert.equal(csv, 'a,b,c\r\n"x,y","he said ""hi""",\r\n1.12345679,1,\r\n');
  const rows = trialRows({ sessionId: 's', userId: 'u' }, [{ order: 1, index: 3, attempt: 1, speed: 60, dir: -1,
    response: 'ccw', match: 1, valid: true, reason: '', frames: { nFrames: 10 } }], { n: 1, warnings: ['w1', 'w2'] });
  assert.equal(rows[0].true_dir, 'ccw'); assert.equal(rows[0].fit_warnings, 'w1; w2');
  assert.equal(toCsv(TRIAL_COLS, rows).split('\r\n')[0].split(',').length, TRIAL_COLS.length);
  // 0.1.17: fit in deg/frame, rpm secondary from the run's Hz
  const r2 = trialRows({}, [{ dpf: 11, speed: 1320, intLo: 11, intHi: 12, valid: true }], { units: 'dpf', hz: 120, v50: 11.5, v50lo: 11, v50hi: NaN });
  assert.equal(r2[0].speed_dpf, 11); assert.equal(r2[0].speed_rpm, 220); assert.equal(r2[0].v50_dpf, 11.5);
  assert.equal(r2[0].v50_rpm, 230); assert.equal(r2[0].v50_lo_rpm, 220); assert.equal(r2[0].v50_hi_rpm, undefined);
});

test('config overrides from URL', () => {
  const { cfg: c, overrides } = readConfig('?rampStart=4&denseA=20&junk=1');
  assert.equal(c.rampStart, 4); assert.equal(c.denseA, 20); assert.deepEqual(overrides, { rampStart: 4, denseA: 20 });
  assert.throws(() => readConfig('?rampWidth=0'));
  assert.throws(() => readConfig('?stim=0&rampStart=15'));   // 15 deg per frame = half the dot spacing
  assert.throws(() => readConfig('?rampStart=9'));            // grating (default): 9 = half the 18 deg period
});

test('frameStats: maxGapFrame = frame that ends the longest interval', () => {
  const ts = [0, 16.7, 33.4, 66.8, 83.5];          // frame 4 comes one frame late
  assert.equal(frameStats(ts, 16.7, 25).maxGapFrame, 4);
  assert.equal(frameStats([0, 33.4, 50.1], 16.7, 25).maxGapFrame, 2);   // drop at stimulus onset
  assert.equal(frameStats([0], 16.7, 25).maxGapFrame, null);
});

// 0.1.17 interval protocol (Barna 2026-12-14), all protocol values in deg/frame
const ok = { frameOk: true, rtMs: 500, frames: {} };
const runStep = (s, tipDpf) => { const t = s.next(); return s.record({ ...ok, response: (t.dpf < tipDpf) === (t.dir === 1) ? 'cw' : 'ccw' }); };
const interimFit = async () => { const { firthLogit } = await import('../js/firth.js');
  return (x, y) => ({ v50: firthLogit(x, y, { ci: false }).v50 }); };

test('interval protocol: ramp 2 wheels per 1 deg/frame interval, steps uniform inside, directions balanced', async () => {
  const s = new IntervalSession(DEFAULTS, mulberry32(3), await interimFit(), 120);
  while (!s.done) runStep(s, 11);                        // deterministic observer: reverses from 11 deg/frame
  const ramp = s.attempts.filter(a => a.phase === 'ramp');
  const ints = [...new Set(ramp.map(a => a.intLo))];
  assert.deepEqual(ints, [2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);
  for (const lo of ints.slice(0, -1)) {
    const at = ramp.filter(a => a.intLo === lo);
    assert.equal(at.length, 2); assert.equal(at.filter(a => a.dir === 1).length, 1);
    assert.ok(at.every(a => a.dpf >= lo && a.dpf < lo + 1 && a.match === 1));
  }
  assert.ok(s.attempts.every(a => Math.abs(a.speed - a.dpf * 120) < 1e-9));   // deg/s = deg/frame x Hz
  assert.deepEqual(s.tip, [11, 12]);                     // no wheel matches in 11-12
  assert.deepEqual(s.windowA, [10, 13]);
  const A = s.attempts.filter(a => a.phase === 'denseA'), B = s.attempts.filter(a => a.phase === 'denseB');
  assert.equal(A.length, 15); assert.equal(B.length, 15);
  assert.ok(A.every(a => a.dpf >= 10 && a.dpf <= 13));
  assert.ok(Math.abs(s.interimV50 - 11) < 0.5, `interim ${s.interimV50}`);
  assert.ok(B.every(a => Math.abs(a.dpf - (s.windowB[0] + 0.75)) <= 0.75 + 1e-9));
  const H = s.attempts.filter(a => a.phase === 'high');
  assert.equal(H.length, 6); assert.equal(s.attempts.length, ramp.length + 36 + DEFAULTS.probe);
  assert.ok(H.every(a => a.dpf >= s.windowHigh[0] && a.dpf < 15 && a.match === 0));
  assert.ok(Math.abs(s.windowHigh[0] - (s.interimV50 + 1)) < 0.6);
  assert.deepEqual(s.fitData().x, s.attempts.filter(a => a.valid && !['high', 'probe'].includes(a.phase)).map(a => a.dpf));
  const rows = trialRows({}, s.attempts, {});
  assert.equal(rows[0].high_n, 6); assert.equal(rows[0].high_match_share, 0);
  const s2 = new IntervalSession(DEFAULTS, mulberry32(3), await interimFit(), 120);
  while (!s2.done) runStep(s2, 11);
  assert.deepEqual(s2.attempts.map(a => a.dpf), s.attempts.map(a => a.dpf));   // reproducible from the seed
});

test('interval protocol: some non-match -> 2 confirm wheels (>= 3/4 moves on); none matched -> tipping interval', () => {
  const s = new IntervalSession(DEFAULTS, mulberry32(5), null, 120);
  let k = 0;
  const step = (tip, lapseAt) => { const t = s.next(); const m = !(k++ === lapseAt) && t.dpf < tip;
    return s.record({ ...ok, response: m === (t.dir === 1) ? 'cw' : 'ccw' }); };
  step(1e9, 0); step(1e9, 0);
  assert.equal(s.queue.length, 2); assert.equal(s.lo, 2);         // confirm wheels in the same interval
  step(1e9, 0); step(1e9, 0);
  assert.equal(s.lo, 3); assert.equal(s.stage, 'ramp');
  step(0, -1); step(0, -1);                                       // 0/2 -> tip at once
  assert.equal(s.stage, 'denseA'); assert.deepEqual(s.tip, [3, 4]); assert.deepEqual(s.windowA, [2, 5]);
  while (s.stage === 'denseA') step(0, -1);
  assert.equal(s.stage, 'denseB'); assert.deepEqual(s.windowB, [2.75, 4.25]);   // no interim fit: tip centre
  while (s.stage === 'denseB') step(0, -1);
  assert.equal(s.stage, 'high'); assert.equal(s.windowHigh[0], 5.25);            // no fit: window B top + 1
});

test('interval protocol: absolute ceiling = half the dot spacing per frame at the measured refresh rate', () => {
  for (const hz of [115.3, 120, 124.7]) {
    const s = new IntervalSession(DEFAULTS, mulberry32(6), null, hz);
    let lapses = 2;   // two non-matches in the first interval -> false tip at 2-3, then the observer matches everything
    while (!s.done && s.attempts.length < 400) { const t = s.next(); const m = !(lapses-- > 0);
      s.record({ ...ok, response: m === (t.dir === 1) ? 'cw' : 'ccw' }); }
    assert.equal(s.resumes, 1);
    assert.equal(s.ceiling, 15);                                 // 12 dots: 30 deg spacing
    assert.ok(s.attempts.filter(a => a.phase !== 'probe').every(a => a.dpf < 15 && a.speed < 15 * hz), `hz ${hz}`);
    assert.ok(s.attempts.filter(a => a.phase === 'probe').every(a => a.dpf === 15 && a.frameLocked));
    assert.equal(s.tip[0], 14); assert.equal(s.tip[1], s.ceilingSpeed);
  }
  // a new refresh rate (re-check after a pause) re-scales the wheels not yet shown
  const s = new IntervalSession(DEFAULTS, mulberry32(8), null, 120);
  s.setHz(118); assert.ok(s.queue.every(t => Math.abs(t.speed - t.dpf * 118) < 1e-9));
  assert.throws(() => s.setHz(0));
});

test('interval protocol: invalid wheels are re-queued inside the interval and do not count', () => {
  const s = new IntervalSession(DEFAULTS, mulberry32(7), null, 120);
  const t = s.next();
  s.record({ ...ok, frameOk: false, response: t.dir === 1 ? 'cw' : 'ccw' });
  assert.equal(s.queue.length, 2); assert.equal(s.queue[1].dpf, t.dpf); assert.equal(s.queue[1].attempt, 2);
  runStep(s, 1e9); runStep(s, 1e9);
  assert.equal(s.lo, 3);
});

test('Firth fit in rpm = fit in deg/s rescaled (b1 x 6, v50 / 6)', async () => {
  const { firthLogit } = await import('../js/firth.js');
  const x = [120, 120, 280, 280, 440, 440, 600, 600, 760, 760, 840, 840], y = [1, 1, 1, 1, 1, 0, 1, 0, 0, 1, 0, 0];
  const d = firthLogit(x, y), r = firthLogit(x.map(v => v / 6), y);
  assert.ok(Math.abs(r.b0 - d.b0) < 1e-6 && Math.abs(r.b1 - 6 * d.b1) < 1e-6);
  assert.ok(Math.abs(r.v50 - d.v50 / 6) < 1e-6 && Math.abs(r.v50lo - d.v50lo / 6) < 1e-6);
});

test('missedInARow counts trailing missed frames (0.1.25 refresh_drop)', async () => {
  const { missedInARow } = await import('../js/framestats.js');
  const t120 = Array.from({ length: 10 }, (_, i) => i * 8.33);
  assert.equal(missedInARow(t120, 12.5), 0);
  const drop = [...t120, 91.6, 108.3, 125];   // three 16.7 ms intervals
  assert.equal(missedInARow(drop, 12.5), 3);
  assert.equal(missedInARow([...drop, 133.3], 12.5), 0);
  assert.equal(missedInARow([0], 12.5), 0); assert.equal(missedInARow([], 12.5), 0);
});

test('0.1.32 leak check: probe wheels at exactly half the period, balanced, frame-locked, outside the fit', () => {
  for (const [Cls, stim] of [[BayesSession, 1], [IntervalSession, 0]]) {
    const cfg = readConfig(`?stim=${stim}`).cfg, half = 180 / cfg.dots;
    const s = new Cls(cfg, mulberry32(4), null, 60);
    while (!s.done) { const t = s.next(); s.record({ ...ok, response: (t.dpf < half * 0.7) === (t.dir === 1) ? 'cw' : 'ccw' }); }
    const P = s.attempts.filter(a => a.phase === 'probe');
    assert.equal(P.length, cfg.probe); assert.equal(P.filter(a => a.dir === 1).length, cfg.probe / 2);
    assert.ok(P.every(a => a.dpf === half && a.frameLocked));
    assert.deepEqual(s.attempts.slice(-cfg.probe), P);                       // last, after the high wheels
    assert.ok(!s.fitData().x.includes(half));
  }
  const s = new BayesSession({ ...DEFAULTS, probe: 0 }, mulberry32(4), null, 60);
  while (!s.done) { const t = s.next(); s.record({ ...ok, response: t.dir === 1 ? 'cw' : 'ccw' }); }
  assert.equal(s.attempts.filter(a => a.phase === 'probe').length, 0);
  assert.throws(() => readConfig('?contrast=0')); assert.throws(() => readConfig('?contrast=1.5'));
  assert.equal(readConfig('?contrast=0.1').cfg.contrast, 0.1);
});
