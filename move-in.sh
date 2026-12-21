#!/bin/sh
# kin opened from where it was downloaded (its disk image, or macOS's read-only copy of an app still in Downloads)
# moves into Applications and opens from there: it keeps time and updates itself from where it lives, so it needs a
# home that stays. The launcher runs this: move-in.sh PATH-OF-THIS-KIN.APP /Applications
set -eu
from="$1"
dest=""
for d in "$2" "$HOME/Applications"; do [ -d "$d/Kin.app" ] && dest="$d" && break; done
if [ -z "$dest" ]; then
  dest="$2"
  [ -w "$dest" ] || { dest="$HOME/Applications"; mkdir -p "$dest"; }
fi
next="$dest/.Kin-$$"
trap 'rm -rf "$next"' EXIT
ditto "$from" "$next"
# the person has just opened it, so macOS has asked; left on, it would go on running kin from a passing copy
xattr -dr com.apple.quarantine "$next" 2>/dev/null || true
# an older kin running there gives way
pkill -f "$dest/Kin.app/Contents/MacOS/Kin" 2>/dev/null && sleep 2
rm -rf "$dest/Kin.app"
mv "$next" "$dest/Kin.app"
[ -n "${KIN_NO_OPEN:-}" ] || open -n "$dest/Kin.app"
