#!/bin/sh
# Install kin on a Mac with Apple silicon, or update it:
#   curl -fsSL https://raw.githubusercontent.com/helloodokai/kin/main/install.sh | sh
# Safe to run again: it replaces the app and keeps everything kin knows (in ~/Library/Application Support/kin).
# KIN_VERSION=v0.1.0 picks a release (default: the latest).
set -eu

REPO="helloodokai/kin"
VERSION="${KIN_VERSION:-latest}"
TMP="$(mktemp -d "${TMPDIR:-/tmp}/kin.XXXXXX")"
trap 'rm -rf "$TMP"' EXIT

say() { printf '%s\n' "$*"; }
fail() { printf 'kin: %s\n' "$*" >&2; exit 1; }

[ "$(uname -s)" = Darwin ] || fail "kin is a Mac app"
[ "$(uname -m)" = arm64 ] || fail "kin needs a Mac with Apple silicon"
[ "$(sw_vers -productVersion | cut -d. -f1)" -ge 15 ] || fail "kin needs macOS 15 or later (Apple menu, System Settings, General, Software Update)"

if [ "$VERSION" = latest ]; then url="https://github.com/$REPO/releases/latest/download/Kin-macos-arm64.zip"
else url="https://github.com/$REPO/releases/download/$VERSION/Kin-macos-arm64.zip"; fi

say "Downloading kin..."
curl -fsSL --retry 2 -o "$TMP/kin.zip" "$url" || fail "could not download $url"
ditto -x -k "$TMP/kin.zip" "$TMP"

# where kin already is, else /Applications when it can be written, else ~/Applications
dest=""
for d in /Applications "$HOME/Applications"; do [ -d "$d/Kin.app" ] && dest="$d" && break; done
if [ -z "$dest" ]; then
  dest="/Applications"
  [ -w "$dest" ] || { dest="$HOME/Applications"; mkdir -p "$dest"; }
fi

# a running kin is asked to quit, and waited for, so the new one opens fresh; after five seconds it is told to
osascript -e 'quit app "Kin"' >/dev/null 2>&1 || true
i=0
while pgrep -f "Kin.app/Contents/MacOS/Kin" >/dev/null 2>&1; do
  i=$((i + 1))
  [ "$i" -eq 25 ] && pkill -f "Kin.app/Contents/MacOS/Kin" 2>/dev/null
  [ "$i" -gt 50 ] && break
  sleep 0.2
done

rm -rf "$dest/Kin.app"
mv "$TMP/Kin.app" "$dest/Kin.app"
xattr -dr com.apple.quarantine "$dest/Kin.app" 2>/dev/null || true
say "Installed $dest/Kin.app"
open "$dest/Kin.app"
