#!/bin/sh
# kin while it is being worked on: installs and reopens it (./run.sh) whenever the page, the Vow program or kin.sh
# changes, so a change shows in Kin.app seconds after it is saved: a page change in a few, a Vow change in under a
# minute. Changes that come together (several files saved at once) are waited out and installed once. A build that
# fails leaves the last kin closed and says why; the next save tries again. Ctrl-C stops watching and quits kin.
#   VOWC=path/to/vowc.sh ./dev.sh
cd "$(dirname "$0")"
stamp=$(mktemp)
changed() { [ -n "$(find ui ./*.vow vow.policy kin.sh grow.sh keeper -type f -newer "$stamp" 2>/dev/null | head -1)" ]; }
./run.sh & r=$!
trap 'kill $r 2>/dev/null; rm -f "$stamp"; exit 130' INT TERM
while sleep 1; do
  changed || continue
  # wait for the saving to settle: nothing new for two seconds
  while touch "$stamp" && sleep 2 && changed; do :; done
  echo "-- changed: reinstalling kin"
  # run.sh is waiting on kin (open -W) and would not stop until it quits, so its waiting goes too
  kill $r 2>/dev/null; pkill -P $r 2>/dev/null; wait $r 2>/dev/null
  ./run.sh & r=$!
done
