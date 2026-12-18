// 0.1.20 (Barna: "I prefer having the files in Github"; pressing a button = consent): sends a run's trials CSV and
// frame log to a small proxy (tools/upload-worker/worker.js, Cloudflare Worker) that commits them to a GitHub repo.
// The app is public, so it holds no GitHub token; UPLOAD.key only filters junk, it is not a secret.
import { toCsv, trialRows, frameRows, TRIAL_COLS, FRAME_COLS } from './csv.js';

// 0.1.21 (Barna): testers type any name, so two people may use the same ID, but never on the same phone; each
// person may run and upload many times. So every phone gets a random PHONE ID (kept in localStorage, made once) and
// files are named by ID + phone ID + start time (ms): runs/<ID>/<phone>/wwit_<ID>_<phone>_<time>_trials.csv.
// Clearing the browser's site data makes a new phone ID.
const LS_DEVICE = 'wwit.deviceId';
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';   // no I O 0 1
export function newDeviceId(rand = n => crypto.getRandomValues(new Uint8Array(n))) {
  return Array.from(rand(8), b => ALPHABET[b % 32]).join('');
}
export function getDeviceId(storage = globalThis.localStorage) {
  let id = null;
  try { id = storage.getItem(LS_DEVICE); } catch { /* no storage */ }
  if (!/^[A-Z2-9]{8}$/.test(id ?? '')) {
    id = newDeviceId();
    try { storage.setItem(LS_DEVICE, id); } catch { /* private mode: new ID each time */ }
  }
  return id;
}

// 0.1.56 (D63): runs with a study name start wwit_<study>_ (the upload Worker's folder layout <ID>/<phone>/ is kept)
export const runBase = meta => `wwit_${meta.study ? `${meta.study}_` : ''}${meta.userId}_${meta.deviceId ?? 'NODEVICE'}_${meta.startedAt.replace(/[:.]/g, '-')}`;

// files to commit (the worker adds its folder). Runs saved before 0.1.21 have no deviceId: they were made on this
// phone, so they get this phone's ID.
export function buildPayload(key, meta0, attempts, fit, deviceId) {
  const meta = { ...meta0, deviceId: meta0.deviceId ?? deviceId };
  const base = runBase(meta), dir = `${meta.userId}/${meta.deviceId}`;
  return {
    key, runId: base, appVersion: meta.appVersion,
    files: [
      { path: `${dir}/${base}_trials.csv`, content: toCsv(TRIAL_COLS, trialRows(meta, attempts, fit)) },
      { path: `${dir}/${base}_frames.csv`, content: toCsv(FRAME_COLS, frameRows(meta, attempts)) },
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
