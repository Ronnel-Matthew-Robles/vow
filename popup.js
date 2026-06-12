// Popup: streak at a glance, protection status, add-current-site.

import { withDefaults } from './src/lib/storage.js';
import { dayLine } from './src/lib/streak.js';
import { ensureFreshLicense } from './src/lib/license.js';

const $ = (id) => document.getElementById(id);

// A sleeping or restarting service worker must never blank the popup.
async function send(message) {
  try {
    return await chrome.runtime.sendMessage(message);
  } catch {
    return null;
  }
}

const state = withDefaults(await chrome.storage.local.get(['streak']));
const status = await send({ type: 'getStatus' });

// keep a Plus license quietly fresh; this never touches blocking
ensureFreshLicense().catch(() => {});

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
