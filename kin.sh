#!/bin/sh
# kin inside its app: Kin.app's front door (launcher.c) runs this in kin's home, ~/Library/Application Support/kin,
# with the path of the Vow program. kin takes its model, addresses and keys from its own settings (model_settings in
# model.vow), so nothing is set here.
cd "$(dirname "$0")"
export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"
kin="$1"
# the compiler run.sh was last given, for the abilities kin grows
[ -z "$VOWC" ] && [ -f .vowc ] && VOWC=$(cat .vowc) && export VOWC
# else the compiler a released Kin.app carries (it needs Apple's command line tools: xcode-select --install)
bundled_vowc="${kin%/MacOS/*}/Resources/vow/bin/vowc"
[ -z "$VOWC" ] && [ -x "$bundled_vowc" ] && export VOWC="$bundled_vowc"
export PYTHONDONTWRITEBYTECODE=1   # nothing is written inside the signed app
# every key comes from kin's own settings: one lying in the environment kin was started from is never used
for name in $(env | sed -n 's/^\([A-Z0-9_]*_API_KEY\)=.*/\1/p') VOW_DECIDE_KEY; do unset "$name"; done
# files kin gives the person go to their Downloads, which kin reaches through this link beside it
[ -e Downloads ] || ln -s "$HOME/Downloads" Downloads
# the compiler for abilities kin grows runs beside it, outside its sandbox (grow.sh says why); it stops with kin
export KIN_PDF="${kin%/*}/kin-pdf"   # the printer, beside the Vow program in Kin.app
export KIN_SPELL="${kin%/*}/kin-spell" # the speller, there too
export KIN_READ="${kin%/*}/kin-read"   # the reader of their folders, there too
export KIN_SEE="${kin%/*}/kin-see"     # the seer, there too
export KIN_FILM="${kin%/*}/kin-film" # the player, there too
export KIN_UP="${kin%/*}/kin-up"       # up, there too: it keeps a model on this Mac (ADR 0057)
./grow.sh & grower=$!
trap 'kill $grower $running 2>/dev/null; exit 130' INT TERM
trap 'kill $grower 2>/dev/null' EXIT
# kin reads its own settings (model, addresses, thinking, the decision model) from its store, and again as they change
"$kin" & running=$!
wait $running
exit 0
