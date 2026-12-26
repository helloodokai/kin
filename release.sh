#!/bin/sh
# Builds a release of kin: dist/Kin-macos-arm64.zip, holding Kin.app whole in itself, for any Mac with Apple silicon. Unlike run.sh's build,
# it carries its page (Resources/ui), kin.sh and grow.sh (Resources/home, copied into kin's home at each start)
# and the Vow compiler it grows abilities with (Resources/vow). The release workflow runs it; so can you:
#   VOW=/path/to/vow UP=/path/to/up ./release.sh     (checkouts of helloodokai/vow at the commit in VOW_REF, and of
#   helloodokai/up at the one in UP_REF)
# It builds what is committed, from a clean copy in a folder named kin (Vow names the app after its folder).
#
# For a kin anyone can download and open, sign it as a known developer and have Apple check it. Both names are in this
# Mac's login keychain, never here:
#   SIGN="Developer ID Application: NAME (TEAM)" NOTARY=kin VOW=... UP=... ./release.sh
# NOTARY is what the person called it in: xcrun notarytool store-credentials kin
# That also makes dist/Kin.dmg. Without them kin is signed for no one: install.sh still works, but a browser's download
# is refused by macOS.
set -eu
SIGN="${SIGN:--}"
NOTARY="${NOTARY:-}"
[ -z "$NOTARY" ] || [ "$SIGN" != - ] || { echo "NOTARY needs SIGN: Apple only checks an app signed by a known developer" >&2; exit 1; }
export MACOSX_DEPLOYMENT_TARGET=15.0   # the oldest macOS kin opens on, whichever one builds it (install.sh says so too)
cd "$(dirname "$0")"
VOW="${VOW:?set VOW to a checkout of helloodokai/vow}"
UP="${UP:?set UP to a checkout of helloodokai/up}"
V="$VOW/bin/vowc"
out="$PWD/dist"
work="$(mktemp -d "${TMPDIR:-/tmp}/kin-release.XXXXXX")"
trap 'rm -rf "$work"' EXIT
mkdir -p "$work/kin" && git archive HEAD | tar -x -C "$work/kin"
rm -rf "$out" && mkdir -p "$out"
cd "$work/kin"
./parts.sh
app="$work/Kin.app"   # built outside the folder, where synced folders cannot tag it
"$V" build main.vow --app --release -o "$app"
mv "$app/Contents/MacOS/Kin" "$app/Contents/MacOS/Kin-vow"
clang -O2 launcher.c -o "$app/Contents/MacOS/Kin"
"$V" build keeper/keeper.vow --release -o "$app/Contents/MacOS/kin-keeper"
clang -O2 -fobjc-arc -framework Cocoa -framework WebKit printer.m -o "$app/Contents/MacOS/kin-pdf"
clang -O2 -fobjc-arc -framework Cocoa -framework WebKit -framework QuartzCore film.m -o "$app/Contents/MacOS/kin-film"
clang -O2 -fobjc-arc -framework Cocoa speller.m -o "$app/Contents/MacOS/kin-spell"
clang -O2 -fobjc-arc -framework Cocoa -framework Quartz -framework Vision -framework UniformTypeIdentifiers -framework IOKit -framework CoreAudio -framework AudioToolbox -framework CoreWLAN -framework SystemConfiguration reader.m vitals.m handle.m here.m changes.m -o "$app/Contents/MacOS/kin-read"
clang -O2 -fobjc-arc -framework Foundation -framework Vision -framework CoreImage -framework CoreGraphics -framework CoreVideo -framework CoreML seer.m -o "$app/Contents/MacOS/kin-see"
mkdir -p "$app/Contents/Resources" && cp -R deep.mlpackage "$app/Contents/Resources/"
"$V" build "$UP/main.vow" --release -o "$app/Contents/MacOS/kin-up"
mkdir -p "$app/Contents/Resources/home" "$app/Contents/Resources/vow"
cp kin.sh grow.sh "$app/Contents/Resources/home/"
cp move-in.sh "$app/Contents/Resources/"
version=$(sed -n 's/^pub fn version() .*return "\(.*\)";.*/\1/p' update.vow)
plutil -replace LSMinimumSystemVersion -string "$MACOSX_DEPLOYMENT_TARGET" "$app/Contents/Info.plist"
plutil -replace CFBundleShortVersionString -string "$version" "$app/Contents/Info.plist"
plutil -replace CFBundleVersion -string "$version" "$app/Contents/Info.plist"
for d in bin vowc runtime tools; do cp -R "$VOW/$d" "$app/Contents/Resources/vow/"; done
find "$app/Contents/Resources/vow" -name __pycache__ -type d -prune -exec rm -rf {} +
xattr -cr "$app"
# each program inside is signed on its own first: Kin-vow was signed as the app's main program before it moved aside
# Kin-vow is the program macOS asks about the screen and the keyboard, but it allows the app (its front door, Kin), and
# then checks Kin-vow against what it allowed. So both carry the app's name, and the allow fits Kin-vow and outlasts
# updates. The helpers keep names of their own, so what was allowed kin is never theirs
if [ "$SIGN" = - ]; then
  # signed for no one, both say they are the app by that name alone
  sign() { codesign --force --sign - "$@"; }
  set -- -r='designated => identifier "dev.vow.app.kin"'
else
  # by a known developer, as Apple asks: what kin may use (the microphone, the calendar...) is named in kin.entitlements
  sign() { codesign --force --sign "$SIGN" --options runtime --timestamp "$@"; }
  set -- --entitlements kin.entitlements
fi
for f in kin-keeper kin-pdf kin-film kin-spell kin-read kin-see kin-up; do sign "$app/Contents/MacOS/$f"; done
sign --identifier dev.vow.app.kin "$@" "$app/Contents/MacOS/Kin-vow"
sign "$@" "$app"
codesign -v -R="identifier \"dev.vow.app.kin\"" "$app/Contents/MacOS/Kin-vow"
codesign --verify --deep --strict "$app"
if [ "$SIGN" != - ]; then
  # a disk image to open and drag kin out of
  mkdir "$work/dmg" && cp -R "$app" "$work/dmg/" && ln -s /Applications "$work/dmg/Applications"
  hdiutil create -quiet -volname kin -srcfolder "$work/dmg" -format UDZO "$out/Kin.dmg"
  codesign --force --sign "$SIGN" --timestamp "$out/Kin.dmg"
fi
if [ -n "$NOTARY" ]; then
  # Apple checks the image and the app in it; its answer goes on both, so kin opens with no network too
  xcrun notarytool submit "$out/Kin.dmg" --keychain-profile "$NOTARY" --wait
  xcrun stapler staple "$out/Kin.dmg"
  xcrun stapler staple "$app"
  spctl -a -t exec "$app"
fi
ditto -c -k --keepParent "$app" "$out/Kin-macos-arm64.zip"
echo "built $(ls "$out" | tr '\n' ' ')in dist"
