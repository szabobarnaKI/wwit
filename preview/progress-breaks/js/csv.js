// CSV export, one row per stimulus presentation (Stata: import delimited).
import { runQc, flagString } from './qc.js';
const fmt = v => {
  if (v === null || v === undefined || (typeof v === 'number' && !Number.isFinite(v))) return '';
  if (typeof v === 'boolean') return v ? '1' : '0';
  if (typeof v === 'number') return String(Math.round(v * 1e8) / 1e8);
  const s = String(v);
  return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
};

export function toCsv(cols, rows) {
  return [cols.join(','), ...rows.map(r => cols.map(c => fmt(r[c])).join(','))].join('\r\n') + '\r\n';
}

export const TRIAL_COLS = [
  'session_id', 'user_id', 'device_id', 'app_version', 'started_at', 'protocol', 'seed', 'calib_hz',
  'screen_w', 'screen_h', 'dpr', 'user_agent',
  'order', 'trial', 'attempt', 'added_level', 'level_phase', 'interval_lo_dpf', 'interval_hi_dpf', 'speed_dpf', 'speed_rpm', 'speed_dps', 'true_dir', 'response', 'match', 'rt_ms',
  'stim_ms', 'n_frames', 'mean_hz', 'median_interval_ms', 'max_interval_ms', 'max_gap_frame',
  'dropped_frames', 'gaps_over_25ms', 'valid', 'invalid_reason', 'requeued',
  'fit_n', 'b0', 'b1_per_dpf', 'se_b0', 'se_b1_per_dpf', 'v50_dpf', 'v50_se_dpf', 'v50_lo_dpf', 'v50_hi_dpf',
  'v50_lo_wald_dpf', 'v50_hi_wald_dpf', 'v50_rpm', 'v50_lo_rpm', 'v50_hi_rpm',
  'fit_converged', 'fit_valid', 'fit_warnings', 'high_n', 'high_match_share', 'response_flipped', 'psi_v50_mean_dpf', 'psi_v50_sd_dpf',
  'probe_n', 'probe_match_share',
  // 0.1.35 inspection time (?test=1): frames shown, measured ms, side of the long line, estimate in frames and ms
  'test', 'it_frames', 'it_frames_shown', 'it_shown_ms', 'long_side', 'it_est_frames', 'it_lo_frames', 'it_hi_frames', 'it_est_ms',
  'it_lo_ms', 'it_hi_ms', 'it_log_sd', 'it_slope', 'it_lapse', 'psi_it_mean_frames', 'psi_it_logsd',
  // 0.1.49 temporal order judgement (?test=2): signed SOA in frames (> 0 = left disc first), planned and shown;
  // JND (75% point beyond the PSS) and PSS in frames (and ms), lapse; Psi state before the trial
  'toj_soa_frames', 'toj_soa_shown_frames', 'toj_soa_shown_ms', 'first_side', 'toj_jnd_frames', 'toj_jnd_lo_frames',
  'toj_jnd_hi_frames', 'toj_jnd_ms', 'toj_jnd_lo_ms', 'toj_jnd_hi_ms', 'toj_jnd_log_sd', 'toj_pss_frames',
  'toj_pss_lo_frames', 'toj_pss_hi_frames', 'toj_pss_ms', 'toj_lapse', 'psi_toj_jnd_mean_frames', 'psi_toj_jnd_logsd',
  'psi_toj_pss_frames', 'toj_mode', 'toj_on_ms',
  // 0.1.51 primary TOJ result: shortest absolute delay with 75% correct order (|SOA|, frames and ms); psi_toj_* now
  // hold this threshold's placement posterior (0.1.49-0.1.50: the JND's)
  'toj_abs_frames', 'toj_thr_frames', 'toj_thr_lo_frames', 'toj_thr_hi_frames', 'toj_thr_ms', 'toj_thr_lo_ms', 'toj_thr_hi_ms',
  'toj_thr_log_sd', 'toj_thr_slope', 'toj_thr_lapse',
  // 0.1.57 (D64) traceability and run quality check (js/qc.js): build fingerprint, URL overrides, run verdict, flag codes
  'build_hash', 'url_overrides', 'qc_version', 'run_valid', 'qc_fail', 'qc_warn', 'qc_exact_share', 'qc_max_off_frames',
  'qc_incomplete_n', 'qc_easy_n', 'qc_easy_errors', 'qc_left_share', 'qc_median_hz',
  // 0.1.62 (D69): length of the break just before this trial (empty = no break); place of the run in the person's
  // repeat schedule on this phone: run_no = all finished runs + 1, plan_run = planned run (empty = extra run)
  'break_before_ms', 'run_no', 'plan_run', 'prev_run_h',
];

