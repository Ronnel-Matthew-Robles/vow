// Vow service worker: the blocking engine.
//
// Privacy invariant: the only remote fetch in this file is the oisd
// blocklist refresh. This file must never import src/lib/license.js;
// no license or payment state can reach a blocking decision.

import {
  BLOCKLIST_URL,
  BLOCKLIST_REFRESH_DAYS,
  BLOCKLIST_MIN_REFRESH_HOURS,
  BYPASS_TTL_MINUTES,
  DISABLE_COOLDOWN_MINUTES,
} from './src/config.js';
import { parseBlocklist, makeFinder, normalizeUserDomain } from './src/lib/blocklist.js';
import { withDefaults } from './src/lib/storage.js';
import { newStreak, recordKept, recordSlip } from './src/lib/streak.js';

const ALARM_NAME = 'refresh-blocklist';
// A real oisd list is thousands of entries; refuse suspiciously small
// fetch results so a bad response can never wipe protection.
const MIN_PLAUSIBLE_ENTRIES = 1000;

// In-memory engine state, rebuilt from storage whenever the worker wakes.
let engine = null;
let initPromise = null;

function ensureInit() {
  if (!initPromise) {
    // a failed init must not be cached forever: clear it so the next
    // navigation retries instead of leaving protection silently off
    initPromise = init().catch((err) => {
      initPromise = null;
      throw err;
    });
  }
  return initPromise;
}

// Only the keys the engine needs. The license record is deliberately
// not loaded: the blocking engine must never hold payment state.
const ENGINE_KEYS = ['blocklist', 'customBlocked', 'bypasses', 'settings', 'pendingDisable'];

async function init() {
  const s = withDefaults(await chrome.storage.local.get(ENGINE_KEYS));
  let blocklist = s.blocklist;
  if (!blocklist || !Array.isArray(blocklist.domains) || blocklist.domains.length === 0) {
    const res = await fetch(chrome.runtime.getURL('data/blocklist-snapshot.txt'));
    const domains = parseBlocklist(await res.text());
    blocklist = { domains, updatedAt: Date.now(), source: 'bundled' };
    await chrome.storage.local.set({ blocklist });
  }
  engine = {
    listDomains: blocklist.domains,
    listMeta: { updatedAt: blocklist.updatedAt, source: blocklist.source, count: blocklist.domains.length },
    customBlocked: s.customBlocked,
    finder: makeFinder([...blocklist.domains, ...s.customBlocked]),
    bypasses: s.bypasses,
    settings: s.settings,
    pendingDisable: s.pendingDisable,
  };
  const alarm = await chrome.alarms.get(ALARM_NAME);
  if (!alarm) {
    chrome.alarms.create(ALARM_NAME, { periodInMinutes: BLOCKLIST_REFRESH_DAYS * 24 * 60 });
  }
}

function rebuildFinder() {
  engine.finder = makeFinder([...engine.listDomains, ...engine.customBlocked]);
}

// Expiry is checked at match time, so a bypass truly ends when its
// fifteen minutes do, not whenever state happens to be rebuilt.
function findLiveBypass(hostname) {
  let host = (hostname || '').toLowerCase();
  if (host.endsWith('.')) host = host.slice(0, -1);
  const now = Date.now();
  while (host) {
    const expiresAt = engine.bypasses[host];
    if (expiresAt && expiresAt > now) return host;
    const dot = host.indexOf('.');
    if (dot === -1) return null;
    host = host.slice(dot + 1);
  }
  return null;
}

async function pruneBypasses() {
  const now = Date.now();
  const pruned = {};
  for (const [domain, expiresAt] of Object.entries(engine.bypasses)) {
    if (expiresAt > now) pruned[domain] = expiresAt;
  }
  engine.bypasses = pruned;
  await chrome.storage.local.set({ bypasses: pruned });
}

