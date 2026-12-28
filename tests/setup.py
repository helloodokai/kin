"""What kin says when something it needs isn't set up (ADR 0080), and the settings that put it right, through its real
page: no model, no image model, no classification model, no key for the voice, then each with one. No network and no
real key: the model is a stand-in, and a HOME of its own with a keychain of its own stands in for this Mac's.

  python3 tests/setup.py [pictures DIR | 2/3]     # the scenarios run side by side, each with a kin and a stand-in of its own; 2/3: the second third
"""
import hashlib, json, os, shutil, sqlite3, subprocess, sys, tempfile, threading, time
from concurrent.futures import ThreadPoolExecutor
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

HERE = Path(__file__).resolve().parent.parent
sys.path[:0] = [str(HERE / "bench"), str(HERE / "journeys")]
from doors import Doors, built  # noqa: E402
from journey import Page  # noqa: E402

failed = []
pictures = Path(sys.argv[2]) if sys.argv[1:2] == ["pictures"] else None


class StandIn:
    """Ollama on this Mac, and any OpenAI-shaped service, whichever is asked: says holds what it answers to each step of
    kin's next, the last of them for as long as it is asked; every small question gets "Hello." pages holds what the maker is given to answer, when a test has any """
    def __init__(self, models=()):
        self.says = says = []
        self.pages = pages = []
        self.heard = heard = []   # what kin's steps asked it
        self.busy = busy = []     # one taken for each of kin's steps that finds the model too busy
        self.dead = dead = []     # one taken for each that is let in and never told anything
        self.asked = asked = []   # everything a model was asked, small questions too: how each begins
        class Asked(BaseHTTPRequestHandler):
            def send(self, o):
                self.send_response(200); self.end_headers(); self.wfile.write(json.dumps(o).encode())

            def do_GET(self):
                time.sleep(it.lists_after)
                self.send({"models": list(models)} if self.path == "/api/tags" else {"data": [{"id": "gpt-6.2-sol"}]})

            def do_POST(self):
                q = json.loads(self.rfile.read(int(self.headers["Content-Length"])))
                if self.path == "/api/show": return self.send(next((m for m in models if m["name"] == q["model"]), {}))
                asked.append(str(q.get("messages", [q])[0])[:200])
                if busy: busy.pop(); self.send_response(503); self.end_headers(); return
                if it.spent: self.send_response(429); self.end_headers(); self.wfile.write(json.dumps({"error": {"message": it.spent}}).encode()); return
                if self.path.endswith("/systemone"):
                    time.sleep(it.decides_after)
                    if it.decides is None: self.send_response(503); self.end_headers(); return
                    return self.send({"answers": {"q": it.decides({**q["questions"]["q"], "state": q["state"]})}})
                # a step asked for again whole, in the shape of an action
                if it.whole and "'action'" in str(q.get("response_format")):
                    it.whole_at = time.time(); time.sleep(it.whole_after)
                    return self.send({"choices": [{"message": {"role": "assistant", "content": it.whole}, "finish_reason": "stop"}]})
                if not q.get("stream"): return self.send({"choices": [{"message": {"role": "assistant", "content": "Hello."}, "finish_reason": "stop"}]})
                heard.append(json.dumps(q)); time.sleep(it.slow)      # how long it thinks
                said = pages if pages and "You make one page" in str(q["messages"][0]) else says
                # what kin asks for itself, beside its answer, may come before the answer does: it takes none of what is to be said
                passing = str(q["messages"][0]["content"]).startswith(("You keep true what kin", "You guess what a person will say next"))
                self.send_response(200); self.send_header("Content-Type", "text/event-stream"); self.end_headers()
                if dead and not passing: dead.pop(); return time.sleep(90)
                for _ in range(0 if passing else it.thinks):     # its thoughts, a second at a time
                    self.wfile.write(b'data: {"choices": [{"delta": {"reasoning": "Hm. "}}]}\n\n'); self.wfile.flush(); time.sleep(1)
                for o in ({"choices": [{"delta": {"content": (said.pop(0) if len(said) > 1 and not passing else said[0]) if said else "Hello."}}]}, {"choices": [{"delta": {}, "finish_reason": "stop"}]}):
                    self.wfile.write(f"data: {json.dumps(o)}\n\n".encode())
                self.wfile.write(b"data: [DONE]\n\n")

            def log_message(self, *a): pass
        it, self.slow, self.thinks, self.lists_after = self, 0, 0, 0       # lists_after: how long it takes to say what it has
        self.spent = ""                                          # what it says to everything, when the plan has run out
        self.decides_after = 0                                   # how long its decision model says nothing, before it answers
        self.decides = None                                      # what it decides of a question; None when it fails
        self.whole, self.whole_after, self.whole_at = "", 0, 0   # what a step asked again whole is answered, after how long, and when it was asked
        server = ThreadingHTTPServer(("127.0.0.1", 0), Asked)
        threading.Thread(target=server.serve_forever, daemon=True).start()
        self.url = f"http://127.0.0.1:{server.server_port}"


def check(what, ok, got=""):
    print(f"{'ok  ' if ok else 'FAIL'} {what}" + ("" if ok else f": {str(got)[:600]}"), flush=True)
    if not ok: failed.append(what)


def home(**keys):
    """a HOME with a keychain of its own, and these keys in it as kin keeps them"""
    h = Path(tempfile.mkdtemp(prefix="kin-home-"))
    chain = h / "Library/Keychains/login.keychain-db"
    chain.parent.mkdir(parents=True); (h / "Library/Preferences").mkdir()
    run = lambda *a, **k: subprocess.run(["/usr/bin/security", *a], env={**os.environ, "HOME": str(h)}, capture_output=True, text=True, **k)
    run("create-keychain", "-p", "x", str(chain)); run("list-keychains", "-d", "user", "-s", str(chain)); run("default-keychain", "-d", "user", "-s", str(chain))
    assert str(h) in run("default-keychain").stdout, "the keychain is not the test's own"
    for name, value in keys.items(): run("-i", input=f"add-generic-password -U -s vow -a {name} -w {value}\n")
    return str(h)


class Kin:
    all = []

    def __init__(self, models=(), store=None, **keys):
        self.model = StandIn(models)
        self.says, self.url = self.model.says, self.model.url
        env = {k: None for k in [*os.environ, "OPENAI_API_KEY", "GEMINI_API_KEY"] if k.endswith("_API_KEY") or k.startswith("VOW_")}
        self.home = home(**keys)
        self.doors = Doors({**env, "HOME": self.home, "OLLAMA_HOST": self.url}, store=store)
        self.instead = {}         # doors that answer as told here, asked is what they were asked
        self.asked, real = [], self.doors.call
        def call(door, **a):
            if door not in self.instead: return real(door, **a)
            self.asked.append(a)
            got = self.instead[door]
            return got if isinstance(got, str) else json.dumps(got)
        self.doors.call = call
        self.logs = []
        self.by = threading.get_ident()
        Kin.all.append(self)
        self.page = None

    def open(self):
        self.page = Page(self.doors, self.logs)
        self.wait("return typeof Voice + typeof Settings", "objectobject")
        self.js("window.dials = 0; Voice.dial = () => { dials++; throw new Error('dialled'); }; return ''")
        self.wait("return String(!!document.querySelector('#cog'))", "true")
        time.sleep(1.5)
        return self

    def js(self, code): return self.page.js(code)

    def wait(self, code, want, limit=20):
        for _ in range(limit * 4):
            got = self.js(code)
            if want(got) if callable(want) else got == want: return got
            time.sleep(0.25)
        return got

    def door(self, door, **a):
        got = self.doors.call(door, **a)
        return got if isinstance(got, bool) else {"true": True, "false": False}.get(got, got)

    def ask(self, text):
        """said in the composer, as they would; what is on the stage when the answer is there"""
        self.js(f"await go({{ text: {json.dumps(text)} }}); await new Promise((r) => setTimeout(r, 900)); return ''")
        return self.stage()

    def said(self):
        """what it says of itself as it opens, once it is there"""
        self.wait("return String(!!document.getElementById('stage').textContent)", "true")
        return self.stage()

    def stage(self):
        return json.loads(self.js("""const s = document.getElementById("stage"); return JSON.stringify({ text: s.textContent,
            setup: [...s.querySelectorAll("[data-need]")].map((e) => ({ need: e.dataset.need, text: (e.querySelector("p") || e).textContent, under: e.classList.contains("also") && e.getBoundingClientRect().height > 10, press: (e.querySelector("button") || {}).textContent })) });"""))

    def press_setup(self):
        return self.js("""document.querySelector("#stage .setup button").click(); await new Promise((r) => setTimeout(r, 900));
            return document.getElementById("settings").classList.contains("on") ? document.querySelector("#settings [aria-selected=true]").textContent : "closed";""")

    def options(self, id):
        return json.loads(self.js(f"const e = document.getElementById('{id}'); if (e.options) return JSON.stringify([...e.options].map((o) => o.value)); e.click(); const all = [...document.querySelectorAll('#{id}-list [role=option]')].map((o) => o.dataset.v); e.dispatchEvent(new Event('blur')); return JSON.stringify(all)"))

    def shot(self, name):
        if pictures: self.page.shot(pictures / f"{name}.png")

    def close(self):
        if self.page: self.page.close()
        self.doors.close()


def no_model():
    # ---- 1. no model at all ----
    kin = Kin().open()
    got = kin.said()
    check("opened with no model, kin says what it needs", [s["need"] for s in got["setup"]] == ["assistant"] and "I'm kin" in got["text"] and "OpenAI" in got["text"] and "Get a key" in got["text"], got)
    kin.shot("1-no-model")
    for said in ("What's the weather tomorrow?", "and in Lisbon?", "ok"):
        got = kin.ask(said)
        check(f"asked “{said}”, it says so again", len(got["setup"]) == 1 and got["setup"][0]["need"] == "assistant" and not got["setup"][0]["under"], got)
    kin.js("Settings.open('providers'); await new Promise((r) => setTimeout(r, 900)); return ''")
    check("the models page has none to offer", kin.options("s-main") == [] and kin.js("return String(document.querySelector('#r-main .pick').hidden)") == "true", kin.options("s-main"))
    check("nor a voice, or an image model", kin.js("return String(document.getElementById('s-voice').hidden && document.getElementById('s-paint').hidden)") == "true")
    check("and the tabs that need something are marked", kin.js("return [...document.querySelectorAll('#settings .lacks')].map((t) => t.textContent).join()") == "Models")
    kin.js("Settings.open('models'); return ''"); time.sleep(0.6); kin.shot("2-models-with-none")
    # ---- 4. the mic with no key ----
    kin.js("document.getElementById('cog').click(); await new Promise((r) => setTimeout(r, 600)); document.getElementById('voice').click(); await new Promise((r) => setTimeout(r, 900)); return ''")
    got = kin.said()
    check("the mic with no OpenAI key says what it needs", [s["need"] for s in got["setup"]] == ["live"] and "OpenAI key" in got["text"], got)
    check("and no call was begun, so the microphone is never asked for", kin.js("return String(dials) + Voice.live") == "0false")
    check("its button opens the providers too", kin.press_setup() == "Providers")


def on_this_mac():
    # ---- a model on this Mac: no key, and nothing asked for ----
    kin = Kin([{"name": "gemma4:12b", "size": 8_100_000_000}, {"name": "clef-flash", "size": 12_300_000_000, "capabilities": ["decision"]}]).open()
    got = kin.said(); check("a model in Ollama here is found and used", "gemma4:12b" in got["text"], got)
    kin.says[:] = [json.dumps({"action": "say", "text": "Hello from here."})]
    got = kin.ask("hello there")
    check("and it makes its own quick choices, with nothing to set up", "Hello from here." in got["text"] and not got["setup"], got)
    kin.js("Settings.open('models'); return ''")
    kin.wait("return document.getElementById('s-main').value + document.querySelectorAll('#s-decide option').length", "gemma4:12b2")
    check("the menus hold only what is on this Mac", kin.options("s-main") == ["ollama:gemma4:12b"] and kin.options("s-decide") == ["ollama:clef-flash", "main"], [kin.options("s-main"), kin.options("s-decide")])


def with_a_key():
    # ---- 3. a model with a key, and no classification model ----
    kin = Kin(OPENAI_API_KEY="sk-not-a-real-key")
    kin.door("set_address", provider="openai", url=f"{kin.url}/v1")
    kin.door("set_model", name="openai:gpt-6.2-sol", thinking="low")
    kin.open()
    for said in ("hello there", "and hello again"):
        kin.says[:] = [json.dumps({"action": "say", "text": "Hello to you."})]
        got = kin.ask(said)
        check(f"“{said}” is answered, and the missing classification model said under it", "Hello to you." in got["text"] and [(s["need"], s["under"]) for s in got["setup"]] == [("quick", True)], got)
    kin.shot("3-no-classification")
    check("its button opens the models", kin.press_setup() == "Models")
    kin.js("""const s = document.getElementById("s-decide"); s.value = "main"; s.dispatchEvent(new Event("change"));
        document.getElementById("cog").click(); return ''""")   # closed before the choice has landed
    left = kin.wait("return String(document.querySelectorAll('#stage .setup').length)", "0"); check("choosing the main model for it settles that", left == "0", left)
    kin.says[:] = [json.dumps({"action": "say", "text": "Still here."})]
    got = kin.ask("are you there")
    check("and it is not said again", "Still here." in got["text"] and not got["setup"], got)
    kin.door("set_decide", decide="subq-snap-1.3")
    kin.says[:] = [json.dumps({"action": "say", "text": "Here."})]
    got = kin.ask("once more")
    check("one chosen without its key says which key", got["setup"] and "SubQ key" in got["setup"][0]["text"], got)
    kin.door("set_decide", decide="main")
    # ---- 4 again: OpenAI's address is another service's, so its key is no use for a call ----
    kin.js("await Settings.load(); document.getElementById('voice').click(); await new Promise((r) => setTimeout(r, 900)); return ''")
    got = kin.said()
    check("the mic says when OpenAI's address is another service's", got["setup"] and "another service" in got["setup"][0]["text"] and kin.js("return String(dials)") == "0", got)

    # ---- 2. no image model, then one turned off ----
    paint = lambda: [json.dumps({"action": "paint", "picture": "a heron at dawn, in watercolour"}), json.dumps({"action": "say", "text": "I can't paint that yet."})]
    kin.says[:] = paint()
    got = kin.ask("paint me a heron at dawn")
    check("asked for a picture with no image model, it says how to have one", [s["need"] for s in got["setup"]] == ["pictures"] and "Google or OpenAI key" in got["setup"][0]["text"], got)
    kin.shot("4-no-image-model")
    kin.door("set_paint", choice="off")
    kin.says[:] = paint()
    got = kin.ask("paint me an owl")
    check("turned off, it says that instead, and where", [s["need"] for s in got["setup"]] == ["pictures"] and "turned off" in got["setup"][0]["text"] and got["setup"][0]["press"] == "Choose a model", got)


