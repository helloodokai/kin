"""the easel (ADR 0082) on the real page, with no model: a photo and a text file go up, take new versions, go back to one,
stand aside for an app and are put away; and a Word file is offered to its own app.

  python3 tests/easel.py [pictures DIR [PHOTO PHOTO]]
"""
import base64, json, os, sqlite3, sys, threading, time
from pathlib import Path

HERE = Path(__file__).resolve().parent.parent
sys.path[:0] = [str(HERE / "bench"), str(HERE / "journeys")]
from doors import Doors  # noqa: E402
from journey import Page  # noqa: E402

pictures = Path(sys.argv[2]) if sys.argv[1:2] == ["pictures"] else None
given = [Path(p) for p in sys.argv[3:5]]
env = {k: None for k in os.environ if k.endswith("_API_KEY") or k.startswith("VOW_")}
kin = Doors(env, files=True)
kin.call("gist", front=0)
page = Page(kin, [])
failed = []
LETTER = ["# Letter to Ruth", "Dear Ruth,", "I am writing to say that, after a great deal of thought, I would very much like to take the workshop.", "With thanks, Sam"]
SHORT = [*LETTER[:2], "I'd love to take the workshop.", LETTER[3]]


def keep(kind, body, doc=0):
    db = sqlite3.connect(kin.dir / "kin.db")
    if doc:
        db.execute("UPDATE docs SET body = ? WHERE id = ?", (json.dumps(body), doc))
    else:
        doc = db.execute("INSERT INTO docs(kind, body) VALUES (?, ?)", (kind, body if isinstance(body, str) else json.dumps(body))).lastrowid
    db.commit()
    db.close()
    return doc


def at_of(doc):
    db = sqlite3.connect(kin.dir / "kin.db")
    out = json.loads(db.execute("SELECT body FROM docs WHERE id = ?", (doc,)).fetchone()[0])["at"]
    db.close()
    return out


def check(name, js, want, shot=True):
    got = json.loads(page.js("const after = (ms) => new Promise((r) => setTimeout(r, ms)), up = () => document.body.classList.contains('easel'), row = () => [...document.querySelectorAll('#easel .versions button')], line = () => document.querySelector('#easel .says').textContent; " + js))
    print(f"{'ok  ' if got == want else 'FAIL'} {name}" + ("" if got == want else f": {got}, not {want}"))
    if got != want:
        failed.append(name)
    if pictures and shot:
        page.shot(pictures / f"{name.replace(' ', '-')}.png")


def block(doc, body, text):
    return json.dumps({"type": "easel", "doc": doc, "easel": body, "text": text})


