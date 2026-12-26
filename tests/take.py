"""Taking a picture or a link out of kin (ADR 0085) on the real page, with real presses of the other button and no model:
its ways copy, save and open it, and the window's own menu opens only where they type and on words they chose. What is
copied goes to the window's own clipboard, never the person's.

  python3 tests/take.py [pictures DIR]
"""
import json, os, sys, time
from pathlib import Path

HERE = Path(__file__).resolve().parent.parent
sys.path[:0] = [str(HERE / "bench"), str(HERE / "journeys")]
from doors import Doors  # noqa: E402
from journey import Page  # noqa: E402

pictures = Path(sys.argv[2]) if sys.argv[1:2] == ["pictures"] else None
kin = Doors({k: None for k in os.environ if k.endswith("_API_KEY") or k.startswith("VOW_")}, files=True)
kin.call("gist")
(kin.dir / "Downloads").mkdir(exist_ok=True)
logs = []
page = Page(kin, logs)
stands = {}   # what a door answers in place of kin: the web's picture, and a save that cannot be
real = kin.call
kin.call = lambda name, /, **given: stands[name] if name in stands else real(name, **given)
failed = []
WAYS = "return JSON.stringify([...document.querySelectorAll('#take.on .way span')].map((e) => e.textContent))"
PICTURE, WEB = ["Copy picture", "Save", "Copy link", "Open"], ["Copy link", "Open"]


def check(what, ok, got=""):
    print(f"{'ok  ' if ok else 'FAIL'} {what}" + ("" if ok else f": {str(got)[:300]}"), flush=True)
    if not ok: failed.append(what)


def middle(of):
    return json.loads(page.js(f"const r = ({of}).getBoundingClientRect(); return JSON.stringify([r.left + r.width / 2, r.top + r.height / 2])"))


def press(of):
    """the other button on it: whether the window's own menu would open, and the ways that came"""
    menu = page.other(*middle(of))
    return menu, json.loads(page.js(WAYS))


def way(name):
    page.js(f"[...document.querySelectorAll('#take .way')].find((b) => b.textContent === {json.dumps(name)}).click()")
    time.sleep(.5)
    said = page.js("return document.querySelector('#take .note')?.textContent || ''")
    time.sleep(1.4)
    return said


def shot(name):
    if pictures: pictures.mkdir(exist_ok=True); time.sleep(.6); page.shot(pictures / f"{name}.png")


try:
    time.sleep(1)
    stands["image"] = page.js("""const k = document.createElement("canvas"); k.width = 900; k.height = 600; const x = k.getContext("2d");
        x.fillStyle = "#c9b8a0"; x.fillRect(0, 0, 900, 600); x.fillStyle = "#456"; x.fillRect(220, 90, 460, 420);
        window.went = []; window.open = (u) => went.push(u); return k.toDataURL("image/jpeg");""")
    page.js("""await present([{ type: "say", text: "Lisbon has some of the finest tiles anywhere, and [the tile museum](https://www.example.com/museu/tiles) is the place to start.\\n\\n![Tiles at the museum](https://example.com/tiles.jpg)" }]);
        await new Promise((r) => setTimeout(r, 2500));""")
    fig = "document.querySelector('figure.pic.in img, img.pic.in')"
    menu, ways = press(fig)
    check("a picture brings its ways, and not the window's menu", not menu and ways == PICTURE, (menu, ways))
    shot("picture")
    said = way("Copy picture")
    check("the picture is copied as a picture", said == "Copied" and "public.png" in page.copied(), (said, page.copied()))
    check("then it is put away", page.js("return String(!!document.querySelector('#take'))") == "false")
    press(fig)
    said, files = way("Save"), [f.name for f in (kin.dir / "Downloads").iterdir()]
    check("it is saved in their Downloads under its own name", said == "In your Downloads" and "tiles-at-the-museum.jpg" in files, (said, files))
    check("and is the picture itself", (kin.dir / "Downloads/tiles-at-the-museum.jpg").read_bytes()[:3] == b"\xff\xd8\xff")
    press(fig); way("Copy link")
    check("where it is from is copied", page.copied() == "https://example.com/tiles.jpg", page.copied())
    stands["save_picture"] = ""; press(fig)
    check("one that cannot be saved says so", way("Save") == "Couldn't save it")
    page.js("dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); await new Promise((r) => setTimeout(r, 500))")
    check("Escape puts only this away", page.js("return JSON.stringify([!!document.querySelector('#take'), !!document.querySelector('#stage .say')])") == "[false,true]")

    menu, ways = press("document.querySelector('.say a[href]')")
    check("a link brings its ways", not menu and ways == WEB, (menu, ways))
    shot("link")
    way("Open")
    check("it opens in their browser", page.js("return went.join()") == "https://www.example.com/museu/tiles", page.js("return went.join()"))
    press("document.querySelector('.say a[href]')"); way("Copy link")
    check("its address is copied", page.copied() == "https://www.example.com/museu/tiles", page.copied())

    page.js(f"{fig}.click(); await new Promise((r) => setTimeout(r, 1200))")
    menu, ways = press("document.querySelector('#look img')")
    check("looked at closer, the same ways", not menu and ways == PICTURE, (menu, ways))
    shot("closer")
    page.js("Take.close(); Blocks.unlook(); await new Promise((r) => setTimeout(r, 800))")

    check("on nothing, no menu", page.other(1000, 60) == "" and page.js(WAYS) == "[]")
    line = "document.querySelector('#line textarea, #line [contenteditable], textarea, [contenteditable]')"
    at = middle(line)
    for _ in range(40):     # what was looked at closer may still be fading over it, on a busy Mac
        if page.js(f"return String({line}.contains(document.elementFromPoint({at[0]}, {at[1]})))") == "true": break
        time.sleep(.25)
    check("where they type, the window's menu", page.other(*at) == "menu", page.js(f"const e = document.elementFromPoint({at[0]}, {at[1]}); return e ? e.tagName + '#' + e.id + '.' + e.className : 'nothing'"))
    page.js("const p = document.querySelector('.say p'); getSelection().selectAllChildren(p)")
    spot = json.loads(page.js("const r = getSelection().getRangeAt(0).getClientRects()[0]; return JSON.stringify([r.left + 30, r.top + r.height / 2])"))
    check("on words they chose, the window's menu", page.other(*spot) == "menu")
    page.js("getSelection().removeAllRanges()")

    page.js("""const html = `<!doctype html><title>Tiles</title><body style="margin:0"><img alt="A tile" width="300" height="200" src="${document.querySelector('.say img, #strip img').src}"><p>Words</p>`;
        const f = Blocks.app({ title: "Tiles", html }, 1, "{}", ""); f.id = "tried"; f.style.cssText = "position:fixed;left:200px;top:80px;width:600px;height:400px;z-index:30"; document.body.append(f);
        await new Promise((r) => setTimeout(r, 1500));""")
    menu = page.other(300, 150); time.sleep(.3)
    ways = json.loads(page.js(WAYS))
    check("a picture in an app kin made has its ways too", not menu and ways == PICTURE[:2], (menu, ways))
    shot("app")
    page.js("Take.close()")
    check("and nothing else in it opens the window's menu", page.other(600, 400) == "")
    wrong = [w for w in logs if "error" in w.lower()]
    check("nothing went wrong in the page", not wrong, wrong)
finally:
    page.close() if hasattr(page, "close") else page.proc.terminate()
    kin.close()
sys.exit(1 if failed else 0)
