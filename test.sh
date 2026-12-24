#!/bin/sh
# Every test kin has, in one go: the compiler's check (no errors), every example, and every conversation case
# (replayed from its cassette, with checks on what kin showed and kept). Exits non-zero if anything fails.
#   VOWC=path/to/vowc.sh ./test.sh
cd "$(dirname "$0")"
V="${VOWC:-vowc}"
echo "check"
"$V" check main.vow 2>&1 | grep '"severity": "error"' && { echo "check: errors"; exit 1; }
echo "examples"
"$V" test main.vow > .test.out 2>&1 || { grep -v '^PASS' .test.out | tail -20; rm -f .test.out; exit 1; }
tail -1 .test.out; rm -f .test.out
echo "store"
# the keeper: its own program and policy
"$V" check keeper/keeper.vow 2>&1 | grep '"severity": "error"' && { echo "keeper check: errors"; exit 1; }
"$V" test keeper/keeper.vow > .test.out 2>&1 || { grep -v '^PASS' .test.out | tail -20; rm -f .test.out; exit 1; }
tail -1 .test.out; rm -f .test.out
VOWC="$V" python3 tests/store.py || exit 1
echo "first opening"
VOWC="$V" python3 tests/first.py || exit 1
echo "a model on this Mac"
VOWC="$V" python3 tests/up.py || exit 1
echo "what kin shows"
VOWC="$V" python3 tests/shows.py || exit 1
VOWC="$V" python3 tests/pages.py || exit 1
echo "cases"
VOWC="$V" python3 tests/run.py || exit 1
echo "all passed"
