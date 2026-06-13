// Owner-tunable constants. Every knob for Vow lives here.
// Privacy invariant: BLOCKLIST_URL and POLAR_VALIDATE_URL are the only
// remote endpoints this extension is ever allowed to contact.

// Seconds the "Continue anyway" button stays locked on the interstitial.
// Keep within 10 to 20.
export const CONTINUE_DELAY_SECONDS = 15;

// Minutes between asking to pause protection and it actually pausing.
export const DISABLE_COOLDOWN_MINUTES = 30;

// Minutes a "Continue anyway" choice keeps that one site reachable.
export const BYPASS_TTL_MINUTES = 15;

// oisd NSFW small list: adult domains that appear among the web's most
// visited sites. Community maintained. https://oisd.nl
export const BLOCKLIST_URL =
  'https://raw.githubusercontent.com/sjhgvr/oisd/main/domainswild2_nsfw_small.txt';

// How often the alarm tries to refresh the blocklist.
export const BLOCKLIST_REFRESH_DAYS = 7;

// Never refetch more often than this, even across browser restarts.
export const BLOCKLIST_MIN_REFRESH_HOURS = 24;

// Where the Support section points. Funds never touch Vow; these are
// each charity's own donation page. Edit freely; the UI renders this list.
export const CHARITIES = [
  {
    name: 'International Justice Mission',
    url: 'https://www.ijm.org/donate',
    line: 'Fights trafficking and exploitation worldwide.',
  },
  {
    name: 'Catholic Relief Services',
    url: 'https://www.crs.org/donate',
    line: 'Serves the poorest of the poor in 100+ countries.',
  },
  {
    name: 'Compassion International',
    url: 'https://www.compassion.com/donate',
    line: 'Releases children from poverty in Jesus’ name.',
  },
  {
    name: 'charity: water',
    url: 'https://www.charitywater.org/donate',
    line: 'Clean water for people who need it.',
  },
];

// Polar (merchant of record) for the optional Plus tier.
// Sandbox testing: keys minted in the sandbox dashboard only validate
// against the sandbox endpoint. Swap the two lines marked below, never
// ship them. tools/check-license.sh tests a key from the command line.
export const POLAR_ORGANIZATION_ID = '6becd3af-756a-4ef6-8751-1d9084a24601';
export const POLAR_VALIDATE_URL =
  'https://api.polar.sh/v1/customer-portal/license-keys/validate';
// sandbox swap: 'https://sandbox-api.polar.sh/v1/customer-portal/license-keys/validate'
// (and the sandbox organization id, which differs from production)
export const POLAR_CHECKOUT_URL =
  'https://buy.polar.sh/polar_cl_0L0FWWIsYzY1CZSH5EbE1EnH5RA4uBPEyzWC321mVRG';

// Hours between license revalidations, and days a previously valid
// license keeps working when the network is unavailable.
export const LICENSE_REVALIDATE_HOURS = 72;
export const LICENSE_GRACE_DAYS = 14;

export const REPO_URL = 'https://github.com/Ronnel-Matthew-Robles/vow';

// Feedback and ratings are plain links the user chooses to open.
// Vow itself sends nothing, tracks nothing, and never will.
export const FEEDBACK_URL = 'https://github.com/Ronnel-Matthew-Robles/vow/issues/new';
export const GIVING_URL = 'https://github.com/Ronnel-Matthew-Robles/vow/blob/main/GIVING.md';

// Set after the Chrome Web Store assigns the extension id. The rate
// prompt stays hidden while the placeholder remains.
export const REVIEW_URL =
  'https://chromewebstore.google.com/detail/REPLACE_WITH_EXTENSION_ID/reviews';

// The gentle one-time rate ask appears only after the streak shows Vow
// has actually helped: this many days kept or choices kept.
export const REVIEW_ASK_DAYS = 7;
export const REVIEW_ASK_KEPT = 10;
