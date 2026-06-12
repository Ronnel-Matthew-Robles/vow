# Vow Chrome Extension Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build Vow v1, a private MV3 Chrome extension that blocks adult sites and interrupts visits with a shame-free, faith-rooted interstitial.

**Architecture:** A module service worker holds an in-memory Set of blocked hostnames (oisd NSFW small snapshot + weekly refresh + user additions) and redirects matched main-frame navigations to vow.html. All state lives in chrome.storage.local. Pure logic (parsing, matching, streaks, PIN hashing) lives in src/lib and is unit-tested in Node. The Polar license layer is one isolated file that no blocking code imports.

**Tech Stack:** Vanilla JS (ES modules), MV3, chrome.storage.local, chrome.webNavigation, chrome.alarms, Node built-in test runner for unit tests. No dependencies, no build step.

**Style rule (owner):** No em or en dashes in any file, copy, comment, or commit message.

---

### Task 1: Scaffold (manifest, config, icons, license)

**Files:**
- Create: `manifest.json`, `src/config.js`, `LICENSE`, `.gitignore`, `icons/icon{16,32,48,128}.png`, `tools/make_icons.py`

- [x] Snapshot already downloaded to `data/blocklist-snapshot.txt` (oisd nsfw_small, 15,584 domains, plain-domain syntax with `#` comments).

- [ ] **Step 1: manifest.json**

```json
{
  "manifest_version": 3,
  "name": "Vow: Block Porn & Keep Your Word",
  "version": "1.0.0",
  "description": "A private, free porn blocker that meets a weak moment with your own vow. Nothing you browse ever leaves your device.",
  "permissions": ["storage", "alarms", "webNavigation", "unlimitedStorage"],
  "background": { "service_worker": "background.js", "type": "module" },
  "action": { "default_popup": "popup.html", "default_icon": { "16": "icons/icon16.png", "32": "icons/icon32.png", "48": "icons/icon48.png", "128": "icons/icon128.png" } },
  "options_page": "options.html",
  "icons": { "16": "icons/icon16.png", "32": "icons/icon32.png", "48": "icons/icon48.png", "128": "icons/icon128.png" },
  "web_accessible_resources": []
}
```

Note: vow.html, onboarding.html, options.html, popup.html are extension pages opened by the extension itself; they do not need web_accessible_resources.

- [ ] **Step 2: src/config.js** with all owner-tunable constants: `CONTINUE_DELAY_SECONDS` (15, range 10 to 20), `DISABLE_COOLDOWN_MINUTES` (30), `BYPASS_TTL_MINUTES` (15), `BLOCKLIST_URL` (`https://raw.githubusercontent.com/sjhgvr/oisd/main/domainswild2_nsfw.txt` small variant: `domainswild2_nsfw_small.txt`), `BLOCKLIST_REFRESH_DAYS` (7), `BLOCKLIST_MIN_REFRESH_HOURS` (24), `CHARITY_URL`, `POLAR_ORGANIZATION_ID`, `POLAR_VALIDATE_URL` (`https://api.polar.sh/v1/customer-portal/license-keys/validate`), `LICENSE_REVALIDATE_HOURS` (72), `LICENSE_GRACE_DAYS` (14), `REPO_URL`.

- [ ] **Step 3: icons.** `tools/make_icons.py`: pure-Python PNG writer (zlib + struct, no PIL). Deep indigo rounded square, off-white "V" checkmark mark. Sizes 16, 32, 48, 128. Run it, verify PNGs exist.

- [ ] **Step 4: MIT LICENSE, .gitignore** (`.DS_Store`, `node_modules/`). Commit: `feat: scaffold manifest, config, icons`.

### Task 2: Blocklist parse + match (pure, TDD)

**Files:**
- Create: `src/lib/blocklist.js`
- Test: `test/blocklist.test.mjs`

- [ ] **Step 1: failing tests** with `node --test`:

