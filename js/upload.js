// 0.1.20 (Barna: "I prefer having the files in Github"; pressing a button = consent): sends a run's trials CSV and
// frame log to a small proxy (tools/upload-worker/worker.js, Cloudflare Worker) that commits them to a GitHub repo.
// The app is public, so it holds no GitHub token; UPLOAD.key only filters junk, it is not a secret.
import { toCsv, trialRows, frameRows, TRIAL_COLS, FRAME_COLS } from './csv.js';

export const runBase = meta => `wwit_${meta.userId}_${meta.startedAt.replace(/[:.]/g, '-')}`;

// files to commit: <userId>/<base>_trials.csv and <userId>/<base>_frames.csv (the worker adds its folder)
export function buildPayload(key, meta, attempts, fit) {
  const base = runBase(meta);
  return {
    key, runId: base, appVersion: meta.appVersion,
    files: [
      { path: `${meta.userId}/${base}_trials.csv`, content: toCsv(TRIAL_COLS, trialRows(meta, attempts, fit)) },
      { path: `${meta.userId}/${base}_frames.csv`, content: toCsv(FRAME_COLS, frameRows(meta, attempts)) },
    ],
  };
}

// POST as text/plain (a "simple" request: no CORS preflight). Resolves { ok, error }.
export async function postRun(url, payload, fetchFn = fetch, timeoutMs = 60000) {
  const ctl = typeof AbortController === 'function' ? new AbortController() : null;
  const timer = ctl ? setTimeout(() => ctl.abort(), timeoutMs) : null;
  try {
    const r = await fetchFn(url, { method: 'POST', headers: { 'Content-Type': 'text/plain' },
      body: JSON.stringify(payload), signal: ctl?.signal });
    let body = null; try { body = await r.json(); } catch { /* not JSON */ }
    if (r.ok && body?.ok) return { ok: true };
    return { ok: false, error: body?.error || `HTTP ${r.status}` };
  } catch (e) {
    return { ok: false, error: e?.name === 'AbortError' ? 'timeout' : 'no connection' };
  } finally { if (timer) clearTimeout(timer); }
}
