"""what kin finds wrong with a page it made, and what it leaves alone (ADR 0056): each page here is run as a trial on the
real page, with no model, and what it reports is checked.

  python3 tests/pages.py
"""
import json, os, re, sys, time
from pathlib import Path

HERE = Path(__file__).resolve().parent.parent
sys.path[:0] = [str(HERE / "bench"), str(HERE / "journeys")]
from doors import Doors  # noqa: E402
from journey import Page  # noqa: E402

TIMER = """<!doctype html><html class="scene"><style>body{{margin:0}}canvas{{position:fixed;inset:0;width:100%;height:100%}}p{{position:fixed;left:40%;top:{top};margin:0}}</style>
<canvas></canvas><p>Start and reset</p><script>const c = document.querySelector("canvas"), x = c.getContext("2d");
(function draw() {{ c.width = innerWidth * 2; c.height = innerHeight * 2; x.scale(2, 2); x.fillStyle = "red"; x.font = "60px system-ui"; x.fillText("25:00", innerWidth * .4, innerHeight * .5); requestAnimationFrame(draw); }})();</script></html>"""
MIDDLE = '<script>addEventListener("load", () => { const r = document.querySelector("#it").getBoundingClientRect(); if (Math.abs(r.left - (innerWidth - r.right)) > 20) console.error("off the middle: " + r.left); });</script></html>'
# a page that draws nothing, and those that are only dark, bare or waiting for them
SCENE = '<!doctype html><html class="scene"><style>html,body{{margin:0;height:100%;background:#000}}canvas{{position:fixed;inset:0;width:100%;height:100%}}</style><body>{body}</body></html>'
CANVAS = '<canvas></canvas><script>const c = document.querySelector("canvas"), x = c.getContext("2d"); c.width = innerWidth; c.height = innerHeight; {draw}</script>'
NOTHING = "nothing can be seen"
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
    "words on the words round them": ("""<!doctype html><html class="sheet"><table><tr><td><span style="position:relative"><b style="position:absolute;left:0">0/7</b></span>Water</td></tr></table></html>""", "run into each other"),
    "a badge beside its words": ("""<!doctype html><html class="sheet"><p>Water <span style="display:inline-block">0/7</span></p></html>""", ""),
    "words on words": ("""<!doctype html><html class="sheet"><p style="position:absolute;margin:0">One thing</p><div><p style="margin:0">Another</p></div></html>""", "run into each other"),
    "a shader that never sets its colour": (SCENE.format(body="<script>kin.shader(`void main(){vec3 c=vec3(gl_FragCoord.xy/size,1.);kFilm(c);}`);</script>"), NOTHING),
    "a shader that is black all over, with a word on it": (SCENE.format(body="<p style='color:#fff'>Drag to turn</p><script>kin.shader(`void main(){color=vec4(kFilm(vec3(0)),1);}`);</script>"), NOTHING),
    "a world with nothing in sight": (SCENE.format(body="<script>kin.world({background:'#88aacc'},(w)=>{const m=new THREE.Mesh(new THREE.BoxGeometry(),new THREE.MeshStandardMaterial());m.position.set(0,900,0);w.scene.add(m);});</script>"), NOTHING),
    "a canvas nothing is drawn on": (SCENE.format(body=CANVAS.format(draw="")), NOTHING),
    "a page with nothing on it": ("""<!doctype html><html class="sheet"><body><main></main></body></html>""", NOTHING),
    "a night sky of a few dim stars": (SCENE.format(body="<script>kin.shader(`void main(){vec2 p=gl_FragCoord.xy-size*vec2(.3,.7);color=vec4(kFilm(vec3(.04)*exp(-dot(p,p)/6.)),1);}`);</script>"), ""),
    "a dark that a flash breaks now and then": (SCENE.format(body=CANVAS.format(draw="setInterval(() => { x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); setTimeout(() => { x.fillStyle = '#000'; x.fillRect(0, 0, c.width, c.height); }, 300); }, 1500);")), ""),
    "a dark that lights under the mouse": (SCENE.format(body="<script>kin.shader(`void main(){float l=exp(-length(gl_FragCoord.xy/size-mouse)*9.)*smoothstep(.02,.2,length(mouse-.5));color=vec4(vec3(l),1);}`);</script>"), ""),
    "a lamp of one plain colour": (SCENE.format(body="<script>kin.shader(`void main(){color=vec4(1.,.6,.2,1.);}`);</script>"), ""),
    "a pad to draw on": (SCENE.format(body=CANVAS.format(draw="c.onpointermove = (e) => { if (e.buttons) { x.fillStyle = '#fff'; x.fillRect(e.clientX, e.clientY, 6, 6); } };")), ""),
    "words beside a canvas that waits": (SCENE.format(body="<h1 style='color:#fff'>12 days to go</h1>" + CANVAS.format(draw="")), ""),
    "a drawing made of shapes": ("""<!doctype html><html class="sheet"><svg width="200" height="200"><circle cx="100" cy="100" r="60" fill="red"/></svg></html>""", ""),
    "a drawing made of boxes": ("""<!doctype html><html class="sheet"><div style="width:80px;height:80px;background:red"></div></html>""", ""),
}