def levels():
    # ---- how much a model can think is the provider's to say (ADR 0084): only its own levels, and a kept one it lacks put right ----
    can = ["completion", "thinking"]
    kin = Kin([{"name": "three", "capabilities": can, "thinking": {"values": ["low", "high", "max"]}}, {"name": "either", "capabilities": can, "thinking": {"values": [False, True]}},
               {"name": "five", "capabilities": can, "thinking": {"values": ["low", "medium", "high", "xhigh", "max"]}}, {"name": "never", "capabilities": ["completion"]}, {"name": "silent", "capabilities": can}])
    kin.door("set_model", name="ollama:three", thinking="low")
    # as an older kin left it: a level this model has not got, and nothing known of the ones it has
    with sqlite3.connect(kin.doors.dir / "kin.db") as db:
        db.execute("DELETE FROM docs WHERE kind = 'levels'"); db.execute("""UPDATE docs SET body = '{"reasoning_effort": "medium"}' WHERE kind = 'extra'""")
    kin.open()
    for _ in range(60):   # it asks once the page is up: soon, or a while on a busy Mac
        now = json.loads(kin.door("settings"))
        if now["thinks_known"]: break
        time.sleep(.25)
    check("kin learns by itself what its model can be asked for, and a level it lacks becomes the nearest it has", (now["thinks"], now["thinking"]) == (["low", "high", "max"], "high"), now)
    # what they ask is thought about as chosen; kin's own work around it only a little
    kin.model.heard.clear(); kin.ask("What is the capital of Peru?"); time.sleep(2)
    sent = {("answer" if "You have no tools to call" in q["messages"][0]["content"] else "own"): q["reasoning_effort"] for q in map(json.loads, kin.model.heard)}
    check("an answer is thought about as much as was chosen, and kin's own work only a little", sent == {"answer": "high", "own": "low"}, sent)
    # a place they name comes with its own time, by the clock: a model is an hour or more out one time in ten
    at = kin.js("return timesIn('what about New York, or TOKYO?', new Date('2026-12-26T09:10:00Z'))")
    check("a place they name comes with the time there", at == "; it is 04:10 on Saturday in New York; it is 18:10 on Saturday in Tokyo", at)
    check("and words that name none come with nothing", kin.js("return timesIn('what time is it?', new Date())") == "", "")
    kin.js("Settings.open('models'); await new Promise((r) => setTimeout(r, 1500)); return ''")
    shown = lambda: kin.js("await Settings.load(); await new Promise((r) => setTimeout(r, 300)); return document.getElementById('r-thinking').hidden ? 'none' : [...document.querySelectorAll('#s-thinking button')].filter((b) => !b.hidden).map((b) => b.textContent + (b.ariaPressed === 'true' ? '*' : '')).join()")
    for name, ask, want in [("three", "high", "Low,High*,Max"), ("three", "", "Low*,High,Max"), ("either", "", "Off*,On"), ("either", "low", "Off,On*"), ("five", "xhigh", "Low,Medium,High,Extra high*,Max"), ("never", "low", "none"), ("silent", "low", "none")]:
        kin.door("set_model", name=f"ollama:{name}", thinking=ask); got = shown()
        check(f"the settings offer {name} its own levels", got == want, got)
        if name == "five":
            rows = kin.js("return String(new Set([...document.querySelectorAll('#s-thinking button')].filter((b) => !b.hidden).map((b) => b.offsetTop)).size)")
            check("on one line, however many", rows == "1", rows); kin.shot("levels")


def all_there():
    # ---- everything there: the menus hold those providers and no others ----
    kin = Kin(OPENAI_API_KEY="sk-not-a-real-key", ANTHROPIC_API_KEY="not-a-real-key", SUBQ_API_KEY="not-a-real-key", GEMINI_API_KEY="not-a-real-key")
    kin.door("set_model", name="openai:gpt-6.2-sol", thinking="low")
    kin.open()
    needs = json.loads(kin.door("settings"))["needs"]
    check("with a key for each, nothing is missing", not any(n["text"] for n in needs.values()), needs)
    kin.js("Settings.open('models'); await new Promise((r) => setTimeout(r, 2500)); return ''")
    check("the classification menu holds the ones there is a key for", kin.options("s-decide") == ["subq-snap-1.3", "main"], kin.options("s-decide"))
    check("and the image menu", kin.options("s-paint") == ["auto", "google", "openai", "off"], kin.options("s-paint"))
    check("and matching by meaning", kin.options("s-embed") == ["auto", "openai", "google", "mac", "off"], kin.options("s-embed"))
    check("what matches by meaning is kept", kin.door("set_embed", choice="google") in (True, "true") and json.loads(kin.door("settings"))["embed"] == "google", json.loads(kin.door("settings"))["embed"])
    kin.door("set_embed", choice="auto")
    levels = lambda: kin.js("return [...document.querySelectorAll('#s-thinking button')].filter((b) => !b.hidden).map((b) => b.dataset.v).join()")
    check("an OpenAI model thinks low, medium or high", levels() == "low,medium,high", levels())
    kin.door("set_model", name="anthropic:claude-opus-5-6", thinking="high"); kin.js("await Settings.load(); return ''")
    check("so does one of Anthropic's, and it keeps what was chosen", levels() == "low,medium,high" and kin.js("return document.querySelector('#s-thinking [aria-pressed=true]').dataset.v") == "high" and kin.js("return String(document.getElementById('r-thinking').hidden)") == "false", levels())
    # what is chosen shows on any colour kin is given, as much as on its own
    seen = json.loads(kin.js("""const root = document.documentElement, glide = root.style.transition; root.style.transition = "none";
        const lum = (c) => { const l = c.match(/[\\d.]+/g).slice(0, 3).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * l[0] + 0.7152 * l[1] + 0.0722 * l[2]; };
        const apart = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return Math.round((x + 0.05) / (y + 0.05) * 10) / 10; };
        const all = [...document.querySelectorAll("#s-thinking button")].filter((b) => !b.hidden); for (const b of all) b.style.transition = "none";
        const link = document.createElement("a"); document.body.append(link);
        const out = {}; for (const c of ["default", "#c84b43", "#2f5d8a", "#7a8b3c", "#e8c547", "#808080"]) { Paint.to(c, "", "default"); const of = (e) => getComputedStyle(e).color, bg = getComputedStyle(root).getPropertyValue("--bg");
            out[c] = [apart(of(all.find((b) => b.ariaPressed === "true")), of(all.find((b) => b.ariaPressed !== "true"))), apart(of(link), bg)]; }
        Paint.to("default", "", "default"); link.remove(); root.style.transition = glide; return JSON.stringify(out);"""))
    check("the level chosen stands out from the others on any colour", all(chosen >= 1.6 for chosen, _ in seen.values()), seen)
    # white, the lightest there is, is 3.9 to 1 on a middle grey
    check("and a link reads on any of them", all(link >= 3.9 for _, link in seen.values()), seen)
    kin.door("set_model", name="openai:gpt-6.2-sol", thinking="low"); kin.js("await Settings.load(); return ''")
    kin.js("document.querySelector('[data-p=firecrawl]').closest('.provider').querySelector('button').click(); return ''")
    check("Firecrawl takes a key too", kin.js("return document.querySelector('.inside input').placeholder") == "Paste your Firecrawl key")
    kin.wait("return String([...document.querySelectorAll('.stands')].some((e) => e.textContent === 'Checking'))", "false", 30)
    stands = json.loads(kin.js("return JSON.stringify(Object.fromEntries([...document.querySelectorAll('.provider > button')].map((b) => [b.dataset.p, b.querySelector('.stands').textContent])))"))
    check("a key a provider won't take never says Connected", all(stands[p] in ("Key refused", "Not answering") for p in ("openai", "anthropic", "google", "subq")) and stands["typesafe"] == "Add a key", stands)
    kin.shot("7-refused")
    check("which kin this is stands above every tab, and who built it at the foot", kin.js("return document.getElementById('s-version').textContent.startsWith('kin ') + document.querySelector('#settings > .made').textContent") == "trueBuilt by Odokai")
    kin.js("document.getElementById('cog').click(); return ''")
    kin.wait("return String(!settingsOpen() && free())", "true")     # settings takes as long to go as the Mac is busy
    kin.js("""stage.replaceChildren(); localStorage.removeItem("kin-told"); document.hasFocus = () => true; window.up = Space.on; Space.on = () => 7;
        dispatchEvent(new CustomEvent("kin:newer", { detail: "99.0.0" })); await new Promise((r) => setTimeout(r, 600)); return ''""")
    check("a newer kin is not told over something they have open", kin.stage()["text"] == "", kin.stage())
    kin.js("""Space.on = window.up; dispatchEvent(new CustomEvent("kin:newer", { detail: "99.0.0" })); await new Promise((r) => setTimeout(r, 1200)); return ''""")
    check("a newer kin is told on an empty screen, with a way to have it", kin.stage()["text"] == "kin 99.0.0 is out.Update", kin.stage())
    kin.shot("8-newer")
    kin.js("""stage.replaceChildren(); dispatchEvent(new CustomEvent("kin:newer", { detail: "99.0.0" })); await new Promise((r) => setTimeout(r, 600)); return ''""")
    check("and only once", kin.stage()["text"] == "", kin.stage())
    kin.js("Settings.open('providers'); await new Promise((r) => setTimeout(r, 1500)); return ''")
    check("only the providers tab is marked", kin.js("return String(document.querySelector('#settings .lacks').dataset.tab) + document.querySelectorAll('#settings .lacks').length") == "providers1")
    for tab in ("providers", "models", "appearance", "access", "memory"):
        shown = kin.js(f"document.querySelector('[data-tab={tab}]').click(); await new Promise((r) => setTimeout(r, 700)); return [...document.querySelectorAll('#settings .page')].filter((p) => !p.hidden).map((p) => p.id).join()")
        check(f"the {tab} tab shows its own page alone", shown == f"s-{tab}", shown)
        kin.shot(f"5-{tab}")
    kin.js("Settings.open('providers'); await new Promise((r) => setTimeout(r, 300)); return ''")
    over = json.loads(kin.js("const t = document.querySelector('#settings .tabs').getBoundingClientRect(), [x, y] = kin.at(); return JSON.stringify([x - t.left, t.top - y])"))
    check("the cog stands over the tabs", abs(over[0] - 32) < 2 and abs(over[1] - 52) < 2, over)
    if pictures:
        kin.js("Settings.open('providers'); document.querySelector('#settings .sheet').scrollTop = 9999; await new Promise((r) => setTimeout(r, 900)); return ''"); kin.shot("9-this-mac")
        kin.js("document.querySelector('[data-theme=light]').click(); await new Promise((r) => setTimeout(r, 900)); return ''"); kin.shot("9-light")
        kin.js("document.querySelector('[data-tab=models]').click(); await new Promise((r) => setTimeout(r, 900)); return ''"); kin.shot("9-light-models")
        kin.js("document.querySelector('[data-theme=dark]').click(); return ''")
        kin.js("document.querySelector('[data-tab=providers]').click(); document.querySelector('[data-p=typesafe]').closest('.provider button').click(); await new Promise((r) => setTimeout(r, 700)); return ''"); kin.shot("6-provider-open")


def a_silent_model():
    # ---- a model that is thinking, and one that has gone quiet, are told apart: neither can be asked not to think ----
    earlier = Kin(OPENAI_API_KEY="sk-not-a-real-key")
    earlier.door("settings")
    # a page kin was closed in the middle of writing: nobody is on that line when it is opened again
    with sqlite3.connect(earlier.doors.dir / "kin.db") as db:
        db.execute("INSERT INTO docs(kind, body) VALUES ('job', ?)", (json.dumps({"job": int(time.time() * 1000) - 300000, "line": "stream", "run": 7, "for": "make", "about": "", "text": "", "code": 0, "ok": True, "done": False}),))
    kin = Kin(store=earlier.doors.dir / "kin.db", OPENAI_API_KEY="sk-not-a-real-key")
    kin.door("set_address", provider="openai", url=f"{kin.url}/v1")
    kin.door("set_model", name="openai:gpt-6.2-sol", thinking="low")
    kin.open()
    time.sleep(6)
    kin.says[:] = [json.dumps({"action": "say", "text": "Lima."})]
    check("a page left half written by a kin that was closed never takes the next one down", "Lima." in kin.ask("What is the capital of Peru?")["text"])
    kin.js("window.waitedOn = []; new MutationObserver(() => waitedOn.push(document.getElementById('note').textContent.replaceAll('\\xa0', ' '))).observe(document.getElementById('note'), { childList: true, subtree: true, characterData: true }); return ''")
    kin.model.thinks = 6
    got, told = kin.ask("and of Chile?"), json.loads(kin.js("return JSON.stringify(waitedOn)"))
    check("while the model thinks, kin says so", any(t.startswith("Thinking it through") for t in told) and "Lima." in got["text"], told)
    kin.model.thinks = 0; kin.model.dead[:] = [1, 1]; kin.js("waitedOn.length = 0; return ''")
    # on a busy Mac the second ask comes back after half a minute, when it has gone to the side: it comes to them from there
    began = time.time(); kin.ask("and of Bolivia?"); kin.wait("return String(document.getElementById('stage').textContent.includes('Lima.'))", "true"); got = kin.stage(); took = time.time() - began; told = json.loads(kin.js("return JSON.stringify(waitedOn)"))
    check("a model gone quiet is said to be, and asked again", took < 45 and "Lima." in got["text"] and any(t.startswith("Waiting for the model") for t in told), [took, got, told])


def a_garbled_reply():
    """a reply that is broken JSON is asked for again whole, and kin is free meanwhile"""
    kin = Kin(OPENAI_API_KEY="sk-not-a-real-key")
    kin.door("set_address", provider="openai", url=f"{kin.url}/v1"); kin.door("set_model", name="openai:gpt-6.2-sol", thinking="low")
    kin.open()
    kin.says[:] = ['{"action": "say", "text": "Qui']
    kin.model.whole, kin.model.whole_after = json.dumps({"action": "say", "text": "Quito, up in the Andes."}), 6
    kin.js("go({ text: 'What is the capital of Ecuador?' }); return ''")
    for _ in range(80):
        if kin.model.whole_at: break
        time.sleep(0.1)
    held = float(kin.js("const at = performance.now(); await vow.gist(0); return String(performance.now() - at)"))
    check("while a garbled reply is asked for again, nothing else is held up", kin.model.whole_at and held < 1000, [kin.model.whole_at, held])
    kin.wait("return String(document.getElementById('stage').textContent.includes('Quito, up in the Andes.'))", "true")
    check("and what comes of it is the answer", "Quito, up in the Andes." in kin.stage()["text"], kin.stage())


