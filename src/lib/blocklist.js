// Pure blocklist logic: parsing the oisd domain list, matching hostnames,
// and normalizing user-entered sites. Domain matching only; Vow never
// inspects page text or keywords.

const LABEL = '[a-z0-9](?:[a-z0-9-]*[a-z0-9])?';
const DOMAIN_RE = new RegExp(`^(?:${LABEL}\\.)+(?:[a-z]{2,}|xn--[a-z0-9-]+)$`);
// oisd also carries bare TLD entries (porn, xxx, ...) meaning the whole TLD.
const LIST_ENTRY_RE = new RegExp(`^(?:${LABEL}\\.)*(?:[a-z]{2,}|xn--[a-z0-9-]+)$`);
const IPV4_RE = /^\d{1,3}(?:\.\d{1,3}){3}$/;

// Parse oisd "domains (wildcards) without *." syntax: one domain per line,
// comments start with #. Tolerates *. prefixes and CRLF endings.
export function parseBlocklist(text) {
  const out = [];
  for (const rawLine of text.split('\n')) {
    let line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    if (line.startsWith('*.')) line = line.slice(2);
    line = line.toLowerCase();
    if (LIST_ENTRY_RE.test(line)) out.push(line);
  }
  return out;
}

// Returns finder(hostname) -> matched base domain or null. A domain entry
// covers itself and every subdomain: checks the hostname, then each parent
// by stripping one leading label at a time. O(labels) Set lookups.
export function makeFinder(domains) {
  const set = new Set(domains);
  return function find(hostname) {
    if (!hostname) return null;
    let host = hostname.toLowerCase();
    if (host.endsWith('.')) host = host.slice(0, -1);
    while (host) {
      if (set.has(host)) return host;
      const dot = host.indexOf('.');
      if (dot === -1) return null;
      host = host.slice(dot + 1);
    }
    return null;
  };
}

// Returns matcher(hostname) -> boolean.
export function makeMatcher(domains) {
  const find = makeFinder(domains);
  return (hostname) => find(hostname) !== null;
}

// Normalize what a person typed (URL or bare domain) to a blockable
// host: a real domain, a punycoded one, or an IPv4 address. Returns
// null when it cannot be one. (URL.hostname punycodes unicode input.)
export function normalizeUserDomain(input) {
  const raw = (input || '').trim().toLowerCase();
  if (!raw) return null;
  let host;
  try {
    host = new URL(raw.includes('://') ? raw : 'https://' + raw).hostname;
  } catch {
    return null;
  }
  if (host.startsWith('www.')) host = host.slice(4);
  if (host.endsWith('.')) host = host.slice(0, -1);
  if (IPV4_RE.test(host)) return host;
  return DOMAIN_RE.test(host) ? host : null;
}
