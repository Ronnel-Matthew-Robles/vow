// Polar Plus license layer. This is the ONLY file allowed to talk to
// Polar, and the second of Vow's two permitted network calls.
//
// Invariant: nothing in here is ever consulted by the blocking engine.
// background.js must never import this file. A missing, invalid, or
// revoked license changes content depth only; protection is untouched.

import {
  POLAR_VALIDATE_URL,
  POLAR_ORGANIZATION_ID,
  LICENSE_REVALIDATE_HOURS,
  LICENSE_GRACE_DAYS,
} from '../config.js';

const HOUR = 3600000;
const DAY = 24 * HOUR;

// Pure: decide Plus from the cached record alone. A previously valid
// license keeps working offline for the grace window, then quietly
// drops to free. Never throws.
export function evaluateLicense(record, now) {
  if (!record || record.status !== 'valid') return { plusActive: false };
  const age = now - (record.validatedAt || 0);
  return { plusActive: age <= LICENSE_GRACE_DAYS * DAY };
}

// Pure: is it time to ask Polar again?
export function shouldRevalidate(record, now) {
  if (!record || !record.status || record.status === 'none') return false;
  return now - (record.validatedAt || 0) > LICENSE_REVALIDATE_HOURS * HOUR;
}

// Network: validate a key with Polar. Returns a status string, or null
// when the network was unreachable (meaning: keep whatever is cached).
export async function validateKey(key) {
  try {
    const res = await fetch(POLAR_VALIDATE_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ key, organization_id: POLAR_ORGANIZATION_ID }),
    });
    // 4xx means Polar understood and said no (bad key, bad org id);
    // only transient conditions count as "unreachable".
    if (res.status === 404 || (res.status >= 400 && res.status < 500 && res.status !== 408 && res.status !== 429)) {
      return 'invalid';
    }
    if (!res.ok) return null;
    const data = await res.json();
    // Polar statuses: granted, revoked, disabled
    if (data && data.status === 'granted') return 'valid';
    if (data && (data.status === 'revoked' || data.status === 'disabled')) return 'revoked';
    return 'invalid';
  } catch {
    return null;
  }
}

// Refresh the cached record if it is due. Quiet on every failure path.
export async function ensureFreshLicense() {
  const { license } = await chrome.storage.local.get('license');
  const now = Date.now();
  if (!license || !license.key || !shouldRevalidate(license, now)) return license || null;
  const status = await validateKey(license.key);
  if (status === null) return license; // unreachable: keep cache, grace decides
  const updated = { ...license, status, validatedAt: now };
  await chrome.storage.local.set({ license: updated });
  return updated;
}

// Activate a key the user just entered. Returns the stored record.
export async function activateKey(key) {
  const status = await validateKey(key);
  if (status === null) return { ok: false, reason: 'offline' };
  const record = { key, status, validatedAt: Date.now() };
  await chrome.storage.local.set({ license: record });
  return { ok: status === 'valid', record };
}

export async function deactivate() {
  await chrome.storage.local.set({ license: null });
}
