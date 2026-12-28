"""Walk a journey: a long script of a person's day with kin, played live through kin's real page and program.

    VOWC=path/to/vowc.sh python3 journeys/journey.py saturday            # the whole journey
    VOWC=... python3 journeys/journey.py saturday 4-9                     # steps 4 to 9 only (earlier steps unchecked)

kin runs on its own store, never the person's, with the real model and the keys this Mac keeps. Its page is the
repo's ui/ in WebKit (journeys/host.swift), in a window kept behind everything. Each step is something the person
does, then what must be true: on the screen, in the store, in the flock. Every step leaves a picture. The report
(journeys/runs/NAME-TIME/report.md) says what held and what did not; it is a tool for working on kin, not a test
that gates anything (the fast tests that pin a fix go in tests/).

A step (journeys/NAME.json):
    {"at": "2026-12-19T08:10"}                     the journey's clock from here on (the page's Date)
    {"say": "words"}                               typed and sent; the step waits until kin is free again
    {"tap": "CSS selector"}                        clicked ("maybe": true, only if it is there)
    {"tap_text": "Yes, do it"}                     the visible button or link with those words, clicked
    {"key": "Escape"}                              a key pressed on the page
    {"js": "code"}                                 run in the page
    {"wait": 5}                                    seconds
    {"reload": true}                               the page opened afresh (kin's program goes on)
    {"drop": "media/receipt.png"}                  a file dropped on kin (journeys/media/), held for the next words; a list for several at once
    {"fill": ["value", ...]}                       the form on screen filled, field by field in order, and sent
    {"keeper": "2026-12-20T09:30"}                 one minute of kin's keeper at that time, as while kin is closed
    {"mac": "shell command"}                       run on this Mac first (a window opened for kin to work in)
    "leave": true                                  beside say: go on once they could type again, the work still under way
and any step may check, once it is done:
    "screen": ["words", ...]      each shown somewhere on the page (case ignored)
    "not_screen": ["words"]       none of them shown
    "store": ["SQL", ...]         each gives a row whose first value is true
    "flock": "forming" | "attending" | "tending" | "free"
    "answer": ["words", ...]      each in the answer in the middle (not the thread, edge or pins); "a|b": either is enough
    "not_answer": ["words", ...]  none in the answer
    "page": ["JS expression", ...]   each true in the page
    "probe": ["JS expression", ...]  printed, not checked: to look into a step
    "told": ["words", ...]        each in what the keeper said (with "keeper")
    "not_told": ["words", ...]    none in what the keeper said
    "mac_shows": [["shell command", "words"], ...]   what this Mac itself says (Spotify's track, Chrome's tab): any of
                                  the words, split by |, is enough. What happened, never what kin says happened
    "proves": "SPEC 9: ..."          what in the spec this step stands for, in the report
    "see": "what a person should see"    not checked by the runner: a note for whoever reads the pictures
"""
import base64, hashlib, json, os, re, shutil, sqlite3, subprocess, sys, tempfile, threading, time
from pathlib import Path

HERE = Path(__file__).resolve().parent
KIN = HERE.parent
sys.path.insert(0, str(KIN / "bench"))
from doors import Doors, copy_store   # noqa: E402

BUILD = HERE / ".build"
VOWC = os.environ.get("VOWC", "vowc")
# the page's clock, set by an "at" step: Date runs on from the journey's time
CLOCK = """(() => { const R = Date; let off = 0;
  window.__journeyAt = (t) => { off = new R(t).getTime() - R.now(); };
  class D extends R { constructor(...a) { super(...(a.length ? a : [R.now() + off])); } static now() { return R.now() + off; } }
  window.Date = D; })();
"""
# a microphone that hears a steady hum, never the room: in place before Vow's own rules about devices go round it
HUM = """Object.defineProperty(navigator, 'mediaDevices', { value: { enumerateDevices: async () => [], getUserMedia: async () => {
  const c = new AudioContext(), o = new OscillatorNode(c, { frequency: 440 }), g = new GainNode(c, { gain: .5 }), d = c.createMediaStreamDestination();
  o.connect(g).connect(d); o.start(); await c.resume(); return d.stream; } } });
"""


