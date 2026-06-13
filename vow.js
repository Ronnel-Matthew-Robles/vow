// The interstitial. Reads local state, speaks the user's own vow back to
// them, and makes keeping it the easy choice. Continuing stays possible,
// just unhurried. No network is touched from this page.

import { CONTINUE_DELAY_SECONDS } from './src/config.js';
import { withDefaults } from './src/lib/storage.js';
import { dayLine } from './src/lib/streak.js';
import { evaluateLicense } from './src/lib/license.js';

const $ = (id) => document.getElementById(id);

// Opened from options to show a theme. Looks identical, records nothing.
const isPreview = new URLSearchParams(location.search).get('preview') === '1';

// --- Target validation: only ever continue to a real web page. ----------
let target = null;
try {
  const raw = new URLSearchParams(location.search).get('target');
  if (raw) {
    const url = new URL(raw);
    if (/^https?:$/.test(url.protocol)) target = url;
  }
} catch {
  target = null;
}

const state = withDefaults(
  await chrome.storage.local.get(['vowText', 'settings', 'streak', 'license'])
);
const now = Date.now();

// Let a screen reader meet the page from the top: the headline first,
// not a button below the vow. Keep is still the first tab stop.
document.getElementById('headline').focus();

// Plus depth from the cached license only; this page never touches the
// network, and nothing here can affect whether blocking happens.
const { plusActive } = evaluateLicense(state.license, now);
if (plusActive && state.settings.theme && state.settings.theme !== 'night') {
  document.body.classList.add('theme-' + state.settings.theme);
}

// --- The vow, in their own words. ---------------------------------------
if (state.vowText) {
  $('vow-text').textContent = state.vowText;
  $('vow-quote').hidden = false;
} else {
  $('vow-missing').hidden = false;
  $('write-vow-link').addEventListener('click', (e) => {
    e.preventDefault();
    chrome.runtime.openOptionsPage();
  });
}

// --- One line of counsel, rotated deterministically. ---------------------
try {
  const pack = await (await fetch(chrome.runtime.getURL('content/pack.json'))).json();
  const wanted = plusActive ? state.settings.tradition : 'general';
  const tradition = pack.en[wanted] ? wanted : 'general';
  const pool = plusActive
    ? [...pack.en[tradition].free, ...pack.en[tradition].plus]
    : pack.en[tradition].free;
  const turn = (state.streak ? state.streak.keptCount + state.streak.slipCount : 0)
    + Math.floor(now / 86400000);
  const line = pool[turn % pool.length];
  $('content-line').textContent = line.text;
  $('content-ref').textContent = line.ref;
} catch {
  $('content-line').textContent = 'Be still for a moment. This urge is a wave; waves pass.';
  $('content-ref').textContent = '';
}

// --- Streak, framed gently. ----------------------------------------------
$('streak-line').textContent = dayLine(state.streak, now);

// --- Choices. --------------------------------------------------------------
const keepBtn = $('keep');
const continueBtn = $('continue');
const note = $('countdown-note');
const srNote = $('sr-countdown');

function showView(id) {
  for (const view of document.querySelectorAll('.view')) view.hidden = view.id !== id;
  const heading = document.querySelector(`#${id} h1`);
  if (heading) heading.focus();
}

async function closeThisTab() {
  try {
    const tab = await chrome.tabs.getCurrent();
    if (tab && tab.id !== undefined) {
      await chrome.tabs.remove(tab.id);
      return;
    }
  } catch {
    // fall through
  }
  location.href = 'about:blank';
}

keepBtn.addEventListener('click', async () => {
  keepBtn.disabled = true;
  if (isPreview) {
    await closeThisTab();
    return;
  }
  const res = await chrome.runtime.sendMessage({ type: 'recordChoice', kind: 'kept' });
  const streak = res && res.streak ? res.streak : state.streak;
  $('kept-streak').textContent = dayLine(streak, Date.now()) + ' Well chosen.';
  showView('view-kept');
});

$('reflection-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const text = $('reflection').value.trim();
  if (text) {
    await chrome.runtime.sendMessage({ type: 'addJournal', text, kind: 'kept' });
  }
  await closeThisTab();
});

if (!target) {
  // Nowhere safe to continue to: offer only the way home.
  continueBtn.hidden = true;
  note.hidden = true;
  if (isPreview) {
    note.textContent = 'Theme preview. Nothing here is recorded.';
    note.hidden = false;
  }
} else {
  const clamped = Math.min(20, Math.max(10, Number(CONTINUE_DELAY_SECONDS) || 15));
  const ringFill = $('ring-fill');
  const RING_C = 81.68; // 2 * pi * r(13)
  let remaining = clamped;
  srNote.textContent = `Continuing becomes possible in ${clamped} seconds.`;
  note.textContent = `You can continue in ${remaining}s. Urges pass; let this one crest.`;
  const timer = setInterval(() => {
    remaining -= 1;
    ringFill.style.strokeDashoffset = String(RING_C * (1 - remaining / clamped));
    if (remaining > 0) {
      note.textContent = `You can continue in ${remaining}s. Urges pass; let this one crest.`;
      return;
    }
    clearInterval(timer);
    continueBtn.disabled = false;
    note.textContent = 'You can continue now. The choice is yours.';
    srNote.textContent = 'You can continue now.';
  }, 1000);

  continueBtn.addEventListener('click', async () => {
    if (continueBtn.disabled) return;
    continueBtn.disabled = true;
    keepBtn.disabled = true;
    await chrome.runtime.sendMessage({ type: 'recordChoice', kind: 'slip' });
    await chrome.runtime.sendMessage({ type: 'addBypass', hostname: target.hostname });
    showView('view-grace');
    setTimeout(() => {
      location.href = target.href;
    }, 3500);
  });
}
