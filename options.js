// Options: the one place Vow is managed. PIN-gated where it matters,
// honest everywhere, and never a path where money unlocks a block.

import { withDefaults } from './src/lib/storage.js';
import { hashPin, verifyPin } from './src/lib/pin.js';
import { streakDays } from './src/lib/streak.js';
import { evaluateLicense, ensureFreshLicense, activateKey, deactivate } from './src/lib/license.js';
import { applyTheme } from './src/lib/theme.js';
import {
  CHARITIES,
  GIVING_URL,
  FEEDBACK_URL,
  REVIEW_URL,
  POLAR_CHECKOUT_URL,
  REPO_URL,
} from './src/config.js';

const $ = (id) => document.getElementById(id);

const PAGE_KEYS = ['vowText', 'settings', 'pin', 'customBlocked', 'streak', 'journal', 'license'];
let state = withDefaults(await chrome.storage.local.get(PAGE_KEYS));

// Settings writes must never carry a stale snapshot: protectionEnabled
// lives in the same object, and overwriting it from old page state once
// silently disabled protection. Always read fresh, change one field.
async function patchSettings(field, value) {
  const { settings } = withDefaults(await chrome.storage.local.get('settings'));
  const updated = { ...settings, [field]: value };
  await chrome.storage.local.set({ settings: updated });
  state.settings = updated;
}

// static links
$('checkout-link').href = POLAR_CHECKOUT_URL;
$('repo-link').href = REPO_URL;
$('giving-link').href = GIVING_URL;
$('feedback-link').href = FEEDBACK_URL;
if (!REVIEW_URL.includes('REPLACE_WITH')) {
  $('rate-link').href = REVIEW_URL;
  $('rate-row').hidden = false;
}

// the giving list comes straight from config; funds never touch Vow
for (const charity of CHARITIES) {
  const li = document.createElement('li');
  const a = document.createElement('a');
  a.href = charity.url;
  a.target = '_blank';
  a.rel = 'noreferrer';
  a.textContent = charity.name;
  const span = document.createElement('span');
  span.className = 'charity-line';
  span.textContent = charity.line;
  li.append(a, span);
  $('charity-list').append(li);
}

// --- PIN gate -------------------------------------------------------------

const pinDialog = $('pin-dialog');
const pinDialogInput = $('pin-dialog-input');
const pinDialogError = $('pin-dialog-error');

function requirePin() {
  if (!state.pin) return Promise.resolve(true);
  return new Promise((resolve) => {
    pinDialogInput.value = '';
    pinDialogError.hidden = true;
    pinDialog.returnValue = '';
    pinDialog.showModal();
    pinDialogInput.focus();

    const form = $('pin-dialog-form');
    const onSubmit = async (e) => {
      e.preventDefault();
      if (e.submitter && e.submitter.value === 'cancel') {
        cleanup();
        pinDialog.close();
        resolve(false);
        return;
      }
      if (await verifyPin(pinDialogInput.value, state.pin)) {
        cleanup();
        pinDialog.close();
        resolve(true);
      } else {
        pinDialogError.hidden = false;
        pinDialogInput.value = '';
        pinDialogInput.focus();
      }
    };
    const onCancel = () => {
      cleanup();
      resolve(false);
    };
    function cleanup() {
      form.removeEventListener('submit', onSubmit);
      pinDialog.removeEventListener('cancel', onCancel);
    }
    form.addEventListener('submit', onSubmit);
    pinDialog.addEventListener('cancel', onCancel);
  });
}

function flash(el, message, ok = true) {
  el.textContent = message;
  el.classList.toggle('ok', ok);
  el.classList.toggle('err', !ok);
  if (ok) {
    setTimeout(() => {
      if (el.textContent === message) el.textContent = '';
    }, 3000);
  }
}

// --- Your vow ---------------------------------------------------------------

$('vow-text').value = state.vowText;
$('vow-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const vowText = $('vow-text').value.trim();
  if (!vowText) {
    flash($('vow-saved'), 'Write a line first; it will meet you when it matters.', false);
    return;
  }
  await chrome.storage.local.set({ vowText, onboarded: true });
  state.vowText = vowText;
  flash($('vow-saved'), 'Saved.');
});

// --- Your journey -----------------------------------------------------------