def built_host():
    out, src = BUILD / "host", HERE / "host.swift"
    if not out.exists() or out.stat().st_mtime < src.stat().st_mtime:
        BUILD.mkdir(exist_ok=True)
        # tests started together each build their own, and the last one done is kept
        mine = BUILD / f"host-{os.getpid()}"
        subprocess.run(["swiftc", "-O", str(src), "-o", str(mine)], check=True)
        mine.rename(out)
    return out


def bridge():
    """window.vow as vowc --app writes it for kin's doors, kept until kin's code changes."""
    h = hashlib.sha256(b"".join(f.read_bytes() for f in sorted(KIN.glob("*.vow"))) + (CLOCK + HUM).encode()).hexdigest()[:16]
    js = BUILD / f"bridge-{h}.js"
    if not js.exists():
        BUILD.mkdir(exist_ok=True)
        t = Path(tempfile.mkdtemp(prefix="kin-bridge-"))   # an app is signed, which a synced folder can refuse
        c = t / "kin.c"
        subprocess.run([VOWC, "build", str(KIN / "main.vow"), "--app", "-o", str(t / "kin"), "--emit-c", str(c)],
                       check=True, capture_output=True)
        m = re.search(r'const char vow_app_js\[\] = "((?:[^"\\]|\\.)*)";', c.read_text())
        raw = m.group(1).encode("latin-1").decode("unicode_escape").encode("latin-1").decode("utf-8")
        js.write_text(CLOCK + HUM + raw)
        shutil.rmtree(t, ignore_errors=True)
    return js


class Page:
    """kin's page in the host, its doors answered by a fresh kin."""

    def __init__(self, kin, logs):
        self.kin, self.logs = kin, logs
        self.out_lock, self.n, self.done, self.cv = threading.Lock(), 0, {}, threading.Condition()
        self.clock = None     # the journey's last "at", and when it was set
        self.proc = subprocess.Popen([str(built_host()), str(KIN / "ui"), str(bridge()), "1280", "800"],
                                     stdin=subprocess.PIPE, stdout=subprocess.PIPE, text=True, bufsize=1)
        kin.on_news = lambda t: self.send({"push": t})
        threading.Thread(target=self.read, daemon=True).start()
        # a busy Mac can take a while to open the page: nothing is asked of it before it is there. What is asked as it loads
        # is lost with the page that was there before, so it is asked again
        by = time.time() + 90
        while time.time() < by:
            try:
                if self.ask({"js": "return document.readyState + typeof present"}, 4) == "completefunction": break
            except TimeoutError:
                continue
            time.sleep(0.2)

    def send(self, o):
        with self.out_lock:
            try:
                self.proc.stdin.write(json.dumps(o) + "\n")
                self.proc.stdin.flush()
            except (BrokenPipeError, ValueError):   # the window has closed: nothing is listening any more
                pass

    def read(self):
        for line in self.proc.stdout:
            try:
                m = json.loads(line)
            except ValueError:
                continue
            if "call" in m:
                threading.Thread(target=self.answer, args=(m,), daemon=True).start()
            elif "log" in m:
                self.logs.append(m["log"])
            elif "done" in m:
                with self.cv:
                    self.done[m["done"]] = m
                    self.cv.notify_all()

    def answer(self, m):
        if m["name"] == "eyes":     # never this Mac's own camera: the host's stand-in is always there
            self.logs.append(f"eyes: {m['args']}")
            return self.send({"reply": m["call"], "ok": True, "text": json.dumps(json.loads(m["args"])["on"])})
        if m["name"] == "seen_now":
            return self.send({"reply": m["call"], "ok": True, "text": self.seen(json.loads(m["args"])["wide"])})
        try:
            text, ok = self.kin.call(m["name"], **json.loads(m["args"] or "{}")), True
        except Exception as e:     # the page hears the door failed, as in the app
            text, ok = str(e), False
        self.send({"reply": m["call"], "ok": ok, "text": text})

    def ask(self, o, timeout=60):
        with self.cv:
            self.n += 1
            n = self.n
        self.send({"eval": n, "js": o["js"]} if "js" in o else {"shot": n, "path": o["path"]} if "path" in o else {**o, "press" if "press" in o else "other": n} if "x" in o else {"copied": n})
        with self.cv:
            if not self.cv.wait_for(lambda: n in self.done, timeout):
                raise TimeoutError(f"the page did not answer: {o}")
            m = self.done.pop(n)
        if not m["ok"]:
            raise RuntimeError(m["value"])
        return m["value"]

    def js(self, code, timeout=60):
        return self.ask({"js": code}, timeout)

    def other(self, x, y, sure=False):
        """a real press of the mouse's other button there: "menu" if the window's own menu would have opened; sure waits for one"""
        return self.ask({"x": float(x), "y": float(y), "sure": sure})

    def press(self, x, y):
        """a real press of the mouse there"""
        return self.ask({"press": True, "x": float(x), "y": float(y)})

    def copied(self):
        """the words the page last copied, or the kinds of thing; never what is on the person's own clipboard"""
        return self.ask({})

    def shot(self, path):
        # WebKit now and then fails a snapshot mid-fade; one more try, then the step goes on without its picture
        for _ in range(2):
            try:
                return self.ask({"path": str(path)})
            except RuntimeError:
                time.sleep(1)
        return None

    def seen(self, wide):
        """the window as it looks now, a JPEG that wide, as kin's own app gives it (seen_now)"""
        with tempfile.TemporaryDirectory() as t:
            png, jpg = Path(t) / "seen.png", Path(t) / "seen.jpg"
            if not self.shot(png):
                return ""
            subprocess.run(["sips", "-s", "format", "jpeg", "--resampleWidth", str(wide), str(png), "--out", str(jpg)], check=True, capture_output=True)
            return base64.b64encode(jpg.read_bytes()).decode()

    def close(self):
        self.proc.terminate()


