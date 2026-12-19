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

# what kin runs from, read as it starts: copied every time
rsync -a --delete ui/ "$src/ui/"
cp kin.sh grow.sh "$home/"
printf '%s' "$V" > "$home/.vowc"

# the Vow program, built from a copy in kin's home so its page is read from there; only when its code changed
changed=$(find . keeper -maxdepth 1 \( -name '*.vow' -o -name vow.policy -o -name icon.png -o -name launcher.c -o -name printer.m -o -name film.m \) \
  -newer "$app/Contents/MacOS/Kin-vow" 2>/dev/null)
# a page left inside the app means its last build stopped part way; the app would read that old page, so build again
if [ ! -x "$app/Contents/MacOS/Kin-vow" ] || [ -n "$changed" ] || [ -d "$app/Contents/Resources/ui" ]; then
  cp -p ./*.vow vow.policy icon.png "$src/"
  mkdir -p "$src/keeper" && cp -p keeper/keeper.vow keeper/vow.policy "$src/keeper/"
  "$V" build "$src/main.vow" --app -o "$app" || exit 1
  mv "$app/Contents/MacOS/Kin" "$app/Contents/MacOS/Kin-vow" || exit 1
  clang -O2 launcher.c -o "$app/Contents/MacOS/Kin" || exit 1
  "$V" build "$src/keeper/keeper.vow" --release -o "$app/Contents/MacOS/kin-keeper" || exit 1
  clang -O2 -fobjc-arc -framework Cocoa -framework WebKit printer.m -o "$app/Contents/MacOS/kin-pdf" || exit 1
  clang -O2 -fobjc-arc -framework Cocoa -framework WebKit -framework QuartzCore film.m -o "$app/Contents/MacOS/kin-film" || exit 1
  rm -rf "$app/Contents/Resources/ui"     # the page is read from kin's home, so a page change needs no rebuild
  xattr -cr "$app"
  # signed with the "kin dev" certificate in the login keychain when there is one: macOS then knows a rebuilt kin
  # as the same app and keeps what was allowed it. Without it, each build is a new app (signed for this Mac only)
  if security find-certificate -c "kin dev" >/dev/null 2>&1; then
    # Kin-vow first: it is the program macOS asks about the screen and the keyboard, so it carries the app's name and
    # certificate (codesign on the app signs only its front door). The helpers keep names of their own, so what was
    # allowed kin is never theirs
    codesign --force --sign "kin dev" --identifier dev.vow.app.kin "$app/Contents/MacOS/Kin-vow" || exit 1
    codesign --force --sign "kin dev" "$app" || exit 1
  else
    # as release.sh: Kin-vow and the app say they are the app by its name alone, so what macOS allowed fits Kin-vow
    same='designated => identifier "dev.vow.app.kin"'
    codesign --force --sign - --identifier dev.vow.app.kin -r="$same" "$app/Contents/MacOS/Kin-vow" || exit 1
    codesign --force --sign - -r="$same" "$app" || exit 1
    echo "kin rebuilt: if it could see your screen before, allow it again in System Settings, Screen Recording"
  fi
fi

# a running kin is restarted so it picks up the change
osascript -e 'quit app "Kin"' 2>/dev/null
while pgrep -f "$app/Contents/MacOS/Kin" >/dev/null; do sleep 0.2; done
: > "$log"
tail -f "$log" & shower=$!
trap 'osascript -e "quit app \"Kin\"" 2>/dev/null; kill $shower 2>/dev/null; exit 130' INT TERM
open -W "$app"
kill $shower 2>/dev/null