/** Fit columns are in deg/frame (fit.units 'dpf', 0.1.17). Primary since 0.1.17: speed_dpf, v50_dpf and its CI. */
// Fits stored by older versions are in rpm (0.1.11-0.1.16, units 'rpm') or deg/s (before 0.1.11, no units). Re-exports
// (Download / Upload of a past session) convert them to deg/frame with the run's refresh rate, so the _dpf columns
// always hold deg/frame (0.1.22 fix: a 0.1.15 run uploaded with rpm values in the _dpf columns).
export function fitInDpf(fit, meta) {
  const f = { ...(fit ?? {}) };
  if (!fit || fit.units === 'dpf' || fit.units === 'itframes' || fit.units === 'tojframes') return f;
  const hz = f.hz || meta?.calibHz, k = fit.units === 'rpm' ? hz / 6 : hz;   // old units per deg/frame
  const ok = k > 0;   // refresh rate unknown: speed-scaled fit values left blank, the rest kept
  for (const n of ['v50', 'v50se', 'v50lo', 'v50hi', 'v50loWald', 'v50hiWald']) f[n] = ok && Number.isFinite(f[n]) ? f[n] / k : undefined;
  for (const n of ['b1', 'se1']) f[n] = ok && Number.isFinite(f[n]) ? f[n] * k : undefined;
  f.hz = hz; f.units = 'dpf';
  return f;
}