def a_silent_decision_model():
    """a decision model that has stopped answering holds an answer up for seconds, not a minute"""
    kin = Kin(OPENAI_API_KEY="sk-not-a-real-key", VOW_DECIDE_KEY="not-a-real-key")
    for p in ("openai", "ollama-cloud"): kin.door("set_address", provider=p, url=f"{kin.url}/v1")
    kin.door("set_model", name="openai:gpt-6.2-sol", thinking="low"); kin.door("set_decide", decide="ollama-cloud:clef:27b")
    kin.open(); kin.says[:] = [json.dumps({"action": "say", "text": "Lima."})]
    kin.ask("What is the capital of Peru?"); kin.model.decides_after = 30
    began = time.time(); got = kin.ask("and what is it like to live there?"); took = time.time() - began
    check("a decision model gone quiet is waited for only a few seconds", "Lima." in got["text"] and took < 15, [took, got])


def begun_once():
    """an answer begun early stands when they turn out to have moved on, or to want the last one another way: it is asked for once"""
    kin = Kin(OPENAI_API_KEY="sk-not-a-real-key")
    kin.door("set_address", provider="openai", url=f"{kin.url}/v1"); kin.door("set_model", name="openai:gpt-6.2-sol", thinking="low")
    kin.door("set_address", provider="ollama", url=kin.url); kin.door("set_decide", decide="ollama:clef-flash")
    meant = {"moved": 0.02, "follow": "NewAsk", "ask": "Task", "sure": 0.95, "alone": 0.02, "look": 0.02}
    def decides(q):
        if q["type"] == "noul":
            if q["instructions"].startswith("Two people"): return {"type": "noul", "noul": meant["moved"].pop(0) if isinstance(meant["moved"], list) else meant["moved"]}
            if q["instructions"].startswith("Typed just as it is into a web search"): return {"type": "noul", "noul": meant["look"]}
            return {"type": "noul", "noul": meant["alone"] if q["instructions"].startswith("Their assistant knows") else 0.02}
        picked = next((k for k, v in q["criteria"].items() if v.startswith((meant["follow"], meant["ask"]))), list(q["criteria"])[-1])
        sure = meant["sure"] if q["criteria"][picked].startswith(meant["ask"]) else 0.95
        return {"type": "choice", "choice": picked, "confidence": sure, "probabilities": {k: sure if k == picked else 0.01 for k in q["criteria"]}}
    kin.model.decides = decides; kin.model.decides_after = 0.3
    kin.open(); kin.says[:] = [json.dumps({"action": "say", "text": "Lima.", "gist": "Peru"})]
    def steps(words, **what):
        meant.update({"moved": 0.02, "follow": "NewAsk", "ask": "Task", "sure": 0.95, "alone": 0.02, "look": 0.02, **what}); kin.model.heard.clear()
        got = kin.ask(words)["text"]
        return got, sum(f"They say: {words}" in json.loads(h)["messages"][-1]["content"] for h in kin.model.heard)
    steps("What is the capital of Peru?")
    got = steps("and how many live there?"); check("the next thing is asked for once", got[1] == 1, got)
    got = steps("just the number please", follow="Restyle"); check("so is the last answer another way", got[1] == 1, got)
    got = steps("actually make it the metro area", follow="Correct"); check("and one put right", got[1] == 1, got)
    got = steps("done my usual walk", ask="Recall", sure=0.36); check("a guess that it is about kin itself is no reason to begin again", got[1] == 1, got)
    got = steps("why is the sky blue?", moved=0.98); check("and so is something else altogether", got[1] == 1 and "Lima." in got[0], got)
    db = sqlite3.connect(kin.doors.dir / "kin.db")
    now = json.loads(db.execute("SELECT body FROM docs WHERE kind = 'state' ORDER BY id DESC").fetchone()[0])
    check("which begins a conversation of its own", now["began"] == "why is the sky blue?" and len(now["turns"]) == 1, [now["began"], now["turns"]])
    past = [json.loads(b) for (b,) in db.execute("SELECT body FROM docs WHERE kind = 'past'")]
    check("and leaves the last one whole", [p["began"] for p in past] == ["What is the capital of Peru?"] and len(past[0]["turns"]) == 5, past)
    # back in one from earlier: words that stand on their own are answered already, and words that lean on it are not
    got = steps("how high is the capital of Peru?", moved=[0.98, 0.02], alone=0.9)
    now = json.loads(db.execute("SELECT body FROM docs WHERE kind = 'state' ORDER BY id DESC").fetchone()[0])
    check("words that stand on their own go back to an earlier conversation with their answer", got[1] == 1 and "Lima." in got[0], got)
    check("which goes on from where it was", now["began"] == "What is the capital of Peru?" and len(now["turns"]) == 6, [now["began"], len(now["turns"])])
    steps("why is the sky blue?", moved=0.98)
    got = steps("is the capital of Peru near it?", moved=[0.98, 0.02]); check("words that lean on it are asked for again, with it", got[1] == 2, got)
    # its words may be written before it is known whether they must be looked up: shown if not, never if so
    kin.js("""window.live = ""; window.speakLive = ((was) => (words, layout) => { live = live || words; return was(words, layout); })(speakLive); return ''""")
    kin.says[:] = [json.dumps({"action": "say", "text": "Ottawa."})]; steps("what is the capital of Canada?")
    check("words written before the turn is back are there to read", kin.js("return live") == "Ottawa.", kin.js("return live"))
    # (kin takes it that it has a key to search with; there is none, so nothing is sent)
    db.execute("DELETE FROM docs WHERE kind = 'held'"); db.execute("""INSERT INTO docs (kind, body) VALUES ('held', '{"OLLAMA_API_KEY": true}')"""); db.commit()
    for how, reply in (("as they come", json.dumps({"action": "say", "text": "Rovers."})), ("once they are whole", "action: say\ntext: Rovers.")):
        kin.says[:] = [reply, json.dumps({"action": "say", "text": "United."})]; kin.js("live = ''; return ''"); got = steps(f"who won the cup last night, {how}?", look=0.95)
        check(f"but a guess at what has to be looked up is not, {how}", kin.js("return live") == "United." and "United." in got[0], [kin.js("return live"), got])


def a_stall_is_short():
    """a model that always begins at once, and one time says nothing, is asked again long before it would be missed"""
    kin = Kin(OPENAI_API_KEY="sk-not-a-real-key")
    kin.door("set_address", provider="openai", url=f"{kin.url}/v1"); kin.door("set_model", name="openai:gpt-6.2-sol", thinking="low")
    kin.open(); kin.says[:] = [json.dumps({"action": "say", "text": "Lima."})]
    for words in ("What is the capital of Peru?", "and how many live there?"): kin.ask(words)
    kin.model.dead.append(1)
    began = time.time(); got = kin.ask("what do they eat there?"); took = time.time() - began
    check("a model stuck once is asked again within a few seconds", "Lima." in got["text"] and not kin.model.dead and took < 4.5, [took, got])


def said_as_kept():
    """what kin says of a thing it keeps is there to read as soon as it is kept, while the words are still being made sure of"""
    kin = Kin(OPENAI_API_KEY="sk-not-a-real-key", VOW_DECIDE_KEY="not-a-real-key")
    for p in ("openai", "ollama-cloud"): kin.door("set_address", provider=p, url=f"{kin.url}/v1")
    kin.door("set_model", name="openai:gpt-6.2-sol", thinking="low"); kin.door("set_decide", decide="ollama-cloud:clef:27b")
    kin.open(); kin.says[:] = [json.dumps({"action": "put", "kind": "list", "body": {"title": "Snow kit", "items": [{"text": "gloves"}]}, "text": "Snow kit is started, with gloves on it."})]
    kin.js("""window.live = ""; window.speakLive = ((was) => (words, layout) => { live = live || words; return was(words, layout); })(speakLive); return ''""")
    got = kin.ask("start a list called snow kit with gloves on it")
    check("it is there to read before it is made sure of", "Snow kit is started" in kin.js("return live"), kin.js("return live"))
    check("and stays once it is", "Snow kit is started" in got["text"], got)
    kept = sqlite3.connect(kin.doors.dir / "kin.db").execute("SELECT count(*) FROM docs WHERE kind = 'list'").fetchone()[0]
    check("the list is kept once", kept == 1, kept)
    # words that could not be shown as they were written, for how the model wrote them, are there once they are whole
    for how, reply, words in (("as named lines", "action: say\ntext: The sky scatters blue light most.", "The sky scatters blue light most."),
                              ("in plain words that begin like one", "Two: the fence, and raking the leaves.", "Two: the fence, and raking the leaves."),
                              ("beside what is learnt", json.dumps({"action": "put", "about": [{"fact": "Allergic to peanuts", "from": "told"}], "text": "Noted, no peanuts."}), "Noted, no peanuts."),
                              ("with a sum in them", json.dumps({"action": "say", "text": "{= 64.50 * 0.18 : 2 =}"}), "11.61"),
                              ("on a board", json.dumps({"action": "say", "layout": "board", "text": "## 1pm\nLunch\n\n## 2am\nDelivery"}), "## 1pm\nLunch\n\n## 2am\nDelivery")):
        kin.says[:] = [reply]; kin.js("live = ''; return ''"); kin.ask(f"and what comes {how}?")
        check(f"so are words written {how}", kin.js("return live") == words, kin.js("return live"))
    kin.says[:] = [json.dumps({"action": "put", "forget": [1], "text": "That is forgotten."})]; kin.js("live = ''; return ''"); kin.ask("forget the snow kit")
    check("but nothing is said to be gone before it is", kin.js("return live") == "", kin.js("return live"))


def another_way():
    """what is in front of them, shown again just as it was, is no answer to wanting it another way"""
    kin = Kin(OPENAI_API_KEY="sk-not-a-real-key", VOW_DECIDE_KEY="not-a-real-key")
    kin.door("set_address", provider="openai", url=f"{kin.url}/v1"); kin.door("set_model", name="openai:gpt-6.2-sol", thinking="low")
    kin.door("set_address", provider="ollama-cloud", url=f"{kin.url}/v1"); kin.door("set_decide", decide="ollama-cloud:clef:27b")
    follow = ["Restyle"]
    def decides(q):
        if q["type"] == "noul": return {"type": "noul", "noul": 0.02}
        picked = next((k for k, v in q["criteria"].items() if v.startswith(follow[0])), list(q["criteria"])[-1])
        return {"type": "choice", "choice": picked, "confidence": 0.95, "probabilities": {k: 0.95 if k == picked else 0.01 for k in q["criteria"]}}
    kin.model.decides = decides
    tall = {"labels": ["Everest", "K2", "Makalu"], "series": [{"name": "Metres", "values": [8849, 8611, 8485]}]}
    kin.open(); kin.says[:] = [json.dumps({"action": "put", "kind": "chart", "body": tall})]
    kin.ask("chart the three tallest mountains")
    doc = sqlite3.connect(kin.doors.dir / "kin.db").execute("SELECT id FROM docs WHERE kind = 'chart'").fetchone()[0]
    kin.says[:] = [json.dumps({"action": "show", "show_kind": "chart", "doc": doc})]; kin.model.heard.clear()
    kin.ask("just the top two")
    check("the model hears that it is there like that already", any("in front of them just like that already" in h for h in kin.model.heard), len(kin.model.heard))
    follow[0] = "NewAsk"; kin.model.heard.clear()
    kin.ask("show me the chart")
    check("asked to see it, it is simply shown", not any("in front of them just like that already" in h.split("show me the chart")[-1] for h in kin.model.heard), len(kin.model.heard))


def one_thing_done():
    """one thing asked for, and kept, is the whole of it, whatever a small model makes of what is still on their list"""
    kin = Kin(OPENAI_API_KEY="sk-not-a-real-key", VOW_DECIDE_KEY="not-a-real-key")
    kin.door("set_address", provider="openai", url=f"{kin.url}/v1"); kin.door("set_model", name="openai:gpt-6.2-sol", thinking="low")
    kin.door("set_address", provider="ollama-cloud", url=f"{kin.url}/v1"); kin.door("set_decide", decide="ollama-cloud:clef:27b")
    one = [0.95]
    def decides(q):
        if q["type"] == "noul":
            shown = "showed them the whole list" in str(q["state"]) and "and show me" in str(q["state"])
            if "show them the whole list" in q["instructions"]: return {"type": "noul", "noul": 0.95 if "and show me" in str(q["state"]) else 0.02}
            return {"type": "noul", "noul": 0.02 if shown else 0.97 if "still not done" in q["instructions"] else one[0] if "only one thing" in q["instructions"] else 0.02}
        fine = next((k for k, v in q["criteria"].items() if v.startswith("Fine")), list(q["criteria"])[-1])
        return {"type": "choice", "choice": fine, "confidence": 0.95, "probabilities": {k: 0.95 if k == fine else 0.01 for k in q["criteria"]}}
    kin.model.decides = decides
    jobs = lambda *done: json.dumps({"title": "Garden", "items": [{"text": x, "done": x in done} for x in ("fix the fence", "rake the leaves", "clean the pots")]})
    kin.open(); kin.says[:] = [json.dumps({"action": "put", "kind": "list", "body": jobs()})]
    kin.ask("start a garden list: fix the fence, rake the leaves, clean the pots")
    doc = sqlite3.connect(kin.doors.dir / "kin.db").execute("SELECT id FROM docs WHERE kind = 'list'").fetchone()[0]
    def sent_back(ask, done):
        kin.says[:] = [json.dumps({"action": "put", "kind": "list", "doc": doc, "body": jobs(*done), "text": "Ticked. Just the rest to go."})]; kin.model.heard.clear()
        kin.ask(ask)
        return any("a part of what they asked is not done yet" in h for h in kin.model.heard)
    check("one thing asked and done is the end of it", not sent_back("done the pots", ["clean the pots"]), len(kin.model.heard))
    one[0] = 0.0     # as it is when the small model has no answer, too
    check("of two things, the one not done is gone back for", sent_back("done the pots and the fence", ["clean the pots", "rake the leaves"]), len(kin.model.heard))
    # a list they asked to see is about to be shown, whether the words lead into it or only the small model says they want it
    for how, words in (("its words lead into it", "Ticked. The rest:"), ("it goes with the words", "Ticked. Just the rest to go.")):
        kin.says[:] = [json.dumps({"action": "put", "kind": "list", "doc": doc, "body": jobs("clean the pots"), "text": words})]; kin.ask("something else"); kin.model.heard.clear()
        kin.says[:] = [json.dumps({"action": "put", "kind": "list", "doc": doc, "body": jobs("clean the pots", "rake the leaves"), "text": words})]
        got = kin.ask("done the pots, tidy the leaves and show me")["text"]
        check(f"a list shown is no part left when {how}", "fix the fence" in got and not any("a part of what they asked is not done yet" in h for h in kin.model.heard), got)
    # the stand-in says the last of these again for as long as it is asked
    kin.says[:] = [json.dumps({"action": "put", "kind": "list", "doc": doc, "body": jobs("fix the fence"), "text": "Fence ticked."}), json.dumps({"action": "say", "text": "The fence is ticked, and that is all of it."})]; kin.model.heard.clear()
    got = kin.ask("done the fence and the leaves")["text"]
    steps = [h for h in kin.model.heard if "They say: done the fence and the leaves" in h]
    check("told once, and with nothing more to do, what it says stands", len(steps) == 2 and "all of it" in got, [len(steps), got])


