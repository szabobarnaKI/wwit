import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sessionFromQuery, parseSessionCode, sessionUrl } from '../js/qrpayload.js';
import { DEFAULTS, UPLOAD_TARGETS, readConfig } from '../js/config.js';
import { buildPayload } from '../js/upload.js';

const KEYS = Object.keys(DEFAULTS), APP = 'https://szabobarnaki.github.io/wwit/preview/qr-session/?lang=hu';

test('session link round trip: study, pid, target, settings', () => {
  const url = sessionUrl('https://szabobarnaki.github.io/wwit/', { study: 'HF-PILOT', pid: 'P017', to: 'wwit-data',
    settings: { test: 1, itShortMm: 25, lang: 'hu' } });
  assert.equal(url, 'https://szabobarnaki.github.io/wwit/?study=HF-PILOT&pid=P017&to=wwit-data&test=1&itShortMm=25&lang=hu');
  const s = sessionFromQuery(new URL(url).search, KEYS, UPLOAD_TARGETS);
  assert.deepEqual(s, { study: 'HF-PILOT', pid: 'P017', to: 'wwit-data', settings: { test: 1, itShortMm: 25, lang: 'hu' }, error: null });
  assert.equal(readConfig(new URL(url).search).cfg.itShortMm, 25);
});

test('session: unknown target, bad study, unknown setting are errors', () => {
  assert.equal(sessionFromQuery('?to=https://evil.example', KEYS, UPLOAD_TARGETS).error, 'to');
  assert.equal(sessionFromQuery('?to=toString', KEYS, UPLOAD_TARGETS).error, 'to');
  assert.equal(sessionFromQuery('?study=a b', KEYS, UPLOAD_TARGETS).error, 'study');
  assert.equal(sessionFromQuery('?study=X&foo=1', KEYS, UPLOAD_TARGETS).error, 'key:foo');
  assert.equal(sessionFromQuery('?itShortMm=abc', KEYS, UPLOAD_TARGETS).error, 'key:itShortMm');
});

test('scanned codes: plain ID, foreign ID link, session link, JSON session', () => {
  assert.deepEqual(parseSessionCode(' SUBJ-0042 ', APP, KEYS, UPLOAD_TARGETS), { kind: 'id', pid: 'SUBJ-0042' });
  assert.deepEqual(parseSessionCode('https://x.org/g?study=W&pid=S1', APP, KEYS, UPLOAD_TARGETS), { kind: 'id', pid: 'S1' });
  assert.deepEqual(parseSessionCode('https://x.org/g?study=W', APP, KEYS, UPLOAD_TARGETS), { kind: 'error', error: 'foreign' });
  // a live-app code opens at the current app's path (preview here); the current query is dropped
  assert.deepEqual(parseSessionCode('https://szabobarnaki.github.io/wwit/?study=HF&pid=P1&test=2', APP, KEYS, UPLOAD_TARGETS),
    { kind: 'session', url: 'https://szabobarnaki.github.io/wwit/preview/qr-session/?study=HF&pid=P1&test=2' });
  assert.deepEqual(parseSessionCode('{"study":"HF","pid":"P1","to":"none","set":{"test":1}}', APP, KEYS, UPLOAD_TARGETS),
    { kind: 'session', url: 'https://szabobarnaki.github.io/wwit/preview/qr-session/?study=HF&pid=P1&to=none&test=1' });
  assert.deepEqual(parseSessionCode('https://szabobarnaki.github.io/wwit/?pid=P1&to=elsewhere', APP, KEYS, UPLOAD_TARGETS),
    { kind: 'error', error: 'to' });
  assert.deepEqual(parseSessionCode('https://szabobarnaki.github.io/wwit/?pid=P1', APP, KEYS, UPLOAD_TARGETS), { kind: 'id', pid: 'P1' });
  assert.deepEqual(parseSessionCode('no id here', APP, KEYS, UPLOAD_TARGETS), { kind: 'error', error: 'noid' });
});

test('study name in file names and CSV, Worker folder layout unchanged', () => {
  const meta = { userId: 'P017', deviceId: 'K7M2QX9A', study: 'HF-PILOT', target: 'wwit-data',
    startedAt: '2026-12-18T09:00:00.000Z', appVersion: '0.1.56', sessionId: 's1' };
  const p = buildPayload('k', meta, [{ index: 0, order: 0, attempt: 1, valid: true, match: 1, frameTimes: [0, 16.7] }], {}, 'K7M2QX9A');
  assert.equal(p.files[0].path, 'P017/K7M2QX9A/wwit_HF-PILOT_P017_K7M2QX9A_2026-12-18T09-00-00-000Z_trials.csv');
  const [head, row] = p.files[0].content.split('\r\n');
  const cols = head.split(','), vals = row.split(',');
  assert.equal(vals[cols.indexOf('study')], 'HF-PILOT');
  assert.equal(vals[cols.indexOf('upload_target')], 'wwit-data');
});

test('upload targets: names only, wwit-data is the default Worker', () => {
  assert.ok(UPLOAD_TARGETS['wwit-data'].url.startsWith('https://'));
  assert.equal(UPLOAD_TARGETS.none.url, '');
});
