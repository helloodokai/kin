#!/bin/sh
# What kin is built with that is too large to keep in the repository (ADR 0093), fetched once, each checked to be the very
# file it was, and kept in ~/Library/Caches/kin-parts:
#   deep.mlpackage     how far off each place in a picture is, worked out on this Mac: Depth Anything V2 Small, as Apple
#                      packed it for Core ML (Apache 2.0)
#   ui/lib/models.js   where in Objaverse (ODC-By) each of its 3D models is, by its number at Sketchfab
# run.sh and release.sh run this first. It does nothing when both are here.
set -e
cd "$(dirname "$0")"
kept="$HOME/Library/Caches/kin-parts"
mkdir -p "$kept"
get() {  # get FILE SHA256 URL
  [ -f "$kept/$1" ] && [ "$(shasum -a 256 "$kept/$1" | cut -d' ' -f1)" = "$2" ] && return
  echo "fetching $1"
  curl -fsSL --retry 3 -o "$kept/$1.part" "$3"
  [ "$(shasum -a 256 "$kept/$1.part" | cut -d' ' -f1)" = "$2" ] || { rm -f "$kept/$1.part"; echo "$1 is not the file it should be"; exit 1; }
  mv "$kept/$1.part" "$kept/$1"
}
if [ ! -f deep.mlpackage/Manifest.json ]; then
  from=https://huggingface.co/apple/coreml-depth-anything-v2-small/resolve/cfef6f6f2a70783dedc0bfae40cecbc2052285d3/DepthAnythingV2SmallF16P8.mlpackage
  get deep.mlmodel da3f4c6a8be93a439b1bc56ba57074c09f270b3d28052d798bc106d1259e5a1d "$from/Data/com.apple.CoreML/model.mlmodel"
  get deep.weights 660a57cf7becfeac080a9bb02a263be59fd57b5c4d17ff8912833bc8b6edae04 "$from/Data/com.apple.CoreML/weights/weight.bin"
  get deep.json 5530317f2a7c4318b34efd9855694480a78122d8be89e703278b0f7b9337dbdc "$from/Manifest.json"
  inside=deep.mlpackage/Data/com.apple.CoreML
  mkdir -p "$inside/weights"
  cp "$kept/deep.mlmodel" "$inside/model.mlmodel"
  cp "$kept/deep.weights" "$inside/weights/weight.bin"
  cp "$kept/deep.json" deep.mlpackage/Manifest.json   # last: with it, it is whole
fi
if [ ! -f ui/lib/models.js ]; then
  get models.json.gz db88ff78942613f10566ec4723fb8b8f558c37ffe8e78a8fc5428a20b93886a0 https://huggingface.co/datasets/allenai/objaverse/resolve/d77892b9b88fbd7967754d6f022fe8fe2bec15a9/object-paths.json.gz
  # five bytes for each, in order: the first four of its number, and which of the 160 folders it is in
  python3 -I - "$kept/models.json.gz" ui/lib/models.js.part <<'P'
import base64, gzip, json, re, sys
paths = json.load(gzip.open(sys.argv[1]))
rows = sorted(bytes.fromhex(n[:8]) + bytes([int(p.split("/")[1][4:7])]) for n, p in paths.items() if re.fullmatch("[0-9a-f]{32}", n))
with open(sys.argv[2], "w") as out:
    out.write("// written by parts.sh: where in Objaverse each model is\nconst MODELS = \"" + base64.b64encode(b"".join(rows)).decode() + "\";\n")
P
  mv ui/lib/models.js.part ui/lib/models.js
fi
