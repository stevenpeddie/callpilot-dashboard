#!/usr/bin/env bash
# One install: the dashboard, then the reference forms. Each part checks itself and puts the old version back if it fails.
set -uo pipefail
TARGET="${1:?Give the full commit to install}"
RAW="https://raw.githubusercontent.com/stevenpeddie/callpilot-dashboard/$TARGET/scripts"
DIR=$(mktemp -d); trap 'rm -rf "$DIR"' EXIT
curl -fsSL "$RAW/install-live.sh" -o "$DIR/live.sh" && curl -fsSL "$RAW/install-references.sh" -o "$DIR/references.sh" || { echo "STOPPED: could not download the installers. Nothing changed."; exit 1; }
echo "##### Dashboard"; bash "$DIR/live.sh" "$TARGET"
echo; echo "##### References"; bash "$DIR/references.sh"
echo; echo "ALL FINISHED. Please send Claude a picture of this window."
