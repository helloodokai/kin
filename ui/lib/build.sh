#!/bin/sh
# Builds the libraries a page kin makes can use (ADR 0056): three.js with the parts named in three-entry.mjs, and D3.
# Run by hand to take new versions; what it writes is kept in the repo, so kin itself builds with nothing from npm.
#   ui/lib/build.sh THREE_VERSION D3_VERSION
set -e
here=$(cd "$(dirname "$0")" && pwd); work=$(mktemp -d); cd "$work"
npm init -y >/dev/null; npm install --ignore-scripts --no-audit --no-fund "three@$1" "d3@$2" esbuild
cp "$here/three-entry.mjs" .; echo 'export * from "d3";' > d3-entry.mjs
for n in three d3; do
  g=d3; [ $n = three ] && g=THREE
  npx esbuild $n-entry.mjs --bundle --minify --format=iife --global-name=$g --target=safari16 --legal-comments=none --outfile=$n.min.js
  v=$(node -p "require('./node_modules/$n/package.json').version")
  { echo "// $n $v, as its makers wrote it (licence in LICENSES.txt), built by lib/build.sh. Kept as a function so its text can be"
    echo "// put into a page kin makes that uses it (made.js)"
    printf 'Libs.%s = function () {' $n; cat $n.min.js; echo "window.$g = $g;"; echo "};"; } > "$here/$n.js"
done