def changed_by_the_item():
    """a list is changed by its items alone, and two lists in one answer are both changed"""
    kin = Kin(OPENAI_API_KEY="sk-not-a-real-key")
    kin.door("set_address", provider="openai", url=f"{kin.url}/v1"); kin.door("set_model", name="openai:gpt-6.2-sol", thinking="low")
    kin.open()
    for title, items in (("Garden", ["fix the fence", "order bulbs"]), ("Shopping", ["eggs"])):
        kin.says[:] = [json.dumps({"action": "put", "kind": "list", "body": {"title": title, "items": [{"text": x, "done": False} for x in items]}, "text": f"{title} is started."})]
        kin.ask(f"start a {title} list: {', '.join(items)}")
    db = lambda: sqlite3.connect(kin.doors.dir / "kin.db")
    ids = {json.loads(b)["title"]: i for i, b in db().execute("SELECT id, body FROM docs WHERE kind = 'list'")}
    def lists(ask, **put):
        kin.says[:] = [json.dumps({"action": "put", "text": "That is done.", **put})]; kin.ask(ask)
        return {t: [x["text"] for x in json.loads(db().execute("SELECT body FROM docs WHERE id = ?", (i,)).fetchone()[0])["items"]] for t, i in ids.items()}
    got = lists("add milk to the shopping", doc=ids["Shopping"], edits=[{"new": "milk"}])
    check("a thing is added with only that written", got["Shopping"] == ["eggs", "milk"], got)
    got = lists("move the bulbs to the shopping", doc=ids["Garden"], edits=[{"old": "order bulbs", "new": ""}],
        body=[{"kind": "list", "doc": ids["Shopping"], "body": {"title": "Shopping", "items": [{"text": x} for x in ("eggs", "milk", "order bulbs")]}}])
    check("a change to one list, with another beside it, is both", got == {"Garden": ["fix the fence"], "Shopping": ["eggs", "milk", "order bulbs"]}, got)
    got = lists("put the bulbs back on the garden", body=[{"kind": "list", "doc": ids["Shopping"], "edits": [{"old": "order bulbs", "new": ""}]}, {"kind": "list", "doc": ids["Garden"], "edits": [{"new": "order bulbs"}]}])
    check("so are two changes", got == {"Garden": ["fix the fence", "order bulbs"], "Shopping": ["eggs", "milk"]}, got)


def a_guess_is_not_shown():
    """words of an answer that has to be looked up first are a guess: they are never shown, whenever they come"""
    kin = Kin(OPENAI_API_KEY="sk-not-a-real-key")
    kin.door("set_address", provider="openai", url=f"{kin.url}/v1"); kin.door("set_model", name="openai:gpt-6.2-sol", thinking="low")
    kin.open(); kin.js("""window.live = ""; window.speakLive = ((was) => (words, layout) => { live = live || words; return was(words, layout); })(speakLive); return ''""")
    for guess, there in ((False, "Rovers."), (True, "")):
        kin.instead["turn"] = [{"type": "working", "text": "", "doing": "think", "jobs": [7], "unsure": guess}]
        kin.js("live = ''; window.went = go({ text: 'who won the cup?' }); return ''"); time.sleep(1.5)
        kin.js("for (const w of [...waiters]) w({ job: 7, saying: 'Rovers.' }); return ''")
        check(f"words that come {'of a guess are not shown' if guess else 'of an answer are shown'}", kin.js("return live") == there, kin.js("return live"))
        kin.instead["turn"] = [{"type": "say", "text": "United."}]; kin.js("news.set(7, { job: 7, done: true }); await went; return ''")


def taken_back():
    """what kin did last is put back by kin itself when that is all they want: exactly, and with no model writing it out again"""
    kin = Kin(OPENAI_API_KEY="sk-not-a-real-key", VOW_DECIDE_KEY="not-a-real-key")
    kin.door("set_address", provider="openai", url=f"{kin.url}/v1"); kin.door("set_model", name="openai:gpt-6.2-sol", thinking="low")
    kin.door("set_address", provider="ollama-cloud", url=f"{kin.url}/v1"); kin.door("set_decide", decide="ollama-cloud:clef:27b")
    asked = []
    def decides(q):
        if q["type"] == "noul":
            if "reverse the whole of that change" not in q["instructions"]: return {"type": "noul", "noul": 0.02}
            asked.append(q["state"]); return {"type": "noul", "noul": 0.95 if "They now say: undo that" in q["state"] else 0.05}
        fine = next((k for k, v in q["criteria"].items() if v.startswith("Fine")), list(q["criteria"])[-1])
        return {"type": "choice", "choice": fine, "confidence": 0.95, "probabilities": {k: 0.95 if k == fine else 0.01 for k in q["criteria"]}}
    kin.model.decides = decides
    db = sqlite3.connect(kin.doors.dir / "kin.db")
    things = lambda *names: json.dumps({"title": "Shopping", "items": [{"text": n} for n in names]})
    kept = lambda: [[i["text"] + (" (done)" if i.get("done") else "") for i in json.loads(b)["items"]] for (b,) in db.execute("SELECT body FROM docs WHERE kind = 'list'")]
    def says(ask, *replies):
        kin.says[:] = [json.dumps(r) for r in replies]; kin.model.heard.clear()
        return kin.ask(ask)["text"]
    wrong = {"action": "say", "text": "The model wrote this."}
    kin.open(); says("start a shopping list: lemons, honey", {"action": "put", "kind": "list", "body": things("lemons", "honey"), "text": "Started."})
    doc = db.execute("SELECT id FROM docs WHERE kind = 'list'").fetchone()[0]
    says("take the honey off", {"action": "put", "kind": "list", "doc": doc, "body": things("lemons"), "text": "Honey's off."})
    got = says("undo that", wrong)
    check("what was changed is as it was, and is shown", kept() == [["lemons", "honey"]] and "honey" in got and "The model" not in got, [kept(), got])
    check("the question is told what was done", asked and "took off honey" in asked[-1], asked[-1:])
    got = says("undo that", wrong)
    check("what was put back is not undone again by itself", kept() == [["lemons", "honey"]] and "The model" in got, [kept(), got])
    says("take the honey off", {"action": "put", "kind": "list", "doc": doc, "body": things("lemons"), "text": "Honey's off."})
    got = says("take the lemons off as well", {"action": "say", "text": "Not yet."})
    check("anything else is answered as ever", "Not yet." in got and kept() == [["lemons"]], got)
    says("put honey on", {"action": "put", "kind": "list", "doc": doc, "body": things("lemons", "honey"), "text": "Honey's on."})
    kin.door("list_tick", id=doc, item="honey", done=True)
    got = says("undo that", wrong)
    check("changed since by hand, it is not undone by itself", kept() == [["lemons", "honey (done)"]] and "The model" in got, [kept(), got])
    says("forget the shopping list", {"action": "say", "text": "It's gone.", "forget": [doc]})
    gone = kept()
    says("undo that", wrong)
    check("what was removed is back", gone == [] and kept() == [["lemons", "honey (done)"]], [gone, kept()])
    says("start a camping list: tent", {"action": "put", "kind": "list", "body": json.dumps({"title": "Camping", "items": [{"text": "tent"}]}), "text": "Started."})
    got = says("undo that", wrong)
    says("lunch with Priya on Tuesday at 1", {"action": "put", "kind": "event", "body": json.dumps({"title": "Lunch with Priya", "at": "2030-01-01T13:00"}), "text": "Lunch is in."})
    lunch = db.execute("SELECT id FROM docs WHERE kind = 'event'").fetchone()[0]
    says("make it half past", {"action": "put", "kind": "event", "doc": lunch, "body": json.dumps({"title": "Lunch with Priya", "at": "2030-01-01T13:30"}), "text": "Half past it is."})
    line = says("undo that", wrong)
    check("an event is back at its time, said in a line", "T13:00" in db.execute("SELECT body FROM docs WHERE kind = 'event'").fetchone()[0] and line.startswith("Back as it was: Lunch with Priya, Tuesday 1 January") and line.endswith("1pm."), line)
    check("what was made is gone again, and said to be", kept() == [["lemons", "honey (done)"]] and "Camping" in got, [kept(), got])


def nothing_lost():
    """what goes from a list is what they meant to go: a thing they never spoke of stays, however a model writes the list out"""
    kin = Kin(OPENAI_API_KEY="sk-not-a-real-key", VOW_DECIDE_KEY="not-a-real-key")
    kin.door("set_address", provider="openai", url=f"{kin.url}/v1"); kin.door("set_model", name="openai:gpt-6.2-sol", thinking="low")
    kin.door("set_address", provider="ollama-cloud", url=f"{kin.url}/v1"); kin.door("set_decide", decide="ollama-cloud:clef:27b")
    asked, aside = [], [0.95]
    def decides(q):
        if q["type"] == "noul":
            if "left just as it is" not in q["instructions"]: return {"type": "noul", "noul": 0.02}
            asked.append(q["state"].split("The one thing: ")[-1]); return {"type": "noul", "noul": aside[0]}
        fine = next((k for k, v in q["criteria"].items() if v.startswith("Fine")), list(q["criteria"])[-1])
        return {"type": "choice", "choice": fine, "confidence": 0.95, "probabilities": {k: 0.95 if k == fine else 0.01 for k in q["criteria"]}}
    kin.model.decides = decides
    db = sqlite3.connect(kin.doors.dir / "kin.db")
    camp = lambda *names: json.dumps({"title": "Camping", "items": [{"text": n} for n in names]})
    kept = lambda: [i["text"] for i in json.loads(db.execute("SELECT body FROM docs WHERE kind = 'list'").fetchone()[0])["items"]]
    def says(ask, body, doc=0):
        asked.clear(); kin.says[:] = [json.dumps({"action": "put", "kind": "list", "body": body, "text": "Done.", **({"doc": doc} if doc else {})})]
        return kin.ask(ask)["text"]
    kin.open(); says("start a camping list: tent, stove, torch", camp("tent", "stove", "torch"))
    doc = db.execute("SELECT id FROM docs WHERE kind = 'list'").fetchone()[0]
    says("add a kettle and take off the torch", camp("kettle"), doc)
    check("what they never spoke of is still on the list, where it was", kept() == ["tent", "stove", "kettle"], kept())
    check("what they named is not asked about", sorted(asked) == ["stove", "tent"], asked)
    says("there are four of us now", camp("tent for four", "stove", "kettle"), doc)
    check("nor is one that is there in another form", kept() == ["tent for four", "stove", "kettle"] and asked == [], [kept(), asked])
    aside[0] = 0.03
    says("clear it", camp(), doc)
    check("a list they want cleared is cleared", kept() == [], [kept(), asked])


def list_claims():
    """a list kin says it changed is one it changed: told of one nothing touched, it is sent back to do it, and that one is named"""
    kin = Kin(OPENAI_API_KEY="sk-not-a-real-key", VOW_DECIDE_KEY="not-a-real-key")
    kin.door("set_address", provider="openai", url=f"{kin.url}/v1"); kin.door("set_model", name="openai:gpt-6.2-sol", thinking="low")
    kin.door("set_address", provider="ollama-cloud", url=f"{kin.url}/v1"); kin.door("set_decide", decide="ollama-cloud:clef:27b")
    asked = []
    def decides(q):
        if q["type"] == "noul":
            if "Only this list counts" not in q["instructions"]: return {"type": "noul", "noul": 0.02}
            asked.append(q["state"].split("The one list to judge: ")[-1]); return {"type": "noul", "noul": 0.95 if "off the garden" in q["state"] else 0.04}
        fine = next((k for k, v in q["criteria"].items() if v.startswith("Fine")), list(q["criteria"])[-1])
        return {"type": "choice", "choice": fine, "confidence": 0.95, "probabilities": {k: 0.95 if k == fine else 0.01 for k in q["criteria"]}}
    kin.model.decides = decides
    db = sqlite3.connect(kin.doors.dir / "kin.db")
    a_list = lambda title, *names: json.dumps({"title": title, "items": [{"text": n} for n in names]})
    kept = lambda doc: [i["text"] for i in json.loads(db.execute("SELECT body FROM docs WHERE id = ?", (doc,)).fetchone()[0])["items"]]
    put = lambda body, text, doc=0: {"action": "put", "kind": "list", "body": body, "text": text, **({"doc": doc} if doc else {})}
    def says(ask, *replies):
        asked.clear(); kin.model.heard.clear(); kin.says[:] = [json.dumps(r) for r in replies]
        return kin.ask(ask)["text"]
    kin.open(); says("start a shopping list: lemons", put(a_list("Shopping", "lemons"), "Started."))
    says("start a garden list: rake the leaves, bulbs", put(a_list("Garden", "rake the leaves", "bulbs"), "Started."))
    shopping, garden = (db.execute("SELECT id FROM docs WHERE kind = 'list' AND body LIKE ?", (f"%{t}%",)).fetchone()[0] for t in ("Shopping", "Garden"))
    got = says("move the bulbs to shopping", put(a_list("Shopping", "lemons", "bulbs"), "Bulbs are on Shopping, and off the garden one.", shopping), put(a_list("Garden", "rake the leaves"), "Moved over.", garden))
    check("a list said to be changed is changed", kept(garden) == ["rake the leaves"] and kept(shopping) == ["lemons", "bulbs"] and "Moved over" in got, [kept(garden), kept(shopping), got])
    check("it is told which list, by its number", any(f"the list Garden (#{garden})" in h for h in kin.model.heard), len(kin.model.heard))
    check("one that was changed is not asked about", "Shopping" not in asked and "Garden" in asked, asked)
    got = says("add jam to shopping", put(a_list("Shopping", "lemons", "bulbs", "jam"), "Jam's on. Your garden list is as it was.", shopping), {"action": "say", "text": "A second go."})
    check("a list only spoken of is no matter", "Jam's on" in got, got)
    got = says("is there anything else to do outside?", {"action": "say", "text": "No, I took the raking off the garden list."}, {"action": "say", "text": "Only the raking, on your garden list."})
    check("so with words alone", "Only the raking" in got, got)


