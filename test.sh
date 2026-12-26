#!/bin/sh
# Every test kin has, in one go: the compiler's check (no errors), every example, and every conversation case
# (replayed from its cassette, with checks on what kin showed and kept). Exits non-zero if anything fails.
#   VOWC=path/to/vowc.sh ./test.sh
cd "$(dirname "$0")"
V="${VOWC:-vowc}"
echo "check"
"$V" check main.vow 2>&1 | grep '"severity": "error"' && { echo "check: errors"; exit 1; }
# the rest do not lean on each other, so they run side by side; each keeps its words until it is done
T="$(mktemp -d)"
trap 'rm -rf "$T"' EXIT
examples() { "$V" test "$1" > "$T/$2.all" 2>&1 || { grep -v '^PASS' "$T/$2.all" | tail -20; return 1; }; tail -1 "$T/$2.all"; }
# the keeper: its own program and policy
keeper() { "$V" check keeper/keeper.vow 2>&1 | grep '"severity": "error"' && { echo "keeper check: errors"; return 1; }; examples keeper/keeper.vow keeper; }
part() { name="$1"; shift; ( "$@" > "$T/$name.said" 2>&1; echo $? > "$T/$name.came" ) & }
export VOWC="$V"
part examples examples main.vow main
part keeper keeper
part store python3 tests/store.py
part first python3 tests/first.py
part setup python3 tests/setup.py
part up python3 tests/up.py
part shows sh -c "python3 tests/shows.py && python3 tests/easel.py && python3 tests/take.py && python3 tests/voice.py && python3 tests/echo.py && python3 tests/caret.py && python3 tests/pages.py"
wait
bad=0
for name in examples keeper store first setup up shows; do
  echo "$name"; cat "$T/$name.said"
  [ "$(cat "$T/$name.came")" = 0 ] || { echo "$name: failed"; bad=1; }
done
[ $bad = 0 ] || exit 1
echo "cases"
VOWC="$V" python3 tests/run.py || exit 1
echo "all passed"
