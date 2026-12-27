"""A picture opened large (ADR 0095) on the real page with no model: it is what they are talking about while it is open,
answers are said under it, each place is gone to as it is found, and it is let go only when they want something else.

  python3 tests/look.py [pictures DIR]
"""
import json, os, sys, time
from pathlib import Path

HERE = Path(__file__).resolve().parent.parent
sys.path[:0] = [str(HERE / "bench"), str(HERE / "journeys")]
from doors import Doors  # noqa: E402
from journey import Page  # noqa: E402

pictures = Path(sys.argv[2]) if sys.argv[1:2] == ["pictures"] else None
kin = Doors({k: None for k in os.environ if k.endswith("_API_KEY") or k.startswith("VOW_")}, files=True)
kin.call("gist", front=0)
logs, asked, failed, turns = [], [], [], []
page = Page(kin, logs)
real, stands, looks = kin.call, {"came": "0"}, []
asks = []


def call(name, /, **given):
    if name == "image_ask": asks.append(7100 + len(asks)); kin.on_news(json.dumps({"job": asks[-1], "done": True, "ok": True})); return str(asks[-1])   # it comes at once
    if name == "picture_point": asked.append(given); return "7003"
    if name == "turn" and stands.get("turn"): turns.append(json.loads(given["input"])); return stands["turn"]
    if name == "space_drop": return "0"
    if name == "came": looks.append(given["seen"])
    return stands[name] if name in stands else real(name, **given)


kin.call = call


def check(what, ok, got=""):
    print(f"{'ok  ' if ok else 'FAIL'} {what}" + ("" if ok else f": {str(got)[:300]}"), flush=True)
    if not ok: failed.append(what)


def js(code): return json.loads(page.js(f"return JSON.stringify(await (async () => {{ {code} }})())"))


def shot(name):
    if pictures: pictures.mkdir(exist_ok=True); page.shot(pictures / f"{name}.png")


PAUSE = "const rest = (ms) => new Promise((r) => setTimeout(r, ms));"
SEEN = """return { on: Look.on(), says: document.querySelector('#look .says').textContent, lit: document.querySelector('#look .veil').classList.contains('on'),
    near: document.querySelector('#look .near').style.transform, app: document.body.classList.contains('app'), title: document.getElementById('gist').textContent.replace(/\u00a0/g, ' ') };"""


def found(line):
    """a line of where things are, as the model writes it, and the end of what it wrote"""
    kin.on_news(json.dumps({"job": 7003, "piece": json.dumps(line) + "\n"})); kin.on_news(json.dumps({"job": 7003, "done": True, "ok": True})); time.sleep(.7)


