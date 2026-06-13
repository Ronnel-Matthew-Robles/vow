#!/usr/bin/env bash
# Validate a Polar license key from the command line, exactly the way the
# extension does. Dev tool only; ships nowhere.
#
#   bash tools/check-license.sh VOWPLUS_XXXX...            # production
#   bash tools/check-license.sh --sandbox VOWPLUS_XXXX...  # sandbox key
#   bash tools/check-license.sh --sandbox --org <uuid> KEY # sandbox org id
set -euo pipefail
cd "$(dirname "$0")/.."

API="https://api.polar.sh"
ORG=$(grep -o "POLAR_ORGANIZATION_ID = '[^']*'" src/config.js | cut -d"'" -f2)
KEY=""

while [ $# -gt 0 ]; do
  case "$1" in
    --sandbox) API="https://sandbox-api.polar.sh" ;;
    --org) shift; ORG="$1" ;;
    *) KEY="$1" ;;
  esac
  shift
done

if [ -z "$KEY" ]; then
  echo "usage: bash tools/check-license.sh [--sandbox] [--org <uuid>] <license-key>"
  exit 1
fi

echo "endpoint: $API"
echo "org:      $ORG"
RESP=$(curl -s -w "\n%{http_code}" -X POST "$API/v1/customer-portal/license-keys/validate" \
  -H "Content-Type: application/json" \
  -d "{\"key\":\"$KEY\",\"organization_id\":\"$ORG\"}")
CODE=$(echo "$RESP" | tail -1)
BODY=$(echo "$RESP" | sed '$d')

echo "http:     $CODE"
case "$CODE" in
  200)
    STATUS=$(echo "$BODY" | python3 -c "import sys,json; print(json.load(sys.stdin).get('status'))")
    echo "status:   $STATUS"
    case "$STATUS" in
      granted) echo "verdict:  VALID. The extension will unlock Plus with this key." ;;
      revoked|disabled) echo "verdict:  REVOKED/DISABLED. The extension stays on the free tier." ;;
      *) echo "verdict:  unexpected status; extension treats it as invalid." ;;
    esac
    ;;
  404)
    echo "verdict:  KEY NOT FOUND in this environment/org. If this key came"
    echo "          from the sandbox dashboard, rerun with --sandbox and the"
    echo "          sandbox org id (sandbox and production are separate worlds)."
    ;;
  422)
    echo "verdict:  REQUEST REJECTED (usually a malformed or wrong org id)."
    echo "$BODY" | head -3
    ;;
  *)
    echo "verdict:  transient/unexpected; extension would keep its cached state."
    echo "$BODY" | head -3
    ;;
esac