```js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseBlocklist, makeMatcher, normalizeUserDomain } from '../src/lib/blocklist.js';

test('parses oisd plain-domain format, skipping comments and blanks', () => {
  const text = '# Title: oisd nsfw_small\n\nexample.com\nSub.Example.ORG\n# c\nbad host\n';
  assert.deepEqual(parseBlocklist(text), ['example.com', 'sub.example.org']);
});
test('strips *. prefixes if present', () => {
  assert.deepEqual(parseBlocklist('*.foo.com\nbar.com'), ['foo.com', 'bar.com']);
});
test('matcher hits exact domain and any subdomain, misses others', () => {
  const m = makeMatcher(['example.com', 'tube.site']);
  assert.equal(m('example.com'), true);
  assert.equal(m('a.b.example.com'), true);
  assert.equal(m('notexample.com'), false);
  assert.equal(m('example.com.evil.net'), false);
  assert.equal(m('docs.google.com'), false);
});
test('normalizeUserDomain accepts URLs and bare domains, rejects junk', () => {
  assert.equal(normalizeUserDomain('https://WWW.Foo.com/path?q=1'), 'foo.com');
  assert.equal(normalizeUserDomain('foo.com'), 'foo.com');
  assert.equal(normalizeUserDomain('www.foo.com'), 'foo.com');
  assert.equal(normalizeUserDomain('not a domain'), null);
  assert.equal(normalizeUserDomain('localhost'), null);
});
```

- [ ] **Step 2:** run `node --test test/` and verify FAIL (module missing).
- [ ] **Step 3:** implement `parseBlocklist(text)` (split lines, trim, drop `#`/blank, strip `*.`, lowercase, validate `/^[a-z0-9._-]+\.[a-z]{2,}$/` and no spaces), `makeMatcher(domains)` returning a closure over a Set that checks the hostname then each parent domain by stripping leading labels, `normalizeUserDomain(input)` using `new URL` with `https://` fallback prefix, strips leading `www.`, requires a dot.
- [ ] **Step 4:** run tests, PASS. **Step 5:** commit `feat: blocklist parser and matcher`.

### Task 3: Streak logic (pure, TDD)

**Files:**
- Create: `src/lib/streak.js`
- Test: `test/streak.test.mjs`

- [ ] **Step 1: failing tests:**

```js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newStreak, recordKept, recordSlip, streakDays } from '../src/lib/streak.js';

const DAY = 86400000;
test('new streak starts now with zero counts', () => {
  const s = newStreak(1000);
  assert.deepEqual(s, { startedAt: 1000, keptCount: 0, slipCount: 0, bestDays: 0 });
});
test('kept increments count, keeps start', () => {
  const s = recordKept(newStreak(1000), 5000);
  assert.equal(s.keptCount, 1);
  assert.equal(s.startedAt, 1000);
});
test('streakDays counts whole days since start', () => {
  assert.equal(streakDays(newStreak(0), DAY * 3 + 5), 3);
});
test('slip resets start, increments slipCount, preserves bestDays high-water mark', () => {
  const s = recordSlip(newStreak(0), DAY * 10);
  assert.equal(s.slipCount, 1);
  assert.equal(s.startedAt, DAY * 10);
  assert.equal(s.bestDays, 10);
  assert.equal(streakDays(s, DAY * 10), 0);
});
```

- [ ] **Step 2:** verify FAIL. **Step 3:** implement (pure functions, timestamps passed in). **Step 4:** PASS. **Step 5:** commit `feat: streak logic`.

### Task 4: PIN hashing (pure, TDD)

**Files:**
- Create: `src/lib/pin.js`
- Test: `test/pin.test.mjs`

- [ ] **Step 1: failing tests** (Node 19+ exposes globalThis.crypto.subtle):

```js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { hashPin, verifyPin } from '../src/lib/pin.js';

test('hash roundtrip verifies, wrong pin fails, salt randomizes', async () => {
  const rec = await hashPin('1234');
  assert.equal(typeof rec.hash, 'string');
  assert.equal(typeof rec.salt, 'string');
  assert.equal(await verifyPin('1234', rec), true);
  assert.equal(await verifyPin('4321', rec), false);
  const rec2 = await hashPin('1234');
  assert.notEqual(rec.salt, rec2.salt);
});
```

