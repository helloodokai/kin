#!/bin/sh
# The compiler for abilities kin grows (ADR 0010). kin runs in an OS sandbox that cannot run vowc, and should
# not: compiling needs to read the toolchain. So this runs beside kin, outside its sandbox. kin writes
# abilities/NAME/tool.vow and abilities/NAME/want; this checks it against abilities/NAME/vow.policy, reviews and
# builds it, and writes the compiler's words to abilities/NAME/said and the outcome (ok or refused) to
# abilities/NAME/grown. To use one, kin writes abilities/NAME/args (a JSON object) and abilities/NAME/call; this
# starts its program, which runs in its own sandbox made from its policy, calls it over MCP and writes what it
# said to abilities/NAME/answer. It also prints the documents kin leaves in print/ as PDFs, and starts and ends the
# player (kin-film) for the film kin wants watched in film/, opens the pages kin leaves in browser/ in a tab of their
# own, and runs up (kin-up), which keeps a model on this Mac, for what kin leaves in up/. kin itself never runs a
# program or reads a file outside the abilities, print, film, browser, spelling, folders, seeing, up and Downloads folders.
cd "$(dirname "$0")"
V="${VOWC:-vowc}"
mkdir -p abilities print film update browser spelling folders making seeing up
rm -f seeing/*   # what was asked before kin last closed waits for nobody
{ "${KIN_SEE:-kin-see}" --ready; "${KIN_READ:-kin-read}" --ready; } > /dev/null 2>&1 &
# whether they are at the Mac (ADR 0072), kept in folders/here.json while kin runs; it ends by itself when this does
rm -f folders/here.json; "${KIN_READ:-kin-read}" --here folders/here.json > /dev/null 2>&1 & there=$!
# whether up is here to ask (ADR 0057)
rm -f up/here; [ -x "${KIN_UP:-}" ] && : > up/here
# their Chrome profiles, for the page to be opened in the right one (ADR 0048): only each one's folder, name and account.
# macOS asks the person before kin may read them; refused, there is no list, and pages open in the profile in use
chrome_profiles() {
  local_state="$HOME/Library/Application Support/Google/Chrome/Local State"
  [ -f "$local_state" ] || { rm -f browser/profiles; return; }
  osascript -l JavaScript - "$local_state" > browser/profiles.part 2>/dev/null <<'JS' && mv browser/profiles.part browser/profiles || rm -f browser/profiles
ObjC.import("Foundation");
function run([path]) {
  const all = JSON.parse($.NSString.stringWithContentsOfFileEncodingError(path, $.NSUTF8StringEncoding, null).js).profile.info_cache;
  return JSON.stringify(Object.entries(all).map(([dir, p]) => ({ dir, name: p.name || dir, person: p.gaia_given_name || p.gaia_name || "", account: p.user_name || "" })));
}
JS
  rm -f browser/profiles.part
}
# read again as kin opens only once they are allowed: the first asking waits until kin has worked in Chrome for them
[ -f browser/profiles ] && chrome_profiles
film=
# it sleeps until something is put in one of these folders, which kin-read says; without kin-read it looks ten times a second
rm -f folders/changes; mkfifo folders/changes
"${KIN_READ:-kin-read}" --changes abilities print film update browser spelling folders seeing up > folders/changes 2>/dev/null & changes=$!
exec 3< folders/changes
trap 'kill $film $there $changes 2>/dev/null; exit 0' INT TERM
# and ends with kin, however kin ended
while kill -0 $PPID 2>/dev/null; do
  for w in abilities/*/want; do
    [ -f "$w" ] || continue
    d="${w%/want}"
    rm -f "$w" "$d/grown" "$d/said" "$d/card" "$d/bin"
    # the compiler needs Apple's command line tools: without them the Mac is asked to put them in, there and then
    if [ "$(uname -s)" = Darwin ] && ! xcode-select -p >/dev/null 2>&1; then
      xcode-select --install >/dev/null 2>&1
      echo "Growing needs Apple's free command line tools, which are not on this Mac yet. macOS has just opened a window offering to install them: tell the person to press Install there, and to ask again when it has finished. Do not change the code." > "$d/said"
      echo refused > "$d/grown"
      continue
    fi
    if "$V" check "$d/tool.vow" > "$d/said" 2>&1 \
       && "$V" test "$d/tool.vow" > "$d/said" 2>&1 \
       && "$V" review "$d/tool.vow" > "$d/card" 2>/dev/null \
       && "$V" build "$d/tool.vow" --mcp -o "$d/bin" --release > "$d/said" 2>&1; then
      echo ok > "$d/grown"
    else
      echo refused > "$d/grown"
    fi
  done
  for c in abilities/*/call; do
    [ -f "$c" ] || continue
    d="${c%/call}"
    name="${d#abilities/}"
    rm -f "$c" "$d/answer"
    {
      echo '{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-06-18","capabilities":{},"clientInfo":{"name":"kin","version":"1"}}}'
      echo '{"jsonrpc":"2.0","method":"notifications/initialized"}'
      printf '{"jsonrpc":"2.0","id":2,"method":"tools/call","params":{"name":"%s","arguments":%s}}\n' "$name" "$(tr -d '\n' < "$d/args")"
    } | "$d/bin" > "$d/answer.part" 2>/dev/null
    mv "$d/answer.part" "$d/answer"
  done
  # a document kin wants as a PDF: print/NAME.html, with print/NAME.want holding the file's name; printed by
  # kin-pdf, which sits beside kin in Kin.app, into Downloads under a name not already taken, then opened
  for w in print/*.want; do
    [ -f "$w" ] || continue
    base="${w%.want}"
    name=$(cat "$w"); rm -f "$w"
    out="Downloads/$name"; n=2
    while [ -e "$out" ]; do out="Downloads/${name%.pdf} $n.pdf"; n=$((n + 1)); done
    if "${KIN_PDF:-kin-pdf}" "$base.html" "$out"; then echo yes > "$base.came"; open "$out"; else echo no > "$base.came"; fi
    rm -f "$base.html"
  done
  # an update the person asked for: update/want. The installer runs on its own, apart from kin, since it quits
  # kin (and this) to put the new one in place, then opens it
  if [ -f update/want ]; then
    rm -f update/want
    nohup sh -c "curl -fsSL https://raw.githubusercontent.com/helloodokai/kin/main/install.sh | sh" > update/said 2>&1 &
  fi
  # a page in a tab of kin's own: browser/go holds the browser, the Chrome profile's folder ("" for the one in use) and
  # the address, a web address only. A page opened this way is always a new tab
  if [ -f browser/want ]; then
    rm -f browser/want
    { read -r app; read -r who; read -r url; } < browser/go
    case "$url" in
      http://*|https://*) if [ -n "$who" ]; then open -na "$app" --args "--profile-directory=$who" "$url"; else open -a "$app" "$url"; fi ;;
    esac
    [ "$app" = "Google Chrome" ] && chrome_profiles
  fi
  # words they paused on: spelling/text, checked by kin-spell, beside kin in Kin.app (macOS's own checker)
  if [ -f spelling/want ]; then
    rm -f spelling/want
    { "${KIN_SPELL:-kin-spell}" spelling/text > spelling/came.part 2>/dev/null || echo "[]" > spelling/came.part; } && mv spelling/came.part spelling/came
  fi
  # a folder of theirs they asked about, or a file in it: folders/wish, read by kin-read, beside kin in Kin.app. On its
  # own, since macOS may be waiting for their answer before it may read there; one that came too late is dropped
  if [ -f folders/want ]; then
    rm -f folders/want
    cp folders/wish folders/asked
    { "${KIN_READ:-kin-read}" folders/asked > folders/came.part 2>/dev/null; cmp -s folders/wish folders/asked && mv folders/came.part folders/came; rm -f folders/came.part folders/asked; } &
  fi
  # a picture an app of kin's asked about (ADR 0061), read by kin-see, or a document dropped on kin or how the Mac is (ADR 0062), read by kin-read, both
  # beside kin in Kin.app: seeing/N.KIND, and seeing/N.want says the kind. Each on its own; the file goes once it is read,
  # and what came of it a minute after
  for w in seeing/*.want; do
    [ -f "$w" ] || continue
    n="${w%.want}"
    kind=$(cat "$w")
    rm -f "$w"
    {
      case "$kind" in jpg) "${KIN_SEE:-kin-see}" "$n.jpg" ;; lift) "${KIN_SEE:-kin-see}" --lift "$n.lift" ;; deep) "${KIN_SEE:-kin-see}" --deep "$n.deep" ;; mac) "${KIN_READ:-kin-read}" --mac ;; *) "${KIN_READ:-kin-read}" --file "$n.$kind" ;; esac > "$n.part" 2>/dev/null \
        || echo '{"problem":"That is not one I can read"}' > "$n.part"
      rm -f "$n.$kind"; mv "$n.part" "$n.came"
      find seeing -name '*.came' -mmin +1 -exec rm -f {} +
    } &
  done
  # an open app's icon, for the flock to form its mark: folders/icon names the app, read by kin-read
  if [ -f folders/icon-want ]; then
    rm -f folders/icon-want
    { "${KIN_READ:-kin-read}" --icon "$(cat folders/icon)" > folders/iconed.part 2>/dev/null || echo '{"n":0}' > folders/iconed.part; } && mv folders/iconed.part folders/iconed
  fi
  # a question for up, answered on its own as a plan asks the network: up/want says which. And work for it to get on with
  # apart from kin (up/go), which goes on if kin closes
  if [ -f up/want ]; then
    ask=$(cat up/want); rm -f up/want
    case "$ask" in
      status|plan) { "$KIN_UP" "$ask" 2>/dev/null | tail -1 > "up/$ask.part"; [ -s "up/$ask.part" ] || echo '{"state":"failed"}' > "up/$ask.part"; mv "up/$ask.part" up/came; } & ;;
    esac
  fi
  if [ -f up/go ]; then
    work=$(cat up/go); rm -f up/go
    case "$work" in
      start) nohup "$KIN_UP" start >/dev/null 2>&1 & ;;
      "install --yes") nohup "$KIN_UP" install --yes >/dev/null 2>&1 & ;;
    esac
  fi
  # a film to watch: film/want says play (film/spec.json says what and where) or stop. The last wish wins; a new film
  # takes the place of the one before, which dissolves as it comes
  if [ -f film/want ]; then
    wish=$(cat film/want); rm -f film/want
    [ -n "$film" ] && kill $film 2>/dev/null
    film=
    if [ "$wish" = play ]; then "${KIN_FILM:-kin-film}" film/spec.json & film=$!; fi
  fi
  read -r -t 5 _ <&3 || sleep 0.1
done
kill $film $there $changes 2>/dev/null
