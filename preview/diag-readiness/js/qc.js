// 0.1.57 (Barna 2026-12-18: "steer the app development so that moving to an accepted diagnostic tool is as easy as
// possible, including frame drops, version tracking, validity flags"; D64): run-level quality control.
// Every run gets a verdict (run_valid) and flag codes from fixed, pre-specified limits. The limits are constants here,
// NOT URL options, so a study cannot change them by accident; a change of any limit is a new QC_VERSION and goes into
// docs/regulatory/qc_limits.md and the change log. Pure functions, unit tested in tests/qc.test.mjs.
//
// Levels: 'fail' = the result must not be used (result screen says "repeat the test"); 'warn' = usable but noted.

export const QC_VERSION = 1;

export const QC_LIMITS = Object.freeze({
  minExactShare: 0.9,     // valid brief-target trials whose shown duration equals the planned one (D51 keeps the
                          // others, scored at the shown duration; too many means the phone could not time the test)
  maxOffFrames: 2,        // any trial shown this many frames or more away from the plan -> warn TIMING_OUTLIER
  maxIncompleteShare: 0.15,  // trials repeated for timeout / interruption / refresh drop, share of all attempts
  maxEasyErrorShare: 0.34,   // errors on easy (warm-up + easy) trials: more than a third -> fail (lapses, task not
                             // understood or wrong answers); any error -> warn
  minEasyN: 3,            // fewer valid easy trials -> warn EASY_FEW (lapse check not possible)
  sideShareLo: 0.2,       // share of LEFT answers outside [lo, hi] -> warn SIDE_BIAS (older testers 12-16)
  sideShareHi: 0.8,
  hzLo: 55, hzHi: 65,     // median refresh rate of the run (same as the start check, config minHz/maxHz)
  floorFrames: 1,         // estimate below 1 frame -> warn FLOOR (limited by the 60 Hz frame, not by the person)
});

const BRIEF_PHASES_EASY = new Set(['warmup', 'easy']);

/** @param {object} meta  run meta (protocol JSON, calibHz, overrides) @param {object[]} attempts @param {object} fit
 *  @returns {{version:number, valid:boolean, flags:{code:string, level:string, value?:any}[], m:object}} */
export function runQc(meta, attempts, fit) {
  const L = QC_LIMITS, flags = [], m = {};
  const add = (code, level, value) => flags.push({ code, level, ...(value !== undefined ? { value } : {}) });
  let proto = {};
  try { proto = JSON.parse(meta?.protocol ?? '{}'); } catch { /* old record */ }
  const all = attempts ?? [];
  const valid = all.filter(a => a.valid);
  const brief = all.some(a => a.itFrames !== undefined || a.tojFrames !== undefined);
  m.n = all.length; m.validN = valid.length;

  // 1. completeness: trials that had to be repeated (timeout, interruption, refresh drop)
  m.incompleteN = all.length - valid.length;
  m.incompleteShare = all.length ? m.incompleteN / all.length : NaN;
  if (m.incompleteShare > L.maxIncompleteShare) add('INCOMPLETE', 'fail', round(m.incompleteShare));

  // 2. frame timing
  if (brief) {
    const planned = a => a.itFrames ?? a.tojFrames;
    const timed = valid.filter(a => a.shownFrames !== undefined);
    const exact = timed.filter(a => a.shownFrames === planned(a)).length;
    m.exactShare = timed.length ? exact / timed.length : NaN;
    m.maxOffFrames = timed.length ? Math.max(...timed.map(a => Math.abs(a.shownFrames - planned(a)))) : NaN;
    if (!(m.exactShare >= L.minExactShare)) add('FRAME_TIMING', 'fail', round(m.exactShare));
    else if (m.maxOffFrames >= L.maxOffFrames) add('TIMING_OUTLIER', 'warn', m.maxOffFrames);
  } else {
    const timed = valid.filter(a => a.frames);
    const clean = timed.filter(a => !(a.frames.dropped > 0)).length;
    m.exactShare = timed.length ? clean / timed.length : NaN;
    if (!(m.exactShare >= L.minExactShare)) add('FRAME_TIMING', 'fail', round(m.exactShare));
  }
  const hz = valid.map(a => a.frames?.medianHz).filter(Number.isFinite).sort((p, q) => p - q);
  m.medianHz = hz.length ? hz[hz.length >> 1] : meta?.calibHz;
  if (!(m.medianHz >= L.hzLo && m.medianHz <= L.hzHi)) add('REFRESH_RATE', 'fail', round(m.medianHz));

  // 3. attention / understanding: errors on easy trials (brief-target tests only)
  if (brief) {
    const easy = valid.filter(a => BRIEF_PHASES_EASY.has(a.phase));
    m.easyN = easy.length; m.easyErrors = easy.filter(a => !a.match).length;
    if (m.easyN < L.minEasyN) add('EASY_FEW', 'warn', m.easyN);
    if (m.easyN && m.easyErrors / m.easyN > L.maxEasyErrorShare) add('EASY_ERRORS', 'fail', `${m.easyErrors}/${m.easyN}`);
    else if (m.easyErrors > 0) add('EASY_ERROR', 'warn', `${m.easyErrors}/${m.easyN}`);
    // answer side: 'cw' = left half / left button in all tests
    const answered = valid.filter(a => a.response === 'cw' || a.response === 'ccw');
    m.leftShare = answered.length ? answered.filter(a => a.response === 'cw').length / answered.length : NaN;
    if (m.leftShare < L.sideShareLo || m.leftShare > L.sideShareHi) add('SIDE_BIAS', 'warn', round(m.leftShare));
    if (all.some(a => a.flipped)) add('ANSWERS_SWAPPED', 'warn');
  }

  // 4. estimate
  if (!fit || !fit.validCurve) add('NO_ESTIMATE', 'fail');
  else if (brief) {
    const est = fit.units === 'tojframes' ? (fit.thr ?? fit.jnd) : fit.it;
    const max = fit.units === 'tojframes' ? proto.tojMaxFrames : proto.itMaxFrames;
    if (est < L.floorFrames) add('FLOOR', 'warn', round(est));
    if (Number.isFinite(max) && est > max) add('CEILING', 'warn', round(est));
  }

  // 5. setting: physical size and protocol as locked
  if (proto.scaleMethod && !/_table$/.test(proto.scaleMethod)) add('SIZE_ESTIMATED', 'warn', proto.scaleMethod);
  // test selectors (?test=, ?tojMode=) choose WHICH locked protocol runs; anything else changes the protocol
  const changed = String(meta?.overrides ?? '').split(';').filter(s => s && !/^(test|tojMode)=/.test(s)).join(';');
  if (changed) add('SETTINGS_CHANGED', 'warn', changed);
  if (!meta?.buildHash) add('BUILD_UNKNOWN', 'warn');

  return { version: QC_VERSION, valid: !flags.some(f => f.level === 'fail'), flags, m };
}

const round = v => (Number.isFinite(v) ? Math.round(v * 1000) / 1000 : v);

/** "CODE=value;CODE" for the CSV, fails first */
export function flagString(qc, level) {
  return qc.flags.filter(f => !level || f.level === level)
    .map(f => (f.value !== undefined ? `${f.code}=${f.value}` : f.code)).join(';');
}

/** URL overrides as "k=v;k=v" (sorted); '' when none */
export function overrideString(overrides) {
  return Object.keys(overrides ?? {}).sort().map(k => `${k}=${overrides[k]}`).join(';');
}
