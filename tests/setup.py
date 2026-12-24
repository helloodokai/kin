"""What kin says when something it needs isn't set up (ADR 0080), and the settings that put it right, through its real
page: no model, no image model, no classification model, no key for the voice, then each with one. No network and no
real key: the model is a stand-in, and a HOME of its own with a keychain of its own stands in for this Mac's.

  python3 tests/setup.py [pictures DIR]     # the scenarios run side by side, each with a kin and a stand-in of its own
"""
import json, os, shutil, sqlite3, subprocess, sys, tempfile, threading, time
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
    kin's next, the last of them for as long as it is asked; every small question gets "Hello." """
    def __init__(self, models=()):
        self.says = says = []
        self.heard = heard = []   # what kin's steps asked it
        self.busy = busy = []     # one taken for each of kin's steps that finds the model too busy
        class Asked(BaseHTTPRequestHandler):
            def send(self, o):
                self.send_response(200); self.end_headers(); self.wfile.write(json.dumps(o).encode())

            def do_GET(self):
                self.send({"models": list(models)} if self.path == "/api/tags" else {"data": [{"id": "gpt-6.2-sol"}]})

            def do_POST(self):
                q = json.loads(self.rfile.read(int(self.headers["Content-Length"])))
                if not q.get("stream"): return self.send({"choices": [{"message": {"role": "assistant", "content": "Hello."}, "finish_reason": "stop"}]})
                heard.append(json.dumps(q))
                if busy: busy.pop(); self.send_response(503); self.end_headers(); return
                self.send_response(200); self.send_header("Content-Type", "text/event-stream"); self.end_headers()
                for o in ({"choices": [{"delta": {"content": (says.pop(0) if len(says) > 1 else says[0]) if says else "Hello."}}]}, {"choices": [{"delta": {}, "finish_reason": "stop"}]}):
                    self.wfile.write(f"data: {json.dumps(o)}\n\n".encode())
                self.wfile.write(b"data: [DONE]\n\n")

            def log_message(self, *a): pass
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

    def __init__(self, models=(), **keys):
        self.model = StandIn(models)
        self.says, self.url = self.model.says, self.model.url
        env = {k: None for k in [*os.environ, "OPENAI_API_KEY", "GEMINI_API_KEY"] if k.endswith("_API_KEY") or k.startswith("VOW_")}
        self.home = home(**keys)
        self.doors = Doors({**env, "HOME": self.home, "OLLAMA_HOST": self.url})
        self.logs = []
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
            if got == want: return got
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
            setup: [...s.querySelectorAll(".setup")].map((e) => ({ need: e.dataset.need, text: e.querySelector("p").textContent, under: e.classList.contains("also") && e.getBoundingClientRect().height > 10, press: e.querySelector("button").textContent })) });"""))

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
    check("opened with no model, kin says what it needs", [s["need"] for s in got["setup"]] == ["assistant"] and "I'm kin" in got["text"] and "Settings, under Providers" in got["text"], got)
    kin.shot("1-no-model")
    for said in ("What's the weather tomorrow?", "and in Lisbon?", "ok"):
        got = kin.ask(said)
        check(f"asked “{said}”, it says so again", len(got["setup"]) == 1 and got["setup"][0]["need"] == "assistant" and not got["setup"][0]["under"], got)
    check("its button opens the providers", kin.press_setup() == "Providers")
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
    levels = lambda: kin.js("return [...document.querySelectorAll('#s-thinking button')].filter((b) => !b.hidden).map((b) => b.dataset.v).join()")
    check("an OpenAI model thinks low, medium or high", levels() == "low,medium,high", levels())
    kin.door("set_model", name="anthropic:claude-opus-5-6", thinking="high"); kin.js("await Settings.load(); return ''")
    check("so does one of Anthropic's, and it keeps what was chosen", levels() == "low,medium,high" and kin.js("return document.querySelector('#s-thinking [aria-pressed=true]').dataset.v") == "high" and kin.js("return String(document.getElementById('r-thinking').hidden)") == "false", levels())
    kin.door("set_model", name="openai:gpt-6.2-sol", thinking="low"); kin.js("await Settings.load(); return ''")
    kin.js("document.querySelector('[data-p=firecrawl]').closest('.provider').querySelector('button').click(); return ''")
    check("Firecrawl takes a key too", kin.js("return document.querySelector('.inside input').placeholder") == "Paste your Firecrawl key")
    kin.wait("return String([...document.querySelectorAll('.stands')].some((e) => e.textContent === 'Checking'))", "false", 30)
    stands = json.loads(kin.js("return JSON.stringify(Object.fromEntries([...document.querySelectorAll('.provider > button')].map((b) => [b.dataset.p, b.querySelector('.stands').textContent])))"))
    check("a key a provider won't take never says Connected", all(stands[p] in ("Key refused", "Not answering") for p in ("openai", "anthropic", "google", "subq")) and stands["typesafe"] == "Add a key", stands)
    kin.shot("7-refused")
    check("which kin this is stands above every tab, and who built it at the foot", kin.js("return document.getElementById('s-version').textContent.startsWith('kin ') + document.querySelector('#settings > .made').textContent") == "trueBuilt by Odokai")
    kin.js("""document.getElementById("cog").click(); await new Promise((r) => setTimeout(r, 600)); stage.replaceChildren(); localStorage.removeItem("kin-told"); document.hasFocus = () => true;
        dispatchEvent(new CustomEvent("kin:newer", { detail: "99.0.0" })); await new Promise((r) => setTimeout(r, 1200)); return ''""")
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


def a_long_list():
    """the main model is a box to type in: words narrow the list, the arrows and Enter choose, leaving it changes nothing"""
    kin = Kin(models=[{"name": n, "size": 8_100_000_000, "capabilities": ["completion"]} for n in ["gemma4:12b", *[f"model-{i}:{i}b" for i in range(10, 60)], "glm-5.3-flash:20b"]]).open()
    kin.js("Settings.open('models'); return ''")
    kin.wait("return document.getElementById('s-main').value", "glm-5.3-flash:20b")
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
    busy.extend([1] * 9); got = kin.ask("and now?"); check("one that stays busy is said, not asked for ever", "did not answer" in got["text"] and len(busy) >= 2, [got, len(busy)])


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
    kin.model.heard.clear(); kin.ask("what's a good tea for the evening?")
    check("kin knows that work is not done", any("Still being done by you" in h and "mend the kettle log" in h for h in kin.model.heard), len(kin.model.heard))
    kin.js(f"leaves({out}); window.early = ''; new MutationObserver(() => {{ early += document.getElementById('stage').textContent; }}).observe(document.getElementById('stage'), {{ childList: true, subtree: true, characterData: true }}); return ''")
    told = "I found what was wrong and put it right: the cups are counted again each morning now, and every one you add shows at once in the list, with the time beside it."
    kin.says[:] = [json.dumps({"action": "make", "text": told, "doc": app, "title": "Kettle log", "brief": "count the cups again each morning"}), page]
    kin.ask("the count is broken"); time.sleep(2)
    early = kin.js("return early"); check("words on a change are not said before it is made", "put it right" not in early, early)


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


def no_environment_keys():
    # ---- a key in the environment is never used: the app takes them all out before kin starts ----
    at = Path(tempfile.mkdtemp(prefix="kin-sh-"))
    shutil.copy(HERE / "kin.sh", at); (at / "grow.sh").write_text("#!/bin/sh\n"); (at / "grow.sh").chmod(0o755)
    (at / "kin").write_text("#!/bin/sh\nenv > seen\n"); (at / "kin").chmod(0o755)
    subprocess.run(["/bin/sh", "kin.sh", str(at / "kin")], cwd=at, env={**os.environ, "OPENAI_API_KEY": "x", "GEMINI_API_KEY": "x", "ANTHROPIC_API_KEY": "x", "VOW_DECIDE_KEY": "x"})
    seen = [l.split("=")[0] for l in (at / "seen").read_text().splitlines()]
    check("no key from the environment reaches kin", "PATH" in seen and not [n for n in seen if n.endswith("_API_KEY") or n == "VOW_DECIDE_KEY"], seen)


def played(scenario):
    try: scenario()
    except Exception as e: check(scenario.__name__.replace("_", " "), False, repr(e))


built()     # once, before they start together
with ThreadPoolExecutor(8) as all_: list(all_.map(played, [no_model, on_this_mac, with_a_key, all_there, a_long_list, an_offshoot_and_an_app, keys_saved, no_environment_keys]))
for k in Kin.all: k.close()
sys.exit(1 if failed else 0)