// Protection is active unless explicitly disabled, or a pending pause has
// reached its cooldown moment (finalized lazily here).
function protectionActive() {
  if (engine.pendingDisable && Date.now() >= engine.pendingDisable.effectiveAt) {
    engine.settings = { ...engine.settings, protectionEnabled: false };
    engine.pendingDisable = null;
    chrome.storage.local.set({ settings: engine.settings, pendingDisable: null });
  }
  return engine.settings.protectionEnabled !== false;
}

// --- Navigation interception -------------------------------------------

async function maybeRedirect(details) {
  if (details.frameId !== 0) return;
  try {
    if (!/^https?:$/.test(new URL(details.url).protocol)) return;
    await ensureInit();
    if (!protectionActive()) return;
    const hostname = new URL(details.url).hostname;
    const matched = engine.finder(hostname);
    if (!matched) return;
    if (findLiveBypass(hostname)) return;
    const target = encodeURIComponent(details.url);
    await chrome.tabs.update(details.tabId, {
      url: chrome.runtime.getURL('vow.html') + '?target=' + target,
    });
  } catch {
    // A failed update (tab already gone) must never crash the listener.
  }
}

// onBeforeNavigate catches navigations early; onCommitted is the
// backstop for server-side redirect chains and cold-start races, where
// the final URL only becomes visible at commit time.
chrome.webNavigation.onBeforeNavigate.addListener(maybeRedirect);
chrome.webNavigation.onCommitted.addListener(maybeRedirect);

// --- Install + alarms ---------------------------------------------------

chrome.runtime.onInstalled.addListener((details) => {
  chrome.alarms.create(ALARM_NAME, { periodInMinutes: BLOCKLIST_REFRESH_DAYS * 24 * 60 });
  if (details.reason === 'install') {
    chrome.tabs.create({ url: chrome.runtime.getURL('onboarding.html') });
  }
});

chrome.alarms.onAlarm.addListener(async (alarm) => {
  if (alarm.name !== ALARM_NAME) return;
  await ensureInit();
  await refreshBlocklist();
});

async function refreshBlocklist() {
  const minGapMs = BLOCKLIST_MIN_REFRESH_HOURS * 3600000;
  const { blocklistFetchedAt } = await chrome.storage.local.get('blocklistFetchedAt');
  if (blocklistFetchedAt && Date.now() - blocklistFetchedAt < minGapMs) return;
  try {
    const res = await fetch(BLOCKLIST_URL, { cache: 'no-cache' });
    if (!res.ok) return;
    const domains = parseBlocklist(await res.text());
    if (domains.length < MIN_PLAUSIBLE_ENTRIES) return;
    const blocklist = { domains, updatedAt: Date.now(), source: 'remote' };
    // stamped only on success, so a failed week retries at the next alarm
    await chrome.storage.local.set({ blocklist, blocklistFetchedAt: Date.now() });
    engine.listDomains = domains;
    engine.listMeta = { updatedAt: blocklist.updatedAt, source: 'remote', count: domains.length };
    rebuildFinder();
  } catch {
    // Offline or unreachable: the cached list keeps protecting.
  }
}

// --- Message API for the extension's own pages --------------------------

