// Storage schema and helpers. Everything Vow knows lives in
// chrome.storage.local on this device. Nothing is synced or sent anywhere.

export const DEFAULTS = {
  onboarded: false,
  vowText: '',
  settings: {
    delaySeconds: null, // null means "use config default"
    tradition: 'general',
    protectionEnabled: true,
    theme: 'night',
  },
  pin: null, // { hash, salt }
  pendingDisable: null, // { requestedAt, effectiveAt }
  customBlocked: [],
  blocklist: null, // { domains, updatedAt, source }
  bypasses: {}, // hostname -> expiresAt
  streak: null, // created on first choice; { startedAt, keptCount, slipCount, bestDays }
  journal: [], // [{ at, text, kind }]
  license: null, // { key, status, validatedAt }
  reviewPromptDismissed: false, // the one-time gentle rate ask
};

// Pure merge of raw storage over defaults. Settings deep-merge one level.
export function withDefaults(raw) {
  const r = raw || {};
  const out = {};
  for (const key of Object.keys(DEFAULTS)) {
    if (key === 'settings') {
      out.settings = { ...DEFAULTS.settings, ...(r.settings || {}) };
    } else if (key in r && r[key] !== undefined) {
      out[key] = r[key];
    } else {
      out[key] = structuredClone(DEFAULTS[key]);
    }
  }
  return out;
}

export async function getState(keys) {
  const raw = await chrome.storage.local.get(keys || null);
  return withDefaults(raw);
}

export async function setState(patch) {
  await chrome.storage.local.set(patch);
}
