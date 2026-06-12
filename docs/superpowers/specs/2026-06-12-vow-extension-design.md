# Vow: Chrome Extension Design (v1)

Date: 2026-06-12
Source: Owner's Build Brief v1 (authoritative). This document translates the brief into a concrete architecture. Where the two conflict, the brief wins.

## What it is

Vow is a free, fully private Chrome extension (Manifest V3) that helps people who want to stop viewing pornography (or any site against their values). It interrupts a visit to a blocked site with a calm, shame-free, faith-rooted interstitial that reminds the user of the vow they made, then lets them choose. Nothing about browsing ever leaves the device.

## Invariants (P0, architectural)

1. Manifest V3.
2. Exactly two outbound network calls, both documented in the README: (a) fetching the public oisd NSFW blocklist from its raw GitHub URL, (b) validating a Polar license key. No analytics, telemetry, accounts, or accountability reporting.
3. No "pay to unlock now" path exists. License state is never read by the blocking decision path. Payment can never disable or bypass a block.
4. Core protection (blocking, interstitial, vow, streak, PIN) is free and unlimited.
5. Shame-free copy everywhere. No em or en dashes in any copy (owner style rule).
6. `chrome.storage.local` only.
7. Minimal permissions: `storage`, `alarms`, `webNavigation`, `unlimitedStorage` (blocklist cache headroom). No host permissions: the webNavigation + tabs.update approach needs none, which is stronger than the brief's minimum.
8. MIT LICENSE, public README that makes the privacy promise verifiable.

## Architecture

### Blocking engine (service worker, ES module)

- `background.js` imports pure modules from `src/lib/`.
- In-memory `Set` of blocked hostnames, lazily loaded from `chrome.storage.local` on service worker wake (single init promise; subsequent events await it).
- `chrome.webNavigation.onBeforeNavigate` (main frame, http/https only): extract hostname, check the Set with label stripping (`a.b.example.com` checks `a.b.example.com`, `b.example.com`, `example.com`; O(labels) lookups). On match, `chrome.tabs.update(tabId, { url: vow.html?target=<encoded> })`.
- DNR is not used: the oisd list exceeds comfortable dynamic-rule budgets and the Set lookup is O(1) per label. This follows the brief's primary recommendation.
- Domain matching only. No keyword or text filtering, ever (competitor failure mode).
- Temporary bypass: when the user chooses "Continue anyway" after the countdown, the hostname gets a 15-minute TTL entry in a small bypass map (storage-backed) so the immediate navigation and same-site browsing work; it expires on its own. Bypass entries are hostname-scoped, never global.

### Blocklist

- Bundled snapshot of the oisd NSFW small list (`data/blocklist-snapshot.txt`) so blocking works offline on first run. Verified source URL at build time; the brief's candidate is `https://raw.githubusercontent.com/sjhgvr/oisd/main/domainswild2_nsfw.txt`, preferring the small variant if published.
- Parser handles the oisd domainswild format: strips comments, blank lines, and `*.` prefixes; lowercases; validates as hostname.
- Weekly `chrome.alarms` job re-fetches, parses, and caches to `chrome.storage.local` with a timestamp. Fetch failure keeps the cached copy silently. A refresh debounce (min interval) prevents hammering.
- User-added sites are stored separately (`customBlocked`) and merged into the Set at load.

### Interstitial: `vow.html` (the actual product)

- Reads `?target=`; validates it is http(s) before ever using it.
- Headline: "You made a vow."
- The user's own vow text from onboarding, quoted back: You said: "...".
- One rotating line from the content pack (scripture, short prayer, or Examen prompt), chosen by tradition setting.
- Primary action: "Keep my vow". Records a kept choice, shows a brief affirmation, closes the tab (or goes to the new tab page if it cannot close).
- Secondary action: "Continue anyway". Disabled behind a visible countdown (default 15s, owner-tunable constant 10 to 20). After the countdown it becomes clickable; clicking records a slip with compassionate framing ("Grace, not shame. Begin again."), sets the TTL bypass, and navigates to the target.
- Optional one-line reflection input after either choice (journal, local).
- Streak shown with gentle framing; a slip never shows "you lost N days".
- Fully keyboard navigable, visible focus, high contrast, no gratuitous animation, respects `prefers-reduced-motion`, ARIA where semantics need help.

### Onboarding (`onboarding.html`)

