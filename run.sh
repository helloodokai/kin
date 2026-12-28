#!/bin/sh
# Install kin and open it: the quick way to try a change. kin is a real app, ~/Applications/Kin.app, that lives in
# ~/Library/Application Support/kin (its store, abilities and page) and opens from Finder or the Dock with no need
# for this folder. This copies what changed into kin's home: the page, kin.sh and grow.sh at once; the Vow program
# only when its code changed. Then it opens kin and shows what it prints. Ctrl-C quits kin.
cd "$(dirname "$0")"
export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"
app="$HOME/Applications/Kin.app"
home="$HOME/Library/Application Support/kin"
src="$home/kin"   # the app takes its name from this folder
log="$HOME/Library/Logs/kin.log"
V="${VOWC:-vowc}"
mkdir -p "$src" "$HOME/Applications" "$HOME/Library/Logs"

# the first time, kin's store and abilities come across from this folder: a copy, the originals stay
if [ ! -f "$home/kin.db" ] && [ -f kin.db ]; then
  osascript -e 'quit app "Kin"' 2>/dev/null
  while pgrep -f "$app/Contents/MacOS/Kin" >/dev/null; do sleep 0.2; done
  for f in kin.db kin.db-wal kin.db-shm; do [ -f "$f" ] && cp -p "$f" "$home/"; done
  [ -d abilities ] && cp -Rp abilities "$home/"
fi

./parts.sh || exit 1

# what kin runs from, read as it starts: copied every time
rsync -a --delete ui/ "$src/ui/"
cp kin.sh grow.sh "$home/"
printf '%s' "$V" > "$home/.vowc"

# the Vow program, built from a copy in kin's home so its page is read from there; only when its code changed
changed=$(find . keeper -maxdepth 1 \( -name '*.vow' -o -name vow.policy -o -name icon.png -o -name launcher.c -o -name printer.m -o -name film.m -o -name speller.m -o -name reader.m -o -name here.m -o -name changes.m -o -name vitals.m -o -name 'handle.*' -o -name seer.m -o -name parts.sh \) \
  -newer "$app/Contents/MacOS/Kin-vow" 2>/dev/null)
