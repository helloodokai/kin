# kin's menu bar icon: the bank as a few heavy dots, black on clear (macOS tints it).
#   python3 art/bank-icon.py ui/perch.png 44 36
# With something on its mind (ADR 0072), the bank lifts and one mote sits under it:
#   python3 art/bank-icon.py ui/perch-thought.png 44 36 thought
# The same dots as a drawing for the site, in the text's colour with the last two in Odokai's lime (an .svg out):
#   python3 art/bank-icon.py site/brand/kin-mark.svg 44 36
import math, struct, sys, zlib
out, W, H = sys.argv[1], int(sys.argv[2]), int(sys.argv[3])
LIME = ' fill="#9EDB2E"'
N, RMAX, RMIN, SS = 6, H * 0.108, H * 0.062, 4
def bend(t):  # the same curve as the opening's, rising left to right
    m = 1 - t
    return 2 * m * t * 0.38 + t * t * 0.82, m * m * 0.37 - 2 * m * t * 0.37 + t * t * 0.17
pts = [bend(0.03 + 0.94 * i / (N - 1)) for i in range(N)]
rs = [RMIN + (RMAX - RMIN) * math.sin(math.pi * (0.03 + 0.94 * i / (N - 1))) ** 0.9 for i in range(N)]
xs, ys = [p[0] for p in pts], [p[1] for p in pts]
# fit the curve to the box, the dots touching its edges, so it sits as large as the other menu bar icons
sx = (W - 2 * max(rs[0], rs[-1])) / (max(xs) - min(xs)); sy = (H - 2 * RMAX) / (max(ys) - min(ys)); k = min(sx, sy)
ox = (W - (max(xs) - min(xs)) * k) / 2 - min(xs) * k; oy = (H - (max(ys) - min(ys)) * k) / 2 - min(ys) * k
dots = [(ox + x * k, oy + y * k, r) for (x, y), r in zip(pts, rs)]
if sys.argv[4:] == ["thought"]: dots = [(cx, cy - H * 0.139, r) for cx, cy, r in dots] + [(W * 0.52, H * 0.8, RMAX * 1.15)]
if out.endswith(".svg"):
    circles = "".join(f'<circle cx="{cx:.2f}" cy="{cy:.2f}" r="{r:.2f}"{LIME if i >= N - 2 else ""}/>' for i, (cx, cy, r) in enumerate(dots))
    open(out, "w").write(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" fill="currentColor"><title>kin</title>{circles}</svg>\n')
    sys.exit()
rows = []
for y in range(H):
    row = b"\x00"
    for x in range(W):
        hit = sum(1 for sy_ in range(SS) for sx_ in range(SS)
                  if any((x + (sx_ + .5) / SS - cx) ** 2 + (y + (sy_ + .5) / SS - cy) ** 2 <= r * r for cx, cy, r in dots))
        row += struct.pack("BBBB", 0, 0, 0, round(255 * hit / SS / SS))
    rows.append(row)
def chunk(t, d): return struct.pack(">I", len(d)) + t + d + struct.pack(">I", zlib.crc32(t + d) & 0xffffffff)
open(out, "wb").write(b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", struct.pack(">IIBBBBB", W, H, 8, 6, 0, 0, 0))
                      + chunk(b"IDAT", zlib.compress(b"".join(rows), 9)) + chunk(b"IEND", b""))