const handlers = {
  async getStatus() {
    return {
      active: protectionActive(),
      pendingDisable: engine.pendingDisable,
      listCount: engine.listMeta.count,
      listUpdatedAt: engine.listMeta.updatedAt,
      listSource: engine.listMeta.source,
      customBlocked: engine.customBlocked,
    };
  },

  async isBlocked({ url }) {
    try {
      const hostname = new URL(url).hostname;
      return { matched: engine.finder(hostname) };
    } catch {
      return { matched: null };
    }
  },

  // Lets one matched site through for a short while. Scoped to the matched
  // base domain so in-site redirects work; expires on its own.
  async addBypass({ hostname }) {
    const matched = engine.finder(hostname) || hostname.toLowerCase();
    await pruneBypasses();
    engine.bypasses[matched] = Date.now() + BYPASS_TTL_MINUTES * 60000;
    await chrome.storage.local.set({ bypasses: engine.bypasses });
    return { ok: true };
  },

  // Serialize streak and journal updates in one place.
  async recordChoice({ kind, reflection }) {
    const now = Date.now();
    const s = withDefaults(await chrome.storage.local.get(['streak', 'journal']));
    let streak = s.streak || newStreak(now);
    streak = kind === 'kept' ? recordKept(streak, now) : recordSlip(streak, now);
    const journal = s.journal;
    if (reflection && reflection.trim()) {
      journal.push({ at: now, text: reflection.trim().slice(0, 280), kind });
    }
    await chrome.storage.local.set({ streak, journal });
    return { streak };
  },

  // A reflection written after the moment has already been recorded.
  async addJournal({ text, kind }) {
    const trimmed = (text || '').trim();
    if (!trimmed) return { ok: false };
    const { journal } = withDefaults(await chrome.storage.local.get('journal'));
    journal.push({ at: Date.now(), text: trimmed.slice(0, 280), kind: kind === 'slip' ? 'slip' : 'kept' });
    await chrome.storage.local.set({ journal });
    return { ok: true };
  },

  async addCustomSite({ input }) {
    const domain = normalizeUserDomain(input);
    if (!domain) return { ok: false, error: 'invalid' };
    if (!engine.customBlocked.includes(domain)) {
      engine.customBlocked = [...engine.customBlocked, domain];
      rebuildFinder();
      await chrome.storage.local.set({ customBlocked: engine.customBlocked });
    }
    return { ok: true, domain };
  },

  // The calling page verifies the PIN before sending this.
  async removeCustomSite({ domain }) {
    engine.customBlocked = engine.customBlocked.filter((d) => d !== domain);
    rebuildFinder();
    await chrome.storage.local.set({ customBlocked: engine.customBlocked });
    // honesty: the community list may still cover it
    return { ok: true, stillOnList: !!engine.finder(domain) };
  },

  // Pausing waits out a cooldown; canceling a pause is always instant.
  async requestDisable() {
    const now = Date.now();
    engine.pendingDisable = {
      requestedAt: now,
      effectiveAt: now + DISABLE_COOLDOWN_MINUTES * 60000,
    };
    await chrome.storage.local.set({ pendingDisable: engine.pendingDisable });
    return { pendingDisable: engine.pendingDisable };
  },

  // Canceling a pause means "stay protected", even if the cooldown
  // happened to finish a moment ago.
  async cancelDisable() {
    engine.pendingDisable = null;
    engine.settings = { ...engine.settings, protectionEnabled: true };
    await chrome.storage.local.set({ settings: engine.settings, pendingDisable: null });
    return { ok: true };
  },

  async resumeProtection() {
    engine.pendingDisable = null;
    engine.settings = { ...engine.settings, protectionEnabled: true };
    await chrome.storage.local.set({ settings: engine.settings, pendingDisable: null });
    return { ok: true };
  },
};

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  const handler = handlers[message && message.type];
  if (!handler) return false;
  ensureInit()
    .then(() => handler(message))
    .then(sendResponse)
    .catch((err) => sendResponse({ ok: false, error: String(err) }));
  return true; // keep the channel open for the async response
});

// Settings and vow edits are written by the options page directly; keep
// the in-memory copies fresh.
chrome.storage.onChanged.addListener((changes, area) => {
  if (area !== 'local' || !engine) return;
  if (changes.settings) engine.settings = withDefaults({ settings: changes.settings.newValue }).settings;
  if (changes.pendingDisable) engine.pendingDisable = changes.pendingDisable.newValue || null;
  if (changes.customBlocked) {
    engine.customBlocked = changes.customBlocked.newValue || [];
    rebuildFinder();
  }
  if (changes.bypasses) {
    engine.bypasses = changes.bypasses.newValue || {};
  }
});

// Warm the engine as soon as the browser starts.
chrome.runtime.onStartup.addListener(() => {
  ensureInit();
});
ensureInit();