def back_after_a_while():
    """the first letter typed after a long quiet has the cloud model read kin's own words, so the answer does not wait for that"""
    kin = Kin(OLLAMA_API_KEY="not-a-real-key")
    kin.door("set_address", provider="ollama-cloud", url=f"{kin.url}/v1"); kin.door("set_model", name="ollama-cloud:glm-5.3-flash", thinking="low")
    kin.open(); kin.says[:] = [json.dumps({"action": "say", "text": "Lima."})]
    read = lambda: [q for q in map(json.loads, kin.model.heard) if q.get("max_tokens") == 1]
    db = lambda q: (lambda c: (c.execute(q), c.commit(), c.close()))(sqlite3.connect(kin.doors.dir / "kin.db"))
    typed = lambda: kin.js("composing.value = 'x'; composing.dispatchEvent(new Event('input', { bubbles: true })); await new Promise((r) => setTimeout(r, 1200)); composing.value = ''; return String(document.body.textContent.includes('Waking my model'))")
    def count(n):     # how many it was asked, once there are so many or a while has gone by
        began = time.time()
        while len(read()) < n and time.time() - began < 15: time.sleep(0.1)
        return len(read())
    typed(); check("the first letter of all has it read", count(1) == 1, len(read()))
    kin.ask("What is the capital of Peru?"); typed()
    check("just answered, nothing is read ahead", len(read()) == 1, len(read()))
    db("UPDATE docs SET at = datetime('now', '-50 minutes') WHERE kind = 'stirred'")
    said = typed(); count(2); got = read()[1:]
    check("after a long quiet it reads as they begin to type", len(got) == 1, len(got))
    check("and is told nothing of what they type", got and [m["content"] for m in got[0]["messages"][1:]] == ["Nothing yet. Be quiet."], got and got[0]["messages"][1:])
    check("nothing is said to be waking", said == "false", said)
    typed(); check("once is enough", len(read()) == 2, len(read()))
    check("and the answer comes as ever", "Lima." in kin.ask("and what is it like to live there?")["text"], kin.stage())


def a_plan_used_up():
    """a provider that says the plan has run out is not asked again and again, and kin says that, not that its model is busy"""
    kin = Kin(OLLAMA_API_KEY="not-a-real-key")
    kin.door("set_address", provider="ollama-cloud", url=f"{kin.url}/v1"); kin.door("set_model", name="ollama-cloud:glm-5.3-flash", thinking="low")
    kin.open(); kin.says[:] = [json.dumps({"action": "say", "text": "Lima."})]
    kin.ask("What is the capital of Peru?"); step = str(json.loads(next(h for h in kin.model.heard if "What is the capital of Peru?" in h))["messages"][0])[:200]
    kin.model.asked.clear(); kin.model.spent = "you have reached your monthly usage limit, add usage credits"
    got = kin.ask("and of Chile?")
    check("it says the plan has run out, and what to do", "no usage left" in got["text"] and "Settings" in got["text"], got)
    check("having asked the once", kin.model.asked.count(step) == 1, kin.model.asked)
    check("and nothing about its key, or being busy", "key" not in got["text"] and "busy" not in got["text"], got)
    kin.model.spent = ""; got = kin.ask("go on")
    check("and answers once there is some again", "Lima." in got["text"], got)


def their_figures():
    """a table with a figure miswritten is put right before it is kept; one kin holds to is kept as it is, and not asked about again"""
    kin = Kin(models=[{"name": "gemma4:12b", "size": 8_100_000_000, "capabilities": ["completion"]}]).open()
    table = lambda rent, gas: json.dumps({"action": "put", "kind": "table", "text": "Your bills.", "body": {"columns": ["Bill", "Monthly"], "rows": [["Rent", rent], ["Gas", gas]]}})
    kept = lambda: [json.loads(b)["rows"] for (b,) in sqlite3.connect(kin.doors.dir / "kin.db").execute("SELECT body FROM docs WHERE kind = 'table' ORDER BY id")]
    kin.says[:] = [table("£920", "£6 2"), table("£900", "£62")]
    kin.ask("make a table of my monthly bills: rent 900, gas 62")
    check("the figures kept are the ones they gave", kept() == [[["Rent", "£900"], ["Gas", "£62"]]], kept())
    check("kin was told which was wrong", any("they said 900, and you wrote 920" in h for h in kin.model.heard), len(kin.model.heard))
    kin.says[:] = [table("£1,250", "£48"), table("£1,250", "£48")]
    kin.ask("and a new table for the other flat: rent 1150, gas 48")
    check("one it holds to is kept, asked about the once", kept()[-1][0] == ["Rent", "£1,250"], kept())


def a_pin_looks():
    """a pin looked up again is kin's own work: what it asks is not taken for something they said"""
    kin = Kin(OPENAI_API_KEY="sk-not-a-real-key")
    kin.door("set_address", provider="openai", url=f"{kin.url}/v1"); kin.door("set_model", name="openai:gpt-6.2-sol", thinking="low")
    kin.open()
    now = kin.js("return clock().now")
    there = json.dumps({"data": [{"id": "gpt-6.2-sol"}]})     # what the stand-in has at any address
    source = {"action": "fetch", "method": "GET", "url": f"{kin.url}/now", "headers": [], "saw": hashlib.sha256(there.encode()).hexdigest()}
    db = sqlite3.connect(kin.doors.dir / "kin.db")
    for pin in ({"what": "now playing", "ask": "what is playing on my Mac right now", "value": "Light", "every": 3600, "at": now, "worded": now, "source": source},
                {"what": "tide", "ask": "when is high tide at Whitby today", "value": "4:10", "every": 3600, "at": now, "worded": now}):
        db.execute("INSERT INTO docs (kind, body) VALUES ('pin', ?)", (json.dumps(pin),))
    db.commit()
    kin.says[:] = [json.dumps({"action": "say", "text": "High tide is at 4:10.", "pin": [{"what": "tide", "value": "4:10"}]})]
    def looked(what):
        kin.model.asked.clear()
        kin.js(f"const p = JSON.parse(await vow.pins(clock().now)).find((p) => p.what === '{what}'); await freshen(p, true); await new Promise((r) => setTimeout(r, 1500)); return ''")
        return list(kin.model.asked)
    got = looked("now playing"); check("a pin with nothing new where it looks asks no model anything", got == [], got)
    got = looked("tide"); check("one found afresh asks only for its reading", any("You are kin" in q for q in got) and all("You are kin" in q or "'input'" in q for q in got), got)
    kept = [k for (k,) in db.execute("SELECT kind FROM docs WHERE kind IN ('settling', 'about', 'trail', 'recipe')")]
    check("and nothing of it is kept as something they said", kept == [], kept)


def a_long_list():
    """the main model is a box to type in: words narrow the list, the arrows and Enter choose, leaving it changes nothing"""
    kin = Kin(models=[{"name": n, "size": 8_100_000_000, "capabilities": ["completion"]} for n in ["gemma4:12b", *[f"model-{i}:{i}b" for i in range(10, 60)], "glm-5.3-flash:20b"]]).open()
    kin.js("Settings.open('models'); return ''")
    kin.wait("return document.getElementById('s-main').value", "glm-5.3-flash:20b")
    kin.model.lists_after = 3
    held = float(kin.js("Settings.load(); await new Promise((r) => setTimeout(r, 300)); const at = performance.now(); await vow.gist(0); return String(performance.now() - at)"))
    check("a provider slow to say what it has holds nothing else up", held < 1000, held)
    kin.model.lists_after = 0
    def keys(*all): return json.loads(kin.js("const i = document.getElementById('s-main'); i.focus(); if (i.getAttribute('aria-expanded') !== 'true') i.click(); " + " ".join(
        f"i.dispatchEvent(new KeyboardEvent('keydown', {{ key: {json.dumps(k[1:])}, bubbles: true }}));" if k[0] == "^" else f"i.value = {json.dumps(k)}; i.dispatchEvent(new Event('input', {{ bubbles: true }}));" for k in all)
        + " const l = document.getElementById('s-main-list'); return JSON.stringify({ open: !l.hidden, value: i.value, settings: document.getElementById('settings').classList.contains('on'), some: [...l.querySelectorAll('[role=option]')].map((o) => o.textContent), at: (l.querySelector('.at') || {}).textContent || '', says: l.textContent })"))
    keys("^x"); kin.wait("return String(document.querySelectorAll('#s-main-list [role=option]').length)", "52")    # opened before the lists are here, they come into it
    r = keys("^x"); check("it opens on the whole list, at the one in use", r["open"] and len(r["some"]) == 52 and r["at"] == "glm-5.3-flash:20b", r)
    kin.shot("10-long-list")
    r = keys("flash mac"); check("words narrow it, by name and whose it is", r["some"] == ["glm-5.3-flash:20b"] and r["at"] == r["some"][0], r)
    kin.shot("10-narrowed")
    kin.js("Settings.load(); await new Promise((r) => setTimeout(r, 900)); return ''")
    r = json.loads(kin.js("const i = document.getElementById('s-main'); return JSON.stringify([i.value, i.getAttribute('aria-expanded')])")); check("news from the providers leaves their typing alone", r == ["flash mac", "true"], r)
    r = keys("nothing like it"); check("it says when nothing fits", r["some"] == [] and "No model by that name" in r["says"], r)
    r = keys("^Escape"); check("Escape puts back what was there and leaves the settings open", not r["open"] and r["value"] == "glm-5.3-flash:20b" and r["settings"], r)
    r = keys("model-1", "^ArrowDown", "^Enter"); check("the arrows and Enter choose one", not r["open"] and r["value"] == "model-18:18b", r)
    got = kin.wait("return JSON.parse(await vow.settings()).name", "ollama:model-18:18b"); check("and kin thinks with it", got == "ollama:model-18:18b", got)
    kin.js("const i = document.getElementById('s-main'); i.focus(); i.click(); [...document.querySelectorAll('#s-main-list [role=option]')].find((o) => o.textContent === 'gemma4:12b').click(); return ''")
    got = kin.wait("return JSON.parse(await vow.settings()).name", "ollama:gemma4:12b"); check("a press chooses one too", got == "ollama:gemma4:12b", got)
    kin.js("Settings.open('models'); document.getElementById('cog').click(); await new Promise((r) => setTimeout(r, 900)); return ''")
    busy = kin.model.busy
    busy.append(1); got = kin.ask("are you there?"); check("a model that was only busy is asked once more", "Hello." in got["text"] and not busy, got)
    busy.extend([1] * 60); kin.js("go({ text: 'and now?' }); return ''")
    got = kin.wait("return String(document.getElementById('stage').textContent.includes('did not answer'))", "true"); check("one that stays busy is said, not asked for ever", got == "true" and len(busy) >= 20, [got, len(busy)]); busy.clear()


def an_offshoot_and_an_app():
    """an offshoot at work beside an open app: its cross is never beside the app's, and nothing says its work is done early"""
    kin = Kin(models=[{"name": "gemma4:12b", "size": 8_100_000_000, "capabilities": ["completion"]}]).open()
    page = '<!doctype html><html class="sheet"><body><h1>Kettle log</h1><p>Three cups today.</p></body></html>'
    db = sqlite3.connect(kin.doors.dir / "kin.db")
    put = lambda kind, body: db.execute("INSERT INTO docs(kind, body) VALUES (?, ?)", (kind, json.dumps(body))).lastrowid
    app = put("app", {"title": "Kettle log", "html": page, "want": "a kettle log", "data": [], "looked": True})
    out = put("away", {"state": json.dumps({"outcome": "mend the kettle log", "active": True}), "growing": ""}); db.commit(); db.close()
    at = lambda: json.loads(kin.js("""const s = document.querySelector('.offshoot-word .stop'), x = document.getElementById('shut').getBoundingClientRect(), b = s.getBoundingClientRect();
        return JSON.stringify({ gap: x.left - b.right, shows: getComputedStyle(s).opacity })"""))
    kin.js(f"""const s = sprout({out}, "making kettle log", "making"); offshootSays(s.label, "Mending the kettle log", "making kettle log"); await openApp({app}); await new Promise((r) => setTimeout(r, 2500)); return ''""")
    r = at(); check("its cross stands clear of the app's, and waits for the pointer", r["gap"] >= 24 and r["shows"] == "0", r)
    kin.shot("11-offshoot-and-app")
    db = sqlite3.connect(kin.doors.dir / "kin.db"); other = put("app", {"title": "Tea timer", "html": page.replace("Kettle log", "Tea timer"), "want": "a tea timer", "data": [], "looked": True})
    done = put("away", {"state": json.dumps({"outcome": "make a tea timer", "active": False}), "growing": ""}); db.commit(); db.close()
    kin.js(f"""const s = sprout({done}, "making tea timer", "making"); stage.replaceChildren(); s.blocks = [{{ type: "show", kind: "html", doc: {other} }}]; await new Promise((r) => setTimeout(r, 4500)); return ''""")
    front = lambda: kin.js("return String(Made.front())")
    check("another app made meanwhile never takes the place of the one in front", front() == str(app), front())
    kin.js("Made.close(); await new Promise((r) => setTimeout(r, 4500)); return ''")
    check("and comes when that one is closed", front() == str(other), front())
    kin.js(f"Made.close(); await new Promise((r) => setTimeout(r, 1200)); await openApp({app}); await new Promise((r) => setTimeout(r, 1500)); return ''")
    kin.model.heard.clear(); kin.ask("what's a good tea for the evening?")
    check("kin knows that work is not done", any("Still being done by you" in h and "mend the kettle log" in h for h in kin.model.heard), len(kin.model.heard))
    kin.js("window.pictures = []; const sends = kin.signal; kin.signal = (places, done) => { pictures.push(places ? places.length : 0); sends(places, done); }; Doing.begin(); Doing.step({ type: 'working', doing: 'search', text: 'Looking up teas' }); await new Promise((r) => setTimeout(r, 1800)); window.saidThen = noteEl.textContent; Doing.over(); await new Promise((r) => setTimeout(r, 1500)); return ''")
    ended = json.loads(kin.js("return JSON.stringify([saidThen, noteEl.textContent, pictures])"))
    check("its work over, kin's note goes and the flock lets go of its picture", ended[0] and not ended[1] and any(ended[2]) and ended[2][-1] == 0, ended)
    kin.js(f"leaves({out}); window.early = ''; new MutationObserver(() => {{ early += document.getElementById('stage').textContent; }}).observe(document.getElementById('stage'), {{ childList: true, subtree: true, characterData: true }}); return ''")
    told = "I found what was wrong and put it right: the cups are counted again each morning now, and every one you add shows at once in the list, with the time beside it."
    kin.says[:] = [json.dumps({"action": "make", "text": told, "doc": app, "title": "Kettle log", "brief": "count the cups again each morning"}), page]
    kin.ask("the count is broken"); time.sleep(2)
    early = kin.js("return early"); check("words on a change are not said before it is made", "put it right" not in early, early)


