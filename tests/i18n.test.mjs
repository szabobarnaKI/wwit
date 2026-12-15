import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pickLang, t, num, STRINGS, LANGS } from '../js/i18n.js';

test('language from phone settings, English fallback', () => {
  assert.equal(pickLang(['sv-SE', 'en-US']), 'sv');
  assert.equal(pickLang(['nb-NO']), 'nb');
  assert.equal(pickLang(['no']), 'nb');
  assert.equal(pickLang(['nn-NO']), 'nb');
  assert.equal(pickLang(['da']), 'da');
  assert.equal(pickLang(['hu-HU']), 'hu');
  assert.equal(pickLang(['de-DE', 'hu']), 'hu');
  assert.equal(pickLang(['de-DE', 'fr']), 'en');
  assert.equal(pickLang([]), 'en');
  assert.equal(pickLang(undefined), 'en');
});

test('every language has every English key and the same placeholders', () => {
  const ph = s => [...s.matchAll(/\{(\w+)\}/g)].map(m => m[1]).sort().join();
  for (const l of LANGS) for (const k of Object.keys(STRINGS.en)) {
    assert.ok(typeof STRINGS[l][k] === 'string' && STRINGS[l][k].length, `${l}.${k} missing`);
    assert.equal(ph(STRINGS[l][k]), ph(STRINGS.en[k]), `${l}.${k} placeholders`);
  }
  for (const l of LANGS) for (const k of Object.keys(STRINGS[l])) assert.ok(k in STRINGS.en, `${l}.${k} extra`);
});

test('placeholders and number format', () => {
  assert.equal(t('rateOk', { hz: 60 }, 'hu'), 'A kijelző 60 Hz-en működik.');
  assert.equal(t('ci', { lo: 'a', hi: 'b', u: 'c' }, 'en'), '95% CI a to b c');
  assert.equal(num(12.234, 2, 'sv'), '12,23');
  assert.equal(num(12.234, 2, 'en'), '12.23');
  assert.equal(num(NaN, 2, 'en'), '–');
});

test('0.1.41 language order: ?lang= > remembered flag > phone language > English', async () => {
  const { resolveLang, LANG_NAMES } = await import('../js/i18n.js');
  assert.equal(resolveLang({ languages: ['sv-SE'] }), 'sv');                         // first run: phone language
  assert.equal(resolveLang({ languages: ['de-DE', 'fr'] }), 'en');                   // unsupported phone: English
  assert.equal(resolveLang({ stored: 'hu', languages: ['sv-SE'] }), 'hu');           // remembered flag wins
  assert.equal(resolveLang({ stored: 'xx', languages: ['da'] }), 'da');              // junk in storage ignored
  assert.equal(resolveLang({ query: 'nb', stored: 'hu', languages: ['sv'] }), 'nb'); // test link wins
  for (const l of LANGS) assert.ok(LANG_NAMES[l]);
});
