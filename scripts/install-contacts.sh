#!/usr/bin/env bash
# CallPilot server: deleting a contact takes them out of every list. Puts the old files back if anything fails.
set -uo pipefail
export GIT_TERMINAL_PROMPT=0 GIT_CONFIG_COUNT=1 GIT_CONFIG_KEY_0=safe.directory GIT_CONFIG_VALUE_0="*"
TARGET=4b5c24d90fc7100d08304f5c5ce44c4cf61d92f3
API="${API:-callpilot-api}"; API_URL="${API_URL:-http://127.0.0.1:8000}"; KEEP="${KEEP:-/root/contacts-before-$(date +%Y%m%d-%H%M%S)}"
mkdir -p "$KEEP"; LOG="$KEEP/log"
dir="${APIDIR:-$(systemctl show -p WorkingDirectory --value "$API")}"
[ -d "$dir/ai_jigsaw" ] || { echo "SERVER NOT CHANGED: CallPilot files not found."; exit 1; }
cd "$dir"
SCOPE=(ai_jigsaw voice jobadder_chatgpt ':!*/tests/*')
up() { local code; for _ in $(seq 30); do code=$(curl -s -o /dev/null -m 5 -w '%{http_code}' -H 'Host: api.callpilot.pro' -H 'X-Forwarded-Proto: https' "$API_URL/api/v1/jigsaw/overview/"); case "$code" in 401|403) return 0;; esac; sleep 2; done; return 1; }
[ -f ai_jigsaw/contact_removal.py ] && { echo "Already done."; exit 0; }
for from in origin https://github.com/stevenpeddie/call_pilot.git git@github.com:stevenpeddie/call_pilot.git; do
  git fetch -q "$from" fix/delete-contact-everywhere >>"$LOG" 2>&1 && git cat-file -e "$TARGET^{commit}" 2>>"$LOG" && break
done
git cat-file -e "$TARGET^{commit}" 2>>"$LOG" || { echo "SERVER NOT CHANGED: it could not fetch the change from the private repository. Details: $LOG"; exit 1; }
# The live server may be a few versions behind. Use the version whose files match it exactly, then the newest one that still fits.
fits() { # base, exact
  git diff --quiet "$1" "$TARGET" -- '*/migrations/*' || return 1
  git diff "$1" "$TARGET" -- "${SCOPE[@]}" > "$KEEP/change.patch" 2>>"$LOG"; [ -s "$KEEP/change.patch" ] || return 1
  if [ "$2" = exact ]; then
    local f; while read -r f; do if git cat-file -e "$1:$f" 2>/dev/null; then git show "$1:$f" | cmp -s - "$f" || return 1; else [ ! -e "$f" ] || return 1; fi; done < <(git diff --name-only "$1" "$TARGET" -- "${SCOPE[@]}")
  fi
  patch -p1 --dry-run -s -f < "$KEEP/change.patch" >>"$LOG" 2>&1
}
BASE=
for how in exact near; do for c in $(git rev-list -n 60 "$TARGET^"); do fits "$c" $how && { BASE=$c; break 2; }; done; done
[ -n "$BASE" ] || { echo "SERVER NOT CHANGED: the live files are different. Live version: $(git log -1 --format='%h %s' 2>/dev/null)"; git status --short --untracked-files=no | head -20; exit 1; }
echo "Live matches ${BASE:0:7} ($how)."
up || { echo "SERVER NOT CHANGED: it was not answering before any change."; exit 1; }
git diff --name-only "$BASE" "$TARGET" -- "${SCOPE[@]}" > "$KEEP/files"
while read -r f; do [ -e "$f" ] && { mkdir -p "$KEEP/old/$(dirname "$f")"; cp -p "$f" "$KEEP/old/$f"; }; done < "$KEEP/files"
starts() {
  local py="$dir/venv/bin/python" f args=(); [ -x "$py" ] || py=python3
  while read -r f; do [ -n "$f" ] && args+=(-p "EnvironmentFile=$f"); done < <(systemctl show -p EnvironmentFiles --value "$API" | sed 's/ (ignore_errors=.*//')
  systemd-run --quiet --wait --pipe --collect -p "WorkingDirectory=$dir" "${args[@]}" "$py" manage.py shell -c "import ai_jigsaw.contact_removal, ai_jigsaw.views, ai_jigsaw.mobile_sync, voice.views, jobadder_chatgpt.business_tools; print('CODE READY')" 2>>"$LOG" | tee -a "$LOG" | grep 'CODE READY' >/dev/null
}
again() { systemctl restart "$API" && up; }
rest() { for s in callpilot-worker callpilot-beat; do systemctl is-active --quiet "$s" && systemctl restart "$s"; done; }
if patch -p1 -s -f < "$KEEP/change.patch" >>"$LOG" 2>&1 && starts && again; then rest
  # New files belong to the same user as the rest.
  while read -r f; do [ -e "$KEEP/old/$f" ] || { chown --reference=ai_jigsaw/views.py "$f"; chmod --reference=ai_jigsaw/views.py "$f"; }; done < "$KEEP/files"
  echo "CONTACT DELETE INSTALLED."
else
  while read -r f; do if [ -e "$KEEP/old/$f" ]; then cp -p "$KEEP/old/$f" "$f"; else rm -f "$f"; fi; done < "$KEEP/files"
  again && echo "SERVER NOT CHANGED: put back and answering. Details: $LOG" || echo "SERVER PUT BACK BUT NOT ANSWERING. Check: systemctl status $API"; exit 1
fi