function renderJourney(plusActive) {
  const s = state.streak;
  if (s) {
    const days = streakDays(s, Date.now());
    $('journey-line').textContent =
      days === 1 ? 'Day 1 of your vow.' : `Day ${days} of your vow.`;
  }

  const stats = $('plus-stats');
  if (plusActive && s) {
    stats.innerHTML = '';
    const items = [
      [streakDays(s, Date.now()), 'days this streak'],
      [s.bestDays, 'days at best'],
      [s.keptCount, 'kept choices'],
      [s.slipCount, 'fresh starts'],
    ];
    for (const [value, label] of items) {
      const div = document.createElement('div');
      div.className = 'stat';
      const strong = document.createElement('strong');
      strong.textContent = String(value);
      div.append(strong, label);
      stats.append(div);
    }
    stats.hidden = false;
  } else {
    stats.hidden = true;
  }

  const list = $('journal-list');
  list.innerHTML = '';
  const entries = [...state.journal].reverse();
  const shown = plusActive ? entries : entries.slice(0, 5);
  $('journal-empty').hidden = entries.length > 0;
  $('journal-more').hidden = !(entries.length > 5 && !plusActive);
  for (const entry of shown) {
    const li = document.createElement('li');
    if (entry.kind === 'slip') li.classList.add('slip');
    const when = document.createElement('span');
    when.className = 'when';
    when.textContent = new Date(entry.at).toLocaleDateString(undefined, {
      year: 'numeric', month: 'short', day: 'numeric',
    });
    li.append(when, entry.text);
    list.append(li);
  }
}

// --- Blocked sites ------------------------------------------------------------

async function renderSites() {
  const status = await chrome.runtime.sendMessage({ type: 'getStatus' });
  if (status && status.listCount) {
    const when = new Date(status.listUpdatedAt).toLocaleDateString(undefined, {
      year: 'numeric', month: 'short', day: 'numeric',
    });
    $('list-info').textContent =
      `Vow watches ${status.listCount.toLocaleString()} sites from the community ` +
      `oisd list (updated ${when}), plus any you add below.`;
  }
  const list = $('custom-list');
  list.innerHTML = '';
  const domains = status ? status.customBlocked : state.customBlocked;
  for (const domain of domains) {
    const li = document.createElement('li');
    const span = document.createElement('span');
    span.textContent = domain;
    const btn = document.createElement('button');
    btn.className = 'remove';
    btn.textContent = 'Remove';
    btn.setAttribute('aria-label', `Remove ${domain} from your blocked list`);
    btn.addEventListener('click', async () => {
      if (!(await requirePin())) return;
      const res = await chrome.runtime.sendMessage({ type: 'removeCustomSite', domain });
      if (res && res.stillOnList) {
        flash($('site-msg'), `${domain} left your list. The community list still covers it.`);
      } else {
        flash($('site-msg'), `${domain} removed.`);
      }
      renderSites();
    });
    li.append(span, btn);
    list.append(li);
  }
}

$('add-site-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const input = $('site-input').value;
  const res = await chrome.runtime.sendMessage({ type: 'addCustomSite', input });
  if (res && res.ok) {
    $('site-input').value = '';
    flash($('site-msg'), `${res.domain} is now on your list.`);
    renderSites();
  } else {
    flash($('site-msg'), 'That did not look like a website address.', false);
  }
});

// --- Protection ----------------------------------------------------------------

let protTimer = null;

async function renderProtection() {
  const status = await chrome.runtime.sendMessage({ type: 'getStatus' });
  const statusEl = $('prot-status');
  const actions = $('prot-actions');
  const hadFocusInside = actions.contains(document.activeElement);
  actions.innerHTML = '';
  if (protTimer) {
    clearInterval(protTimer);
    protTimer = null;
  }

  if (!status) return;

  if (!status.active) {
    statusEl.textContent = 'Protection is paused.';
    const resume = document.createElement('button');
    resume.className = 'btn btn-primary';
    resume.textContent = 'Resume protection';
    resume.addEventListener('click', async () => {
      await chrome.runtime.sendMessage({ type: 'resumeProtection' });
      renderProtection();
    });
    actions.append(resume);
    if (hadFocusInside) resume.focus();
    return;
  }

  if (status.pendingDisable) {
    const update = () => {
      const ms = status.pendingDisable.effectiveAt - Date.now();
      if (ms <= 0) {
        renderProtection();
        return;
      }
      const m = Math.floor(ms / 60000);
      const s = Math.floor((ms % 60000) / 1000).toString().padStart(2, '0');
      statusEl.textContent = `Protection is on. It pauses in ${m}:${s} unless you cancel.`;
    };
    update();
    protTimer = setInterval(update, 1000);
    const cancel = document.createElement('button');
    cancel.className = 'btn btn-primary';
    cancel.textContent = 'Cancel the pause';
    cancel.addEventListener('click', async () => {
      await chrome.runtime.sendMessage({ type: 'cancelDisable' });
      renderProtection();
    });
    actions.append(cancel);
    if (hadFocusInside) cancel.focus();
    return;
  }

  statusEl.textContent = 'Protection is on.';
  const pause = document.createElement('button');
  pause.className = 'btn btn-quiet';
  pause.textContent = 'Pause protection';
  pause.addEventListener('click', async () => {
    if (!(await requirePin())) return;
    await chrome.runtime.sendMessage({ type: 'requestDisable' });
    renderProtection();
  });
  actions.append(pause);
  if (hadFocusInside) pause.focus();
}

// --- PIN ----------------------------------------------------------------------------

