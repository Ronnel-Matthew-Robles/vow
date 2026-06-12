#!/usr/bin/env bash
# Render the extension pages with the chrome stub and screenshot them.
# Usage: bash tools/preview/shoot.sh
set -euo pipefail
cd "$(dirname "$0")/../.."

CHROME="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
OUT="tools/preview/shots"
PORT=8123
mkdir -p "$OUT"

# build stub-injected copies at the repo root so relative paths resolve
for page in vow popup options onboarding; do
  sed 's#<script type="module"#<script src="tools/preview/chrome-stub.js"></script><script type="module"#' \
    "$page.html" > ".preview-$page.html"
done

python3 -m http.server "$PORT" --bind 127.0.0.1 > /dev/null 2>&1 &
SERVER=$!
trap 'kill $SERVER 2>/dev/null; rm -f .preview-*.html' EXIT
sleep 1

shoot() { # name url width height [extra chrome args]
  local name="$1" url="$2" w="$3" h="$4"; shift 4
  "$CHROME" --headless=new --disable-gpu --hide-scrollbars \
    --window-size="$w,$h" --screenshot="$OUT/$name.png" "$@" \
    "http://127.0.0.1:$PORT/$url" > /dev/null 2>&1
  echo "shot $name"
}

B="127.0.0.1:$PORT"
T='?target=https%3A%2F%2Fexample.com%2F'
shoot vow-night ".preview-vow.html$T" 1280 800
shoot vow-dawn ".preview-vow.html$T#plus,dawn" 1280 800
shoot vow-ember ".preview-vow.html$T#plus,ember" 1280 800
shoot vow-fresh ".preview-vow.html$T#fresh,novow" 1280 800
shoot popup ".preview-popup.html" 360 560
shoot popup-warn ".preview-popup.html#noincognito,paused" 360 600
shoot options ".preview-options.html#plus" 1100 2600
shoot onboarding ".preview-onboarding.html" 1100 760
shoot popup-light ".preview-popup.html#light" 360 560
shoot options-light ".preview-options.html#plus,light" 1100 2600
shoot onboarding-light ".preview-onboarding.html#light" 1100 760
echo done