def mended(kin, app, most=60):
    """the app went off to be put right: waits for its offshoot to be done with it, and gives its line, "" once it has gone"""
    return kin.wait(f"const s = offshoots.get({-app}); return !s ? 'gone' : s.blocks ? s.label.querySelector('.doing').dataset.words : ''", lambda v: v, most)


def apps_opening():
    """an app that does not open goes off to be put right by an offshoot: they see it fail, are told, and carry on meanwhile"""
    kin = Kin(models=[{"name": "gemma4:12b", "size": 8_100_000_000, "capabilities": ["completion"]}]).open()
    good = '<!doctype html><html class="sheet"><body><h1>Kettle log</h1><p>Three cups today.</p></body></html>'
    bad = good.replace("</body>", "<script>pour(3)</script></body>")
    fine, broken, blank = app_in(kin, "Kettle log", good), app_in(kin, "Tea log", bad, looked=False), app_in(kin, "Night sea", "<!doctype html><html><body></body></html>")
    kin.js("""window.seen = []; const shows = signals, stage = { window: 'opening', broken: 'failed', '': '' }; signals = (p) => { seen.push(stage[p]); return shows(p); };
        window.says = []; new MutationObserver(() => { const t = noteEl.textContent.replaceAll('\u00a0', ' '); if (says[says.length - 1] !== t) says.push(t); }).observe(noteEl, { childList: true, subtree: true, characterData: true }); return ''""")
    got = lambda: json.loads(kin.js("return JSON.stringify([seen, says])"))
    here = lambda: kin.wait("return String(!!Made.front() && !Made.coming())", "true", 30)
    kin.js(f"openApp({fine}); return ''")
    check("an app pressed is on its way in the same moment, before it is read", got()[0][:1] == ["opening"], got())
    here(); time.sleep(1)
    check("one that works opens with nothing else shown, its name said", [h for h in got()[0] if h != "opening"] == [""] and any("Kettle log" in t for t in got()[1]), got())
    kin.js(f"await openApp({fine}); return ''"); time.sleep(.5)
    check("opened again where it stands, the flock is not left waiting for it", kin.js("return String(!!Made.front() && !Made.coming() && !document.body.classList.contains('coming'))") == "true")
    kin.js("Made.close(); return ''"); time.sleep(1.2)

    kin.says[:] = [good]; kin.model.slow = 6
    kin.js(f"seen.length = says.length = 0; openApp({broken}); return ''")
    kin.wait(f"return String(offshoots.has({-broken}))", "true", 30); time.sleep(1.5); kin.shot("13-put-right-away")
    now = json.loads(kin.js("return JSON.stringify({ front: Made.front(), coming: document.body.className, line: document.querySelector('.offshoot-word').innerText, free: !composing.disabled })"))
    check("one that fails is seen to, then goes off with an offshoot, and the screen is theirs again", list(dict.fromkeys(got()[0])) == ["opening", "failed", ""] and not now["front"] and "coming" not in now["coming"] and now["free"], [got(), now])
    check("and they are told", any("didn't open properly" in t for t in got()[1]) and any("carry on" in t for t in got()[1]) and "Tea log" in now["line"].replace("\u00a0", " "), [got()[1], now])
    kin.js("document.body.classList.add('busy'); return ''")    # they are on something else
    said = mended(kin, broken)
    check("put right, it says it is ready and waits for them", said == "Ready to open" and kin.js("return String(Made.front())") == "0", said)
    kin.js(f"document.body.classList.remove('busy'); home({-broken}); return ''"); here(); time.sleep(.6)
    kept = json.loads(sqlite3.connect(kin.doors.dir / "kin.db").execute("SELECT body FROM docs WHERE id = ?", (broken,)).fetchone()[0])
    check("pressed, it opens, as it was put right", kin.js("return String(Made.front())") == str(broken) and "pour(3)" not in kept["html"] and kept["looked"] is True, kept)
    kin.js("Made.close(); return ''"); time.sleep(1.2); kin.model.slow = 0

    kin.says[:] = ["<!doctype html><html><body></body></html>"] * 3
    kin.js(f"openApp({blank}); return ''")
    kin.wait("return stage.innerText", lambda t: "Night sea" in t.replace("\u00a0", " "), 90)
    check("one that cannot be put right lets go, and kin says so", kin.js(f"return String(offshoots.has({-blank}) || !!Made.front())") == "false")


def questions_stay():
    """what an app asks for is asked where a press answers it, whatever is fading as it comes; and what kin says of an app outlives their going to another app and back"""
    kin = Kin(models=[{"name": "gemma4:12b", "size": 8_100_000_000, "capabilities": ["completion"]}]).open()
    page = """<!doctype html><html class="scene"><body><h1>Tones</h1><p id="n">quiet</p><script>fetch("http://127.0.0.1:9/a").then(() => 0, (e) => { n.textContent = e.message; });</script></body></html>"""
    n = app_in(kin, "Tones", page, looked=False)
    kin.js(f"await present([{{ type: 'say', text: 'Three cups today.' }}]); recede(); openApp({n}); return ''")
    kin.wait("return String(!!stage.querySelector('form.ask'))", "true", 20); time.sleep(1.5)
    check("a question that comes as an answer fades is not swept away with it", kin.js("return String(!!stage.querySelector('form.ask') && document.body.classList.contains('asking') && !stage.classList.contains('out'))") == "true", kin.stage())
    kin.js("elsewhere = true; cameBack(); return ''"); time.sleep(1.2)
    check("gone to another app and back, what kin is doing is still said", "Tones" in kin.js("return noteEl.textContent"), kin.js("return noteEl.textContent"))
    kin.page.press(*json.loads(kin.js("const r = stage.querySelector('form.ask button').getBoundingClientRect(); return JSON.stringify([r.left + r.width / 2, r.top + r.height / 2])"))); time.sleep(1)
    lent = sqlite3.connect(kin.doors.dir / "kin.db").execute("SELECT body FROM docs WHERE kind = 'lent' AND of = ?", (n,)).fetchall()
    check("and a press on its Yes is a yes", len(lent) == 1 and "127.0.0.1" in lent[0][0], [lent, kin.stage()])
    kin.js("Made.close(); return ''"); time.sleep(1.2)
    slow = """<!doctype html><html class="sheet"><body><button id="go">Play</button><p id="n">quiet</p><script>go.onclick = () => fetch("http://127.0.0.1:9/b").then(() => 0, (e) => { n.textContent = /not want|asked/.test(e.message) ? "refused" : "tried"; });
        kin.check("plays", async (t) => { await t.press("Play"); await t.until(() => n.textContent === "tried", "it was reached for"); });</script></body></html>"""
    n = app_in(kin, "Slow tones", slow, looked=False); kin.model.heard.clear()
    kin.js(f"openApp({n}); return ''"); kin.wait("return String(!!stage.querySelector('form.ask'))", "true", 20); time.sleep(17)
    check("a question waits for as long as they take to read it", kin.js("return String(!!stage.querySelector('form.ask'))") == "true")
    kin.page.press(*json.loads(kin.js("const r = stage.querySelector('form.ask button').getBoundingClientRect(); return JSON.stringify([r.left + r.width / 2, r.top + r.height / 2])")))
    kin.wait("return String(!!Made.front() && !Made.coming())", "true", 30)
    check("and the wait is not held against the app", kin.js("return String(Made.front())") == str(n) and not [m for m in kin.model.heard if "Your page was run" in m], kin.stage())


def presses_land():
    """a real press, held as long as a finger holds it, is one click: also on a button whose words are written on every frame"""
    kin = Kin(models=[{"name": "gemma4:12b", "size": 8_100_000_000, "capabilities": ["completion"]}]).open()
    page = """<!doctype html><html class="scene"><body><style>button{position:fixed;left:200px;width:120px;height:60px}</style>
        <button id="still" style="top:120px">Still</button><button id="words" style="top:220px">Play</button><button id="inside" style="top:320px"><b>Play</b></button>
        <button id="off" style="top:420px" disabled>Off</button><script>const got = { still: 0, words: 0, inside: 0, off: 0 };
        for (const k in got) document.getElementById(k).onclick = () => { got[k]++; parent.postMessage({ got: { ...got } }, "*"); };
        (function again() { words.textContent = "Play"; inside.innerHTML = "<b>Play</b>"; requestAnimationFrame(again); })()</script></body></html>"""
    db = sqlite3.connect(kin.doors.dir / "kin.db")
    app = db.execute("INSERT INTO docs(kind, body) VALUES ('app', ?)", (json.dumps({"title": "Presses", "html": page, "want": "buttons", "data": [], "looked": True}),)).lastrowid; db.commit()
    kin.js(f"window.got = {{}}; addEventListener('message', (e) => {{ if (e.data && e.data.got) got = e.data.got; }}); await openApp({app}); await new Promise((r) => setTimeout(r, 3500)); return ''")
    for y in (150, 250, 350, 450) * 2: kin.page.press(260, y); time.sleep(.3)
    got = json.loads(kin.js("return JSON.stringify(got)"))
    check("every press is one click, and a button that is off has none", got == {"still": 2, "words": 2, "inside": 2, "off": 0}, got)


def ready_when_it_says_so():
    """a picture made to go with an answer is tried before its offshoot says it is ready, put right there, and opens at once"""
    kin = Kin(models=[{"name": "gemma4:12b", "size": 8_100_000_000, "capabilities": ["completion"]}]).open()
    good = '<!doctype html><html class="sheet"><body><h1>The Moon and the sea</h1><p>Two bulges, one each side.</p></body></html>'
    words = "The Moon pulls the sea into two bulges, one facing it and one on the far side. As the Earth turns beneath them, each coast passes through both, so it has two high tides a day."
    kin.js("""window.says = []; new MutationObserver(() => { const t = noteEl.textContent.replaceAll('\u00a0', ' '); if (says[says.length - 1] !== t) says.push(t); }).observe(noteEl, { childList: true, subtree: true, characterData: true }); return ''""")
    kin.says[:] = [json.dumps({"action": "make", "text": words, "title": "Tides", "brief": "the Earth, the Moon and the two bulges"}), good.replace("</body>", "<script>pour(3)</script></body>"), good]
    kin.ask("show me how tides work")
    check("the words are there while the picture is made", "two high tides" in kin.stage()["text"] and kin.js("return String(offshoots.size)") == "1", kin.stage())
    kin.js("says.length = 0; stage.replaceChildren(document.createElement('p')); document.body.classList.add('busy'); return ''")      # they are on something else
    kin.wait("return String([...offshoots.values()].some((s) => s.blocks))", "true", 60)
    kept = json.loads(sqlite3.connect(kin.doors.dir / "kin.db").execute("SELECT body FROM docs WHERE kind = 'app'").fetchone()[0])
    check("it says it is ready once it has been tried and put right", kept["looked"] is True and "pour(3)" not in kept["html"], kept)
    kin.js("document.body.classList.remove('busy'); home([...offshoots.keys()][0]); return ''")
    kin.wait("return String(!!Made.front() && !Made.coming())", "true", 20)
    said = json.loads(kin.js("return JSON.stringify(says)"))
    check("and opens with no trying out to wait for", not any("Trying" in t for t in said) and any("Opening" in t for t in said), said)


def app_in(kin, title, page, looked=True, lent=()):
    """an app of theirs in the store, let use what it is lent: its number"""
    db = sqlite3.connect(kin.doors.dir / "kin.db")
    n = db.execute("INSERT INTO docs(kind, body) VALUES ('app', ?)", (json.dumps({"title": title, "html": page, "want": title, "data": [], "looked": looked}),)).lastrowid
    db.commit(); db.close()
    for what in lent: kin.doors.call("lend", app=n, what=what)
    return n


KETTLE = """<!doctype html><html class="sheet"><body><style>#add { position: fixed; left: 200px; top: 200px; width: 120px; height: 40px }</style><h1>Kettle log</h1><input id="who" placeholder="Who"><button id="add">Add a cup</button><button id="less">Take one off</button><p id="n">0 cups</p><script>
    kin.data.cups ||= 0; const show = () => { n.textContent = kin.data.cups + " cups"; kin.save(kin.data); };
    add.onclick = () => { ADDS; show(); }; less.onclick = () => { kin.data.cups--; show(); };
    kin.check("counts a cup", async (t) => { await t.type("Who", "Sam"); await t.press("Add a cup"); await t.press("Add a cup"); await t.sees("2 cups"); });
    kin.check("takes one off", async (t) => { kin.data.cups = 2; await t.press("#less"); await t.until(() => kin.data.cups === 1, "one cup is left"); });
    show();</script></body></html>"""


def opened(kin, title, page, mended, stays=.5):
    """a new app opened, the maker answering with this one mended: what the maker was told was wrong, whether it stands, what it keeps"""
    kin.model.heard.clear(); kin.model.pages[:] = [mended, "It shows a log. finished"]
    n = app_in(kin, title, page, looked=False)
    kin.js(f"openApp({n}); return ''")
    kin.wait(f"return String(!!Made.front() && !Made.coming())", "true", 60)      # one put right comes home to an empty screen by itself
    time.sleep(stays)
    told = [m for m in kin.model.heard if "Your page was run" in m]
    frame = kin.js("return document.querySelector('#scene iframe.app:not(.unseen)') ? 'there' : 'none'")
    kept = kin.js(f"return JSON.stringify(await vow.app_data({n}))")
    kin.js("Made.close(); return ''"); time.sleep(1)
    return told, frame, kept


