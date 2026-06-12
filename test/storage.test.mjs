import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULTS, withDefaults } from '../src/lib/storage.js';

test('withDefaults fills missing keys and deep-merges settings', () => {
  const s = withDefaults({ settings: { delaySeconds: 20 } });
  assert.equal(s.settings.delaySeconds, 20);
  assert.equal(s.settings.tradition, DEFAULTS.settings.tradition);
  assert.equal(s.settings.protectionEnabled, true);
  assert.equal(s.onboarded, false);
  assert.deepEqual(s.customBlocked, []);
  assert.equal(s.pin, null);
});

test('withDefaults preserves stored values and does not share references with DEFAULTS', () => {
  const s = withDefaults({ vowText: 'I want to be present for my family.' });
  assert.equal(s.vowText, 'I want to be present for my family.');
  s.customBlocked.push('x.com');
  assert.deepEqual(DEFAULTS.customBlocked, []);
});

test('withDefaults tolerates undefined input', () => {
  const s = withDefaults(undefined);
  assert.equal(s.streak, null);
  assert.equal(s.blocklist, null);
});