def busy(page):
    """kin working: its own turn, or an offshoot still off doing something."""
    return page.js("return document.body.classList.contains('busy') || "
                   "!!document.querySelector('.offshoot-word:not(.ready)')") == "true"


# the words a person can see: on the page, not hidden, not faded out, inside the window
VISIBLE = """const out = [], w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
const seen = (el) => { for (let e = el; e && e !== document; e = e.parentElement) { const s = getComputedStyle(e);
  if (s.display === 'none' || s.visibility === 'hidden' || Number(s.opacity) < 0.05) return false; } return true; };
for (let n; (n = w.nextNode());) { const t = n.textContent.trim();
  if (!t) { if (out.length && out[out.length - 1].glue && seen(n.parentElement)) out[out.length - 1].s += ' '; continue; }
  if (!seen(n.parentElement)) continue;
  const r = n.parentElement.getBoundingClientRect();
  if (!(r.width && r.height && r.bottom > 0 && r.right > 0 && r.top < innerHeight && r.left < innerWidth)) continue;
  // words formed a letter at a time come one letter to a node: those join up again
  if (t.length === 1 && out.length && out[out.length - 1].glue) out[out.length - 1].s += t;
  else out.push({ s: t, glue: t.length === 1 });
  if (n.textContent.endsWith(' ') && out.length) out[out.length - 1].s += ' '; }
return out.map((o) => o.s).join('\\n');"""


def working(kin):
    """Work kin sent off on its own (an offshoot) that has not come back yet."""
    db = sqlite3.connect(kin.dir / "kin.db")
    try:
        return bool(db.execute("SELECT 1 FROM docs WHERE kind = 'job' AND NOT json_extract(body, '$.done')").fetchone())
    except sqlite3.Error:
        return False
    finally:
        db.close()


def screen(page):
    return page.js(VISIBLE)


def flock(page):
    return page.js("return JSON.stringify({forming: kin.forming(), attending: kin.attending(), tending: kin.tending()})")


