#!/bin/sh
# kin inside its app: Kin.app's front door (launcher.c) runs this in kin's home, ~/Library/Application Support/kin,
# with the path of the Vow program. It reads the model chosen in kin's settings, else OpenAI's gpt-6.2-sol with low
# reasoning (it needs OPENAI_API_KEY, in the environment or the keychain). A local Ollama model has thinking off and
# answers capped at 1500 tokens, since a thinking model can otherwise run the GPU for minutes. When kin ends with
# status 75 (a new model was chosen) it starts again.
cd "$(dirname "$0")"
export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"
kin="$1"
# the compiler run.sh was last given, for the abilities kin grows
[ -z "$VOWC" ] && [ -f .vowc ] && VOWC=$(cat .vowc) && export VOWC
# else the compiler a released Kin.app carries (it needs Apple's command line tools: xcode-select --install)
bundled_vowc="${kin%/MacOS/*}/Resources/vow/bin/vowc"
[ -z "$VOWC" ] && [ -x "$bundled_vowc" ] && export VOWC="$bundled_vowc"
export PYTHONDONTWRITEBYTECODE=1   # nothing is written inside the signed app
# files kin gives the person go to their Downloads, which kin reaches through this link beside it
[ -e Downloads ] || ln -s "$HOME/Downloads" Downloads
# the compiler for abilities kin grows runs beside it, outside its sandbox (grow.sh says why); it stops with kin
export KIN_PDF="${kin%/*}/kin-pdf"   # the printer, beside the Vow program in Kin.app
export KIN_FILM="${kin%/*}/kin-film" # the player, there too
./grow.sh & grower=$!
trap 'kill $grower $running 2>/dev/null; exit 130' INT TERM
trap 'kill $grower 2>/dev/null' EXIT
while :; do
  (
    # what the settings chose; each read as "v" + the value, so a choice of "" is told from no choice
    pick() { sqlite3 kin.db "SELECT 'v' || body FROM docs WHERE kind = '$1' ORDER BY id DESC LIMIT 1" 2>/dev/null; }
    chosen=$(pick model); extra=$(pick extra); decide=$(pick decide)
    if [ -n "$chosen" ]; then export VOW_MODEL="${chosen#v}"; unset VOW_MODEL_URL VOW_MODEL_EXTRA; fi
    if [ -n "$extra" ] && [ "$extra" != "v" ]; then export VOW_MODEL_EXTRA="${extra#v}"; fi
    if [ "$decide" = "v" ]; then unset VOW_DECIDE_MODEL; export VOW_DECIDE_MODEL=""; elif [ -n "$decide" ]; then export VOW_DECIDE_MODEL="${decide#v}"; fi
    export VOW_MODEL="${VOW_MODEL:-openai:gpt-6.2-sol}"
    export KIN_MODEL="$VOW_MODEL"
    # a provider's address, as the settings set it ("" is its own): a base, to which the call's own path is added
    at() { sqlite3 kin.db "SELECT json_extract(body, '$.url') FROM docs WHERE kind = 'address' AND json_extract(body, '$.provider') = '$1' ORDER BY id DESC LIMIT 1" 2>/dev/null; }
    # an OpenAI address elsewhere means the OpenAI key is for that service, so kin keeps OpenAI's own uses off and
    # the trail's embeddings on this Mac
    case "$(at openai)" in ""|https://api.openai.com*) ;;
      *) export KIN_OPENAI_ELSEWHERE=1 VOW_EMBED_MODEL="${VOW_EMBED_MODEL:-ollama:nomic-embed-text}" ;; esac
    case "$VOW_MODEL" in
      # Ollama's cloud: an OpenAI-shaped server at ollama.com, so the runtime is given the Ollama key as its one key
      # (never the OpenAI key, which would go to ollama.com); kin itself then keeps OpenAI's own uses off (openai_own).
      # Without an Ollama key a placeholder goes, so ollama.com says no rather than seeing another key. The trail's
      # embeddings stay on this Mac, as they would otherwise go to OpenAI with that key.
      ollama-cloud:*) ep=$(at ollama-cloud); export VOW_MODEL="${VOW_MODEL#ollama-cloud:}" VOW_MODEL_URL="${ep:-https://ollama.com/v1}/chat/completions"
                # the key the settings kept, else one this was started with (as kin itself reads it)
                k=$(security find-generic-password -s vow -a OLLAMA_API_KEY -w 2>/dev/null)
                export OPENAI_API_KEY="${k:-${OLLAMA_API_KEY:-no-ollama-key}}"
                export VOW_EMBED_MODEL="${VOW_EMBED_MODEL:-ollama:nomic-embed-text}"
                [ -n "$VOW_MODEL_EXTRA" ] || export VOW_MODEL_EXTRA='{"reasoning_effort":"low"}' ;;
      # (a default with braces in it is set apart: "${X:-{...}}" adds a stray brace whenever X is set)
      ollama:*) ep=$(at ollama); [ -n "$ep" ] && export OLLAMA_HOST="$ep"
                [ -n "$VOW_MODEL_EXTRA" ] || export VOW_MODEL_EXTRA='{"reasoning_effort":"none","max_tokens":1500}'
                export VOW_EMBED_MODEL="${VOW_EMBED_MODEL:-ollama:nomic-embed-text}" ;;
      anthropic:*|claude*) ep=$(at anthropic); [ -n "$ep" ] && export VOW_MODEL_URL="$ep/messages" ;;
      # OpenAI's newer models refuse none: a choice of off saved before kin knew that thinks at low instead
      openai:*) ep=$(at openai); [ -n "$ep" ] && export VOW_MODEL_URL="$ep/chat/completions"
                [ -n "$VOW_MODEL_EXTRA" ] || export VOW_MODEL_EXTRA='{"reasoning_effort":"low"}'
                case "$VOW_MODEL_EXTRA" in *'"none"'*) export VOW_MODEL_EXTRA='{"reasoning_effort": "low"}' ;; esac ;;
    esac
    export VOW_MODEL_TIMEOUT="${VOW_MODEL_TIMEOUT:-60}"
    # classify and decide go to SubQ Snap, a small model made for them (key: keychain item vow/SUBQ_API_KEY); empty is kin's own model
    export VOW_DECIDE_MODEL="${VOW_DECIDE_MODEL-subq-snap-1.3}"
    exec "$kin"
  ) & running=$!
  wait $running
  [ $? -eq 75 ] || break
done
exit 0
