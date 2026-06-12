import { test } from 'node:test';
import assert from 'node:assert/strict';
import { hashPin, verifyPin } from '../src/lib/pin.js';

test('hash roundtrip verifies, wrong pin fails, salt randomizes', async () => {
  const rec = await hashPin('1234');
  assert.equal(typeof rec.hash, 'string');
  assert.equal(typeof rec.salt, 'string');
  assert.ok(rec.hash.length >= 64);
  assert.equal(await verifyPin('1234', rec), true);
  assert.equal(await verifyPin('4321', rec), false);
  assert.equal(await verifyPin('', rec), false);
  const rec2 = await hashPin('1234');
  assert.notEqual(rec.salt, rec2.salt);
  assert.notEqual(rec.hash, rec2.hash);
});

test('verifyPin handles missing record safely', async () => {
  assert.equal(await verifyPin('1234', null), false);
});
