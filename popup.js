// Popup: streak at a glance, protection status, add-current-site.

import { withDefaults } from './src/lib/storage.js';
import { streakDays } from './src/lib/streak.js';

const $ = (id) => document.getElementById(id);

const state = withDefaults(await chrome.storage.local.get(['streak', 'settings']));
const status = await chrome.runtime.sendMessage({ type: 'getStatus' });

// status line
const statusEl = $('status-line');
if (status && status.active === false) {
  statusEl.textContent = 'Protection is paused.';
  statusEl.classList.add('paused');
} else if (status && status.pendingDisable) {
  statusEl.textContent = 'Protection is on; a pause is waiting out its cooldown.';
} else {
  statusEl.textContent = 'Protection is on.';
}

// streak
if (state.streak) {
  const days = streakDays(state.streak, Date.now());
  $('streak-line').textContent =
    days === 1 ? 'Day 1 of your vow.' : `Day ${days} of your vow.`;
  const kept = state.streak.keptCount;
  if (kept > 0) {
    $('kept-line').textContent =
      kept === 1 ? '1 kept choice so far.' : `${kept} kept choices so far.`;
    $('kept-line').hidden = false;
  }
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
  const res = await chrome.runtime.sendMessage({ type: 'addCustomSite', input: tab.url });
  if (res && res.ok) {
    result.textContent = `${res.domain} is now on your list.`;
    result.classList.add('ok');
  } else {
    result.textContent = 'That did not look like a website address.';
    result.classList.add('err');
  }
});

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
