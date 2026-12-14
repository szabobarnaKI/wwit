// CSV export, one row per stimulus presentation (Stata: import delimited).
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
  'session_id', 'user_id', 'app_version', 'started_at', 'protocol', 'seed', 'calib_hz',
  'screen_w', 'screen_h', 'dpr', 'user_agent',
  'order', 'trial', 'attempt', 'added_level', 'level_phase', 'speed_rpm', 'speed_dps', 'true_dir', 'response', 'match', 'rt_ms',
  'stim_ms', 'n_frames', 'mean_hz', 'median_interval_ms', 'max_interval_ms', 'max_gap_frame',
  'dropped_frames', 'gaps_over_25ms', 'valid', 'invalid_reason', 'requeued',
  'fit_n', 'b0', 'b1_per_rpm', 'se_b0', 'se_b1_per_rpm', 'v50_rpm', 'v50_se_rpm', 'v50_lo_rpm', 'v50_hi_rpm', 'v50_lo_wald_rpm', 'v50_hi_wald_rpm',
  'fit_converged', 'fit_valid', 'fit_warnings',
];

export function trialRows(meta, attempts, fit) {
  const f = fit ?? {};
  return attempts.map(a => ({
    session_id: meta.sessionId, user_id: meta.userId, app_version: meta.appVersion,
    started_at: meta.startedAt, protocol: meta.protocol, seed: meta.seed, calib_hz: meta.calibHz,
    screen_w: meta.screenW, screen_h: meta.screenH, dpr: meta.dpr, user_agent: meta.userAgent,
    order: a.order, trial: a.index, attempt: a.attempt, added_level: !!a.added, level_phase: a.phase || 'base', speed_rpm: a.speed / 6, speed_dps: a.speed,
    true_dir: a.dir === 1 ? 'cw' : 'ccw', response: a.response, match: a.match, rt_ms: a.rtMs,
    stim_ms: a.stimMs, n_frames: a.frames?.nFrames, mean_hz: a.frames?.meanHz,
    median_interval_ms: a.frames?.medianMs, max_interval_ms: a.frames?.maxMs,
    max_gap_frame: a.frames?.maxGapFrame,
    dropped_frames: a.frames?.dropped, gaps_over_25ms: a.frames?.gaps,
    valid: a.valid, invalid_reason: a.reason, requeued: a.requeued,
    fit_n: f.n, b0: f.b0, b1_per_rpm: f.b1, se_b0: f.se0, se_b1_per_rpm: f.se1, v50_rpm: f.v50, v50_se_rpm: f.v50se,
    v50_lo_rpm: f.v50lo, v50_hi_rpm: f.v50hi, v50_lo_wald_rpm: f.v50loWald, v50_hi_wald_rpm: f.v50hiWald, fit_converged: f.converged, fit_valid: f.validCurve,
    fit_warnings: (f.warnings ?? []).join('; '),
  }));
}

export const FRAME_COLS = ['session_id', 'user_id', 'order', 'trial', 'attempt', 'frame', 't_ms', 'interval_ms'];

export function frameRows(meta, attempts) {
  const rows = [];
  for (const a of attempts) {
    const ts = a.frameTimes ?? [];
    ts.forEach((t, k) => rows.push({ session_id: meta.sessionId, user_id: meta.userId, order: a.order,
      trial: a.index, attempt: a.attempt, frame: k + 1, t_ms: t - ts[0],
      interval_ms: k ? t - ts[k - 1] : null }));
  }
  return rows;
}