- [ ] **Step 2:** FAIL. **Step 3:** implement with `crypto.getRandomValues` 16-byte salt, SHA-256 over salt+pin, hex encode. **Step 4:** PASS. **Step 5:** commit `feat: pin hashing`.

### Task 5: Storage schema + helpers

**Files:**
- Create: `src/lib/storage.js`
- Test: `test/storage.test.mjs` (defaults shape only; chrome APIs not unit-tested)

- [ ] **Step 1:** `DEFAULTS` object per spec schema; `getState(keys)`, `setState(patch)` thin wrappers over `chrome.storage.local`; pure `withDefaults(raw)` merge function tested in Node:

```js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULTS, withDefaults } from '../src/lib/storage.js';

test('withDefaults fills missing keys and deep-merges settings', () => {
  const s = withDefaults({ settings: { delaySeconds: 20 } });
  assert.equal(s.settings.delaySeconds, 20);
  assert.equal(s.settings.tradition, DEFAULTS.settings.tradition);
  assert.equal(s.onboarded, false);
});
```

- [ ] **Step 2 to 5:** FAIL, implement, PASS, commit `feat: storage schema`.

### Task 6: Service worker engine

**Files:**
- Create: `background.js`

- [ ] **Step 1:** implement, importing only `config.js`, `lib/blocklist.js`, `lib/storage.js` (never `lib/license.js`):
  - Lazy `init()` promise: load custom + cached blocklist domains from storage; if no cache, fetch the bundled snapshot via `fetch(chrome.runtime.getURL('data/blocklist-snapshot.txt'))`, parse, cache with `source: 'bundled'`. Build matcher.
  - `chrome.webNavigation.onBeforeNavigate`: only `frameId === 0` and http(s). Skip if protection disabled (respecting pendingDisable: disabled only after `effectiveAt`). Skip if hostname has unexpired bypass. On match: `chrome.tabs.update(details.tabId, { url: chrome.runtime.getURL('vow.html') + '?target=' + encodeURIComponent(details.url) })`.
  - `chrome.runtime.onInstalled`: open onboarding on `install`; create weekly alarm `refresh-blocklist` (`periodInMinutes: 7*24*60`).
  - Alarm handler: refresh remote list if last update older than `BLOCKLIST_MIN_REFRESH_HOURS`; on success cache `{domains, updatedAt, source:'remote'}` and rebuild matcher; on any failure keep cache.
  - `chrome.runtime.onMessage` API for pages: `getBlockState`, `addBypass {hostname}`, `recordKept`, `recordSlip`, `addCustomSite {input}`, `removeCustomSite {domain}` (PIN verified by caller page; worker re-checks pin presence), `refreshMatcher`. Also prune expired bypasses lazily.
  - `chrome.storage.onChanged`: rebuild matcher when `customBlocked` or `blocklist` changes.
- [ ] **Step 2:** `node --check background.js` passes (syntax). Commit `feat: blocking engine service worker`.

### Task 7: Content pack

**Files:**
- Create: `content/pack.json`

- [ ] **Step 1:** JSON with shape `{ "en": { "catholic": { "free": [..], "plus": [..] }, "general": { "free": [..], "plus": [..] } } }`; each item `{ "type": "scripture"|"prayer"|"examen", "text": "...", "ref": "..." }`. At least 12 free items per tradition, 12 plus items per tradition. Catholic depth: Examen prompts, Divine Mercy and Marian aspirations, saints. General: scripture and short prayers. Every line passes the tone rule: supportive, dignifying, zero condemnation, no dashes. Validate with `node -e "JSON.parse(...)"`. Commit `feat: content pack`.

### Task 8: Shared design system + interstitial (vow.html)

**Files:**
- Create: `shared.css`, `vow.html`, `vow.css`, `vow.js`