try:
    time.sleep(1)
    stands["image_came"] = page.js("""const k = document.createElement("canvas"); k.width = 900; k.height = 600; const x = k.getContext("2d");
        x.fillStyle = "#c9b8a0"; x.fillRect(0, 0, 900, 600); x.fillStyle = "#456"; x.fillRect(630, 60, 180, 120); return k.toDataURL("image/jpeg");""")
    page.js("""await present([{ type: "say", text: "Two of them.\\n\\n![A blue door](https://example.com/a.jpg)\\n\\n![A second door](https://example.com/b.jpg)" }]); await new Promise((r) => setTimeout(r, 4500)); return 1""")
    FIG = "[...document.querySelectorAll('figure.pic.in')]"
    got = js(f"{PAUSE} {FIG}[0].click(); await rest(900); {SEEN}")
    check("opened, it is what is in front, and its words are the title", got["on"] and got["app"] and got["title"] == "A blue door", got)
    check("the cross is there to put it away", js("return getComputedStyle(document.getElementById('shut')).visibility") == "visible")
    got = js(f"{PAUSE} dispatchEvent(new KeyboardEvent('keydown', {{ key: 'ArrowRight', bubbles: true }})); await rest(1500); {SEEN}")
    check("an arrow key goes to the one beside it", got["title"] == "A second door", got)
    js(f"{PAUSE} dispatchEvent(new KeyboardEvent('keydown', {{ key: 'ArrowLeft', bubbles: true }})); await rest(500); return 1")

    stands["turn"] = json.dumps([{"type": "say", "text": "It is at the top on the right, painted blue."}])
    got = js(f"{PAUSE} await go({{ text: 'where is the door?' }}); await rest(700); {SEEN}")
    sent = turns[-1]["looking"]
    check("what they ask goes with the picture", sent["name"] == "A blue door" and len(sent["picture"]) > 1000 and sent["photo"] == 0, {**sent, "picture": len(sent["picture"])})
    check("the answer is said under it, and it stays", got["on"] and got["says"].startswith("It is at the top"), got)
    check("kin is asked where that is", asked and asked[-1]["name"] == "A blue door" and asked[-1]["lines"].startswith("1. It is"), asked)
    found({"n": 1, "box": [700, 100, 900, 300]})
    got = js(SEEN); shot("lit")
    check("they are taken nearer to it, and the rest is dimmed", got["lit"] and "scale(2.4)" in got["near"], got)
    stands["turn"] = json.dumps([{"type": "say", "text": "", "move": "closer"}])
    got = js(f"{PAUSE} await go({{ text: 'go closer' }}); await rest(300); {SEEN}")
    check("closer is closer, with what was said still there", "scale(3.84)" in got["near"] and got["lit"] and got["says"], got)
    stands["turn"] = json.dumps([{"type": "say", "text": "", "move": "whole"}])
    got = js(f"{PAUSE} await go({{ text: 'show me all of it' }}); await rest(300); {SEEN}")
    check("all of it is all of it", "scale(1)" in got["near"] and not got["lit"], got)
    stands["turn"] = json.dumps([{"type": "say", "text": "It is about three feet wide."}])
    js("await go({ text: 'how wide is it?' }); return 1"); found({"n": 1, "none": True})
    check("a line about no place in it lights nothing", not js(SEEN)["lit"])

    check("what they have open goes with what they ask", turns[-1]["seen"].startswith("a picture") and "A blue door" in turns[-1]["seen"], turns[-1].get("seen"))

    # what came is held against what they asked for, and goes back in when it is not that (ADR 0097)
    def until(ready, most=12):
        for _ in range(most * 10):
            if ready(): return
            time.sleep(.1)
    def told(wrong):
        stands["came_said"] = wrong; kin.on_news(json.dumps({"job": 9001, "done": True, "ok": True})); time.sleep(1.5)
    def answer():
        looks.clear(); js(AGAIN); until(lambda: looks)
    AGAIN = """await present([{ type: "say", text: "Two doors.\\n\\n![A blue door](https://example.com/a.jpg)\\n\\n![A window](https://example.com/b.jpg)" }]); return 1"""
    page.js("Look.close(); return 1"); stands["came"] = "9001"; before = len(turns)
    answer(); told("")
    check("what is right is left alone", len(turns) == before, turns[before:])
    answer(); told("the second is a window")
    check("what is not what they asked for goes back in, with what is truly there", len(turns) == before + 1 and turns[-1]["missed"] == "the second is a window" and "2 pictures, called: 1. A blue door; 2. A window" in turns[-1]["seen"], turns[before:])
    before = len(turns)
    answer(); js("await go({ text: 'never mind' }); return 1"); told("the second is a window")
    check("they have asked for something else, so it is let go", not any("missed" in t for t in turns[before:]), turns[before:])
    stands["came"] = "0"; page.js("""stage.replaceChildren(); await present([{ type: "say", text: "Here.\\n\\n![A blue door](https://example.com/a.jpg)" }]); await new Promise((r) => setTimeout(r, 4500)); return 1""")
    js(f"{PAUSE} {FIG}[0].click(); await rest(600); return 1")
    got = js(f"{PAUSE} dispatchEvent(new KeyboardEvent('keydown', {{ key: 'Escape', bubbles: true }})); await rest(700); {SEEN}")
    check("Esc puts it away, and nothing is in front", not got["on"] and not got["app"], got)
    stands["turn"] = ""
    page.js("""await present([{ type: "say", text: "Here.\\n\\n![A blue door](https://example.com/a.jpg)" }]); await new Promise((r) => setTimeout(r, 4500)); return 1""")
    got = js(f"{PAUSE} {FIG}[0].click(); await rest(600); await present([{{ type: 'say', text: 'A key.', thing: 'key', formation: '🔑', held: true }}]); await rest(500); {SEEN}")
    check("the flock asked for as something else, it is let go", not got["on"], got)
    page.js("""await present([{ type: "say", text: "Here.\\n\\n![A blue door](https://example.com/a.jpg)" }]); await new Promise((r) => setTimeout(r, 4500)); return 1""")
    got = js(f"{PAUSE} {FIG}[0].click(); await rest(600); await present([{{ type: 'say', text: 'One:\\n\\n- a\\n- b' }}]); await rest(700); return [Look.on(), stage.textContent];")
    check("an answer to read is shown as one", not got[0] and "One" in got[1], got)
    wrong = [w for w in logs if "error" in w.lower()]
    check("nothing went wrong in the page", not wrong, wrong)
finally:
    page.close() if hasattr(page, "close") else page.proc.terminate()
    kin.close()
sys.exit(1 if failed else 0)