try:
    time.sleep(2)
    if given:
        shots = [base64.b64encode(p.read_bytes()).decode() for p in given]
    else:
        shots = json.loads(page.js("""return JSON.stringify(["#456", "#b83"].map((c) => { const k = document.createElement("canvas"); k.width = 600; k.height = 400;
            const x = k.getContext("2d"); x.fillStyle = c; x.fillRect(0, 0, 600, 400); return k.toDataURL("image/jpeg").split(",")[1]; }));"""))
    a, b = [keep("photo", s) for s in shots]
    street = {"of": "photo", "name": "The square", "at": 0, "versions": [{"photo": a, "ask": "", "says": ""}]}
    doc = keep("easel", street)
    check("a photo goes up", f"await present([{block(doc, street, 'Here it is. What shall we change?')}]); await after(1600); return JSON.stringify([up(), Easel.on(), document.querySelectorAll('#easel .sheet img').length, row().length, line()]);",
          [True, doc, 1, 0, "Here it is. What shall we change?"])
    check("kin at work on it", "Easel.working(); await after(1500); const [x, y] = kin.at(), r = document.querySelector('#easel .sheet').getBoundingClientRect(); return JSON.stringify([getComputedStyle(document.querySelector('#easel img')).opacity, x > r.left && x < r.right && y > r.top && y < r.bottom]);", ["0.62", True])
    street["versions"].append({"photo": b, "ask": "put a chair in the square", "says": "One chair."})
    street["at"] = 1
    keep("easel", street, doc)
    check("its new version", f"await present([{block(doc, street, 'One chair, as if it had always been there.')}], 'put a chair in', ['data:,']); await after(1500); return JSON.stringify([document.querySelectorAll('#easel .sheet img').length, row().map((b) => b.getAttribute('aria-current')), line(), document.body.classList.contains('busy'), document.getElementById('stage').childElementCount]);",
          [1, ["false", "true"], "One chair, as if it had always been there.", False, 0])
    check("a line said about it", "await present([{ type: 'say', text: 'About noon, by the shadows.' }]); await after(1200); return JSON.stringify([up(), line(), document.getElementById('stage').childElementCount]);", [True, "About noon, by the shadows.", 0], False)
    check("held, the one before", "const s = document.querySelector('#easel .sheet'); s.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); await after(500); const on = document.querySelectorAll('#easel img.before.on').length, said = line(); dispatchEvent(new Event('pointerup')); await after(500); return JSON.stringify([on, said, document.querySelectorAll('#easel .sheet img').length]);", [1, "The one before", 1], False)
    check("a click or the other button is not holding", "const s = document.querySelector('#easel .sheet'), n = []; for (const button of [0, 2]) { s.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, button })); if (!button) dispatchEvent(new PointerEvent('pointerup')); await after(500); n.push(document.querySelectorAll('#easel .sheet img').length); } const menu = s.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true })); return JSON.stringify([n, menu, document.activeElement.className]);", [[1, 1], False, "save"], False)
    downloads = kin.dir / "Downloads"
    downloads.mkdir(exist_ok=True)
    before = set(downloads.iterdir())
    check("the version in view is saved", "document.querySelector('#easel .save').click(); const now = document.querySelector('#easel .save').textContent; await after(900); return JSON.stringify([now, document.querySelector('#easel .save').textContent, line()]);", ["Saving", "Saved", "In your Downloads as The square.jpg."])
    check("the first one is saved with Cmd S", "row()[0].click(); await after(900); const fresh = document.querySelector('#easel .save').textContent; composing.dispatchEvent(new KeyboardEvent('keydown', { key: 's', metaKey: true, bubbles: true, cancelable: true })); await after(900); const said = line(); row()[1].click(); await after(900); return JSON.stringify([fresh, said, document.querySelector('#easel .save').textContent]);", ["Save", "In your Downloads as The square 2.jpg.", "Save"], False)
    saved = {p.name: base64.b64encode(p.read_bytes()).decode() for p in set(downloads.iterdir()) - before}
    if saved != {"The square.jpg": shots[1], "The square 2.jpg": shots[0]}:
        failed.append(f"each version is saved as itself, not {sorted(saved)}")
    check("back to the first", "row()[0].click(); await after(900); return JSON.stringify([row().map((b) => b.getAttribute('aria-current')), line()]);", [["true", "false"], "The one you gave me."], False)
    if at_of(doc) != 0:
        failed.append("the version in view is kept")
    check("put away and brought back", f"dispatchEvent(new Event('x')); document.getElementById('shut').click(); await after(1000); const gone = [up(), Easel.on(), document.body.classList.contains('app')]; await present([{block(doc, street, 'Here it is again.')}]); await after(2600); return JSON.stringify([gone, up(), row().length]);", [[False, 0, False], True, 2], False)
    letter = {"of": "text", "name": "letter.md", "at": 0, "versions": [{"text": "\n\n".join(LETTER), "ask": "", "says": ""}]}
    page_doc = keep("easel", letter)
    check("a letter goes up", f"await present([{block(page_doc, letter, 'Here it is.')}]); await after(1500); return JSON.stringify([[...document.querySelectorAll('#easel .sheet p')].map((p) => p.textContent), document.querySelectorAll('#easel .new').length]);",
          [["Letter to Ruth", *LETTER[1:]], 0])
    letter["versions"].append({"text": "\n\n".join(SHORT), "ask": "make it shorter", "says": "Down to a line."})
    letter["at"] = 1
    keep("easel", letter, page_doc)
    check("a paragraph changed", f"Easel.working(); await after(500); await present([{block(page_doc, letter, 'Down to a line.')}]); await after(2600); return JSON.stringify([[...document.querySelectorAll('#easel .new')].map((p) => p.textContent), document.querySelectorAll('#easel .sheet p').length, row().length]);",
          [[SHORT[2]], 4, 2])
    check("a letter is saved as changed", "document.querySelector('#easel .save').click(); await after(900); return JSON.stringify(line());", "In your Downloads as letter.md.")
    if not (downloads / "letter.md").exists() or (downloads / "letter.md").read_text() != "\n\n".join(LETTER if at_of(page_doc) == 0 else SHORT) or at_of(page_doc) != 1:
        failed.append("the changed letter is what is saved")
    page.js("Made.open({ html: '<p>An app</p>' }, 99999); return ''")
    check("an app takes its place", "await after(1200); return JSON.stringify([up(), document.body.classList.contains('app')]);", [False, True], False)
    page.js("Made.close(); return ''")
    # the helper that knows their files (kin-read) is stood in for: it finds the file, and opens nothing
    wishes = []

    def helper():
        while kin.dir.exists():
            if (kin.dir / "folders/want").exists():
                (kin.dir / "folders/want").unlink()
                wish = json.loads((kin.dir / "folders/wish").read_text())
                wishes.append(wish)
                came = {"app": "Microsoft Word", "folder": "Documents", "name": wish["whose"]} if "whose" in wish else {"problem": "not here"}
                (kin.dir / "folders/came").write_text(json.dumps(came))
            time.sleep(0.03)
    threading.Thread(target=helper, daemon=True).start()
    check("a Word file is offered to Word", """await take(new File(["x"], "letter.pages")); await after(600); const held = document.getElementById("held"), said = held.textContent; return JSON.stringify([said, holding.length]);""",
          ["letter.pagesWant to edit this together in Word?Yes", 1])
    check("yes opens it there", """document.querySelector("#held .offer button").click(); await after(2600); return JSON.stringify([holding.length, document.getElementById("stage").textContent]);""", [0, "I couldn't open letter.pages in Microsoft Word."], False)
    if not any(w.get("open") and w["folder"] == "Documents" and w["app"] == "Microsoft Word" for w in wishes):
        failed.append("the file is opened in that app")
finally:
    page.close()
    kin.close()
print(f"{len(failed)} failed" if failed else "the easel holds")
sys.exit(1 if failed else 0)