def apps_proved():
    """an app is used as a person would before they get it: one that runs and does not do its job goes back to be put right"""
    kin = Kin(models=[{"name": "gemma4:12b", "size": 8_100_000_000, "capabilities": ["completion"]}]).open()
    works, idle = KETTLE.replace("ADDS", "kin.data.cups++"), KETTLE.replace("ADDS", "kin.data")
    told, frame, kept = opened(kin, "Kettle log", works, works)
    check("an app that does its job goes back to nobody", not told and frame == "there", told)
    check("and trying it left nothing in what it keeps", "cups\\\":2" not in kept and "cups\\\":1" not in kept, kept)
    told, frame, _ = opened(kin, "Tea log", idle, works)
    check("one that runs without an error and does nothing is put right before they get it", len(told) == 1 and "counts a cup" in told[0] and '2 cups' in told[0] and frame == "there", told and told[0][-900:])
    stuck = idle.replace("cups === 1", "cups === 9")
    n = app_in(kin, "Stuck log", stuck, looked=False); kin.model.pages[:] = [idle, stuck, stuck]
    kin.js(f"openApp({n}); return ''"); kin.wait("return String(!!Made.front() && !Made.coming())", "true", 60)
    kept = json.loads(sqlite3.connect(kin.doors.dir / "kin.db").execute("SELECT body FROM docs WHERE id = ?", (n,)).fetchone()[0])
    check("one that never passes them all is opened and kept at its best", "cups === 1," in kept["html"] and kept["looked"] is True and kin.js("return String(Made.front())") == str(n), [kept["looked"], kept["html"][-400:]])
    kin.js("Made.close(); return ''"); time.sleep(1)
    told, *_ = opened(kin, "Cup log", works.replace("kin.check(", "(() => {})("), works, 9)
    check("one with no checks of its own is not kept from them, and is asked for them once it is open", len(told) == 1 and "no checks" in told[0], told and told[0][-300:])
    garbled = works.replace('"one cup is left"); });', '""); return false;}, ""); });')
    told, frame, kept = opened(kin, "Mug log", garbled, works, 9)
    check("a check that cannot be read never stops the app: it opens, and only its checks are asked for again", len(told) == 1 and "could not be read" in told[0] and frame == "there", told and told[0][told[0].index("Your page was run"):][:400])
    n = app_in(kin, "Full log", works, looked=False); kin.doors.call("app_save", id=n, data='{"cups": 7}')
    kin.model.heard.clear(); kin.js(f"openApp({n}); return ''"); kin.wait("return String(!!Made.front() && !Made.coming())", "true", 60)
    check("its checks begin with nothing kept, whatever they have put in theirs", not [m for m in kin.model.heard if "Your page was run" in m] and '7' in kin.js(f"return await vow.app_data({n})"), kin.js(f"return await vow.app_data({n})"))
    kin.js("Made.close(); return ''"); time.sleep(1)


def checks_press():
    """a check uses a page only as a person could: Enter as it is pressed, the first of two things of one name, nothing pressed through another"""
    kin = Kin(models=[{"name": "gemma4:12b", "size": 8_100_000_000, "capabilities": ["completion"]}]).open()
    works = KETTLE.replace("ADDS", "kin.data.cups++")
    enter = {"keydown": "add.addEventListener('keydown', (e) => { if (e.key === 'Enter') pour(); })", "keypress": "add.onkeypress = (e) => { if (e.keyCode === 13) pour(); }", "a form": "add.form.onsubmit = (e) => { e.preventDefault(); pour(); }"}
    for how, code in enter.items():
        page = f"""<!doctype html><html class="sheet"><body>{"<form>" if how == "a form" else ""}<input id="add" placeholder="Tea">{"</form>" if how == "a form" else ""}<ol id="l"></ol><script>const pour = () => {{ l.append(Object.assign(document.createElement("li"), {{ textContent: "One " + add.value }})); }}; {code};
            kin.check("adds a tea", async (t) => {{ await t.type("Tea", "Assam"); await t.key("Enter"); await t.sees("One Assam"); }});</script></body></html>"""
        told, *_ = opened(kin, f"Teas by {how}", page, works)
        check(f"Enter is pressed as a person presses it, heard by {how}", not told, told and told[0][told[0].find('it reported'):][:700])
    page = """<!doctype html><html class="sheet"><body><input id="one" placeholder="One"><input id="two" placeholder="Two"><p id="says"></p><script>
        one.onblur = () => { says.textContent += "left " + one.value; }; addEventListener("keydown", (e) => { if (e.metaKey && e.key === "z") says.textContent += " undone"; });
        kin.check("leaves a field, and takes it back", async (t) => { await t.type("One", "tea"); await t.press("Two"); await t.sees("left tea"); await t.key("Meta+z"); await t.sees("undone"); });</script></body></html>"""
    told, *_ = opened(kin, "Fields", page, works)
    check("a field knows when it is left, and a shortcut is one", not told, told and told[0][told[0].find('it reported'):][:700])
    told, *_ = opened(kin, "Two adds", works.replace("kin.data.cups++", "kin.data").replace("Take one off", "Add a cup"), works)
    check("of two things with the same words the first is pressed, and that is said", told and "the first of 2 of that name" in told[0], told and told[0][-600:])
    covered = works.replace("</h1>", "</h1><div style='position:fixed;inset:0'></div>")
    told, *_ = opened(kin, "Mug log", covered, works)
    check("a button that something lies over cannot be pressed, and that is told", told and "lies over it" in told[0], told and told[0][-600:])


def apps_use_models():
    """an app lent the model has what kin has of it: a shape, a conversation as it comes, and an agent with the app's own tools"""
    kin = Kin(models=[{"name": "gemma4:12b", "size": 8_100_000_000, "capabilities": ["completion"]}]).open()
    page = """<!doctype html><html class="sheet"><body><h1>Asks</h1><script>(async () => { const o = {}, t = async (n, f) => { try { o[n] = await f(); } catch (x) { o[n] = "no: " + x.message; } };
        await t("plain", () => kin.think("Say hello"));
        await t("shape", () => kin.think("A tea", { system: "You know tea.", json: { name: "", grams: 0 } }));
        const came = []; await t("stream", () => kin.think("", { messages: [{ role: "user", text: "One" }, { role: "assistant", text: "Two" }, { role: "user", text: "Three" }], on: (x) => came.push(x) })); o.came = came;
        const used = []; await t("agent", () => kin.agent({ goal: "Weigh the tea", tools: { weigh: { about: "weighs a tea", input: { tea: "Assam" }, run: async ({ tea }) => { used.push(tea); return { grams: 12 }; } } } })); o.used = used;
        await t("other", () => kin.think("Hi", { model: "ollama:gemma4:12b" })); parent.postMessage({ asks: o }, "*"); })()</script></body></html>"""
    kin.says[:] = ["Hello there.", "Sure! It is Assam.", 'Here: ```json\n{"name": "Assam", "grams": 12}\n```', "Four", '{"tool": "weigh", "input": {"tea": "Assam"}}', '{"done": "12 grams"}', "Hi."]
    n = app_in(kin, "Asks", page, lent=["model"])
    kin.js(f"window.got = null; addEventListener('message', (e) => {{ if (e.data && e.data.asks) got = e.data.asks; }}); openApp({n}); return ''")
    asked = kin.wait("return String(!!document.querySelector('#stage form.ask') || !!got)", "true")
    question = kin.stage()["text"]
    kin.js("document.dispatchEvent(new Event('kin:later')); return ''")
    kin.wait("return String(!!got)", "true"); got = json.loads(kin.js("return JSON.stringify(got || {})"))
    check("an app hears the model's words", got.get("plain") == "Hello there.", got)
    check("an answer in the wrong shape is asked for again, and comes as the thing itself", got.get("shape") == {"name": "Assam", "grams": 12}, got)
    check("a conversation goes whole, and the answer is seen as it is written", got.get("stream") == "Four" and got.get("came")[-1:] == ["Four"] and any('"Two"' in h and "Three" in h for h in kin.model.heard), got)
    check("an agent uses the app's own tool and answers from it", got.get("agent") == "12 grams" and got.get("used") == ["Assam"] and any("grams" in h and "weigh gave" in h for h in kin.model.heard), got)
    check("another of their models is a question of its own, and a no is a no", "any of your models" in question and got.get("other", "").startswith("no:"), [question, got])


def not_working():
    """they say an app is not working: what they did and what came of it goes to the maker, and the one put right takes its place"""
    kin = Kin(models=[{"name": "gemma4:12b", "size": 8_100_000_000, "capabilities": ["completion"]}]).open()
    works, idle = KETTLE.replace("ADDS", "kin.data.cups++"), KETTLE.replace("ADDS", "console.log('pouring', kin.data.cups)")
    n = app_in(kin, "Kettle log", idle)
    kin.js(f"await openApp({n}); return ''"); kin.wait("return String(!!Made.front() && !Made.coming())", "true"); time.sleep(1)
    kin.shot("16-not-working-0")
    x, y = json.loads(kin.js("const r = document.querySelector('#scene iframe.app').getBoundingClientRect(); return JSON.stringify([r.left, r.top])"))
    kin.page.press(x + 250, y + 220)
    time.sleep(1)
    kin.model.heard.clear(); kin.model.pages[:] = [works]
    kin.js("document.getElementById('amiss').click(); return ''")
    kin.wait("return String(!!document.querySelector('#stage form.ask'))", "true"); time.sleep(.8); kin.shot("16-not-working-1")
    check("kin asks what they expected", "What isn't working?" in kin.stage()["text"], kin.stage())
    kin.js("const i = document.querySelector('#stage form.ask input'); i.value = 'the cups never go up'; document.querySelector('#stage form.ask').requestSubmit(); return ''")
    kin.wait(f"return String(offshoots.has({-n}) && !!Made.front())", "true", 10); time.sleep(1.5); kin.shot("16-not-working-2")
    check("it is put right by an offshoot, the one they have still in their hands", kin.js("return String(!!document.querySelector('#scene iframe.app:not(.unseen)') && !Made.coming())") == "true")
    kin.wait("return String(noteEl.textContent.replaceAll('\u00a0', ' ').includes('should work now'))", "true", 60)
    told = "\n".join(json.loads(m)["messages"][-1]["content"] if isinstance(json.loads(m)["messages"][-1]["content"], str) else m for m in kin.model.heard)
    for what, words in {"their own words": "the cups never go up", "what they pressed": 'they pressed <button#add> "Add a cup"', "that nothing came of it": "none of its words, fields or data changed",
                        "what the page wrote down": "console.log: pouring 0", "what a fresh copy fails at": 'check "counts a cup" failed', "what it keeps": '"cups":'}.items():
        check(f"the maker is told {what}", words in told, told[:3000])
    kept = json.loads(sqlite3.connect(kin.doors.dir / "kin.db").execute("SELECT body FROM docs WHERE id = ?", (n,)).fetchone()[0])
    check("the one put right is kept, and stands in its place", "cups++" in kept["html"] and kin.js("return String(document.querySelectorAll('#scene iframe.app:not(.unseen)').length)") == "1" and not json.loads(kin.js("return String(Made.coming())")), kept["html"][:200])
    time.sleep(1.5); kin.shot("16-not-working-3")
    kin.js("document.getElementById('amiss').click(); return ''"); kin.wait("return String(!!document.querySelector('#stage form.ask'))", "true")
    kin.js("document.dispatchEvent(new Event('kin:later')); return ''"); time.sleep(.6)
    check("not now, and it is as it was", kin.js("return String(offshoots.size > 0 || document.body.classList.contains('asking'))") == "false")


def an_offshoot_tells():
    """an offshoot at work says what it is really doing, one thing after another, and its flock keeps time"""
    kin = Kin(models=[{"name": "gemma4:12b", "size": 8_100_000_000, "capabilities": ["completion"]}]).open()
    db = sqlite3.connect(kin.doors.dir / "kin.db")
    out = db.execute("INSERT INTO docs(kind, body) VALUES ('away', ?)", (json.dumps({"state": json.dumps({"outcome": "mend the kettle log", "active": True}), "growing": ""}),)).lastrowid
    db.commit(); db.close()
    kin.js(f"""window.lines = []; new MutationObserver(() => {{ const d = document.querySelector('.offshoot-word .doing')?.dataset.words; if (d && lines[lines.length - 1] !== d) lines.push(d); }})
        .observe(document.body, {{ subtree: true, childList: true, attributes: true, attributeFilter: ['data-words'] }});
        Doing.began = performance.now() - 70000; away({out}, {{ type: 'working', doing: 'make', text: 'Making kettle log', jobs: [987] }}); return ''""")
    news = lambda **m: kin.page.send({"push": json.dumps({"job": 987, **m})})
    time.sleep(2.5)
    news(part="Laying it out", like="put"); time.sleep(1); [(news(so_far=f"about {n} lines"), time.sleep(.5)) for n in range(40, 340, 20)]; time.sleep(8)
    kin.shot("12-offshoot-tells")
    lines = json.loads(kin.js("return JSON.stringify(lines)"))
    check("an offshoot says its step, not its name again, then the part it is at, how much, and how long in all", [l for l in ["Thinking it through", "Laying it out"] if l in lines] == ["Thinking it through", "Laying it out"] and any(l.startswith("About ") for l in lines) and any(l.startswith("1 min") and l.endswith("so far") for l in lines) and not any("ettle" in l for l in lines), lines)
    check("and keeps each long enough to be read, however fast the work goes", len(lines) <= 8 and not any(a.startswith("About ") and b.startswith("About ") for a, b in zip(lines, lines[1:])), lines)
    kin.js(f"stopAway({out}); await new Promise((r) => setTimeout(r, 2500)); return ''")
    after = json.loads(kin.js("const n = lines.length; await new Promise((r) => setTimeout(r, 6000)); return JSON.stringify([n, lines.length, document.querySelectorAll('.offshoot-word, .offshoot').length])"))
    check("stopped, it is gone and says no more", after[0] == after[1] and after[2] == 0, after)


def a_page_with_nothing_in_it():
    """a page that shows nothing goes back to the maker; one that still does is said, never opened; and it is looked at by a model that sees"""
    kin = Kin(models=[{"name": "gemma4:12b", "size": 8_100_000_000, "capabilities": ["completion"]}, {"name": "sees:4b", "size": 3_000_000_000, "capabilities": ["completion", "vision"]}]).open()
    kin.said()
    make = json.dumps({"action": "make", "title": "Night sea", "brief": "a dark sea, on and on"})
    page = lambda sets: f'<!doctype html><html class="scene"><body><script>kin.shader(`void main(){{vec3 c=vec3(gl_FragCoord.xy/size,1.);{sets}}}`);</script></body></html>'
    blank, right = page("kFilm(c);"), page("color=vec4(kFilm(c),1.);")
    now = lambda: json.loads(kin.js("""const f = [...document.querySelectorAll('#scene iframe')]; return JSON.stringify({ front: Made.front(), seen: f.filter((e) => !e.classList.contains('unseen')).length, busy: Made.busy(), text: document.getElementById('stage').textContent });"""))
    def settled(done, limit=70):
        for _ in range(limit * 2):
            got = now()
            if done(got): return got
            time.sleep(0.5)
        return got
    kin.says[:] = [make]; kin.model.pages[:] = [blank, right, "It shows a sea of colour. finished"]
    kin.js("go({ text: 'make me a night sea' }); return ''")
    got = settled(lambda g: g["seen"] and not g["busy"])
    check("a page that shows nothing is put right before it opens", got["seen"] == 1 and any("nothing can be seen" in h for h in kin.model.heard), got)
    looks = [json.loads(h)["model"] for h in kin.model.heard if "image_url" in h]
    check("and is looked at by a model that sees", looks and set(looks) == {"sees:4b"}, [json.loads(h)["model"] for h in kin.model.heard])
    kin.js("Made.close(); return ''")
    kin.model.pages[:] = [blank]
    kin.js("go({ text: 'make me another one' }); return ''")
    got = settled(lambda g: "came out blank" in g["text"])
    check("one that never shows anything is said, and not opened", "Night sea came out blank" in got["text"] and not got["front"] and not got["seen"], got)
    kin.says[:] = [json.dumps({"action": "say", "text": "No, it was blank."})]; kin.model.heard.clear()
    kin.ask("did it open?")
    check("and kin knows they never had it", any("came out blank" in h for h in kin.model.heard), len(kin.model.heard))


