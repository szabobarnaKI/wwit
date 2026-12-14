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
    assert.equal(lv[0], 120); assert.equal(lv[9], 840);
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
  const { cfg: c, overrides } = readConfig('?max=450&levels=8&junk=1');
  assert.equal(c.max, 450); assert.equal(c.levels, 8); assert.deepEqual(overrides, { max: 450, levels: 8 });
  assert.throws(() => readConfig('?max=10'));
});

test('frameStats: maxGapFrame = frame that ends the longest interval', () => {
  const ts = [0, 16.7, 33.4, 66.8, 83.5];          // frame 4 comes one frame late
  assert.equal(frameStats(ts, 16.7, 25).maxGapFrame, 4);
  assert.equal(frameStats([0, 33.4, 50.1], 16.7, 25).maxGapFrame, 2);   // drop at stimulus onset
  assert.equal(frameStats([0], 16.7, 25).maxGapFrame, null);
});

test('updateStep: 120 Hz display shows each 60 Hz position for 2 frames, robust to jitter', async () => {
  const { updateStep } = await import('../js/config.js');
  const f120 = [0, 8.3, 16.7, 25.1, 33.2, 41.8, 50.0];
  assert.deepEqual(f120.map(t => updateStep(t, 60, 8.33)), [0, 0, 1, 1, 2, 2, 3]);
  const f60 = [0, 16.6, 33.4, 50.0, 66.9];
  assert.deepEqual(f60.map(t => updateStep(t, 60, 16.7)), [0, 1, 2, 3, 4]);
});
