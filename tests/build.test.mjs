import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { buildHash } from '../tools/stamp_build.mjs';
import { BUILD_HASH } from '../js/build.js';

// 0.1.57 (D64): js/build.js must match the shipped files; run `node tools/stamp_build.mjs` after changing any of them
test('build fingerprint is up to date', () => {
  const root = fileURLToPath(new URL('..', import.meta.url));
  assert.equal(BUILD_HASH, buildHash(root).hash, 'js/build.js is stale: run node tools/stamp_build.mjs');
});
