#!/bin/sh
# Every test kin has, in one go; "changed" runs only what your changes bear on (tests/all.py).
#   VOWC=path/to/vowc.sh ./test.sh [changed | PART ...]
cd "$(dirname "$0")" && exec python3 tests/all.py "$@"
