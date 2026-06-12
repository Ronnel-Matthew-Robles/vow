# Vow: Block Porn & Keep Your Word

Vow is a free, fully private Chrome extension for people who have decided to
stop viewing pornography (or any site against their values) and want help
keeping that decision in a weak moment.

Every other tool's name says something is stopping you. Vow says you already
decided. When you reach a blocked site, Vow does not shame you or report you.
It shows you the promise you wrote in your own words, offers a line of prayer
or reflection, and lets you choose, unhurried. Dignity, not surveillance.

## How it works

- **A maintained blocklist.** Vow ships with the community-maintained
  [oisd NSFW small list](https://oisd.nl) (adult domains found among the
  web's most visited sites) and refreshes it about once a week. You maintain
  nothing. You can add your own sites on top. Matching is by domain only;
  Vow never scans page text, so normal sites and apps are never broken by
  keyword guesses.
- **The interstitial.** Visiting a blocked site brings you to a calm page:
  "You made a vow." It quotes the why you wrote during setup, offers a short
  scripture, prayer, or Examen prompt, and gives two buttons. "Keep my vow"
  is immediate. "Continue anyway" unlocks only after a short countdown,
  because urges crest and pass.
- **A streak, kept gently.** Vow counts the days of your vow and your kept
  choices. A slip is met with one line: "Grace, not shame. Begin again."
  It never throws a lost number in your face.
- **A PIN, if you want friction.** An optional PIN guards turning protection
  off, and pausing waits out a cooldown. Canceling a pause is always instant
  and needs no PIN.

## Privacy is the product

Nothing about your browsing ever leaves your device. There are no analytics,
no telemetry, no accounts, and no accountability reports to anyone, ever.
All data lives in `chrome.storage.local` on your machine.

Vow makes exactly two kinds of network requests, and this list is the whole
list:

| Request | Where | Why | When |
| --- | --- | --- | --- |
| Blocklist refresh | `raw.githubusercontent.com` (oisd) | Keep the domain list current | About weekly |
| License check | `api.polar.sh` | Validate an optional Vow Plus key | Only if you bought Plus |

Neither request contains anything about your browsing. The code is MIT
licensed and open, so this promise is checkable, and `tools/audit.sh` fails
the build if any other network call ever appears.

## Free forever vs Plus

Everything that protects you is free, forever: the blocklist and updates,
your own added sites, the interstitial, your vow, the streak and journal,
and the PIN. The free tier is the whole product, not a teaser.

Vow Plus adds depth, never protection: the Catholic tradition pack
(Examen prompts, Marian and Divine Mercy aspirations), interstitial themes,
your full journal history, and richer streak stats. Payment is handled by
Polar as merchant of record.

**The block is never for sale.** There is no path, by design and by audit,
where paying, subscribing, or canceling anything unlocks a blocked site in
the moment. The "Continue anyway" delay is the same for everyone.

## Honest limits

Vow is friction and conviction, not an unbreakable lock. Chrome allows any
extension to be removed from `chrome://extensions`, and Vow will not pretend
otherwise. It is built for someone who wants to keep their own vow, not as a
tool to police another person. Also allow Vow in incognito
(`chrome://extensions`, Details, Allow in Incognito), or incognito windows
remain an open side door; Vow reminds you about this during setup.

Two small technical honesties: on a cold browser start a blocked page can
flash for an instant before the redirect lands (Vow watches both the start
and the commit of every navigation to keep that window tiny), and the
extension only sees normal web navigations, never your history or content.

## Install

- Chrome Web Store: coming soon.
- From source: clone this repo, open `chrome://extensions`, enable Developer
  mode, choose "Load unpacked", and select the project folder.

## Development

No build step and no dependencies. Plain Manifest V3 with ES modules.

```
node --test 'test/*.test.mjs'   # unit tests for the pure modules
bash tools/audit.sh             # privacy and tone invariants
python3 tools/make_icons.py     # regenerate icons
```

Owner-tunable knobs (countdown length, cooldown, URLs, charity link, Polar
organization id) live in `src/config.js`.

### Manual QA checklist

1. Visit a site on the bundled list: redirected to the interstitial; "Keep
   my vow" works; "Continue anyway" enables only after the countdown.
2. Add a custom site: blocked the same way.
3. Ordinary sites and web apps: completely unaffected.
4. Blocklist auto-update runs weekly, caches, and keeps working offline
   from cache when the fetch fails.
5. With a PIN set: pausing protection and removing sites require it, and
   pausing waits out the cooldown; canceling the pause is instant.
6. Incognito: blocking works when allowed; the popup and onboarding prompt
   when it is not.
7. Polar license: a valid key unlocks Plus; an invalid or absent key leaves
   free protection fully working; a revoked key cleanly drops to free
   without touching protection.
8. Confirm there is no path by which any payment disables or bypasses a
   block (and run `tools/audit.sh`).
9. Navigate the popup, options, onboarding, and interstitial entirely by
   keyboard; no motion plays when the OS asks for reduced motion.

## Roadmap

- Multiple vow profiles and scheduling (Plus).
- More languages for the content pack (the pack is plain JSON; translations
  welcome).
- A forfeit pledge: stake a charity donation on your vow, lost only by your
  own choice to continue. The strongest commitment device we know of that
  still respects your freedom.

## Giving and feedback

The Support section in the extension links to a small set of charities
(anti-trafficking, Catholic, general Christian, and secular); the list and
its reasoning live in [GIVING.md](GIVING.md). Funds never pass through Vow.

Vow has no analytics, so feedback only happens if you offer it:
[open an issue](https://github.com/Ronnel-Matthew-Robles/vow/issues) with a
problem or an idea. The full privacy policy is in [PRIVACY.md](PRIVACY.md).
Maintainer docs: [store submission kit](store/listing.md) and
[Polar setup guide](docs/polar-setup.md).

## Credits

- Blocklist by [oisd](https://oisd.nl), maintained by Stephan van Ruth.
- Built with gratitude for everyone who keeps beginning again.

MIT licensed. See [LICENSE](LICENSE).