def keys_saved():
    """a wrong key is refused and the one before it stays; one at an address of their own is kept, and gives kin a model"""
    k = Kin(OPENAI_API_KEY="the-old-key")
    kept = lambda: subprocess.run(["/usr/bin/security", "find-generic-password", "-s", "vow", "-a", "OPENAI_API_KEY", "-w"], env={**os.environ, "HOME": k.home}, capture_output=True, text=True).stdout.strip()
    r = json.loads(k.door("set_model_key", provider="openai", value="a-wrong-key"))
    if r["short"] == "Key refused":     # it was asked; with no network it can't be, and the key is kept, saying so
        check("a key a provider refuses is not kept, and says why", not r["kept"] and "didn't take the key" in r["said"] and kept() == "the-old-key", r)
    else: check("with no network a key is kept, saying it wasn't tried", r["kept"] and "couldn't reach" in r["said"], r)
    k.door("set_address", provider="openai", url=f"{k.url}/v1")
    r = json.loads(k.door("set_model_key", provider="openai", value="for-their-own-service"))
    check("one for their own address is kept", r["kept"] and r["short"] == "Key saved" and kept() == "for-their-own-service", r)
    check("a key can be taken out", k.door("drop_model_key", provider="openai") and kept() == "" and not json.loads(k.door("settings"))["keys"]["openai"])


PASTE = """const t = new DataTransfer(); t.setData("text/plain", KEY);
    document.getElementById("compose").dispatchEvent(new ClipboardEvent("paste", { clipboardData: t, bubbles: true, cancelable: true }));"""


def first_opening():
    """a key pasted at the first opening: never seen, tried, whose it is told by its shape, and what kin can do said with
    a few things to begin with"""
    kin = Kin()
    kin.open(); kin.said()
    text = lambda: kin.js("return document.getElementById('stage').textContent")
    paste = lambda key: kin.js(PASTE.replace("KEY", json.dumps(key)) + " return document.getElementById('compose').value + document.getElementById('echo').textContent")
    answers = lambda **r: kin.instead.update(first_key=r)
    until = lambda some, limit=12: some in kin.wait(f"return document.getElementById('stage').textContent.includes({json.dumps(some)}) ? {json.dumps(some)} : document.getElementById('stage').textContent", some, limit)
    answers(kept=False, short="Key refused", said="Anthropic didn't take the key. Check it was copied whole.")
    seen = paste("sk-ant-made-up-for-a-test")
    check("a pasted key is dots from its first frame", seen == "•" * 18, seen)
    check("whose it is is told by its shape", until("That's an Anthropic key"), text())
    check("one refused is said, and what became of it", until("didn't take the key") and until("I haven't kept it"), text())
    check("and it is still asking", kin.stage()["setup"][0]["need"] == "assistant")
    kin.shot("12-refused")
    paste("zz-0123456789-abcdefghij-0123456789")
    check("a key with no shape kin knows: it asks whose", until("Whose key is that?"), text())
    answers(kept=True, short="No credit", said="The key is right, but its SubQ account has no credit. Add some there.")
    kin.js("[...document.querySelectorAll('.first .try button')].at(-1).click(); return ''")
    check("told whose, it is tried with them", until("has no credit") and list(kin.asked[-1].values()) == ["subq", "zz-0123456789-abcdefghij-0123456789"], [text(), kin.asked])
    del kin.instead["first_key"]
    kin.door("set_address", provider="openai", url=f"{kin.url}/v1")   # its own service, so nothing leaves this Mac
    kin.says[:] = [json.dumps({"action": "say", "text": "Started."})]
    kin.js("const c = document.getElementById('compose'); c.value = 'sk-made-up-for-a-test-too'; c.dispatchEvent(new Event('input')); document.getElementById('composer').requestSubmit(); return ''")
    check("typed and sent, a key is taken the same way, and kin is ready", until("I'm ready"), text())
    can = json.loads(kin.js("return JSON.stringify([...document.querySelectorAll('.first .can li')].map((e) => [e.querySelector('.t').textContent, e.className.includes('no')]))"))
    check("what it can do now is told as it is", can == [["Think", False], ["Make pictures", False], ["Talk out loud", True]] or can == [["Think", False], ["Make pictures", True], ["Talk out loud", True]], can)
    kin.shot("13-ready")
    check("it thinks with their model", json.loads(kin.door("settings"))["name"] == "openai:gpt-6.2-sol", kin.door("settings"))
    check("then a few things to begin with", until("What shall we do first?") and "Start a shopping list" in text(), text())
    kin.shot("14-to-begin")
    check("the key was never said, or kept as words", kin.js("return String(spoken.some((s) => s.includes('sk-')))") == "false" and b"sk-made-up" not in b"".join(p.read_bytes() for p in kin.doors.dir.glob("kin.db*")))
    kin.js("document.querySelector('.first .try button').click(); return ''")
    check("one pressed is asked", until("Started."), text())


def getting_this_mac():
    """the model for this Mac: chosen, followed, and let go for a key"""
    kin = Kin().open(); kin.said()
    kin.instead.update(get_here=True, here={"state": "downloading", "going": "Getting my model, 3.2 of 16.1 GB"})
    kin.js("""stage.replaceChildren(First.hello({ said: "Hello, I'm kin.", text: "I need a model to think with.", mac: "Gemma 4 26B", size: "16.1 GB" })); await new Promise((r) => setTimeout(r, 1500)); return ''""")
    got = kin.stage()["text"]
    check("the two ways to have a model are given", "Use this Mac" in got and "Gemma 4 26B, 16.1 GB" in got and "Use a key" in got, got)
    kin.shot("15-two-ways")
    kin.js("document.querySelector('.first .two button').click(); return ''")
    kin.wait("return (document.getElementById('going') || {}).textContent || ''", "Getting my model, 3.2 of 16.1 GB")
    check("how far it has got is in the middle", kin.js("return document.getElementById('going').textContent") == "Getting my model, 3.2 of 16.1 GB")
    kin.shot("16-getting")
    kin.instead["first_key"] = {"kept": True, "short": "Connected", "said": ""}
    kin.js(PASTE.replace("KEY", '"AIza-made-up-for-a-test"') + " return ''")
    kin.wait("return String(document.getElementById('stage').textContent.includes('Google said yes'))", "true")
    kin.instead["here"] = {"state": "ready", "has": True}
    kin.js("await new Promise((r) => setTimeout(r, 2500)); return ''")
    check("a key given meanwhile is what it thinks with, and the wait ends", "live on this Mac" not in kin.stage()["text"], kin.stage())


def no_environment_keys():
    # ---- a key in the environment is never used: the app takes them all out before kin starts ----
    at = Path(tempfile.mkdtemp(prefix="kin-sh-"))
    shutil.copy(HERE / "kin.sh", at); (at / "grow.sh").write_text("#!/bin/sh\n"); (at / "grow.sh").chmod(0o755)
    (at / "kin").write_text("#!/bin/sh\nenv > seen\n"); (at / "kin").chmod(0o755)
    subprocess.run(["/bin/sh", "kin.sh", str(at / "kin")], cwd=at, env={**os.environ, "OPENAI_API_KEY": "x", "GEMINI_API_KEY": "x", "ANTHROPIC_API_KEY": "x", "VOW_DECIDE_KEY": "x"})
    seen = [l.split("=")[0] for l in (at / "seen").read_text().splitlines()]
    check("no key from the environment reaches kin", "PATH" in seen and not [n for n in seen if n.endswith("_API_KEY") or n == "VOW_DECIDE_KEY"], seen)


def what_kin_knows():
    """the settings list what they asked kin always to do and what it knows of them; one press forgets a line, and brings it back"""
    kin = Kin(models=[{"name": "gemma4:12b", "size": 8_100_000_000, "capabilities": ["completion"]}]).open()
    kin.js("Settings.open('memory'); return ''"); kin.wait("return String(!!document.getElementById('s-rules').textContent.trim())", "true")
    lists = lambda: json.loads(kin.js("""const at = (id) => [...document.querySelectorAll(`#${id} .row`)].map((r) => [r.querySelector('b').textContent, r.querySelector('.what span').textContent, r.querySelector('button').textContent]);
        return JSON.stringify({ rules: at('s-rules'), facts: at('s-facts'), more: [...document.querySelectorAll('#s-facts > button')].map((b) => b.textContent), says: document.getElementById('s-rules').textContent })"""))
    r = lists(); check("with nothing kept, it says how to give kin a rule", not r["rules"] and "from now on" in r["says"], r)
    kin.shot("20-memory-empty")
    db = lambda q, *a: (lambda c: (c.execute(q, a).fetchall(), c.commit(), c.close())[0])(sqlite3.connect(kin.doors.dir / "kin.db"))
    put = lambda fact, **more: db("INSERT INTO docs(kind, body) VALUES ('about', ?)", json.dumps({"fact": fact, "from": "told", "on": "2026-12-14", "source": "", **more}))
    for i in range(12): put(f"Has been to {['Oslo', 'Porto', 'Ghent', 'Turin', 'Bergen', 'Cork', 'Lyon', 'Malmo', 'Vigo', 'Basel', 'Split', 'Riga'][i]}")
    put("Likes jazz", **{"from": "guessed"})
    put("When asked for a recipe, give metric amounts and the oven in Celsius", rule=True)
    put("Keep answers short", rule=True)
    kin.js("Settings.load(); return ''"); kin.wait("return String(document.querySelectorAll('#s-rules .row').length)", "2")
    r = lists(); check("rules stand first, apart from the rest", [x[0] for x in r["rules"]] == ["Keep answers short", "When asked for a recipe, give metric amounts and the oven in Celsius"], r)
    check("each says how kin knows it, and when", r["rules"][0][1].startswith("You told me, 14 December") and r["facts"][0][:2] == ["Likes jazz", "My guess, 14 December"] or r["facts"][0][1].startswith("My guess"), r)
    check("a long list is short until it is asked for", len(r["facts"]) == 8 and r["more"] == ["Show all 13"], r)
    kin.shot("20-memory")
    kin.js("document.querySelector('#s-facts > button').click(); return ''"); check("and then whole", len(lists()["facts"]) == 13, lists())
    now = kin.js("document.querySelector('#s-rules .row button').click(); return document.querySelector('#s-rules .row').className"); check("Forget shows in the same moment", "gone" in now, now)
    left = lambda: db("SELECT count(*) FROM docs WHERE kind = 'about' AND body LIKE '%Keep answers short%'")[0][0]
    kin.wait("return String(document.querySelector('#s-rules .row button').disabled)", "false")
    r = lists(); check("it is forgotten, and its line offers the way back", left() == 0 and r["rules"][0][1:] == ["Forgotten", "Undo"], [left(), r])
    kin.shot("20-memory-forgotten")
    kin.js("document.querySelector('#s-rules .row button').click(); return ''"); kin.wait("return String(document.querySelector('#s-rules .row button').disabled)", "false")
    r = lists(); check("and it comes back", left() == 1 and r["rules"][0][2] == "Forget", [left(), r])
    kin.js("Settings.load(); document.querySelector('#s-rules .row button').click(); await new Promise((r) => setTimeout(r, 1500)); return ''")
    r = lists(); check("forgotten as the list is read again, it keeps its way back", left() == 0 and r["rules"][0][1:] == ["Forgotten", "Undo"], [left(), r])
    kin.js("document.querySelector('#s-rules .row button').click(); return ''"); kin.wait("return String(document.querySelector('#s-rules .row button').disabled)", "false")
    kin.instead["forget_fact"] = "false"
    kin.js("document.querySelector('#s-rules .row button').click(); return ''"); kin.wait("return String(document.querySelector('#s-rules .row button').disabled)", "false")
    r = lists(); check("one that could not be forgotten is put back, and said", "couldn" in r["rules"][0][1] and r["rules"][0][2] == "Forget", r)
    kin.js("document.querySelector('[data-theme=light]').click(); await new Promise((r) => setTimeout(r, 900)); return ''"); kin.shot("20-memory-light")
    kin.model.heard.clear(); kin.js("Settings.close && Settings.close(); return ''"); kin.ask("a recipe for flapjacks")
    said = json.loads(kin.model.heard[0])["messages"][-1]["content"] if kin.model.heard else ""
    check("every rule goes with what they say, right before it", "metric amounts" in said and "Keep answers short" in said and said.index("metric amounts") > said.index("About the person") and "documents" not in said[said.index("metric amounts"):].lower() and "They say: a recipe for flapjacks\n\n(Your reply is one JSON object" in said, said[-900:])
    check("only the nearest of what kin knows goes too, whole, with the way to the rest", said.count("Has been to") + said.count("Likes jazz") == 12 and "(1 more kept about them" in said, said[:1500])


def played(scenario):
    try: scenario()
    except Exception as e: check(scenario.__name__.replace("_", " "), False, repr(e))
    # its windows go with it: each draws a flock of its own, and thirty at once make the whole Mac slow
    for k in [k for k in Kin.all if k.by == threading.get_ident()]:
        Kin.all.remove(k); wrong.extend(l for l in k.logs if str(l).startswith("error")); k.close()


wrong = []
built()     # once, before they start together
SCENARIOS = [no_model, what_kin_knows, on_this_mac, with_a_key, all_there, levels, a_silent_model, a_garbled_reply, a_silent_decision_model, their_figures,  a_plan_used_up,  back_after_a_while,  list_claims,  nothing_lost,  taken_back, a_guess_is_not_shown, one_thing_done, said_as_kept, another_way, begun_once, a_stall_is_short, a_pin_looks, changed_by_the_item, a_long_list, an_offshoot_and_an_app, apps_opening, ready_when_it_says_so, questions_stay, presses_land, apps_proved, checks_press, apps_use_models, not_working, an_offshoot_tells, a_page_with_nothing_in_it, keys_saved, first_opening, getting_this_mac, no_environment_keys]
part, parts = (int(n) for n in (sys.argv[1] if "/" in (sys.argv[1:2] or [""])[0] else "1/1").split("/"))     # 2/3: the second third of them
with ThreadPoolExecutor(5 if parts == 1 else 2) as all_: list(all_.map(played, SCENARIOS[part - 1::parts]))
if failed:     # what the pages themselves said went wrong
    for l in wrong: print(f"     a page said {l}")
sys.exit(1 if failed else 0)