def missing(ui):
    """the files kin's page asks for by name that are not there: one gone breaks only what needs it, and only then"""
    names = {(f.name, n) for f in ui.iterdir() if f.suffix in (".js", ".html", ".css")
             for n in re.findall(r"""["'](?:\./|/)?([\w/-]+\.(?:js|css|html|png|svg|woff2))["']""", f.read_text())}
    return sorted(f"{by} asks for {n}" for by, n in names if not (ui / n).exists())


def twice(ui):
    """the functions two parts of kin's page both name: the page has one place for all of them, so the later one wins"""
    where = {}
    for part in re.findall(r'src="([\w./-]+\.js)"', (ui / "index.html").read_text()):
        for name in re.findall(r"^(?:async )?function\*? (\w+)", (ui / part).read_text(), re.M):
            where.setdefault(name, []).append(part)
    return sorted(f"{name} is named twice, in {' and '.join(parts)}" for name, parts in where.items() if len(parts) > 1)


env = {k: None for k in os.environ if k.endswith("_API_KEY") or k.startswith("VOW_")}
kin = Doors(env)
kin.call("gist", front=0)
page = Page(kin, [])
failed = missing(HERE / "ui") + twice(HERE / "ui")
print("\n".join(f"FAIL {m}" for m in failed) or "ok   every file the page asks for is there, and no function is named twice")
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
    # an app drawn on the ground it was given has that for its shade, whatever it shows; one with a sky of its own has the sky's
    for name, ground, mixed in (("a red photo on the ground it was given", "getComputedStyle(document.documentElement).getPropertyValue('--bg')", False), ("a red photo on a sky of its own", "'#2244cc'", True)):
        html = SCENE.format(body=CANVAS.format(draw=f"x.fillStyle = {ground}; x.fillRect(0, 0, c.width, c.height); x.fillStyle = '#e02020'; x.fillRect(c.width * .3, 0, c.width * .4, c.height * .7);"))
        got = json.loads(page.js(f"""const f = Blocks.app({{ title: "Try", html: {json.dumps(html)} }}, 1, "{{}}", {{}}, true);
            f.style.cssText = "position:fixed;inset:0;width:900px;height:700px"; document.body.append(f);
            await Promise.race([f.ready, new Promise((r) => setTimeout(r, 4000))]);
            const shade = await new Promise((r) => {{ addEventListener("message", (e) => {{ if (e.source === f.contentWindow && e.data && e.data.looked === 9) r(e.data.shade); }});
              f.contentWindow.postMessage({{ look: 9 }}, "*"); setTimeout(() => r("#no"), 8000); }});
            f.remove(); return JSON.stringify(shade);"""))
        r, _, b = (int(got[i:i + 2], 16) for i in (1, 3, 5)) if len(got) == 7 else (0, 0, 0)
        ok = len(got) == 7 and (b > 90 if mixed else abs(r - b) < 12)
        print(f"{'ok  ' if ok else 'FAIL'} the shade of {name}" + ("" if ok else f": {got}"))
        if not ok:
            failed.append(name)
finally:
    page.close()
    kin.close()
sys.exit(1 if failed else 0)
