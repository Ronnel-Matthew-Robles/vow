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
  if (!initPromise) initPromise = init();
  return initPromise;
}

async function init() {
  const s = withDefaults(await chrome.storage.local.get(null));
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
    bypassFinder: null,
    bypasses: s.bypasses,
    settings: s.settings,
    pendingDisable: s.pendingDisable,
  };
  rebuildBypassFinder();
  const alarm = await chrome.alarms.get(ALARM_NAME);
  if (!alarm) {
    chrome.alarms.create(ALARM_NAME, { periodInMinutes: BLOCKLIST_REFRESH_DAYS * 24 * 60 });
  }
}

function rebuildFinder() {
  engine.finder = makeFinder([...engine.listDomains, ...engine.customBlocked]);
}

function rebuildBypassFinder() {
  const now = Date.now();
  const live = Object.keys(engine.bypasses).filter((d) => engine.bypasses[d] > now);
  engine.bypassFinder = makeFinder(live);
}

async function pruneBypasses() {
  const now = Date.now();
  const pruned = {};
  for (const [domain, expiresAt] of Object.entries(engine.bypasses)) {
    if (expiresAt > now) pruned[domain] = expiresAt;
  }
  engine.bypasses = pruned;
  rebuildBypassFinder();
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

chrome.webNavigation.onBeforeNavigate.addListener(async (details) => {
  if (details.frameId !== 0) return;
  if (!/^https?:$/.test(new URL(details.url).protocol)) return;
  try {
    await ensureInit();
    if (!protectionActive()) return;
    const hostname = new URL(details.url).hostname;
    const matched = engine.finder(hostname);
    if (!matched) return;
    if (engine.bypassFinder(hostname)) return;
    const target = encodeURIComponent(details.url);
    await chrome.tabs.update(details.tabId, {
      url: chrome.runtime.getURL('vow.html') + '?target=' + target,
    });
  } catch {
    // A failed update (tab already gone) must never crash the listener.
  }
});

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
  await chrome.storage.local.set({ blocklistFetchedAt: Date.now() });
  try {
    const res = await fetch(BLOCKLIST_URL, { cache: 'no-cache' });
    if (!res.ok) return;
    const domains = parseBlocklist(await res.text());
    if (domains.length < MIN_PLAUSIBLE_ENTRIES) return;
    const blocklist = { domains, updatedAt: Date.now(), source: 'remote' };
    await chrome.storage.local.set({ blocklist });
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
    rebuildBypassFinder();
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
    return { ok: true };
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

  async cancelDisable() {
    engine.pendingDisable = null;
    await chrome.storage.local.set({ pendingDisable: null });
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
    rebuildBypassFinder();
  }
});

// Warm the engine as soon as the browser starts.
chrome.runtime.onStartup.addListener(() => {
  ensureInit();
});
ensureInit();
