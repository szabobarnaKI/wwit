import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildSchedule, Session, mulberry32, speedLevels } from '../js/trials.js';
import { frameStats } from '../js/framestats.js';
import { parseQrPayload, cleanId } from '../js/qrpayload.js';
import { toCsv, trialRows, TRIAL_COLS } from '../js/csv.js';
import { DEFAULTS, readConfig } from '../js/config.js';

const cfg = { ...DEFAULTS };

test('schedule: 50 trials, 10 levels x 5, directions balanced per level', () => {
  for (let seed = 1; seed < 200; seed++) {
    const s = buildSchedule(cfg, mulberry32(seed));
    assert.equal(s.length, 50);
    const lv = speedLevels(DEFAULTS.min, DEFAULTS.max, 10);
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
});

test('config overrides from URL', () => {
  const { cfg: c, overrides } = readConfig('?max=1350&levels=8&junk=1');
  assert.equal(c.max, 1350); assert.equal(c.levels, 8); assert.deepEqual(overrides, { max: 1350, levels: 8 });
  assert.throws(() => readConfig('?max=10'));
});

test('frameStats: maxGapFrame = frame that ends the longest interval', () => {
  const ts = [0, 16.7, 33.4, 66.8, 83.5];          // frame 4 comes one frame late
  assert.equal(frameStats(ts, 16.7, 25).maxGapFrame, 4);
  assert.equal(frameStats([0, 33.4, 50.1], 16.7, 25).maxGapFrame, 2);   // drop at stimulus onset
  assert.equal(frameStats([0], 16.7, 25).maxGapFrame, null);
});

test('adaptive top speed: adds faster levels until a non-match at the top, up to the ceiling', () => {
  const c = { ...DEFAULTS, min: 120, max: 840, refineLevels: 0 };   // 10 levels (step 80), 5 reps, adaptLevels 11
  const s = new Session(buildSchedule(c, mulberry32(3)), c, mulberry32(4));
  const ok = { frameOk: true, rtMs: 500, frames: {} };
  const answer = (t, matchBelow) => (t.speed < matchBelow) === (t.dir === 1) ? 'cw' : 'ccw';
  // observer matches everything below 1050 deg/s, reverses above
  while (!s.done) { const t = s.next(); s.record({ ...ok, response: answer(t, 1050) }); }
  const speeds = [...new Set(s.attempts.map(a => a.speed))].sort((a, b) => a - b);
  assert.deepEqual(speeds.slice(-3), [920, 1000, 1080]);   // 920 and 1000 all match, 1080 all non-match
  assert.equal(s.addedLevels, 3);
  assert.equal(s.attempts.filter(a => a.added).length, 15);
  assert.ok(s.attempts.filter(a => a.added).every(a => a.attempt === 1));
  // observer who never reverses: stops after adaptLevels added levels
  const s2 = new Session(buildSchedule(c, mulberry32(3)), c, mulberry32(4));
  while (!s2.done) { const t = s2.next(); s2.record({ ...ok, response: answer(t, 1e9) }); }
  assert.equal(s2.addedLevels, 11); assert.equal(Math.max(...s2.attempts.map(a => a.speed)), 1720);   // < 1800 ceiling
  // ceiling: with a 60 Hz rule (< 900 deg/s) the next level, 920, does not fit, so nothing is added
  const c60 = { ...c, ruleHz: 60 };
  const s3 = new Session(buildSchedule(c60, mulberry32(3)), c60, mulberry32(4));
  while (!s3.done) { const t = s3.next(); s3.record({ ...ok, response: answer(t, 1e9) }); }
  assert.equal(s3.addedLevels, 0); assert.equal(Math.max(...s3.attempts.map(a => a.speed)), 840);
  // a non-match at the scheduled top level: nothing added
  const s4 = new Session(buildSchedule(c, mulberry32(3)), c, mulberry32(4));
  while (!s4.done) { const t = s4.next(); s4.record({ ...ok, response: answer(t, 800) }); }
  assert.equal(s4.addedLevels, 0);
});

test('0.1.14 defaults: 80-200 rpm start, adaptive minimum, fine levels near the reversal', () => {
  const c = { ...DEFAULTS };
  assert.equal(c.min / 6, 80); assert.equal(c.max / 6, 200);
  const ok = { frameOk: true, rtMs: 500, frames: {} };
  const answer = (t, matchBelow) => (t.speed < matchBelow) === (t.dir === 1) ? 'cw' : 'ccw';
  const run = th => {
    const s = new Session(buildSchedule(c, mulberry32(3)), c, mulberry32(4));
    while (!s.done) { const t = s.next(); s.record({ ...ok, response: answer(t, th) }); }
    return s;
  };
  // Barna's S22 threshold (240 rpm = 1440 deg/s): up to 1440 by +80, reversal at 1520, then fine levels in 1440-1520
  const s = run(1450);
  const sp = v => s.attempts.filter(a => Math.abs(a.speed - v) < 1e-6);
  assert.equal(s.addedLevels, 4);                      // 1280, 1360, 1440, 1520
  assert.equal(s.addedLowLevels, 0);
  assert.deepEqual(s.refineBracket, [1440, 1520]);
  const fine = s.attempts.filter(a => a.phase === 'refine');
  assert.equal(fine.length, 10);
  assert.deepEqual([...new Set(fine.map(a => Math.round(a.speed * 1000) / 1000))].sort(), [1466.667, 1493.333]);
  assert.equal(s.attempts.length, 50 + 20 + 10);
  assert.equal(sp(1440).length, 5); assert.equal(sp(1520).length, 5);
  // low threshold (50 rpm = 300 deg/s): adaptive minimum adds 400, 320, 240 (240 all reversed stops it)
  const lo = run(310);
  assert.equal(lo.addedLevels, 0);
  assert.equal(lo.addedLowLevels, 3);
  assert.deepEqual(lo.refineBracket, [240, 320]);
  assert.ok(lo.attempts.filter(a => a.phase === 'down').every(a => a.added));
  // never reverses: no bracket, no fine levels; top stays below the 1800 deg/s ceiling
  const hi = run(1e9);
  assert.equal(hi.refineBracket, undefined); assert.equal(Math.max(...hi.attempts.map(a => a.speed)), 1760);
  // refineLevels 0 switches the fine levels off
  const c0 = { ...c, refineLevels: 0 };
  const s0 = new Session(buildSchedule(c0, mulberry32(3)), c0, mulberry32(4));
  while (!s0.done) { const t = s0.next(); s0.record({ ...ok, response: answer(t, 1450) }); }
  assert.equal(s0.attempts.length, 70);
});

test('0.1.15: adaptive maximum continues while the top level is mostly matched (S22 run 05-26: 3/5 at 206.7 rpm)', () => {
  const c = { ...DEFAULTS, min: 120, max: 840, refineLevels: 2 };
  const s = new Session(buildSchedule(c, mulberry32(3)), c, mulberry32(4));
  const ok = { frameOk: true, rtMs: 500, frames: {} };
  let k = 0;
  // matches below 1300 deg/s except every second trial at 1240 (3/5 or 2/5 there), reverses from 1300 on
  while (!s.done) {
    const t = s.next(); const m = t.speed < 1300 && !(t.speed === 1240 && (k++ % 2 === 1));
    s.record({ ...ok, response: m === (t.dir === 1) ? 'cw' : 'ccw' });
  }
  const top = Math.max(...s.attempts.map(a => a.speed));
  assert.ok(s.shareAt(top) < 0.5, 'stops only once the top level is mostly non-match');
  assert.ok(s.refineBracket, 'v50 bracketed, fine levels added');
});

test('Firth fit in rpm = fit in deg/s rescaled (b1 x 6, v50 / 6)', async () => {
  const { firthLogit } = await import('../js/firth.js');
  const x = [120, 120, 280, 280, 440, 440, 600, 600, 760, 760, 840, 840], y = [1, 1, 1, 1, 1, 0, 1, 0, 0, 1, 0, 0];
  const d = firthLogit(x, y), r = firthLogit(x.map(v => v / 6), y);
  assert.ok(Math.abs(r.b0 - d.b0) < 1e-6 && Math.abs(r.b1 - 6 * d.b1) < 1e-6);
  assert.ok(Math.abs(r.v50 - d.v50 / 6) < 1e-6 && Math.abs(r.v50lo - d.v50lo / 6) < 1e-6);
});