# a page left inside the app means its last build stopped part way; the app would read that old page, so build again
if [ ! -x "$app/Contents/MacOS/Kin-vow" ] || [ -n "$changed" ] || [ -d "$app/Contents/Resources/ui" ]; then
  # built aside and moved in only once it is whole, so a build that fails or is stopped part way leaves the kin
  # there is as it was, never half an app that will not open
  # each install builds in its own place, so two at once (dev.sh and a hand-run one) never build into each other
  # out of macOS's sight (.noindex, and no .app but while it compiles, which vowc asks for): it lists every app it
  # sees, and would go on offering a build by its passing name
  build="$home/build.noindex"; next="$build/next-$$"; old="$build/old-$$"
  mkdir -p "$build"
  # what a stopped install left behind goes; one still building is left alone
  for d in "$build"/next-* "$build"/old-*; do
    [ -e "$d" ] || continue
    p=${d##*-}; kill -0 "${p%.app}" 2>/dev/null || rm -rf "$d"
  done
  cp -p ./*.vow vow.policy icon.png "$src/"
  mkdir -p "$src/keeper" && cp -p keeper/keeper.vow keeper/vow.policy "$src/keeper/"
  "$V" build "$src/main.vow" --app -o "$next.app" && mv "$next.app" "$next" || exit 1
  mv "$next/Contents/MacOS/Kin" "$next/Contents/MacOS/Kin-vow" || exit 1
  clang -O2 launcher.c -o "$next/Contents/MacOS/Kin" || exit 1
  "$V" build "$src/keeper/keeper.vow" --release -o "$next/Contents/MacOS/kin-keeper" || exit 1
  clang -O2 -fobjc-arc -framework Cocoa -framework WebKit printer.m -o "$next/Contents/MacOS/kin-pdf" || exit 1
  clang -O2 -fobjc-arc -framework Cocoa -framework WebKit -framework QuartzCore film.m -o "$next/Contents/MacOS/kin-film" || exit 1
  clang -O2 -fobjc-arc -framework Cocoa speller.m -o "$next/Contents/MacOS/kin-spell" || exit 1
  clang -O2 -fobjc-arc -framework Cocoa -framework Quartz -framework Vision -framework UniformTypeIdentifiers -framework IOKit -framework CoreAudio -framework AudioToolbox -framework CoreWLAN -framework SystemConfiguration reader.m vitals.m handle.m here.m changes.m -o "$next/Contents/MacOS/kin-read" || exit 1
  clang -O2 -fobjc-arc -framework Foundation -framework Vision -framework CoreImage -framework CoreGraphics -framework CoreVideo -framework CoreML seer.m -o "$next/Contents/MacOS/kin-see" || exit 1
  mkdir -p "$next/Contents/Resources" && cp -R deep.mlpackage "$next/Contents/Resources/" || exit 1
  # up, which keeps a model on this Mac (ADR 0057): built from UP, a checkout of helloodokai/up at the commit in UP_REF,
  # or the one the installed kin has
  if [ -n "$UP" ]; then "$V" build "$UP/main.vow" --release -o "$next/Contents/MacOS/kin-up" || exit 1
  elif [ -f "$app/Contents/MacOS/kin-up" ]; then cp -p "$app/Contents/MacOS/kin-up" "$next/Contents/MacOS/"
  else echo "without UP=path/to/up, this kin cannot offer a model on this Mac"; fi
  rm -rf "$next/Contents/Resources/ui"     # the page is read from kin's home, so a page change needs no rebuild
  xattr -cr "$next"
  # signed as a release is, by a Developer ID in the login keychain when there is one, so macOS knows this kin and a
  # released one as the same app and keeps what was allowed either; else by the "kin dev" certificate, which keeps it
  # from one build here to the next. With neither, each build is a new app (signed for this Mac only)
  by=$(security find-identity -v -p codesigning | sed -n 's/.*"\(Developer ID Application: .*\)"$/\1/p' | head -1)
  [ -z "$by" ] && security find-certificate -c "kin dev" >/dev/null 2>&1 && by="kin dev"
  if [ -n "$by" ]; then
    # Kin-vow first: it is the program macOS asks about the screen and the keyboard, so it carries the app's name and
    # certificate (codesign on the app signs only its front door). The helpers keep names of their own, so what was
    # allowed kin is never theirs
    codesign --force --sign "$by" --identifier dev.vow.app.kin "$next/Contents/MacOS/Kin-vow" || exit 1
    codesign --force --sign "$by" "$next" || exit 1
  else
    # as release.sh: Kin-vow and the app say they are the app by its name alone, so what macOS allowed fits Kin-vow
    same='designated => identifier "dev.vow.app.kin"'
    codesign --force --sign - --identifier dev.vow.app.kin -r="$same" "$next/Contents/MacOS/Kin-vow" || exit 1
    codesign --force --sign - -r="$same" "$next" || exit 1
    echo "kin rebuilt: if it could see your screen before, allow it again in System Settings, Screen Recording"
  fi
  # only a whole build takes the place of the kin there is: kin is closed, the new one moved in, the old one let go
  osascript -e 'quit app "Kin"' 2>/dev/null
  while pgrep -f "$app/Contents/MacOS/Kin" >/dev/null; do sleep 0.2; done
  rm -rf "$old"
  [ -d "$app" ] && { mv "$app" "$old" || exit 1; }
  mv "$next" "$app" || { mv "$old" "$app"; exit 1; }
  rm -rf "$old"
fi

# a running kin is restarted so it picks up the change
osascript -e 'quit app "Kin"' 2>/dev/null
while pgrep -f "$app/Contents/MacOS/Kin" >/dev/null; do sleep 0.2; done
: > "$log"
tail -f "$log" & shower=$!
trap 'osascript -e "quit app \"Kin\"" 2>/dev/null; kill $shower 2>/dev/null; exit 130' INT TERM
open -W "$app"
kill $shower 2>/dev/null
