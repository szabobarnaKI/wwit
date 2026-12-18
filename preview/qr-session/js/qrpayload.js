// Turns a scanned QR text or a typed ID into a participant ID.
// Accepts a plain ID, a URL with ?pid= / ?id= / ?user_id=, or JSON {"pid": ...}.
//
// 0.1.56 (D63, Barna 2026-12-18: "QR codes that contain information such as trial name, subject id, run settings,
// and upload target ... at the same time"): a SESSION CODE is a link to this app with everything in its query:
//   https://szabobarnaki.github.io/wwit/?study=HF-PILOT&pid=P017&to=wwit-data&test=1&itShortMm=25&lang=hu
// study = trial/study name, pid = participant, to = upload target NAME (only names listed in config.js
// UPLOAD_TARGETS are accepted, never an address: anyone can print a QR code, so a code must not be able to send
// data somewhere new), every other key = a run setting from config.js DEFAULTS (validated by readConfig) or lang.
// The phone's own camera opens such a link directly; the in-app scanner reads the same codes (parseSessionCode).
const ID_RE = /^[A-Za-z0-9][A-Za-z0-9_.\-]{0,63}$/;
export const SESSION_KEYS = ['study', 'pid', 'to'];   // non-numeric session fields
const EXTRA_KEYS = ['lang'];                          // non-numeric settings allowed in a code

export function cleanId(s) {
  const t = String(s ?? '').trim();
  return ID_RE.test(t) ? t : null;
}

export function parseQrPayload(text) {
  const t = String(text ?? '').trim();
  if (t.startsWith('{')) {
    try {
      const o = JSON.parse(t);
      return cleanId(o.pid ?? o.id ?? o.user_id);
    } catch { return null; }
  }
  if (/^https?:\/\//i.test(t)) {
    try {
      const u = new URL(t);
      return cleanId(u.searchParams.get('pid') ?? u.searchParams.get('id') ?? u.searchParams.get('user_id'));
    } catch { return null; }
  }
  return cleanId(t);
}

// Reads the session part of a query string. settingKeys = Object.keys(DEFAULTS); targets = UPLOAD_TARGETS.
// Returns { study, pid, to, settings, error }; error is a short code ('study', 'pid', 'to', 'key:<name>') or null.
export function sessionFromQuery(search, settingKeys, targets) {
  const q = new URLSearchParams(search);
  const out = { study: null, pid: null, to: null, settings: {}, error: null };
  const bad = e => { out.error ??= e; };
  if (q.has('study')) { out.study = cleanId(q.get('study')); if (!out.study) bad('study'); }
  if (q.has('pid')) { out.pid = cleanId(q.get('pid')); if (!out.pid) bad('pid'); }
  if (q.has('to')) { const n = q.get('to'); if (Object.hasOwn(targets, n)) out.to = n; else bad('to'); }
  for (const [k, v] of q) {
    if (SESSION_KEYS.includes(k)) continue;
    if (EXTRA_KEYS.includes(k)) { out.settings[k] = v; continue; }
    if (settingKeys.includes(k) && v.trim() !== '' && Number.isFinite(Number(v))) out.settings[k] = Number(v);
    else bad(`key:${k}`);
  }
  return out;
}

// Scanned text -> { kind: 'id', pid } (plain ID, foreign link or JSON with only an ID),
// { kind: 'session', url } (a code with study / target / settings: open that URL), or { kind: 'error', error }.
// appUrl = this app's own address (location.href); a session code must point to the same site, and is opened at
// this app's own path, so a code made for the live app also works in a preview and the other way round.
export function parseSessionCode(text, appUrl, settingKeys, targets) {
  const t = String(text ?? '').trim();
  let search = null, foreign = false;
  if (/^https?:\/\//i.test(t)) {
    let u; try { u = new URL(t); } catch { return { kind: 'error', error: 'noid' }; }
    search = u.search; foreign = u.origin !== new URL(appUrl).origin;
  } else if (t.startsWith('{')) {
    let o; try { o = JSON.parse(t); } catch { return { kind: 'error', error: 'noid' }; }
    if (!o || typeof o !== 'object') return { kind: 'error', error: 'noid' };
    const q = new URLSearchParams();
    for (const [k, v] of Object.entries(o)) {
      if (k === 'set' && v && typeof v === 'object') for (const [k2, v2] of Object.entries(v)) q.set(k2, String(v2));
      else if (k === 'id' || k === 'user_id') q.set('pid', String(v));
      else if (k !== 'url') q.set(k, String(v));
    }
    search = `?${q}`;
  } else {
    const pid = cleanId(t);
    return pid ? { kind: 'id', pid } : { kind: 'error', error: 'noid' };
  }
  const q = new URLSearchParams(search);
  const isSession = q.has('study') || q.has('to') || [...q.keys()].some(k => settingKeys.includes(k) || EXTRA_KEYS.includes(k));
  if (!isSession || foreign) {   // ID-only codes (any site, as before 0.1.56)
    const pid = parseQrPayload(t);
    if (pid) return { kind: 'id', pid };
    return { kind: 'error', error: foreign ? 'foreign' : 'noid' };
  }
  const s = sessionFromQuery(search, settingKeys, targets);
  if (s.error) return { kind: 'error', error: s.error };
  return { kind: 'session', url: sessionUrl(appUrl, s) };
}

// Builds a session link: base = the app's address (its query and hash are dropped).
export function sessionUrl(base, { study, pid, to, settings = {} }) {
  const u = new URL(base); u.search = ''; u.hash = '';
  if (study) u.searchParams.set('study', study);
  if (pid) u.searchParams.set('pid', pid);
  if (to) u.searchParams.set('to', to);
  for (const [k, v] of Object.entries(settings)) u.searchParams.set(k, String(v));
  return u.href;
}
