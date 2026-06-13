#!/usr/bin/env bash
# Vow invariant audit. Fails loudly if the privacy or tone rules are broken.
#
# 1. fetch() may exist only in background.js (bundled snapshot + oisd list),
#    src/lib/license.js (Polar), and vow.js (local content pack).
# 2. background.js must never import the license layer.
# 3. Remote URLs may exist only in src/config.js among source files.
# 4. No em or en dashes anywhere in source or docs.
set -u

fail=0
say_fail() {
  echo "FAIL: $1"
  fail=1
}

cd "$(dirname "$0")/.."

SOURCE_GLOBS=(--include='*.js' --include='*.html' --include='*.css' --include='*.json')
EXCLUDES=(--exclude-dir=data --exclude-dir=.git --exclude-dir=node_modules --exclude-dir=icons)

# 1. fetch call sites
fetch_hits=$(grep -rn "${SOURCE_GLOBS[@]}" "${EXCLUDES[@]}" 'fetch(' . | grep -v -E '^\./(background\.js|src/lib/license\.js|vow\.js|options\.js):' || true)
if [ -n "$fetch_hits" ]; then
  say_fail "fetch() found outside the four allowed files:"
  echo "$fetch_hits"
fi

# fetches in background.js and vow.js must be local or the blocklist URL
bad_bg=$(grep -n 'fetch(' background.js | grep -v -E 'chrome\.runtime\.getURL|BLOCKLIST_URL' || true)
if [ -n "$bad_bg" ]; then
  say_fail "background.js fetch() must use chrome.runtime.getURL or BLOCKLIST_URL:"
  echo "$bad_bg"
fi
bad_vow=$(grep -n 'fetch(' vow.js | grep -v 'chrome\.runtime\.getURL' || true)
if [ -n "$bad_vow" ]; then
  say_fail "vow.js fetch() must be local-only (chrome.runtime.getURL):"
  echo "$bad_vow"
fi
bad_options=$(grep -n 'fetch(' options.js | grep -v 'chrome\.runtime\.getURL' || true)
if [ -n "$bad_options" ]; then
  say_fail "options.js fetch() must be local-only (chrome.runtime.getURL):"
  echo "$bad_options"
fi

# 2. the blocking engine never sees license state (real import statements only)
if grep -nE "from ['\"][^'\"]*license" background.js > /dev/null; then
  say_fail "background.js imports the license layer; the block must never know about money."
  grep -nE "from ['\"][^'\"]*license" background.js
fi
# ... and never slurps all of storage, which would carry the license record
if grep -n 'get(null' background.js > /dev/null; then
  say_fail "background.js reads all of storage; use an explicit key list so license state stays out."
  grep -n 'get(null' background.js
fi

# 3. remote URLs only in config among source files
# (www.w3.org appears only as an XML namespace identifier in data: URIs,
# which the browser never fetches)
url_hits=$(grep -rn "${SOURCE_GLOBS[@]}" "${EXCLUDES[@]}" -E 'https?://[a-z0-9]' . | grep -v -E '^\./(src/config\.js|tools/)' | grep -v 'http://www\.w3\.org/' || true)
if [ -n "$url_hits" ]; then
  say_fail "remote URLs outside src/config.js:"
  echo "$url_hits"
fi

# 4. no em or en dashes, anywhere we write words
dash_hits=$(grep -rn --include='*.js' --include='*.html' --include='*.css' --include='*.json' --include='*.md' --include='*.py' "${EXCLUDES[@]}" -E $'—|–' . || true)
if [ -n "$dash_hits" ]; then
  say_fail "em or en dashes found:"
  echo "$dash_hits"
fi

if [ "$fail" -eq 0 ]; then
  echo "audit: all invariants hold"
fi
exit "$fail"
