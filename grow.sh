#!/bin/sh
# The compiler for abilities kin grows (ADR 0010). kin runs in an OS sandbox that cannot run vowc, and should
# not: compiling needs to read the toolchain. So this runs beside kin, outside its sandbox. kin writes
# abilities/NAME/tool.vow and abilities/NAME/want; this checks it against abilities/NAME/vow.policy, reviews and
# builds it, and writes the compiler's words to abilities/NAME/said and the outcome (ok or refused) to
# abilities/NAME/grown. To use one, kin writes abilities/NAME/args (a JSON object) and abilities/NAME/call; this
# starts its program, which runs in its own sandbox made from its policy, calls it over MCP and writes what it
# said to abilities/NAME/answer. It also prints the documents kin leaves in print/ as PDFs, and starts and ends the
# player (kin-film) for the film kin wants watched in film/. kin itself never runs a program or reads a file outside
# the abilities, print, film and Downloads folders.
cd "$(dirname "$0")"
V="${VOWC:-vowc}"
mkdir -p abilities print film update
film=
trap 'kill $film 2>/dev/null; exit 0' INT TERM
while :; do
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
  # a film to watch: film/want says play (film/spec.json says what and where) or stop. The last wish wins; a new film
  # takes the place of the one before, which dissolves as it comes
  if [ -f film/want ]; then
    wish=$(cat film/want); rm -f film/want
    [ -n "$film" ] && kill $film 2>/dev/null
    film=
    if [ "$wish" = play ]; then "${KIN_FILM:-kin-film}" film/spec.json & film=$!; fi
  fi
  sleep 0.1
done
