# Chrome Web Store Submission Kit

Everything needed to submit Vow today. Facts below were verified against
developer.chrome.com policy pages on June 13, 2026. Items marked **you**
require the account owner; everything else is prepared in this repo.

## 1. Account setup (you, ~30 minutes plus verification wait)

1. **Choose the Google account deliberately.** The developer account email
   can never be changed. A dedicated address you check often is best; all
   review verdicts and policy alerts go there.
2. Register at the [developer dashboard](https://chrome.google.com/webstore/devconsole)
   and pay the one-time registration fee (currently $5).
3. **Turn on 2-Step Verification** on that Google account
   (myaccount.google.com/security). Publishing is blocked without it.
4. On the dashboard **Account** page: add and verify a contact email (it is
   shown publicly on the listing), set your publisher name, and fill in a
   physical address (required because Vow offers a paid tier).
5. **Trader declaration (EU DSA): declare Trader.** Vow sells Vow Plus, so
   this is a trade activity even though Polar is the merchant of record.
   Google verifies your legal name, phone, and address and shows them to EU
   users on the listing. If publishing a home address bothers you, set up a
   business entity or virtual business address before this step.

## 2. Upload

Build the package and upload it as a new item:

```
bash tools/package.sh   # produces vow-1.0.0.zip, runs tests + audit first
```

## 3. Listing tab (paste-ready)

- **Title** comes from the manifest name (limit 75 chars):
  `Vow: Block Porn & Keep Your Word` (32 chars).
- **Summary** comes from the manifest description (limit 132 chars, plain
  text): `A private, free porn blocker that meets a weak moment with your
  own vow. Nothing you browse ever leaves your device.` (116 chars).
- **Category:** Well-being (the home of habit and blocker extensions).
  Fallback: Privacy & Security.
- **Language:** English.
- **Do NOT mark the item Mature.** Vow contains no adult content; the
  mature flag would restrict the listing to signed-in adults and cut reach.
  Blockers themselves are permitted.

**Detailed description** (paste as-is; it deliberately avoids site names,
superlatives, competitor names, and keyword stuffing, which are named
rejection reasons):

```
Vow blocks pornography and replaces the moment of temptation with the
promise you made. Free forever. Private by design.

WHAT HAPPENS AT THE DOOR
When a tab heads to a blocked site, Vow steps in with a calm, full-page
pause: the vow you wrote in your own words, a short line of scripture,
prayer, or reflection, and two honest choices. "Keep my vow" is one click.
"Continue anyway" only unlocks after a short countdown, because urges
crest and pass. You stay free; the moment just stops being a reflex.

PRIVATE BY ARCHITECTURE
Nothing about your browsing ever leaves your device. No accounts, no
analytics, no reports to anyone. Vow makes exactly two kinds of network
requests: a weekly download of the public oisd NSFW blocklist, and an
optional license check if you buy Vow Plus. The code is open source (MIT),
and an automated audit in the repository fails if any other network call
is ever introduced.

GENTLE BY CONVICTION
Vow counts the days you keep and the choices you make. A slip is met with
one line: "Grace, not shame. Begin again." It never throws a lost number
in your face. An optional one-line journal keeps your reflections, on your
device only.

EVERYTHING THAT PROTECTS YOU IS FREE
The maintained blocklist with weekly updates, your own added sites, the
interstitial, your vow, the streak and journal, and an optional PIN with a
cooldown before protection can be paused. The free tier is the whole
product, not a teaser.

VOW PLUS ADDS DEPTH, NEVER PROTECTION
A Catholic tradition pack (Examen prompts, Divine Mercy and Marian
aspirations), interstitial themes, full journal history, and richer streak
stats. Payment can never unlock a blocked site, for anyone, ever.

HONEST LIMITS
A Chrome extension can be removed from the extensions page, and Vow will
not pretend otherwise. It is friction and conviction for someone keeping
their own word, not surveillance for policing someone else. Allow Vow in
incognito windows for full coverage; it reminds you during setup.

PERMISSIONS, PLAINLY
Navigation events: to notice when a tab heads to a blocked site. Storage:
to keep your settings on your device. Alarms: to refresh the blocklist
weekly. Active tab: so the "Add this site" button can see the address of
the page you pressed it on.

Source code, privacy policy, and feedback links are on this listing.
```

- **Homepage URL:** https://github.com/Ronnel-Matthew-Robles/vow
- **Support URL:** https://github.com/Ronnel-Matthew-Robles/vow/issues

## 4. Graphic assets (in `store/assets/`)

| Asset | File | Size |
| --- | --- | --- |
| Store icon | `icons/icon128.png` | 128x128 (96x96 artwork in 16px transparent padding, per policy) |
| Screenshot 1 | `screenshot-1-interstitial.png` | 1280x800 |
| Screenshot 2 | `screenshot-2-first-day.png` | 1280x800 |
| Screenshot 3 | `screenshot-3-onboarding.png` | 1280x800 |
| Screenshot 4 | `screenshot-4-options.png` | 1280x800 |
| Screenshot 5 | `screenshot-5-dawn.png` | 1280x800 |
| Small promo tile (required) | `promo-small.png` | 440x280 |
| Marquee (optional, enables featuring) | `promo-marquee.png` | 1400x560 |

Regenerate any of these with `bash tools/preview/store-shots.sh`.

## 5. Privacy practices tab (paste-ready)

**Single purpose:**

```
Vow has one narrow purpose: blocking pornography websites. It checks page
navigations against a locally stored copy of the public oisd NSFW
blocklist and replaces blocked pages with a supportive, shame-free
interstitial. Every other feature (streak, journal, optional Vow Plus
content) exists solely to support staying off pornography.
```

**Permission justifications:**

- `webNavigation`:
  ```
  Used solely to observe navigation events so the extension can compare
  the destination domain against the locally stored blocklist and redirect
  matching tabs to its bundled interstitial page. Navigation data is
  processed entirely on-device and never transmitted, logged, or shared.
  ```
- `storage`:
  ```
  Stores the user's settings, the cached public blocklist, streak
  counters, and private journal entries in chrome.storage.local on the
  user's device. None of it leaves the device.
  ```
- `alarms`:
  ```
  Schedules one recurring local task: a weekly refresh of the public oisd
  NSFW blocklist, fetched as a plain-text list of domains (data, never
  executed code). No other use.
  ```
- `activeTab`:
  ```
  Grants temporary access to the current tab only when the user clicks the
  Vow toolbar button, used by "Add this site to my blocked list" to read
  that page's address at that moment. No content is read or modified.
  ```

**Remote code:** answer **No**. The weekly fetch retrieves a plain-text
domain list. Policy explicitly excludes data (JSON, CSS, text) from the
remotely-hosted-code definition; nothing fetched is ever executed.

**Data usage:** tick **Authentication information** only (the Vow Plus
license key, sent to Polar for validation when a user enters one). Do not
tick web history, user activity, or website content: navigation checks are
local and never transmitted. Certify all three limited-use statements.

**Privacy policy URL** (set on the Account page):
https://github.com/Ronnel-Matthew-Robles/vow/blob/main/PRIVACY.md

## 6. Review expectations

- Reviews usually take days, sometimes weeks; Google has warned of longer
  times since April 2026, and brand-new developers get extra scrutiny.
  Consider publishing **unlisted** first, then flipping to public.
- If pending more than three weeks, contact Chrome Web Store One Stop
  Support.
- The likeliest friction for a blocker: a reviewer mistaking the blocklist
  fetch for remote code. The privacy-tab answers above preempt it; if
  rejected anyway, appeal citing the official remote-hosted-code page,
  which states RHC "does not include data or things like JSON or CSS."

## 7. After approval (one code change)

The store assigns an extension ID. Put it into `src/config.js`
(`REVIEW_URL`), rebuild with `tools/package.sh`, and upload the update.
That turns on the gentle one-time rate ask in the popup (shown only after
7 kept days or 10 kept choices, dismissible forever, never incentivized,
which is the compliant shape for review prompts).
