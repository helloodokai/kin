# kin's app icon: the bank as kin's flock forms it on opening, on the macOS icon tile.
#   python3 art/app-icon.py > art/icon.svg && sips -s format png art/icon.svg --out icon.png
import math
INK, LIME = "#1d1d1b", "#9EDB2E"   # the front of the flock is Odokai's lime
MOTES, WIDE, THICK, RMIN, RMAX = 300, 590, 0.095, 3.5, 13

def hash_of(n):
    x = math.sin(n * 127.1) * 43758.5453
    return x - math.floor(x)

def bend(t):  # the same curve as the opening's (ui/presence.js) and the menu bar icon's
    m = 1 - t
    return 2 * m * t * 0.38 + t * t * 0.82, m * m * 0.37 - 2 * m * t * 0.37 + t * t * 0.17

def along(i):  # how far along the stroke a mote is
    return 0.01 + 0.98 * hash_of(i + 1)

def lime(i):  # none in the first half, then more and more, and all of the leading edge
    return hash_of(i + 3301) < max(0, min(1, (along(i) - 0.55) / 0.25)) ** 1.3

def mote(i):  # fuller and larger in the middle, most near the stroke's middle line
    t = along(i)
    full = math.sin(math.pi * t) ** 0.9
    (x, y), (x1, y1) = bend(t), bend(t + 0.01)
    length = math.hypot(x1 - x, y1 - y)
    across = ((hash_of(i + 501) + hash_of(i + 901) + hash_of(i + 1301)) / 1.5 - 1) * THICK * (0.12 + 0.88 * full)
    r = (RMIN + (RMAX - RMIN) * hash_of(i + 77) ** 2) * (0.45 + 0.55 * full)
    k = WIDE / 0.82
    return (x - (y1 - y) / length * across) * k, (y + (x1 - x) / length * across) * k, r

motes = [mote(i) for i in range(MOTES)]
ox = 512 - (min(x - r for x, _, r in motes) + max(x + r for x, _, r in motes)) / 2
oy = 512 - (min(y - r for _, y, r in motes) + max(y + r for _, y, r in motes)) / 2
def circles(picked): return "".join(f'<circle cx="{x + ox:.1f}" cy="{y + oy:.1f}" r="{r:.1f}"/>' for i, (x, y, r) in enumerate(motes) if lime(i) == picked)
print(f'''<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024">
  <!-- drawn by art/app-icon.py: an 824px rounded square inside 1024, the macOS icon grid; kin's mark, the bank -->
  <rect x="100" y="100" width="824" height="824" rx="185" fill="#f6f5f2"/>
  <g fill="{INK}">{circles(False)}</g>
  <g fill="{LIME}">{circles(True)}</g>
</svg>''')
