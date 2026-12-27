"""kin's own colour (ADR 0096), on the real page with no model: which it picks for a background, and that it is there only
while kin works, on a small part of the flock and by the words.

  python3 tests/colour.py
"""
import json, os, sys, time
from pathlib import Path

HERE = Path(__file__).resolve().parent.parent
sys.path[:0] = [str(HERE / "bench"), str(HERE / "journeys")]
from doors import Doors  # noqa: E402
from journey import Page  # noqa: E402

env = {k: None for k in os.environ if k.endswith("_API_KEY") or k.startswith("VOW_")}
kin = Doors(env)
kin.call("gist", front=0)
page = Page(kin, [])
failed = []
try:
    time.sleep(2)
    helps = """const root = document.documentElement, v = (n) => root.style.getPropertyValue(n) || (root.style.transition = "none", getComputedStyle(root).getPropertyValue(n).trim());
        const rgb = (c) => c[0] === "#" ? [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)) : c.match(/[\\d.]+/g).slice(0, 3).map(Number);
        const paint = (colour, ink = "default") => Paint.to(colour, "", ink);
        """
    OWN = {
        "is lime where the background has no colour of its own": ("return JSON.stringify(['#141413', '#ffffff', '#808080'].map((c) => Paint.palette(c)['--kin']));", ["#9edb2e"] * 3),
        "is not always the same one": ("return JSON.stringify(new Set(ROOMS.map((c) => Paint.palette(c)['--kin'])).size >= 5);", True),
        "stands off every background and is never the ink": ("return JSON.stringify(ROOMS.filter((c) => { const p = Paint.palette(c); return far(p['--kin'], c) < 90 || far(p['--kin'], p['--ink']) < 90; }));", []),
        "goes with a new background, and back with the theme's": ("paint('#16324a'); const a = v('--kin'); paint('default'); return JSON.stringify([a === Paint.palette('#16324a')['--kin'], root.style.getPropertyValue('--kin')]);", [True, ""]),
        "is on a small part of the flock in every way it works, and none of it otherwise": ("""const out = [];
            for (const [way, works] of [["thinking", 1], ["resting", 0], ["reaching", 1], ["speaking", 0], ["reading", 1], ["stirring", 0], ["making", 1], ["idle", 0], ["waiting", 1], ["watching", 0], ["remembering", 1]]) {
              const held = setInterval(() => kin.set(way), 100);       // the page itself goes idle after a while, whatever is tried here
              await after(works ? 2200 : 900); for (let i = 0; !works && i < 14 && await coloured() > 0.004; i++) await after(250); let most = 0;
              for (let i = 0; i < 6; i++) { most = Math.max(most, await coloured()); await after(150); }
              clearInterval(held);
              if (works ? !(most > 0.02 && most < 0.5) : most > 0.004) out.push([way, most]);
            }
            kin.set("resting"); return JSON.stringify(out);""", []),
        "is soft on most of that part, and full on a little of it": ("""kin.set("thinking"); await after(2200); let full = 0, any = 0;
            for (let i = 0; i < 8; i++) { full += await coloured(150); any += await coloured(30); await after(120); } kin.set("resting"); return JSON.stringify([full > 0, full < any * 0.5]);""", [True, True]),
        "is by the words only while kin works": ("""const dot = () => getComputedStyle(noteEl, "::before").opacity; document.body.classList.add("busy"); await after(300); note("Looking it up"); await after(1600);
            const at = dot(); document.body.classList.remove("busy"); await after(1200); const gone = dot(); note(""); return JSON.stringify([at, gone]);""", ["1", "0"]),
    }
    own = helps + """const ROOMS = ["#16324a", "#b9583a", "#8fae7f", "#f3d774", "#1d3b2a", "#9edb2e", "#f0b7c4", "#4b2545", "#2c7a7b", "#c62828", "#a9cfe8", "#f0893a", "#efe3cb", "#cfc3ee", "#3a3632"];
        const far = (a, b) => Math.hypot(...rgb(a).map((x, i) => x - rgb(b)[i])), after = (ms) => new Promise((r) => setTimeout(r, ms));
        // how much of the flock has a colour, read in the frame it is drawn in
        const coloured = (least = 40) => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => { const from = document.getElementById("kin"), c = document.createElement("canvas"); c.width = from.width / 2; c.height = from.height / 2;
          const x = c.getContext("2d"); x.drawImage(from, 0, 0, c.width, c.height); const d = x.getImageData(0, 0, c.width, c.height).data; let all = 0, own = 0;
          for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 70) { all++; if (Math.max(d[i], d[i + 1], d[i + 2]) - Math.min(d[i], d[i + 1], d[i + 2]) > least) own++; } r(all ? own / all : 0); })));
        """
    for name, (js, want) in OWN.items():
        got = json.loads(page.js(own + js))
        print(f"{'ok  ' if got == want else 'FAIL'} kin's own colour {name}" + ("" if got == want else f": {got}"))
        if got != want:
            failed.append(name)
finally:
    page.close()
    kin.close()
sys.exit(1 if failed else 0)
