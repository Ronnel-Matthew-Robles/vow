import { test } from 'node:test';
import assert from 'node:assert/strict';
import { evaluateLicense, shouldRevalidate } from '../src/lib/license.js';

const H = 3600000;
const D = 24 * H;

test('no license: free', () => {
  assert.equal(evaluateLicense(null, 0).plusActive, false);
  assert.equal(evaluateLicense(undefined, 0).plusActive, false);
});

test('valid and recently checked: plus', () => {
  assert.equal(evaluateLicense({ status: 'valid', validatedAt: 0 }, 24 * H).plusActive, true);
});

test('valid within the offline grace window: still plus', () => {
  assert.equal(evaluateLicense({ status: 'valid', validatedAt: 0 }, 13 * D).plusActive, true);
});

test('valid but stale beyond grace: free, never throws', () => {
  assert.equal(evaluateLicense({ status: 'valid', validatedAt: 0 }, 15 * D).plusActive, false);
});

test('revoked or invalid: free immediately', () => {
  assert.equal(evaluateLicense({ status: 'revoked', validatedAt: 0 }, H).plusActive, false);
  assert.equal(evaluateLicense({ status: 'invalid', validatedAt: 0 }, H).plusActive, false);
});

test('revalidate only after the revalidation interval', () => {
  assert.equal(shouldRevalidate({ status: 'valid', validatedAt: 0 }, 71 * H), false);
  assert.equal(shouldRevalidate({ status: 'valid', validatedAt: 0 }, 73 * H), true);
});

test('a keyless record never asks to revalidate', () => {
  assert.equal(shouldRevalidate(null, 100 * H), false);
});
