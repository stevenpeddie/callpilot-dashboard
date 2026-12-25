#!/usr/bin/env bash
# Installs one reviewed dashboard version beside the live one, checks it, then switches over.
# Stops before touching live if anything is wrong. Puts the old version back if the new one does not answer.
set -Eeuo pipefail
TARGET="${1:?Give the full commit to install}"
LINK="${LINK:-/var/www/callpilot-dashboard-current}"
SERVICE="${SERVICE:-callpilot-dashboard}"
URL="${URL:-http://127.0.0.1:5000}"
REPO="${REPO:-https://github.com/stevenpeddie/callpilot-dashboard}"
LOG="${LOG:-/var/log/callpilot-dashboard-install.log}"
say() { printf '\n== %s\n' "$*"; }
stop() { printf '\nSTOPPED: %s\nLive has not been changed.\n' "$*"; exit 1; }
[[ "$TARGET" =~ ^[0-9a-f]{40}$ ]] || stop "not a full commit"
exec 9>"${LOCK:-/run/lock/callpilot-dashboard-install.lock}"; flock -n 9 || stop "another install is running"
trap 'stop "a step failed (line $LINENO). Details: $LOG"' ERR
: > "$LOG"

say "1 of 7: checking the live dashboard"
[ -L "$LINK" ] || stop "$LINK is not a link"
OLD=$(readlink -f "$LINK"); [ -d "$OLD/.next" ] || stop "no built dashboard in $OLD"
systemctl is-active --quiet "$SERVICE" || stop "$SERVICE is not running"
echo "Live now: $OLD"
PARENT=$(dirname "$OLD")
[ "$(df -Pk "$PARENT" | awk 'NR==2{print $4}')" -gt 3000000 ] || stop "less than 3 GB of disk free"
[ "$(awk '/MemAvailable|SwapFree/{s+=$2} END{print s}' /proc/meminfo)" -gt 2000000 ] || stop "less than 2 GB of memory free"

say "2 of 7: getting the new version"
NEW="$PARENT/callpilot-dashboard-$(date +%Y%m%d-%H%M%S)-${TARGET:0:7}"
[ ! -e "$NEW" ] || stop "$NEW already exists"
git clone -q --no-checkout "$REPO" "$NEW" >>"$LOG" 2>&1
git -C "$NEW" checkout -q --detach "$TARGET" >>"$LOG" 2>&1
echo "New: $NEW"

say "3 of 7: checking nothing on live would be lost"
git -C "$NEW" rev-list --objects "$TARGET" | cut -d' ' -f1 | sort -u > "$NEW/.git/known"
MISSING=""
while IFS= read -r -d '' file; do
  id=$(git -C "$NEW" hash-object --no-filters "$file")
  grep -qx "$id" "$NEW/.git/known" || MISSING+="  ${file#"$OLD"/}"$'\n'
done < <(cd "$OLD" && for d in app components hooks lib services styles public middleware.ts proxy.ts next.config.mjs tailwind.config.ts package.json; do [ -e "$d" ] && find "$OLD/$d" -type f ! -name '.DS_Store' -print0; done; true)
[ -z "$MISSING" ] || { printf 'Only on the live server:\n%s' "$MISSING"; stop "live has changes that are not in this version"; }
echo "Everything on live is in the new version."

say "4 of 7: building (a few minutes)"
for f in "$OLD"/.env*; do [ -f "$f" ] && cp -p "$f" "$NEW/"; done
for f in "$NEW"/.env*; do [ -f "$f" ] && sed -i '/^\(export \)\?NEXT_PUBLIC_SALES_LANE_URL=/d' "$f"; done
cd "$NEW"
unset NODE_ENV NEXT_PUBLIC_SALES_LANE_URL
grep -qs '^\(export \)\?NEXT_PUBLIC_API_BASE_URL=' .env* || export NEXT_PUBLIC_API_BASE_URL=https://api.callpilot.pro/api/v1
nice -n 15 npm ci --legacy-peer-deps --no-audit --no-fund >>"$LOG" 2>&1
NODE_OPTIONS=--max-old-space-size=3072 nice -n 15 npm run build -- --webpack >>"$LOG" 2>&1
[ -s .next/BUILD_ID ] || stop "the build is incomplete"
chown -R --reference="$OLD" "$NEW"; chmod --reference="$OLD" "$NEW"
echo "Built."

answers() { for _ in $(seq 40); do
  [ "$(curl -s -o /dev/null -m 5 -w '%{http_code}' "$URL/login")" = 200 ] && { [ -z "${1:-}" ] || [ "$(curl -s -m 5 "$URL/lanes/availability/index.html" | cksum)" = "$1" ]; } && return 0
  sleep 2; done; return 1; }
point() { ln -sfn "$1" "$LINK.new"; mv -Tf "$LINK.new" "$LINK"; systemctl restart "$SERVICE"; }


# The phone page and app share one limit per person. 120 a minute stopped calls and WhatsApp loading; this sets 600.
limit() {
  local api="${API_SERVICE:-callpilot-api}" probe="${API_URL:-http://127.0.0.1:8000}/api/v1/jigsaw/overview/" host="${API_HOST:-api.callpilot.pro}" dir file code
  say "7 of 7: raising the request limit that was stopping the phone page"
  dir=$(systemctl show -p WorkingDirectory --value "$api"); file="$dir/call_pilot/settings.py"
  if [ ! -f "$file" ]; then echo "LIMIT NOT CHANGED: settings file not found."; return; fi
  if grep -q '"user": os.getenv("API_USER_RATE"' "$file"; then echo "Already done."; return; fi
  if [ "$(grep -c '^        "user": "120/minute",$' "$file")" != 1 ]; then echo "LIMIT NOT CHANGED: the setting is not where expected."; return; fi
  up() { for _ in $(seq 30); do code=$(curl -s -o /dev/null -m 5 -w '%{http_code}' -H "Host: $host" -H 'X-Forwarded-Proto: https' "$probe"); case "$code" in 401|403) return 0;; esac; sleep 2; done; return 1; }
  if ! up; then echo "LIMIT NOT CHANGED: the server check answered $code before any change."; return; fi
  cp -p "$file" "/root/settings.py.before-limit"
  sed -i 's|^        "user": "120/minute",$|        "user": os.getenv("API_USER_RATE", "600/minute"),|' "$file"
  if python3 -m py_compile "$file" && systemctl restart "$api" && up; then echo "LIMIT RAISED to 600 a minute."
  else cp -p "/root/settings.py.before-limit" "$file"; systemctl restart "$api"; up && echo "LIMIT NOT CHANGED: put back, server answering." || echo "LIMIT PUT BACK BUT SERVER NOT ANSWERING. Check: systemctl status $api"; fi
}

say "5 of 7: switching over"
[ "$(readlink -f "$LINK")" = "$OLD" ] || stop "live changed during the build"
trap - ERR; set +e
point "$NEW"

say "6 of 7: checking it answers"
if answers "$(cksum < "$NEW/public/lanes/availability/index.html")"; then
  printf '\nINSTALLED: %s\nPrevious version kept in: %s\n' "${TARGET:0:7}" "$OLD"
  limit
else
  point "$OLD"
  answers && echo "Old version is back and answering." || echo "OLD VERSION IS BACK BUT NOT ANSWERING. Check: systemctl status $SERVICE"
  printf '\nNOT INSTALLED: the new version did not answer.\n'; exit 1
fi
