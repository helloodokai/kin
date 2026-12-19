#!/bin/sh
# Builds a release of kin: dist/Kin-macos-arm64.zip, holding Kin.app whole in itself, for any Mac with Apple silicon. Unlike run.sh's build,
# it carries its page (Resources/ui), kin.sh and grow.sh (Resources/home, copied into kin's home at each start)
# and the Vow compiler it grows abilities with (Resources/vow). The release workflow runs it; so can you:
#   VOW=/path/to/vow ./release.sh     (a checkout of helloodokai/vow at the commit in VOW_REF)
# It builds what is committed, from a clean copy in a folder named kin (Vow names the app after its folder).
set -eu
cd "$(dirname "$0")"
VOW="${VOW:?set VOW to a checkout of helloodokai/vow}"
V="$VOW/bin/vowc"
out="$PWD/dist"
work="$(mktemp -d "${TMPDIR:-/tmp}/kin-release.XXXXXX")"
trap 'rm -rf "$work"' EXIT
mkdir -p "$work/kin" && git archive HEAD | tar -x -C "$work/kin"
rm -rf "$out" && mkdir -p "$out"
cd "$work/kin"
app="$work/Kin.app"   # built outside the folder, where synced folders cannot tag it
"$V" build main.vow --app --release -o "$app"
mv "$app/Contents/MacOS/Kin" "$app/Contents/MacOS/Kin-vow"
clang -O2 launcher.c -o "$app/Contents/MacOS/Kin"
"$V" build keeper/keeper.vow --release -o "$app/Contents/MacOS/kin-keeper"
clang -O2 -fobjc-arc -framework Cocoa -framework WebKit printer.m -o "$app/Contents/MacOS/kin-pdf"
clang -O2 -fobjc-arc -framework Cocoa -framework WebKit -framework QuartzCore film.m -o "$app/Contents/MacOS/kin-film"
mkdir -p "$app/Contents/Resources/home" "$app/Contents/Resources/vow"
cp kin.sh grow.sh "$app/Contents/Resources/home/"
for d in bin vowc runtime tools; do cp -R "$VOW/$d" "$app/Contents/Resources/vow/"; done
find "$app/Contents/Resources/vow" -name __pycache__ -type d -prune -exec rm -rf {} +
xattr -cr "$app"
# each program inside is signed on its own first: Kin-vow was signed as the app's main program before it moved aside
for f in "$app/Contents/MacOS/"*; do codesign --force --sign - "$f"; done
# Kin-vow is the program macOS asks about the screen and the keyboard, but it allows the app (its front door, Kin), and
# then checks Kin-vow against what it allowed. Both carry the app's name and say they are the app by that name alone, so
# the allow fits Kin-vow and outlasts updates. The helpers keep names of their own, so what was allowed kin is never theirs
same='designated => identifier "dev.vow.app.kin"'
codesign --force --sign - --identifier dev.vow.app.kin -r="$same" "$app/Contents/MacOS/Kin-vow"
codesign --force --sign - -r="$same" "$app"
codesign -v -R="identifier \"dev.vow.app.kin\"" "$app/Contents/MacOS/Kin-vow"
codesign --verify --deep --strict "$app"
ditto -c -k --keepParent "$app" "$out/Kin-macos-arm64.zip"
echo "built dist/Kin-macos-arm64.zip"