function renderPinForms() {
  $('pin-set').hidden = !!state.pin;
  $('pin-change').hidden = !state.pin;
}

$('pin-set').addEventListener('submit', async (e) => {
  e.preventDefault();
  const pin = $('pin-new').value;
  const confirm = $('pin-new-confirm').value;
  if (!/^[0-9]{4,8}$/.test(pin)) {
    flash($('pin-msg'), 'A PIN is 4 to 8 digits.', false);
    return;
  }
  if (pin !== confirm) {
    flash($('pin-msg'), 'Those two did not match. One more try.', false);
    return;
  }
  state.pin = await hashPin(pin);
  await chrome.storage.local.set({ pin: state.pin });
  $('pin-new').value = '';
  $('pin-new-confirm').value = '';
  flash($('pin-msg'), 'PIN set.');
  renderPinForms();
});

$('pin-change').addEventListener('submit', async (e) => {
  e.preventDefault();
  const current = $('pin-current').value;
  const next = $('pin-change-new').value;
  if (!(await verifyPin(current, state.pin))) {
    flash($('pin-msg'), 'That was not your current PIN.', false);
    return;
  }
  if (!/^[0-9]{4,8}$/.test(next)) {
    flash($('pin-msg'), 'A new PIN is 4 to 8 digits.', false);
    return;
  }
  state.pin = await hashPin(next);
  await chrome.storage.local.set({ pin: state.pin });
  $('pin-current').value = '';
  $('pin-change-new').value = '';
  flash($('pin-msg'), 'PIN changed.');
});

$('pin-remove').addEventListener('click', async () => {
  const current = $('pin-current').value;
  if (!(await verifyPin(current, state.pin))) {
    flash($('pin-msg'), 'Type your current PIN above first, then choose remove.', false);
    return;
  }
  state.pin = null;
  await chrome.storage.local.set({ pin: null });
  $('pin-current').value = '';
  $('pin-change-new').value = '';
  flash($('pin-msg'), 'PIN removed.');
  renderPinForms();
});

// --- Vow Plus -------------------------------------------------------------------------

async function renderPlus() {
  const license = await ensureFreshLicense();
  if (license) state.license = license;
  const { plusActive } = evaluateLicense(state.license, Date.now());
  applyTheme(document.body, state.settings, state.license);

  $('plus-free-area').hidden = plusActive;
  $('plus-active-area').hidden = !plusActive;

  if (plusActive) {
    $('tradition-select').value = state.settings.tradition;
    $('theme-select').value = state.settings.theme;
    showTraditionSample(state.settings.tradition);
  } else if (state.license && state.license.status === 'revoked') {
    flash(
      $('plus-msg'),
      'Your license was revoked or refunded, so Plus is off. Your protection is untouched.',
      false
    );
  }

  renderJourney(plusActive);
  return plusActive;
}

$('license-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const key = $('license-key').value.trim();
  if (!key) return;
  const result = await activateKey(key);
  if (result.ok) {
    state.license = result.record;
    flash($('plus-msg'), 'Welcome to Vow Plus.');
    renderPlus();
  } else if (result.reason === 'offline') {
    flash($('plus-msg'), 'Could not reach Polar. Try again when you are online.', false);
  } else {
    state.license = result.record;
    flash($('plus-msg'), 'That key did not validate. Check it against your receipt.', false);
  }
});

$('license-deactivate').addEventListener('click', async () => {
  await deactivate();
  state.license = null;
  flash($('plus-msg'), 'License removed from this device. Protection is unchanged.');
  renderPlus();
});

// A taste of the selected tradition, so the pack is concrete, not a label.
let packPromise = null;
async function showTraditionSample(tradition) {
  try {
    if (!packPromise) {
      packPromise = fetch(chrome.runtime.getURL('content/pack.json')).then((r) => r.json());
    }
    const pack = await packPromise;
    const t = pack.en[tradition] ? tradition : 'general';
    const pool = [...pack.en[t].free, ...pack.en[t].plus];
    const line = pool[Math.floor(Date.now() / 86400000) % pool.length];
    const sample = $('tradition-sample');
    sample.textContent = `“${line.text}” (${line.ref})`;
    sample.hidden = false;
  } catch {
    $('tradition-sample').hidden = true;
  }
}

$('tradition-select').addEventListener('change', async (e) => {
  await patchSettings('tradition', e.target.value);
  showTraditionSample(e.target.value);
});

// The theme repaints this page and the popup the moment it is chosen;
// the interstitial follows on its next visit (or via the preview).
$('theme-select').addEventListener('change', async (e) => {
  await patchSettings('theme', e.target.value);
  applyTheme(document.body, state.settings, state.license);
});

$('theme-preview').addEventListener('click', () => {
  chrome.tabs.create({ url: chrome.runtime.getURL('vow.html') + '?preview=1' });
});

// --- first paint -------------------------------------------------------------------------

renderPinForms();
renderSites();
renderProtection();
renderPlus();