def step_do(page, kin, s):
    if "mac" in s:
        subprocess.run(s["mac"], shell=True, check=True, capture_output=True, text=True, timeout=60)
    if "at" in s:
        page.js(f"window.__journeyAt({json.dumps(s['at'])})")
        page.clock = (s["at"], time.time())
    if "reload" in s:   # a fresh page starts on the real clock: it is put back on the journey's, run on since
        page.js("setTimeout(() => location.reload(), 0)")
        time.sleep(3)
        if page.clock:
            at, since = page.clock
            page.js(f"window.__journeyAt(new Date(new Date({json.dumps(at)}).getTime() + {int((time.time() - since) * 1000)}))")
    if "drop" in s:   # as a file dropped on the window: the page's own take()
        import base64, mimetypes
        files = [HERE / f for f in ([s["drop"]] if isinstance(s["drop"], str) else s["drop"])]
        told = [[f.name, mimetypes.guess_type(f.name)[0] or "application/octet-stream", base64.b64encode(f.read_bytes()).decode()] for f in files]
        page.js(f"await takeAll({json.dumps(told)}.map(([name, type, b]) => new File([Uint8Array.from(atob(b), (c) => c.charCodeAt(0))], name, {{ type }})));", timeout=120)
        time.sleep(2)
    if "say" in s:
        page.js("const c = document.getElementById('compose'); c.focus(); c.value = " + json.dumps(s["say"]) +
                "; c.dispatchEvent(new Event('input', {bubbles: true}));"
                "c.dispatchEvent(new KeyboardEvent('keydown', {key: 'Enter', bubbles: true, cancelable: true}));")
    if "tap" in s:   # "maybe": true taps only if it is there (kin may have answered another way)
        page.js(f"const e = document.querySelector({json.dumps(s['tap'])}); if (e) e.click(); "
                f"else if (!{json.dumps(bool(s.get('maybe')))}) throw new Error('nothing to tap: ' + {json.dumps(s['tap'])});")
    if "tap_text" in s:   # the visible button or link whose words hold this ("maybe": true, only if it is there)
        page.js("const want = " + json.dumps(s["tap_text"].lower()) + "; const seen = (e) => { const r = e.getBoundingClientRect(); "
                "return r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== 'hidden'; }; "
                "const e = [...document.querySelectorAll('button, a, [role=button], .pin, .offshoot-word')]"
                ".filter(seen).find((x) => x.innerText.toLowerCase().includes(want)); if (e) e.click(); "
                f"else if (!{json.dumps(bool(s.get('maybe')))}) throw new Error('nothing to tap that says ' + want);")
    if "key" in s:   # a key pressed on the page: "Escape"
        page.js(f"document.dispatchEvent(new KeyboardEvent('keydown', {{key: {json.dumps(s['key'])}, bubbles: true}}));")
    if "js" in s:
        page.js(s["js"])
    if "fill" in s:   # the answer's form, its fields in order
        page.js("const f = document.querySelector('#stage form'); if (!f) throw new Error('no form on screen'); "
                "const els = [...f.querySelectorAll('input:not([type=hidden]), textarea, select')]; "
                f"const vals = {json.dumps(s['fill'])}; "
                "vals.forEach((v, i) => { const e = els[i]; if (!e) return; e.value = v; "
                "e.dispatchEvent(new Event('input', {bubbles: true})); e.dispatchEvent(new Event('change', {bubbles: true})); }); "
                "f.requestSubmit();")
    if "keeper" in s:
        page.told = kin.keep_minute(s["keeper"])
    if "wait" in s:
        time.sleep(s["wait"])
    if any(k in s for k in ("say", "tap", "tap_text", "drop", "fill")):   # until kin is free again: busy came and went, and the screen settled
        time.sleep(1.5)
        began = time.time()
        still = (lambda: page.js("return document.body.classList.contains('busy')") == "true") if s.get("leave") else (lambda: busy(page) or working(kin))
        while still() and time.time() - began < s.get("limit", 300):
            time.sleep(0.5)
        time.sleep(2.5)


