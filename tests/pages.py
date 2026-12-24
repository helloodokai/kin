"""what kin finds wrong with a page it made, and what it leaves alone (ADR 0056): each page here is run as a trial on the
real page, with no model, and what it reports is checked.

  python3 tests/pages.py
"""
import json, os, sys, time
from pathlib import Path

HERE = Path(__file__).resolve().parent.parent
sys.path[:0] = [str(HERE / "bench"), str(HERE / "journeys")]
from doors import Doors  # noqa: E402
from journey import Page  # noqa: E402

TIMER = """<!doctype html><html class="scene"><style>body{{margin:0}}canvas{{position:fixed;inset:0;width:100%;height:100%}}p{{position:fixed;left:40%;top:{top};margin:0}}</style>
<canvas></canvas><p>Start and reset</p><script>const c = document.querySelector("canvas"), x = c.getContext("2d");
(function draw() {{ c.width = innerWidth * 2; c.height = innerHeight * 2; x.scale(2, 2); x.fillStyle = "red"; x.font = "60px system-ui"; x.fillText("25:00", innerWidth * .4, innerHeight * .5); requestAnimationFrame(draw); }})();</script></html>"""
MIDDLE = '<script>addEventListener("load", () => { const r = document.querySelector("#it").getBoundingClientRect(); if (Math.abs(r.left - (innerWidth - r.right)) > 20) console.error("off the middle: " + r.left); });</script></html>'
# a page, and a part of what it must be told; "" when there is nothing wrong with it
PAGES = {
    "copying in a trial": ("""<!doctype html><html class="sheet"><button onclick="navigator.clipboard.writeText('hello')">Copy</button></html>""", ""),
    "copying the old way": ("""<!doctype html><html class="sheet"><button onclick="if (!document.execCommand('copy')) throw new Error('not copied')">Copy</button></html>""", ""),
    "a page never says if it is dark": ("""<!doctype html><html class="sheet"><style>:root{color-scheme:var(--bg)}</style><p>Socks</p><script>
        const s = getComputedStyle(document.documentElement).colorScheme; if (!/^(light|dark)$/.test(s)) console.error("the scheme is " + s);</script></html>""", ""),
    "words over words on a canvas": (TIMER.format(top="46%"), "lie under the page's own words"),
    "words beside words on a canvas": (TIMER.format(top="70%"), ""),
    "a narrow body sits in the middle": ("""<!doctype html><html class="sheet"><style>body{margin:0;max-width:420px}</style><body id="it"><p>Bill</p>"""+MIDDLE, ""),
    "a narrow part sits in the middle": ("""<!doctype html><html class="sheet"><style>main{max-width:420px}</style><body><main id="it"><p>Bill</p></main>"""+MIDDLE, ""),
    "words on words": ("""<!doctype html><html class="sheet"><p style="position:absolute;margin:0">One thing</p><div><p style="margin:0">Another</p></div></html>""", "run into each other"),
}

env = {k: None for k in os.environ if k.endswith("_API_KEY") or k.startswith("VOW_")}
kin = Doors(env)
kin.call("gist")
page = Page(kin, [])
failed = []
try:
    time.sleep(2)
    for name, (html, wrong) in PAGES.items():
        got = json.loads(page.js(f"""const html = {json.dumps(html)}, f = Blocks.app({{ title: "Try", html }}, 1, "{{}}", await Page.libs(html), true);
            f.style.cssText = "position:fixed;inset:0;width:900px;height:700px"; document.body.append(f);
            const wait = (ms) => new Promise((r) => setTimeout(r, ms));
            await Promise.race([f.ready, wait(4000)]); await wait(500);
            const said = await new Promise((r) => {{ addEventListener("message", (e) => {{ if (e.source === f.contentWindow && e.data && e.data.looked === 9) r(e.data.wrong); }});
              f.contentWindow.postMessage({{ look: 9, picture: true, use: true }}, "*"); setTimeout(() => r(["no answer"]), 15000); }});
            f.remove(); return JSON.stringify(said);"""))
        ok = any(wrong in w for w in got) if wrong else not got
        print(f"{'ok  ' if ok else 'FAIL'} {name}" + ("" if ok else f": {got}"))
        if not ok:
            failed.append(name)
finally:
    page.close()
    kin.close()
sys.exit(1 if failed else 0)
