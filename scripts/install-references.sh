#!/usr/bin/env bash
# References: signed-off forms on the website, and the matching server changes.
set -uo pipefail
export GIT_TERMINAL_PROMPT=0 GIT_CONFIG_COUNT=1 GIT_CONFIG_KEY_0=safe.directory GIT_CONFIG_VALUE_0="*"
API_BASE=9e83db6fc5c1fc7e7f95a7fe8afd9b24b8b398f3
API_TARGET=fde6e710efb3f7b06c5df2e37f62c8c99215e614
WEB_TARGET=974177c47880be1bf055f72bb6a4ffcb0aca2127
API="${API:-callpilot-api}"; WEBDIR="${WEBDIR:-/var/www/recruitment-direct-website}"; WEBSVC="${WEBSVC:-rd1-website}"
API_URL="${API_URL:-http://127.0.0.1:8000}"; WEB_URL="${WEB_URL:-http://localhost:3000}"; KEEP="${KEEP:-/root/reference-before-$(date +%Y%m%d-%H%M%S)}"
mkdir -p "$KEEP"; LOG="$KEEP/log"
echo "== 1 of 2: CallPilot server"
server() {
  local dir code; dir="${APIDIR:-$(systemctl show -p WorkingDirectory --value "$API")}"
  [ -d "$dir/reference_check" ] || { echo "SERVER NOT CHANGED: reference files not found."; return; }
  up() { for _ in $(seq 30); do code=$(curl -s -o /dev/null -m 5 -w '%{http_code}' -H 'Host: api.callpilot.pro' -H 'X-Forwarded-Proto: https' "$API_URL/api/v1/jigsaw/overview/"); case "$code" in 401|403) return 0;; esac; sleep 2; done; return 1; }
  cd "$dir"
  if grep -q '_valid_mobile' reference_check/routes.py; then echo "Already done."; return; fi
  local PATCH="$KEEP/reference.patch" from
  for from in origin https://github.com/stevenpeddie/call_pilot.git git@github.com:stevenpeddie/call_pilot.git; do
    git fetch -q "$from" fix/reference-forms >>"$LOG" 2>&1 && git cat-file -e "$API_TARGET^{commit}" 2>>"$LOG" && break
  done
  git diff "$API_BASE" "$API_TARGET" -- reference_check ':!reference_check/tests' > "$PATCH" 2>>"$LOG"
  [ -s "$PATCH" ] || { echo "SERVER NOT CHANGED: it could not fetch the change from the private repository. Details: $LOG"; return; }
  patch -p1 --dry-run -s -f < "$PATCH" >>"$LOG" 2>&1 || { echo "SERVER NOT CHANGED: the live reference files are different. Details: $LOG"; return; }
  up || { echo "SERVER NOT CHANGED: it answered $code before any change."; return; }
  cp -a reference_check "$KEEP/reference_check"
  patch -p1 -s -f < "$PATCH" >>"$LOG" 2>&1
  if python3 -m py_compile reference_check/{routes,pipeline,verify,leads,emails}.py && systemctl restart "$API" && up; then
    for s in callpilot-worker callpilot-beat; do systemctl is-active --quiet "$s" && systemctl restart "$s"; done
    echo "SERVER INSTALLED."
  else
    cp -a "$KEEP/reference_check/." reference_check/; systemctl restart "$API"; up && echo "SERVER NOT CHANGED: put back and answering." || echo "SERVER PUT BACK BUT NOT ANSWERING. Check: systemctl status $API"
  fi
}
( server )
echo "== 2 of 2: rd1.co.uk website (a few minutes)"
website() {
  [ -d "$WEBDIR/.git" ] || { echo "WEBSITE NOT ON THIS SERVER. Nothing changed."; return; }
  cd "$WEBDIR"; local prev; prev=$(git rev-parse HEAD)
  git fetch -q origin main >>"$LOG" 2>&1 || { echo "WEBSITE NOT CHANGED: it could not reach GitHub. Details: $LOG"; return; }
  [ "$(git rev-parse origin/main)" = "$WEB_TARGET" ] || { echo "WEBSITE NOT CHANGED: GitHub has a different version."; return; }
  git merge-base --is-ancestor "$prev" "$WEB_TARGET" || { echo "WEBSITE NOT CHANGED: the server has changes that are not on GitHub."; return; }
  local edits; edits=$(git diff --name-only HEAD | grep -vE '^(yarn.lock|package-lock.json|bun.lock|next-env.d.ts)$')
  [ -z "$edits" ] || { echo "WEBSITE NOT CHANGED: files edited only on the server:"; echo "$edits"; return; }
  git diff HEAD > "$KEEP/website-edits.patch"
  build() { npm ci --legacy-peer-deps --no-audit --no-fund >>"$LOG" 2>&1 && npm run build >>"$LOG" 2>&1; }
  ok() { for _ in $(seq 20); do [ "$(curl -s -o /dev/null -m 5 -w '%{http_code}' "$WEB_URL/reference-check")" = 200 ] && return 0; sleep 2; done; return 1; }
  git reset -q --hard "$WEB_TARGET"
  if build && systemctl restart "$WEBSVC" && ok; then echo "WEBSITE INSTALLED."
  else git reset -q --hard "$prev"; build; systemctl restart "$WEBSVC"; ok && echo "WEBSITE NOT CHANGED: old version put back and answering. Details: $LOG" || echo "WEBSITE PUT BACK BUT NOT ANSWERING. Check: systemctl status $WEBSVC"; fi
}
( website )
echo "== Finished"