export function trialRows(meta, attempts, fit) {
  const f = fitInDpf(fit, meta);
  const hi = attempts.filter(a => a.valid && a.phase === 'high');
  const highN = hi.length, highShare = highN ? hi.reduce((n, a) => n + a.match, 0) / highN : undefined;
  const pr = attempts.filter(a => a.valid && a.phase === 'probe');   // 0.1.31 leak check
  const probeN = pr.length, probeShare = probeN ? pr.reduce((n, a) => n + a.match, 0) / probeN : undefined;
  const isIt = fit?.units === 'itframes', itMs = v => (isIt && Number.isFinite(v) ? v * 1000 / (f.hz || meta.calibHz) : undefined);
  const isToj = fit?.units === 'tojframes' || attempts.some(a => a.tojFrames !== undefined);
  const fr = v => (isToj && Number.isFinite(v) ? v * 1000 / (f.hz || meta.calibHz) : undefined);
  const tf = v => (fit?.units === 'tojframes' ? v : undefined);
  const toRpm = v => (Number.isFinite(v) && f.hz > 0 ? v * f.hz / 6 : undefined);
  const qc = runQc(meta, attempts, fit), q = qc.m;
  return attempts.map(a => ({
    build_hash: meta.buildHash, url_overrides: meta.overrides, qc_version: qc.version, run_valid: qc.valid,
    qc_fail: flagString(qc, 'fail'), qc_warn: flagString(qc, 'warn'), qc_exact_share: q.exactShare,
    qc_max_off_frames: q.maxOffFrames, qc_incomplete_n: q.incompleteN, qc_easy_n: q.easyN, qc_easy_errors: q.easyErrors,
    qc_left_share: q.leftShare, qc_median_hz: q.medianHz,
    break_before_ms: a.breakBeforeMs, run_no: meta.runNo, plan_run: meta.planRun, prev_run_h: meta.prevRunH,
    session_id: meta.sessionId, user_id: meta.userId, device_id: meta.deviceId, app_version: meta.appVersion,
    started_at: meta.startedAt, protocol: meta.protocol, seed: meta.seed, calib_hz: meta.calibHz,
    screen_w: meta.screenW, screen_h: meta.screenH, dpr: meta.dpr, user_agent: meta.userAgent,
    order: a.order, trial: a.index, attempt: a.attempt, added_level: !!a.added, level_phase: a.phase || 'base',
    interval_lo_dpf: a.intLo, interval_hi_dpf: a.intHi, speed_dpf: a.dpf,
    speed_rpm: a.speed / 6, speed_dps: a.speed,
    true_dir: a.dir === 1 ? 'cw' : 'ccw', response: a.response, match: a.match, rt_ms: a.rtMs,
    stim_ms: a.stimMs, n_frames: a.frames?.nFrames, mean_hz: a.frames?.meanHz,
    median_interval_ms: a.frames?.medianMs, max_interval_ms: a.frames?.maxMs,
    max_gap_frame: a.frames?.maxGapFrame,
    dropped_frames: a.frames?.dropped, gaps_over_25ms: a.frames?.gaps,
    valid: a.valid, invalid_reason: a.reason, requeued: a.requeued,
    fit_n: f.n, b0: f.b0, b1_per_dpf: f.b1, se_b0: f.se0, se_b1_per_dpf: f.se1, v50_dpf: f.v50, v50_se_dpf: f.v50se,
    v50_lo_dpf: f.v50lo, v50_hi_dpf: f.v50hi, v50_lo_wald_dpf: f.v50loWald, v50_hi_wald_dpf: f.v50hiWald,
    // secondary (Barna 0.1.17): rpm = deg/frame x the run's measured refresh rate / 6
    v50_rpm: toRpm(f.v50), v50_lo_rpm: toRpm(f.v50lo), v50_hi_rpm: toRpm(f.v50hi), fit_converged: f.converged, fit_valid: f.validCurve,
    fit_warnings: (f.warnings ?? []).join('; '), high_n: highN, high_match_share: highShare, response_flipped: attempts.some(x => x.flipped),
    psi_v50_mean_dpf: isIt || isToj ? undefined : a.psiMean, psi_v50_sd_dpf: isIt || isToj ? undefined : a.psiSd, probe_n: probeN, probe_match_share: probeShare,
    test: isToj ? 'toj' : isIt ? 'it' : 'wheel', it_frames: a.itFrames, it_frames_shown: isToj ? undefined : a.shownFrames, it_shown_ms: isIt ? a.stimMs : undefined,
    long_side: a.itFrames ? (a.dir === 1 ? 'left' : 'right') : undefined,
    it_est_frames: isIt ? f.it : undefined, it_lo_frames: isIt ? f.itLo : undefined, it_hi_frames: isIt ? f.itHi : undefined,
    it_est_ms: itMs(f.it), it_lo_ms: itMs(f.itLo), it_hi_ms: itMs(f.itHi), it_log_sd: isIt ? f.logItSd : undefined,
    it_slope: isIt ? f.slope : undefined, it_lapse: isIt ? f.lapse : undefined,
    psi_it_mean_frames: isIt ? a.psiMean : undefined, psi_it_logsd: isIt ? a.psiSd : undefined,
    toj_soa_frames: isToj ? a.soa : undefined,
    toj_soa_shown_frames: isToj && a.shownFrames !== undefined ? a.dir * a.shownFrames : undefined,
    toj_soa_shown_ms: isToj && Number.isFinite(a.stimMs) ? a.dir * a.stimMs : undefined,
    first_side: isToj ? (a.dir === 1 ? 'left' : 'right') : undefined,
    toj_jnd_frames: tf(f.jnd), toj_jnd_lo_frames: tf(f.jndLo), toj_jnd_hi_frames: tf(f.jndHi),
    toj_jnd_ms: fr(tf(f.jnd)), toj_jnd_lo_ms: fr(tf(f.jndLo)), toj_jnd_hi_ms: fr(tf(f.jndHi)),
    toj_jnd_log_sd: tf(f.logJndSd), toj_pss_frames: tf(f.pss), toj_pss_lo_frames: tf(f.pssLo), toj_pss_hi_frames: tf(f.pssHi),
    toj_pss_ms: fr(tf(f.pss)), toj_lapse: tf(f.thr !== undefined ? f.jndLapse : f.lapse),
    psi_toj_jnd_mean_frames: isToj ? a.psiMean : undefined, psi_toj_jnd_logsd: isToj ? a.psiSd : undefined,
    psi_toj_pss_frames: isToj ? a.psiPss : undefined,
    // 0.1.50: onset (0) or offset (1) order; offset mode: planned ms both discs were on before the first went
    toj_mode: isToj ? (a.tojOnMs !== undefined ? 1 : 0) : undefined, toj_on_ms: a.tojOnMs,
    toj_abs_frames: isToj && a.shownFrames !== undefined ? a.shownFrames : undefined,
    toj_thr_frames: tf(f.thr), toj_thr_lo_frames: tf(f.thrLo), toj_thr_hi_frames: tf(f.thrHi),
    toj_thr_ms: fr(tf(f.thr)), toj_thr_lo_ms: fr(tf(f.thrLo)), toj_thr_hi_ms: fr(tf(f.thrHi)),
    toj_thr_log_sd: tf(f.logThrSd), toj_thr_slope: tf(f.thr !== undefined ? f.slope : undefined), toj_thr_lapse: tf(f.thr !== undefined ? f.lapse : undefined),
  }));
}

export const FRAME_COLS = ['session_id', 'user_id', 'device_id', 'order', 'trial', 'attempt', 'frame', 't_ms', 'interval_ms'];

export function frameRows(meta, attempts) {
  const rows = [];
  for (const a of attempts) {
    const ts = a.frameTimes ?? [];
    ts.forEach((t, k) => rows.push({ session_id: meta.sessionId, user_id: meta.userId, device_id: meta.deviceId, order: a.order,
      trial: a.index, attempt: a.attempt, frame: k + 1, t_ms: t - ts[0],
      interval_ms: k ? t - ts[k - 1] : null }));
  }
  return rows;
}
