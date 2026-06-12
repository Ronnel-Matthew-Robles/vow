#!/usr/bin/env bash
# Build the Chrome Web Store upload zip: ship files only, nothing dev.
set -euo pipefail
cd "$(dirname "$0")/.."

VERSION=$(python3 -c "import json; print(json.load(open('manifest.json'))['version'])")
OUT="vow-$VERSION.zip"
rm -f "$OUT"

bash tools/audit.sh
node --test 'test/*.test.mjs' > /dev/null

zip -q -r "$OUT" \
  manifest.json background.js \
  vow.html vow.css vow.js \
  popup.html popup.css popup.js \
  options.html options.css options.js \
  onboarding.html onboarding.css onboarding.js \
  shared.css \
  src content data icons \
  LICENSE

echo "packaged $OUT ($(du -h "$OUT" | cut -f1 | tr -d ' '))"
unzip -l "$OUT" | tail -3