Use the frontend-design skill. Requirements (exact copy is product):
- [ ] **Step 1: shared.css** design tokens: calm deep-indigo/parchment palette, high contrast (AA+), legible serif display + humanist sans body, visible `:focus-visible` rings, `prefers-reduced-motion` guard on every transition, consistent buttons/inputs/cards.
- [ ] **Step 2: vow.html/vow.css/vow.js**:
  - Headline `You made a vow.` Subline shows stored vow: `You said: "<vowText>"` (fallback if unset: invitation to write it in options).
  - One rotating content line (deterministic rotation by day + visit count) filtered by tradition setting and license tier (free items only unless Plus).
  - Primary button `Keep my vow` (autofocused): sends `recordKept`, shows brief affirmation state (`Well kept.` + streak line), then closes tab via `chrome.tabs.getCurrent` + `chrome.tabs.remove`; fallback `location.href = 'about:blank'`.
  - Secondary `Continue anyway`: starts disabled with `aria-disabled` and a visible countdown from `CONTINUE_DELAY_SECONDS` (text updates via `aria-live="polite"`); when done, becomes enabled; on click sends `recordSlip` + `addBypass` for target hostname, shows one line `Grace, not shame. Begin again.`, optional one-line reflection input (journal), then navigates to target.
  - Target validation: `new URL(param)` must be http(s); otherwise render page without the continue path.
  - Streak display framing: `Day N of your vow` (singular handled); after slip never reference the lost number.
  - Full keyboard support, no autoplaying motion, semantic landmarks.
- [ ] **Step 3:** `node --check vow.js`. Commit `feat: interstitial`.

### Task 9: Onboarding

**Files:**
- Create: `onboarding.html`, `onboarding.js` (styles via shared.css + small page css inline file allowed)

- [ ] **Step 1:** Three short steps in one page (progressive disclosure):
  1. Welcome: name + two sentences: `Vow blocks pornography and meets a weak moment with the promise you made. Everything stays on your device: no accounts, no reports, no one watching.`
  2. The vow: textarea `Why are you doing this? Write it as a promise to yourself.` placeholder example `I want to be present for my family.` Saves `vowText`, `onboarded: true`.
  3. Optional PIN (4 to 8 digits) with honest framing: `A PIN adds friction in a weak moment. It is help you chose, not a lock you cannot open.` Skippable.
  4. Incognito check: `chrome.extension.isAllowedIncognitoAccess`; if false show note + `Open extension settings` button (`chrome.tabs.create` to `chrome://extensions/?id=` + runtime id).
- [ ] **Step 2:** keyboard order, labels, commit `feat: onboarding`.

### Task 10: Popup

**Files:**
- Create: `popup.html`, `popup.js`

- [ ] **Step 1:** Compact card: protection status line, `Day N of your vow` + kept-choices count, button `Add this site to my blocked list` (active tab via `chrome.tabs.query({active:true,currentWindow:true})`, no extra perms needed for url? It does need host or tabs permission to read url; instead ask background? Reading active tab URL requires `activeTab` or `tabs`. Add `activeTab` permission to manifest in Task 1: it grants URL access on user gesture in the popup, minimal and justified). Incognito warning row when not allowed. Link `Settings`. Commit `feat: popup`.

### Task 11: Options

**Files:**
- Create: `options.html`, `options.js`

- [ ] **Step 1:** Sections:
  - Your vow: edit vowText.
  - Blocked sites: add (normalizeUserDomain, reject invalid with gentle message), list custom sites, remove requires PIN if set.
  - Protection: status; `Pause protection` requires PIN if set and starts cooldown (`pendingDisable.effectiveAt = now + DISABLE_COOLDOWN_MINUTES`), visible countdown + `Cancel` (no PIN to cancel; canceling is always easy). Resume always instant, no PIN.
  - PIN: set/change/remove (verify current first). Honest note about chrome://extensions.
  - Vow Plus: tradition selector + themes + richer stats (gated), license key input, validate via license.js, status display. Free copy: `Everything that protects you is free, forever. Plus adds depth, never protection.`
  - Support: charity link from config.
  - Privacy: the two network calls, plainly listed, repo link.
