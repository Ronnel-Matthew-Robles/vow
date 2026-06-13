// Popup: streak at a glance, protection status, add-current-site.

import { withDefaults } from './src/lib/storage.js';
import { dayLine, streakDays } from './src/lib/streak.js';
import { ensureFreshLicense } from './src/lib/license.js';
import { applyTheme } from './src/lib/theme.js';
import { REVIEW_URL, FEEDBACK_URL, REVIEW_ASK_DAYS, REVIEW_ASK_KEPT } from './src/config.js';

const $ = (id) => document.getElementById(id);

// A sleeping or restarting service worker must never blank the popup.
async function send(message) {
  try {
    return await chrome.runtime.sendMessage(message);
  } catch {
    return null;
  }
}

const state = withDefaults(
  await chrome.storage.local.get(['streak', 'reviewPromptDismissed', 'settings', 'license'])
);
const status = await send({ type: 'getStatus' });

// keep a Plus license quietly fresh; this never touches blocking
ensureFreshLicense().catch(() => {});

// owners see their chosen theme here too, and a quiet Plus wordmark
const plusActive = applyTheme(document.body, state.settings, state.license);
if (plusActive) {
  document.querySelector('.eyebrow').textContent = 'Vow Plus';
}

// status line
const statusText = $('status-text');
if (status && status.active === false) {
  statusText.textContent = 'Protection is paused.';
  $('status-line').classList.add('paused');
} else if (status && status.pendingDisable) {
  statusText.textContent = 'Protection is on; a pause is waiting out its cooldown.';
} else {
  statusText.textContent = 'Protection is on.';
}

// streak
$('streak-line').textContent = dayLine(state.streak, Date.now());
if (state.streak && state.streak.keptCount > 0) {
  const kept = state.streak.keptCount;
  $('kept-line').textContent =
    kept === 1 ? '1 kept choice so far.' : `${kept} kept choices so far.`;
  $('kept-line').hidden = false;
}

// add current site
$('add-site').addEventListener('click', async () => {
  const result = $('add-result');
  result.className = 'small';
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab || !tab.url || !/^https?:/.test(tab.url)) {
    result.textContent = 'This page is not a blockable website.';
    result.classList.add('err');
    return;
  }
  const res = await send({ type: 'addCustomSite', input: tab.url });
  if (res && res.ok) {
    result.textContent = `${res.domain} is now on your list.`;
    result.classList.add('ok');
  } else {
    result.textContent = 'That did not look like a website address.';
    result.classList.add('err');
  }
});

// one gentle, dismissible rate ask, only after Vow has visibly helped,
// and only as links the user chooses to open; nothing is ever sent
const reviewReady = !REVIEW_URL.includes('REPLACE_WITH');
if (
  reviewReady &&
  !state.reviewPromptDismissed &&
  state.streak &&
  (streakDays(state.streak, Date.now()) >= REVIEW_ASK_DAYS ||
    state.streak.keptCount >= REVIEW_ASK_KEPT)
) {
  $('review-link').href = REVIEW_URL;
  $('suggest-link').href = FEEDBACK_URL;
  $('review-ask').hidden = false;
  $('review-dismiss').addEventListener('click', async () => {
    await chrome.storage.local.set({ reviewPromptDismissed: true });
    $('review-ask').hidden = true;
  });
  for (const id of ['review-link', 'suggest-link']) {
    $(id).addEventListener('click', () => {
      chrome.storage.local.set({ reviewPromptDismissed: true });
    });
  }
}

// incognito side door
try {
  const allowed = await chrome.extension.isAllowedIncognitoAccess();
  if (!allowed) $('incognito-warn').hidden = false;
} catch {
  // leave the warning hidden if the check fails
}

$('fix-incognito').addEventListener('click', (e) => {
  e.preventDefault();
  chrome.tabs.create({ url: 'chrome://extensions/?id=' + chrome.runtime.id });
});

$('open-options').addEventListener('click', (e) => {
  e.preventDefault();
  chrome.runtime.openOptionsPage();
});
