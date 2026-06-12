# Polar Setup Guide for Vow Plus

Verified against Polar's documentation and Acceptable Use Policy (dated
March 25, 2026) on June 13, 2026. Short version: **Vow Plus is comfortably
allowed**, the license API in this codebase matches Polar's current API,
and the few compliance edges are about how we describe the product, all
handled below.

## Why Vow is allowed

Polar's acceptable products list includes "Software & SaaS" and consumer
software generally. The adult-content prohibition covers **selling** adult
content (OnlyFans-style services, adult AI generation); a tool that blocks
pornography sells none of that. Religious content is not restricted
anywhere in the policy. "Accountability software" is not a listed category.

## Four guardrails (write nothing that crosses these)

1. **Never frame Plus as a donation.** "Donations, crowdfunding, community
   access, advertising, and sponsorship" is a *prohibited product category*.
   Plus is a feature unlock, full stop. Keep "support the mission" language
   out of the product name, description, and checkout. (The charity links in
   the extension are fine: they point to charities' own pages and are not a
   Polar product.)
2. **Market to adults.** "Services used by, intended for, or advertised
   towards minors" is prohibited. Do not pitch Vow as parental control or
   for teens, anywhere Polar can see (or anywhere, really; it is also not
   what Vow is).
3. **No medical claims.** "Medical and Health advice" is restricted. Plus is
   prayer content, themes, and stats; never describe it as addiction
   treatment, therapy, or a health intervention.
4. **Ship content as software, not eBooks.** eBooks sit on Polar's
   closer-review list. The Catholic pack is in-extension content, which is
   the right framing; never sell it as a downloadable PDF.

Also: test ONLY in Polar's sandbox (sandbox.polar.sh). Testing card numbers
against production is a named account-suspension cause.

## Step by step (account owner)

1. **Sign up** at polar.sh (GitHub, Google, or email) and create an
   organization. Suggested fields:
   - Name: `Vow` (shown at checkout and on receipts)
   - Slug: `vow` (or nearest available; appears in checkout URLs)
   - Support email: an address you actually read
   - Website: https://github.com/Ronnel-Matthew-Robles/vow
2. **Business details** (private, for Polar's review). For the product
   description, use:
   ```
   Vow is a free, open-source Chrome extension that blocks pornography
   websites. We sell one optional digital upgrade, "Vow Plus", a one-time
   license that unlocks additional content inside the extension: a
   Catholic prayer and reflection pack, visual themes for the extension's
   pages, full journal history, and richer statistics. The core blocking
   product is free; the paid tier only adds depth. Customers receive a
   license key, which the extension validates against Polar's license key
   API. Sold to adults; delivered entirely as software functionality.
   ```
3. **Account review** (Finance, then Account, in the dashboard): submit for
   approval, complete identity verification (passport, ID card, or driver's
   license plus a selfie, via Stripe Identity), and connect a payout
   account (bank details, via Stripe Connect Express). Initial reviews take
   **up to 14 days**; build first, submit second, with the product created
   and the website live (the GitHub repo qualifies; the store listing helps).
4. **Create the product.** Products, then New Product:
   - Name: `Vow Plus`
   - Pricing: **one-time purchase recommended** (simplest; no renewal
     obligations; the license never auto-revokes from a lapsed
     subscription). Something in the $10 to $20 range fits comparable
     depth unlocks; this is your call. A subscription also works; Polar's
     checkout handles the required renewal disclosures, and our extension
     already drops revoked keys to free cleanly.
   - Description (compliant, customer-facing):
     ```
     Everything that protects you in Vow is free, forever. Plus adds
     depth, never protection: the Catholic tradition pack (Examen
     prompts, Divine Mercy and Marian aspirations), interstitial themes,
     your full journal history, and richer streak stats. Delivered as a
     license key you paste into the extension. No payment can ever
     unlock a blocked site.
     ```
5. **Add the License Keys benefit** to the product (Benefits, New Benefit,
   type "License Keys"):
   - Prefix: `VOWPLUS_` (makes keys recognizable on receipts)
   - Activations: not needed for v1 (our extension does not register
     activations); leave activation limits off so validation stays a
     single stateless call.
   - Expiry: none for a one-time purchase.
6. **Wire the two config values** in `src/config.js`:
   - `POLAR_ORGANIZATION_ID`: your organization ID, from organization
     settings in the dashboard (it is required in every validate call).
   - `POLAR_CHECKOUT_URL`: the product's checkout link from the dashboard.
   Then rebuild (`bash tools/package.sh`) and ship the update.
7. **Sandbox test first**: create the same product in sandbox.polar.sh,
   point the extension temporarily at `https://sandbox-api.polar.sh/v1/customer-portal/license-keys/validate`
   with the sandbox org ID, buy with Polar's test card flow, and run the
   license part of the QA checklist (valid, invalid, revoked).

## What the integration already does (for reference)

- Validates keys against `POST /v1/customer-portal/license-keys/validate`
  with `{ key, organization_id }`. This endpoint is public by design (no
  API secret ships in the extension).
- Maps Polar statuses: `granted` to Plus active; `revoked` and `disabled`
  to free; non-404 4xx responses (including an unconfigured org ID) to
  "did not validate" instead of silently passing.
- Re-validates every 72 hours with a 14-day offline grace window, then
  quietly drops to free. Protection is never affected by any of it.

## Money mechanics to expect (Starter plan, orgs created after May 27, 2026)

- **5% + 50 cents per transaction**, plus 1.5% on non-US cards. Paid Polar
  plans lower the rate; worth it only past roughly $1,400/month in sales.
- **Payouts are manual** (you click withdraw), minimum $10 balance, 7-day
  settlement delay on transactions, small Stripe payout fees ($2 per active
  payout month plus 0.25% + 25 cents per payout).
- **Refunds:** set your own policy (suggest honoring 14 days, stated on the
  store listing), but know Polar reserves the right to refund any purchase
  within 60 days at its discretion to prevent chargebacks, even under a
  no-refunds policy. Refunding can revoke the license key; the extension
  handles that cleanly.
- **Chargebacks:** stay under a 0.4% rate. For a $10 to $20 honest product
  with a clear description, this is a non-issue; the description copy above
  is accurate on purpose.
- Generate **reverse invoices** to Polar from the dashboard for your own
  accounting records.

## One business note

If you want to pledge a share of Plus proceeds to charity, do it as your
own practice and say so in the README or GIVING.md if you like, but keep it
out of the Polar product description and checkout, where it could read as
selling a donation (a prohibited category). The product Polar reviews
should be: software features, for a price.