def step_check(page, kin, s):
    """What did not hold, one line each."""
    bad = []
    text = screen(page).lower() if ("screen" in s or "not_screen" in s) else ""
    for w in s.get("screen", []):
        if w.lower() not in text:
            bad.append(f"the screen does not say {w!r}")
    for w in s.get("not_screen", []):
        if w.lower() in text:
            bad.append(f"the screen says {w!r}")
    if s.get("store"):
        kin.wait_settled()
        db = sqlite3.connect(kin.dir / "kin.db")
        for q in s["store"]:
            try:
                row = db.execute(q).fetchone()
            except sqlite3.Error as e:
                bad.append(f"store: {q} failed: {e}")
                continue
            if not row or not row[0]:
                bad.append(f"store: {q} gave {row}")
        db.close()
    for run, words in s.get("mac_shows", []):
        got = subprocess.run(run, shell=True, capture_output=True, text=True, timeout=60).stdout.strip()
        if not any(w.strip().lower() in got.lower() for w in words.split("|")):
            bad.append(f"this Mac does not show {words!r}: {got[:200]!r}")
    middle = page.js("const s = document.getElementById('stage'); return s ? s.innerText : ''")
    if "say" in s and not s.get("leave") and page.js("return document.querySelector('#stage > *, body.app, #settings.on') ? 'something' : ''") == "":
        bad.append("they spoke, and nothing is on the screen")
    for w in s.get("answer", []):
        if not any(x.strip().lower() in middle.lower() for x in w.split("|")):
            bad.append(f"the answer does not say {w!r}")
    # never right, whatever was asked: an action shown as words, or kin giving up
    for w in ['"action":', "I couldn't finish that this time"] + s.get("not_answer", []):
        if w.lower() in middle.lower():
            bad.append(f"the answer says {w!r}")
    for e in s.get("probe", []):   # not a check: what the page says, printed, to look into a step
        print(f"     probe {e}: {page.js('return ' + e)!r}"[:600])
    for e in s.get("page", []):
        if page.js(f"return !!({e})") != "true":
            bad.append(f"in the page, not true: {e}")
    for w in s.get("not_told", []):
        if any(w.lower() in l.lower() for l in getattr(page, "told", [])):
            bad.append(f"the keeper told {w!r} when it should not: {getattr(page, 'told', [])}")
    for w in s.get("told", []):
        if not any(w.lower() in l.lower() for l in getattr(page, "told", [])):
            bad.append(f"the keeper did not tell {w!r}: {getattr(page, 'told', [])}")
    if "flock" in s:
        f = json.loads(flock(page))
        want = s["flock"]
        ok = not any(f.values()) if want == "free" else f.get(want)
        if not ok:
            bad.append(f"the flock is not {want}: {f}")
    return bad


def describe(s):
    for k in ("say", "drop", "fill", "keeper", "tap", "tap_text", "key", "js", "at", "wait", "reload", "mac"):
        if k in s:
            return f"{k}: {s[k]}"
    return "check"