First-run (opened from `chrome.runtime.onInstalled`): two-sentence explanation of what it does and that nothing leaves the device; capture the vow in the user's own words; optional PIN; prompt about incognito allowance (via `chrome.extension.isAllowedIncognitoAccess`). Warm, short, skippable except the vow.

### Popup (`popup.html`)

Streak at a glance, protection status, quick add-current-site, link to options. Incognito warning if not allowed.

### Options (`options.html`)

Vow text edit, custom site list management, PIN set/change/remove, protection disable (PIN + cooldown), tradition selector and Plus features (gated), license key entry, charity/support link, honest "what this can and cannot do" note.

### PIN + cooldown (P2)

- PIN stored as SHA-256 hash with a random salt (crypto.subtle). Never the PIN itself.
- Required to: disable protection, remove sites (custom or any), change the delay, change or remove the PIN.
- Disabling protection starts a cooldown (default 30 minutes): protection stays on until the cooldown elapses; the pending disable is visible and cancellable. Honest copy: this is friction for a weak moment, not an unbreakable lock; the extension can still be removed from chrome://extensions.

### Streak + journal (P1, local)

- `streak`: current streak start date, kept-choice count, slip count, best streak. Day streak = days since streak start. A slip resets the start date with compassionate copy, never punitive.
- `journal`: array of dated one-line reflections. All local. Plus adds richer stats views only.

### Content pack

- `content/pack.json`: data-only, structured by tradition (`catholic`, `general`) and type (scripture, prayer, examen). English v1; structure admits more languages later without code changes. Free tier includes a solid core pack; Plus adds depth packs and the tradition selector UI. Tone rule applies to every line.

### Polar Plus (P3, built last, isolated)

- `src/lib/license.js`, the only file that touches Polar. Validates a license key against Polar's license key validation API, caches `{status, validatedAt}`, re-validates every 72h with a grace window on network failure. Revoked or invalid keys drop cleanly to free; protection is untouched because nothing in the blocking path reads license state.
- Plus gates only: extra content packs, tradition selector, interstitial themes, richer streak stats. v1 ships exactly these four. Multiple vow profiles and scheduling are roadmap items listed in the README, not present in the UI as stubs.
- Charity/support: a single config constant routing to a charity donation page.

## Storage schema (`chrome.storage.local`)

```
onboarded: boolean
vowText: string
settings: { delaySeconds: number, tradition: 'catholic'|'general', protectionEnabled: boolean, theme: string }
pin: { hash: string, salt: string } | null
pendingDisable: { requestedAt: number, effectiveAt: number } | null
customBlocked: string[]
blocklist: { domains: string[], updatedAt: number, source: 'bundled'|'remote' }
bypasses: { [hostname]: expiresAt }
streak: { startedAt: number, keptCount: number, slipCount: number, bestDays: number }
journal: [{ at: number, text: string, kind: 'kept'|'slip' }]
license: { key: string, status: 'valid'|'invalid'|'revoked'|'none', validatedAt: number } 
```

## File layout

```
manifest.json
background.js
vow.html / vow.css / vow.js
onboarding.html / onboarding.js
popup.html / popup.js
options.html / options.js
shared.css            (design system shared by all pages)
src/lib/blocklist.js  (parse + match, pure)
src/lib/streak.js     (pure)
src/lib/pin.js        (hashing)
src/lib/storage.js    (schema defaults + helpers)
src/lib/license.js    (Polar, isolated)
src/config.js         (owner-tunable constants: delay, URLs, charity, Polar org)
content/pack.json
data/blocklist-snapshot.txt
icons/
test/                 (Node tests for the pure modules)
README.md, LICENSE
```

## Error handling

- Blocklist fetch failure: keep cache, retry next alarm. Parse failure: keep previous cache.
- Storage read failure on wake: fail open for normal sites but log; never crash the listener.
- Invalid `target` param on vow.html: render without a continue option.
- License network failure: grace period on cached validity, then quiet downgrade to free.

## Testing

Node unit tests for pure modules (parser, matcher, streak transitions, PIN hash roundtrip). Manual matrix from the brief for browser behavior, documented in the README dev section. A static invariant check: grep the codebase to prove the only `fetch(` call sites are the blocklist URL and the Polar endpoint, and that `license` is never imported by `background.js`'s blocking path.

## Build order

Scaffold and snapshot, then P1 (engine, interstitial, list auto-update, streak), then P2 (PIN, cooldown, incognito, onboarding), then P4 (polish, accessibility, README), then P3 (Polar) last and isolated.
