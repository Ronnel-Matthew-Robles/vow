// First run: a short, warm promise-making flow. Saves the vow, an
// optional PIN, and checks the incognito side door. All local.

import { hashPin } from './src/lib/pin.js';

const $ = (id) => document.getElementById(id);

function showStep(id) {
  for (const step of document.querySelectorAll('.step')) step.hidden = step.id !== id;
  const section = document.getElementById(id);
  // retrigger the arrival; the animation only exists when motion is welcome
  section.classList.remove('arrive');
  void section.offsetWidth;
  section.classList.add('arrive');
  const heading = section.querySelector('h1');
  if (heading) heading.focus();
}

$('begin').addEventListener('click', () => showStep('step-vow'));

$('vow-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const vowText = $('vow-input').value.trim();
  if (!vowText) return;
  await chrome.storage.local.set({ vowText, onboarded: true });
  showStep('step-pin');
});

function pinError(message) {
  const el = $('pin-error');
  el.textContent = message;
  el.hidden = !message;
}

$('pin-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const pin = $('pin-input').value;
  const confirm = $('pin-confirm').value;
  if (!/^[0-9]{4,8}$/.test(pin)) {
    pinError('A PIN is 4 to 8 digits.');
    return;
  }
  if (pin !== confirm) {
    pinError('Those two did not match. One more try.');
    return;
  }
  pinError('');
  await chrome.storage.local.set({ pin: await hashPin(pin) });
  await finishSetup();
});

$('skip-pin').addEventListener('click', async () => {
  await finishSetup();
});

async function finishSetup() {
  const { vowText } = await chrome.storage.local.get('vowText');
  const quote = document.getElementById('done-vow-text');
  if (vowText) quote.textContent = vowText;
  else quote.closest('.done-vow').hidden = true;
  showStep('step-done');
  try {
    const allowed = await chrome.extension.isAllowedIncognitoAccess();
    if (!allowed) $('incognito-note').hidden = false;
  } catch {
    // If the check itself fails, stay quiet rather than alarm anyone.
  }
}

$('open-ext-settings').addEventListener('click', () => {
  chrome.tabs.create({ url: 'chrome://extensions/?id=' + chrome.runtime.id });
});

$('finish').addEventListener('click', async () => {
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
});
