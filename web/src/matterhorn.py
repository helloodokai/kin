#!/usr/bin/env python3
"""How web/public/matterhorn.bin was made, kept so it can be made again. Needs numpy and Pillow, and the four terrarium tiles
named below in one folder, as X-Y.png:  python3 web/src/matterhorn.py FOLDER

Terrain Tiles (https://registry.opendata.aws/terrain-tiles/), s3://elevation-tiles-prod/terrarium/12/X/Y.png: here EU-DEM,
measured from above every 25 metres. At that spacing a sharp summit comes out about 125 metres low, so the last few hundred
metres of ridge are raised to the summit's known 4,478. The rest is as measured.
"""
import sys
from pathlib import Path
import numpy as np
from PIL import Image

X, Y, R, SUMMIT, REACH = 2134, 1457, 130, 4478, 5.5   # REACH: how far the raising goes, in steps of 26.6 metres
ground = np.zeros((512, 512))
for x in (0, 1):
    for y in (0, 1):
        a = np.asarray(Image.open(Path(sys.argv[1]) / f"{X + x}-{Y + y}.png").convert("RGB")).astype(float)
        ground[y * 256:y * 256 + 256, x * 256:x * 256 + 256] = a[..., 0] * 256 + a[..., 1] + a[..., 2] / 256 - 32768
cy, cx = np.unravel_index(ground.argmax(), ground.shape)
part = ground[cy - R:cy + R + 1, cx - R:cx + R + 1]
down, across = np.mgrid[-R:R + 1, -R:R + 1]
part = part + (SUMMIT - part.max()) * np.exp(-np.hypot(down, across) / REACH)
np.round(part * 10).astype("<u2").tofile(Path(__file__).resolve().parent.parent / "public/matterhorn.bin")
