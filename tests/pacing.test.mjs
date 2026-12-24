import { test } from 'node:test';
import assert from 'node:assert/strict';
import { finishedTrials, progressShare, breakPoints, breakDue } from '../js/pacing.js';
import { planStatus, runPlace, planKey, logRun, planRuns } from '../js/plan.js';
import { ItSession } from '../js/it.js';
import { TojSession } from '../js/toj.js';
import { mulberry32 } from '../js/trials.js';
import { readConfig } from '../js/config.js';
import { trialRows, TRIAL_COLS } from '../js/csv.js';

const { cfg } = readConfig('');

// runs a whole session; every 9th presentation times out; returns what the bar and the breaks did
function run(S, c, seed, answer) {
  const s = new S(c, mulberry32(seed), 60), shares = [], breaks = []; let taken = 0;
  while (!s.done) {
    const due = breakDue(s.attempts, s.total, c.breaks, taken);
    if (due) { breaks.push(finishedTrials(s.attempts)); taken = due; }
    const t = s.next(), lost = s.attempts.length % 9 === 8;
    s.record({ response: lost ? 'timeout' : answer(t), rtMs: 500, frameOk: true, shownFrames: t.itFrames ?? t.tojFrames });
    shares.push(progressShare(s.attempts, s.total));
  }
  return { s, shares, breaks };
}

test('D69 break positions: two breaks cut 80 trials into 27 + 26 + 27', () => {
  assert.deepEqual(breakPoints(80, 2), [27, 53]);
  assert.deepEqual(breakPoints(80, 0), []);
});

test('D69 bar never goes back and ends full, breaks come once each, with repeated trials (IT and TOJ)', () => {
  for (const [S, c] of [[ItSession, cfg], [TojSession, readConfig('?test=2').cfg]]) {
    const { s, shares, breaks } = run(S, c, 5, () => 'cw');
    assert.ok(s.attempts.some(a => a.requeued));
    shares.forEach((v, i) => assert.ok(v >= (shares[i - 1] ?? 0) && v <= 1));
    assert.equal(shares.at(-1), 1);
    assert.deepEqual(breaks, [27, 53]);
  }
});

test('D69 bar and breaks are neutral: identical for all-correct and all-wrong answers', () => {
  const right = run(ItSession, cfg, 7, t => (t.dir === 1 ? 'cw' : 'ccw'));
  const wrong = run(ItSession, cfg, 7, t => (t.dir === 1 ? 'ccw' : 'cw'));
  assert.deepEqual(right.shares, wrong.shares);
  assert.deepEqual(right.breaks, wrong.breaks);
});

const at = (d, h = 10) => new Date(2026, 11, d, h).toISOString();   // local time, December 2026

test('D69 schedule: 3 runs on 3 different days; early, extra and failed runs do not count', () => {
  const st = (runs, now) => planStatus(runs, 3, 1, new Date(2026, 11, now, 9));
  assert.deepEqual(st([], 1), { done: 0, n: 3, next: 1, due: null, today: true });
  const one = [{ at: at(1, 23), ok: true }];
  assert.equal(st(one, 1).today, false);
  assert.deepEqual(st(one, 1).due, new Date(2026, 11, 2));
  assert.equal(st(one, 2).today, true);                                    // next calendar day, 10 h later
  assert.equal(st([...one, { at: at(1, 23), ok: true }], 2).done, 1);      // second run the same day = extra
  assert.equal(st([{ at: at(1), ok: false }], 1).next, 1);                 // failed QC: repeat today
  const all = [1, 2, 5].map(d => ({ at: at(d), ok: true }));
  assert.deepEqual(st(all, 6), { done: 3, n: 3, next: null, due: null, today: false });
  assert.equal(planStatus(one, 3, 0, new Date(at(1, 23))).today, true);    // gap 0 = same day allowed
});

test('D69 run place for the CSV', () => {
  const one = [{ at: at(1), ok: true }];
  assert.deepEqual(runPlace([], 3, 1, new Date(at(1))), { runNo: 1, planRun: 1, prevRunH: undefined });
  assert.deepEqual(runPlace(one, 3, 1, new Date(at(1, 12))), { runNo: 2, planRun: undefined, prevRunH: 2 });
  assert.deepEqual(runPlace(one, 3, 1, new Date(at(2))), { runNo: 2, planRun: 2, prevRunH: 24 });
  const meta = { protocol: '{}', runNo: 2, planRun: 2, prevRunH: 24 };
  const row = trialRows(meta, [{ valid: true, itFrames: 3, breakBeforeMs: 4000 }], { units: 'itframes', it: 2 })[0];
  for (const [k, v] of [['run_no', 2], ['plan_run', 2], ['prev_run_h', 24], ['break_before_ms', 4000]]) {
    assert.ok(TRIAL_COLS.includes(k)); assert.equal(row[k], v);
  }
});

test('D69 schedule log: separate per person, test and app copy; bad storage is survived', () => {
  const m = new Map(), st = { getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, v) };
  const live = planKey('/wwit/index.html', '1', 'A');
  assert.equal(live, planKey('/wwit/', '1', 'A'));
  logRun(live, { at: at(1), ok: true }, st); logRun(live, { at: at(2), ok: false }, st);
  assert.equal(planRuns(live, st).length, 2);
  for (const k of [planKey('/wwit/preview/x/', '1', 'A'), planKey('/wwit/', '2', 'A'), planKey('/wwit/', '1', 'B')])
    assert.equal(planRuns(k, st).length, 0);
  m.set('wwit.plan', 'junk'); assert.deepEqual(planRuns(live, st), []);
  assert.throws(() => readConfig('?breaks=1.5')); assert.throws(() => readConfig('?planRuns=-1'));
});
