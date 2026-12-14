// WWIT upload proxy (Cloudflare Worker, free plan). Receives a run's CSV files from the app and commits them to a
// GitHub repository with a token that only this Worker knows. Setup: tools/upload-worker/SETUP.md.
// Variables (Worker > Settings > Variables and Secrets):
//   GITHUB_TOKEN   secret: fine-grained token, ONLY the data repo, permission Contents: read and write
//   REPO           e.g. szabobarnaKI/wwit-data
//   BRANCH         e.g. main
//   DIR            folder in the repo, e.g. runs
//   UPLOAD_KEY     must equal UPLOAD.key in js/config.js (not a secret: it only filters junk)
//   ALLOWED_ORIGIN https://szabobarnaki.github.io

const MAX_FILE = 20 * 1024 * 1024;                     // bytes per file
// <ID>/<phone ID>/wwit_<ID>_<phone ID>_<time>_trials|frames.csv (app 0.1.21)
const PATH_RE = /^[A-Za-z0-9_.-]{1,64}\/[A-Z2-9]{8}\/wwit_[A-Za-z0-9_.-]{1,160}_(trials|frames)\.csv$/;

function b64(text) {                                   // UTF-8 text -> base64, in chunks (large frame logs)
  const bytes = new TextEncoder().encode(text);
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
}

export default {
  async fetch(req, env) {
    const cors = { 'Access-Control-Allow-Origin': env.ALLOWED_ORIGIN || '*',
      'Access-Control-Allow-Methods': 'POST, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type' };
    const reply = (status, obj) => new Response(JSON.stringify(obj),
      { status, headers: { ...cors, 'Content-Type': 'application/json' } });
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
    if (req.method !== 'POST') return reply(405, { ok: false, error: 'POST only' });

    let p;
    try { p = JSON.parse(await req.text()); } catch { return reply(400, { ok: false, error: 'bad JSON' }); }
    if (!p || p.key !== env.UPLOAD_KEY) return reply(403, { ok: false, error: 'wrong key' });
    if (!Array.isArray(p.files) || p.files.length < 1 || p.files.length > 4) return reply(400, { ok: false, error: 'bad files' });
    for (const f of p.files) {
      if (typeof f?.path !== 'string' || !PATH_RE.test(f.path) || f.path.includes('..'))
        return reply(400, { ok: false, error: `bad path ${String(f?.path).slice(0, 80)}` });
      if (typeof f.content !== 'string' || !f.content.length || f.content.length > MAX_FILE)
        return reply(400, { ok: false, error: `bad content ${f.path}` });
    }

    const gh = { Authorization: `Bearer ${env.GITHUB_TOKEN}`, Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28', 'User-Agent': 'wwit-upload-worker' };
    const done = [];
    for (const f of p.files) {
      const path = `${(env.DIR || 'runs').replace(/^\/+|\/+$/g, '')}/${f.path}`;
      const url = `https://api.github.com/repos/${env.REPO}/contents/${path.split('/').map(encodeURIComponent).join('/')}`;
      const body = JSON.stringify({ message: `upload ${f.path} (app ${String(p.appVersion || '?').slice(0, 20)})`,
        content: b64(f.content), branch: env.BRANCH || 'main' });
      let r = await fetch(url, { method: 'PUT', headers: gh, body });
      if (r.status === 409) {                          // branch moved under us (two uploads at once): try once more
        await new Promise(res => setTimeout(res, 1500));
        r = await fetch(url, { method: 'PUT', headers: gh, body });
      }
      // 422 = file already there (a retry of an earlier upload): never overwrite, count as done
      if (r.status === 422) { done.push(`${path} (already there)`); continue; }
      if (!r.ok) return reply(502, { ok: false, error: `GitHub ${r.status} on ${f.path}`, done });
      done.push(path);
    }
    return reply(200, { ok: true, done });
  },
};