- [ ] **Step 2:** PIN gates wired through `verifyPin` against stored record; cooldown enforced in background (already in Task 6). Commit `feat: options`.

### Task 12: Polar license layer (isolated)

**Files:**
- Create: `src/lib/license.js`
- Test: `test/license.test.mjs` (pure decision logic only)

- [ ] **Step 1: failing tests** for pure `evaluateLicense(cached, now)` deciding `plusActive` with grace window, and `shouldRevalidate(cached, now)`:

```js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { evaluateLicense, shouldRevalidate } from '../src/lib/license.js';
const H = 3600000;
test('no license: free', () => {
  assert.equal(evaluateLicense(null, 0).plusActive, false);
});
test('valid recent: plus', () => {
  assert.equal(evaluateLicense({ status: 'valid', validatedAt: 0 }, 24 * H).plusActive, true);
});
test('valid but stale beyond grace: free, never throws', () => {
  assert.equal(evaluateLicense({ status: 'valid', validatedAt: 0 }, 15 * 24 * H).plusActive, false);
});
test('revoked: free immediately', () => {
  assert.equal(evaluateLicense({ status: 'revoked', validatedAt: 0 }, H).plusActive, false);
});
test('revalidate after 72h', () => {
  assert.equal(shouldRevalidate({ status: 'valid', validatedAt: 0 }, 71 * H), false);
  assert.equal(shouldRevalidate({ status: 'valid', validatedAt: 0 }, 73 * H), true);
});
```

- [ ] **Step 2 to 4:** FAIL, implement (plus async `validateKey(key)` POSTing `{ key, organization_id }` to Polar, mapping granted/revoked/404 to status; network failure returns null meaning keep cache), PASS.
- [ ] **Step 5:** wire revalidation into the existing weekly alarm path in background? No: blocking path must not import license.js. Instead options.js and vow.js call `ensureFreshLicense()` from license.js when those pages open. Commit `feat: polar plus license layer`.

### Task 13: README + invariant audit

**Files:**
- Create: `README.md`, `tools/audit.sh`

- [ ] **Step 1: README:** what it is, the name-is-the-positioning paragraph, privacy promise with the exact two network calls and why, free vs Plus table, honest limits note (removable from chrome://extensions; friction and conviction, not an unbreakable lock), no pay-to-bypass statement, install/dev instructions, testing matrix from the brief as a manual QA checklist, roadmap (vow profiles, scheduling, forfeit pledge, more languages), MIT.
- [ ] **Step 2: tools/audit.sh:** greps that fail the build if violated: (a) `fetch(` call sites only in background.js (snapshot + blocklist URL) and license.js (Polar) and vow/onboarding pack loads of `chrome.runtime.getURL` local files, (b) background.js never imports license.js, (c) no `http` URLs outside config.js/README, (d) no em or en dash characters in any source file. Run it, PASS. Commit `docs: README and invariant audit`.

### Task 14: Full verification + multi-agent review

- [ ] **Step 1:** `node --test test/` all green; `node --check` every js file; `python3 -m json.tool` on manifest and pack.json; `tools/audit.sh` green.
- [ ] **Step 2:** Ultracode workflow: parallel adversarial reviewers (P0 invariants, MV3 API correctness, security incl. open redirect and PIN bypass, accessibility, tone/copy), findings adversarially verified, confirmed issues fixed, tests re-run.
- [ ] **Step 3:** Final commit and summary.

## Self-review notes

- Spec coverage: every spec section maps to a task (engine 6, list 1+6, interstitial 8, streak 3+6, journal 8+11, PIN 4+9+11, cooldown 6+11, incognito 9+10, onboarding 9, content 7, Plus 12, charity 11, README 13, a11y 8 to 11, audit 13, tests throughout).
- activeTab added in Task 10; fold into Task 1 manifest permissions list.
- Type consistency: storage keys match spec schema; message names fixed in Task 6 and reused in 8, 10, 11.
