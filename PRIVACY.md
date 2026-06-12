# Vow Privacy Policy

Effective date: June 13, 2026

Vow is built so that there is almost nothing to write a privacy policy
about. This page says what little there is, plainly.

## What Vow stores

Everything Vow knows lives in Chrome's local extension storage on your own
device: your vow text, your settings, your optional PIN (stored only as a
salted hash, never the PIN itself), the sites you added, your streak and
journal, a cached copy of the public blocklist, and your Vow Plus license
status if you bought one. None of it is transmitted anywhere. Removing the
extension deletes it.

## What Vow collects about you

Nothing. Vow has no analytics, no telemetry, no crash reporting, no
accounts, no cookies, and no accountability-partner reports. Your browsing
history is never read beyond the moment a navigation is checked against the
blocklist, and that check happens entirely on your device.

## Network requests

Vow makes exactly two kinds of network requests:

1. **Blocklist refresh.** About once a week, Vow downloads the public oisd
   NSFW domain list from `raw.githubusercontent.com` so its blocklist stays
   current. This request carries no personal data; it is a plain file
   download.
2. **License validation.** Only if you enter a Vow Plus license key, Vow
   sends that key to Polar (`api.polar.sh`), the merchant of record that
   sold it, to confirm it is valid. The request contains the key and
   nothing about your browsing. If you never buy Plus, this request never
   happens.

There is no third kind. The source code is public and an automated audit in
the repository fails if any other network call is introduced.

## Purchases

Vow Plus checkout happens on Polar's site, governed by Polar's own privacy
policy and terms. Vow never sees your payment details. Links to charities
in the Giving section open each charity's own donation page; no funds or
information pass through Vow.

## Permissions, and why

- `webNavigation`: to notice when a tab is heading to a blocked site.
- `storage`: to keep your settings on your device.
- `alarms`: to schedule the weekly blocklist refresh.
- `activeTab`: so the "Add this site" button can read the address of the
  tab you pressed it on, at that moment only.

## Children

Vow is not directed at children and collects no data from anyone.

## Changes

If this policy ever changes, the change will be visible in the public
repository's history, with a commit explaining why. The two-network-calls
promise is an architectural commitment, not a current setting.

## Contact

Questions or concerns: open an issue at
https://github.com/Ronnel-Matthew-Robles/vow/issues
