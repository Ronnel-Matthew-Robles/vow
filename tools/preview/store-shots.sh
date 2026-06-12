#!/usr/bin/env bash
# Render the exact-size Chrome Web Store assets into store/assets/.
set -euo pipefail
cd "$(dirname "$0")/../.."

CHROME="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
OUT="store/assets"
PORT=8125
mkdir -p "$OUT"

for page in vow popup options onboarding; do
  sed 's#<script type="module"#<script src="tools/preview/chrome-stub.js"></script><script type="module"#' \
    "$page.html" > ".preview-$page.html"
done

python3 -m http.server "$PORT" --bind 127.0.0.1 > /dev/null 2>&1 &
SERVER=$!
trap 'kill $SERVER 2>/dev/null; rm -f .preview-*.html' EXIT
sleep 1

shoot() {
  local name="$1" url="$2" w="$3" h="$4"
  "$CHROME" --headless=new --disable-gpu --hide-scrollbars \
    --window-size="$w,$h" --screenshot="$OUT/$name.png" \
    "http://127.0.0.1:$PORT/$url" > /dev/null 2>&1
  echo "shot $name (${w}x${h})"
}

T='?target=https%3A%2F%2Fexample.com%2F'
# screenshots: 1280x800 exactly
shoot screenshot-1-interstitial ".preview-vow.html$T" 1280 800
shoot screenshot-2-first-day ".preview-vow.html$T#fresh" 1280 800
shoot screenshot-3-onboarding ".preview-onboarding.html#light" 1280 800
shoot screenshot-4-options ".preview-options.html#light" 1280 800
shoot screenshot-5-dawn ".preview-vow.html$T#plus,dawn" 1280 800
# promo tiles
shoot promo-small "tools/preview/promo.html" 440 280
shoot promo-marquee "tools/preview/promo.html#marquee" 1400 560
echo done