def main():
    name = sys.argv[1]
    steps = json.loads((HERE / f"{name}.json").read_text())["steps"]
    lo, hi = 1, len(steps)
    if len(sys.argv) > 2:
        a, _, b = sys.argv[2].partition("-")
        lo, hi = int(a), int(b or a)
    run = HERE / "runs" / f"{name}-{time.strftime('%Y%m%d-%H%M%S')}"
    run.mkdir(parents=True)
    logs = []
    # a journey runs on Ollama's cloud (JOURNEY_MODEL; GLM 5.3 Flash by default, the model Kin.app runs on, which sees pictures), deciding with its own model (or JOURNEY_DECIDE's), and can
    # spend on no other provider: their keys are kept out of its environment
    for k in ("OPENAI_API_KEY", "ANTHROPIC_API_KEY", "SUBQ_API_KEY", "BENCH_SUBQ"):
        os.environ.pop(k, None)
    # a journey never reads this Mac's own calendar, people or place: made-up ones stand in (journeys/media/mac)
    os.environ.update(VOW_CALENDAR_DIR=str(HERE / "media/mac"), VOW_REMINDERS_DIR=str(HERE / "media/mac"), VOW_CONTACTS_DIR=str(HERE / "media/mac"),
                      VOW_LOCATION="38.7223,-9.1393,40", KIN_SEE=str(run / "kin-see"), KIN_DEEP=str(KIN / "deep.mlpackage"), KIN_READ=str(run / "kin-read"))
    subprocess.run(["clang", "-O2", "-fobjc-arc", "-framework", "Foundation", "-framework", "Vision", "-framework", "CoreImage", "-framework", "CoreGraphics", "-framework", "CoreVideo", "-framework", "CoreML",
                    str(KIN / "seer.m"), "-o", str(run / "kin-see")], check=True)
    subprocess.run(["clang", "-O2", "-fobjc-arc", "-framework", "Cocoa", "-framework", "Quartz", "-framework", "Vision", "-framework", "UniformTypeIdentifiers",
                    "-framework", "IOKit", "-framework", "CoreAudio", "-framework", "AudioToolbox", "-framework", "CoreWLAN", "-framework", "SystemConfiguration", str(KIN / "reader.m"), str(KIN / "vitals.m"), str(KIN / "here.m"), str(KIN / "journeys/stand-in-handle.m"), "-o", str(run / "kin-read")], check=True)
    # only a journey written for this Mac's real apps (it has "mac" steps, or is asked for with JOURNEY_MAC=1) may touch them
    kin = Doors(grow=True, mac=os.environ.get("JOURNEY_MAC") == "1" or any("mac" in s for s in steps), env={"VOW_MODEL": os.environ.get("JOURNEY_MODEL", "ollama-cloud:glm-5.3-flash"), "VOW_DECIDE_MODEL": os.environ.get("JOURNEY_DECIDE", ""),
                     "VOW_MODEL_EXTRA": '{"reasoning_effort": "low"}', "VOW_MODEL_TIMEOUT": "180",
                     # every model answer kept beside the report, to look into a step (never replayed)
                     "VOW_MODEL_CASSETTE": str(run / "model.cassette"), "VOW_MODEL_MODE": "record"})
    page = Page(kin, logs)
    kin.call("set_embed", choice="mac")   # matching by meaning is done on this Mac: a key in the keychain is never spent
    m = json.loads(kin.call("settings"))
    print(f"kin runs on {m['model']} ({m['provider']}), deciding with {os.environ.get('JOURNEY_DECIDE') or 'its own model'}", flush=True)
    lines, failed = [f"# {name}", "", "kin's store and log: kin.db, stderr.txt and every model answer (model.cassette) here", "", f"model: {m['model']} ({m['provider']})", ""], 0
    try:
        time.sleep(4)   # the page opens and kin says what it says unasked
        for i, s in enumerate(steps, 1):
            if i > hi:
                break
            began, seen = time.time(), len(logs)
            try:
                step_do(page, kin, s)
                bad = step_check(page, kin, s) if i >= lo else []
            except Exception as e:     # a step that could not be done is a failure, and the journey goes on
                bad = [f"could not be done: {str(e)[-300:]}"]
            shot = run / f"{i:02d}.png"
            page.shot(shot)
            failed += bool(bad)
            if bad and (Path(kin.dir) / "kin.db").exists():   # the store as it was when the step failed, to look into
                copy_store(Path(kin.dir) / "kin.db", run / f"{i:02d}.db")
            mark = "skip" if i < lo else ("FAIL" if bad else "ok")
            print(f"{mark:4} {i:2} {describe(s)[:90]}", flush=True)
            for b in bad:
                print(f"         {b}", flush=True)
            lines += [f"## {i}. {mark}: {describe(s)}", "", f"![]({shot.name})", "", f"{time.time() - began:.0f}s"]
            if s.get("proves"):
                lines.append(f"proves: {s['proves']}")
            if s.get("see"):
                lines.append(f"should see: {s['see']}")
            lines += [f"- {b}" for b in bad]
            errs = [l for l in logs[seen:] if l.startswith("error")]
            lines += [f"- page: {l}" for l in errs]
            lines += ["", "```", screen(page).strip()[:1500], "```", ""]
    finally:
        (run / "report.md").write_text("\n".join(lines))
        (run / "page.log").write_text("\n".join(logs))
        page.close()
        for f in ("kin.db", "stderr.txt"):   # kin's store and log stay with the report, to see what it did
            if (Path(kin.dir) / f).exists():
                (copy_store if f == "kin.db" else shutil.copy)(Path(kin.dir) / f, run / f)
        kin.close()
    print(f"{hi - lo + 1 - failed} of {hi - lo + 1} steps held; report: {run / 'report.md'}")
    sys.exit(1 if failed else 0)


if __name__ == "__main__":
    main()
