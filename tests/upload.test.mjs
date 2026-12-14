import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildPayload as bp, postRun, runBase, getDeviceId, newDeviceId } from '../js/upload.js';
const buildPayload = (k, m, a, f) => bp(k, m, a, f, 'K7M2QX9A');
import worker from '../tools/upload-worker/worker.js';

const meta = { userId: 'SUBJ-0042', startedAt: '2026-12-14T09:00:00.123Z', appVersion: '0.1.20', sessionId: 's1' };
const attempts = [{ index: 0, order: 0, attempt: 1, valid: true, match: 1, frameTimes: [0, 8.3, 16.7] }];
const env = { GITHUB_TOKEN: 't', REPO: 'o/wwit-data', BRANCH: 'main', DIR: 'runs', UPLOAD_KEY: 'k',
  ALLOWED_ORIGIN: 'https://szabobarnaki.github.io' };

test('payload: files under ID / phone ID, phone ID in names and CSVs', () => {
  const p = buildPayload('k', meta, attempts, {});
  assert.deepEqual(p.files.map(f => f.path), [
    'SUBJ-0042/K7M2QX9A/wwit_SUBJ-0042_K7M2QX9A_2026-12-14T09-00-00-123Z_trials.csv',
    'SUBJ-0042/K7M2QX9A/wwit_SUBJ-0042_K7M2QX9A_2026-12-14T09-00-00-123Z_frames.csv']);
  for (const f of p.files) assert.match(f.content.split('\r\n')[1], /^s1,SUBJ-0042,K7M2QX9A,/);
  // a run's own phone ID wins over the current phone's
  assert.match(bp('k', { ...meta, deviceId: 'AAAA2222' }, attempts, {}, 'K7M2QX9A').files[0].path, /^SUBJ-0042\/AAAA2222\/wwit_SUBJ-0042_AAAA2222_/);
  assert.equal(runBase({ ...meta, deviceId: 'K7M2QX9A' }), 'wwit_SUBJ-0042_K7M2QX9A_2026-12-14T09-00-00-123Z');
});

test('phone ID: 8 unambiguous characters, made once and kept', () => {
  const store = new Map(), st = { getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, v) };
  const a = getDeviceId(st), b = getDeviceId(st);
  assert.match(a, /^[A-HJ-NP-Z2-9]{8}$/); assert.equal(a, b);
  const ids = new Set(Array.from({ length: 2000 }, () => newDeviceId())); assert.equal(ids.size, 2000);
  store.set('wwit.deviceId', 'bad'); assert.notEqual(getDeviceId(st), 'bad');
});

// worker with GitHub mocked; returns the PUTs it made
async function runWorker(payload, ghStatus = [201, 201]) {
  const calls = [], orig = globalThis.fetch;
  globalThis.fetch = async (url, init) => { calls.push({ url, init }); return new Response('{}', { status: ghStatus[calls.length - 1] ?? 201 }); };
  try {
    const r = await worker.fetch(new Request('https://w.example/', { method: 'POST', body: JSON.stringify(payload) }), env);
    return { status: r.status, body: await r.json(), calls, cors: r.headers.get('Access-Control-Allow-Origin') };
  } finally { globalThis.fetch = orig; }
}

test('worker commits both files with base64 content', async () => {
  const p = buildPayload('k', meta, attempts, {});
  const { status, body, calls, cors } = await runWorker(p);
  assert.equal(status, 200); assert.ok(body.ok); assert.equal(cors, env.ALLOWED_ORIGIN);
  assert.equal(calls.length, 2);
  assert.equal(calls[0].url, 'https://api.github.com/repos/o/wwit-data/contents/runs/SUBJ-0042/K7M2QX9A/wwit_SUBJ-0042_K7M2QX9A_2026-12-14T09-00-00-123Z_trials.csv');
  const sent = JSON.parse(calls[0].init.body);
  assert.equal(Buffer.from(sent.content, 'base64').toString('utf8'), p.files[0].content);
  assert.equal(sent.branch, 'main'); assert.equal(calls[0].init.method, 'PUT');
});

test('worker: existing file (422) counts as done, never overwritten', async () => {
  const { status, body } = await runWorker(buildPayload('k', meta, attempts, {}), [422, 201]);
  assert.equal(status, 200); assert.ok(body.ok); assert.match(body.done[0], /already there/);
});

test('worker refuses wrong key, bad paths and GitHub errors', async () => {
  assert.equal((await runWorker(buildPayload('x', meta, attempts, {}))).status, 403);
  const p = buildPayload('k', meta, attempts, {}); p.files[0].path = '../K7M2QX9A/wwit_a_trials.csv';
  const r = await runWorker(p); assert.equal(r.status, 400); assert.equal(r.calls.length, 0);
  const p2 = buildPayload('k', meta, attempts, {}); p2.files[0].path = 'A/K7M2QX9A/evil.js';
  assert.equal((await runWorker(p2)).status, 400);
  p2.files[0].path = 'A/wwit_A_x_trials.csv';   // no phone folder
  assert.equal((await runWorker(p2)).status, 400);
  assert.equal((await runWorker(buildPayload('k', meta, attempts, {}), [500])).status, 502);
});

test('postRun reports ok / error / no connection', async () => {
  const ok = await postRun('u', {}, async () => new Response('{"ok":true}', { status: 200 }));
  assert.deepEqual(ok, { ok: true });
  const bad = await postRun('u', {}, async () => new Response('{"ok":false,"error":"wrong key"}', { status: 403 }));
  assert.deepEqual(bad, { ok: false, error: 'wrong key' });
  const off = await postRun('u', {}, async () => { throw new TypeError('fail'); });
  assert.deepEqual(off, { ok: false, error: 'no connection' });
});

test('old rpm fits are exported in deg/frame', async () => {
  const { fitInDpf } = await import('../js/csv.js');
  const f = fitInDpf({ units: 'rpm', v50: 240, v50lo: 230, v50hi: 250, b0: 3, b1: -0.0125, se1: 0.001, hz: 120 }, meta);
  assert.equal(f.v50, 12); assert.equal(f.v50lo, 11.5); assert.equal(f.b1, -0.25); assert.equal(f.b0, 3);
  const g = fitInDpf({ v50: 1440, b1: -0.001 }, { calibHz: 120 });   // deg/s, before 0.1.11
  assert.equal(g.v50, 12); assert.equal(g.b1, -0.12);
  assert.equal(fitInDpf({ units: 'dpf', v50: 11 }, meta).v50, 11);
});
