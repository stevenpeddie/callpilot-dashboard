#!/usr/bin/env bash
# One install: the dashboard, contact delete on the server, then the reference forms. Each part checks itself and puts the old version back if it fails.
set -uo pipefail
TARGET="${1:?Give the full commit to install}"
RAW="https://raw.githubusercontent.com/stevenpeddie/callpilot-dashboard/$TARGET/scripts"
DIR=$(mktemp -d); trap 'rm -rf "$DIR"' EXIT
for part in live contacts references; do curl -fsSL "$RAW/install-$part.sh" -o "$DIR/$part.sh" || { echo "STOPPED: could not download the installers. Nothing changed."; exit 1; }; done
echo "##### Dashboard"; bash "$DIR/live.sh" "$TARGET"
echo; echo "##### Contact Delete"; bash "$DIR/contacts.sh"
echo; echo "##### References"; bash "$DIR/references.sh"
echo; echo "ALL FINISHED. Please send Claude a picture of this window."
