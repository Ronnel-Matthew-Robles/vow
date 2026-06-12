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

// Where the Support link points. Funds are never handled by Vow.
export const CHARITY_URL = 'https://www.crs.org/donate';

// Polar (merchant of record) for the optional Plus tier.
export const POLAR_ORGANIZATION_ID = 'REPLACE_WITH_POLAR_ORG_ID';
export const POLAR_VALIDATE_URL =
  'https://api.polar.sh/v1/customer-portal/license-keys/validate';
export const POLAR_CHECKOUT_URL = 'https://polar.sh/vow';

// Hours between license revalidations, and days a previously valid
// license keeps working when the network is unavailable.
export const LICENSE_REVALIDATE_HOURS = 72;
export const LICENSE_GRACE_DAYS = 14;

export const REPO_URL = 'https://github.com/REPLACE_WITH_OWNER/vow';
