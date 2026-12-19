import { test } from 'node:test';
import assert from 'node:assert/strict';
import { runQc, flagString, overrideString, QC_LIMITS } from '../js/qc.js';
import { trialRows, TRIAL_COLS } from '../js/csv.js';

// a clean 80-trial IT run: 6 easy trials all correct, every trial frame-exact, answers balanced
function itRun(edit = () => {}) {
  const at = [];
  for (let i = 0; i < 80; i++) {
    const easy = i < 2 || i % 16 === 0, frames = easy ? 24 : 3;
    at.push({ index: i, valid: true, phase: easy ? (i < 2 ? 'warmup' : 'easy') : 'psi', itFrames: frames, shownFrames: frames,
      match: easy ? 1 : i % 4 ? 1 : 0, response: i % 2 ? 'cw' : 'ccw', frames: { medianHz: 60 } });
  }
  edit(at);
  const meta = { protocol: JSON.stringify({ itMaxFrames: 30, scaleMethod: 'android_table' }), calibHz: 60, buildHash: 'abc', overrides: '' };
  const fit = { units: 'itframes', validCurve: true, it: 2.5, hz: 60 };
  return { meta, at, fit };
}

test('clean run is valid with no flags', () => {
  const { meta, at, fit } = itRun();
  const qc = runQc(meta, at, fit);
  assert.equal(qc.valid, true);
  assert.deepEqual(qc.flags, []);
  assert.equal(qc.m.exactShare, 1);
  assert.equal(qc.m.easyN, 6);
});

test('frame timing: more than 10% of trials off the plan fails the run', () => {
  const { meta, at, fit } = itRun(a => { for (let i = 0; i < 9; i++) a[10 + i].shownFrames += 1; });
  const qc = runQc(meta, at, fit);
  assert.equal(qc.valid, false);
  assert.match(flagString(qc, 'fail'), /^FRAME_TIMING=0\.8/);
  const ok = runQc(...Object.values(itRun(a => { a[10].shownFrames += 2; })));
  assert.equal(ok.valid, true);
  assert.equal(flagString(ok, 'warn'), 'TIMING_OUTLIER=2');
});

test('easy-trial errors: one warns, more than a third fails', () => {
  const one = itRun(a => { a[0].match = 0; });
  assert.equal(flagString(runQc(one.meta, one.at, one.fit)), 'EASY_ERROR=1/6');
  const three = itRun(a => { a[0].match = 0; a[1].match = 0; a[16].match = 0; });
  const qc = runQc(three.meta, three.at, three.fit);
  assert.equal(qc.valid, false);
  assert.equal(flagString(qc, 'fail'), 'EASY_ERRORS=3/6');
});

test('incomplete trials, refresh rate, side bias, floor, settings', () => {
  const r = itRun(a => { for (let i = 0; i < 16; i++) a.push({ valid: false, reason: 'timeout', itFrames: 3 }); });
  assert.match(flagString(runQc(r.meta, r.at, r.fit), 'fail'), /INCOMPLETE/);
  const hz = itRun(a => a.forEach(x => { x.frames.medianHz = 120; }));
  assert.match(flagString(runQc(hz.meta, hz.at, hz.fit), 'fail'), /REFRESH_RATE=120/);
  const side = itRun(a => a.forEach(x => { x.response = 'cw'; }));
  assert.match(flagString(runQc(side.meta, side.at, side.fit), 'warn'), /SIDE_BIAS=1/);
  const fl = itRun(); fl.fit.it = 0.7;
  assert.equal(flagString(runQc(fl.meta, fl.at, fl.fit)), 'FLOOR=0.7');
  const st = itRun(); st.meta.overrides = 'itShortMm=20;test=1';
  assert.equal(flagString(runQc(st.meta, st.at, st.fit)), 'SETTINGS_CHANGED=itShortMm=20');
  const sel = itRun(); sel.meta.overrides = 'test=2;tojMode=1';
  assert.equal(runQc(sel.meta, sel.at, sel.fit).flags.length, 0);
  const nofit = itRun(); nofit.fit = { validCurve: false };
  assert.equal(runQc(nofit.meta, nofit.at, nofit.fit).valid, false);
  assert.equal(overrideString({ b: 2, a: 1 }), 'a=1;b=2');
  assert.ok(QC_LIMITS.minExactShare > 0.5 && Object.isFrozen(QC_LIMITS));
});

test('CSV carries the build hash and the run verdict on every row', () => {
  const { meta, at, fit } = itRun(a => { a[0].match = 0; });
  const rows = trialRows(meta, at, fit);
  for (const c of ['build_hash', 'run_valid', 'qc_fail', 'qc_warn', 'qc_version']) assert.ok(TRIAL_COLS.includes(c), c);
  assert.equal(rows[5].build_hash, 'abc');
  assert.equal(rows[5].run_valid, true);
  assert.equal(rows[5].qc_warn, 'EASY_ERROR=1/6');
});
