import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { transformSync } from '@babel/core';
import { englishInterface } from '../build/englishInterface.js';
import { notificationFor, preferenceDefaults, readPreferences } from '../src/lib/accountPreferences.js';

test('only saved account settings override defaults', () => {
  const account = readPreferences({ language: 'en', appearance: 'dark', showOnline: false, messages: false });
  assert.equal(account.language, 'en');
  assert.equal(account.showOnline, false);
  assert.deepEqual(readPreferences(), preferenceDefaults);
  assert.deepEqual(readPreferences({ appearance: 'invalid', messages: 'false' }), preferenceDefaults);
});

test('notification preferences filter each event and suppress self-generated activity', () => {
  for (const [event, key] of [['receive_message', 'messages'], ['match_created', 'matches'], ['booking_updated', 'bookings']]) {
    assert.equal(notificationFor(event, {}, preferenceDefaults, 1).key, key);
    assert.equal(notificationFor(event, {}, { ...preferenceDefaults, [key]: false }, 1), null);
  }
  assert.equal(notificationFor('receive_message', { senderId: 1 }, preferenceDefaults, 1), null);
  assert.equal(notificationFor('booking_updated', { actorId: 1 }, preferenceDefaults, 1), null);
});

function english(source) {
  return transformSync(source, {
    configFile: false,
    babelrc: false,
    parserOpts: { plugins: ['jsx'] },
    plugins: [englishInterface],
  }).code;
}

test('English settings, navigation, and help are localized while keeping route URLs', () => {
  const render = file => english(readFileSync(new URL(`../src/${file}`, import.meta.url), 'utf8'));
  const settings = render('pages/Settings.jsx');
  assert.match(settings, /Account & Security/);
  assert.match(settings, /Personal Preferences/);
  assert.match(settings, /About MindMatch/);
  assert.match(settings, /to="\/help"/);
  assert.match(settings, /<details className="account-card">/);
  assert.match(render('components/BottomNavigation.jsx'), /Overview/);
  assert.match(render('pages/Help.jsx'), /How can we help\?/);
  assert.match(render('App.jsx'), /Help\?english/);
});

test('English presets keep stored preference values and localize their labels', () => {
  const api = english(readFileSync(new URL('../src/lib/matchingApi.js', import.meta.url), 'utf8'));
  assert.match(api, /LANGUAGE_OPTIONS = \['Tiếng Việt'/);
  assert.match(api, /'Tiếng Việt': "Vietnamese"/);
  assert.match(api, /'en-GB'|"en-GB"/);
});
