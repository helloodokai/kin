"""kin's conversation tests: each case in tests/cases/ plays turns against a fresh copy of kin's doors, with the
model's answers replayed from tests/cassettes/NAME.cassette by the stand-in model (tests/stand_in.py), then checks what kin showed and what it kept.

  python3 tests/run.py                 # every case, replayed: no network, no key
  python3 tests/run.py reminders       # cases whose name contains any of these words
  RECORD=1 python3 tests/run.py NAME   # play NAME against the live model and record its answers (needs OLLAMA_API_KEY and SUBQ_API_KEY)
  RECORD=fill python3 tests/run.py     # replay, asking the live model only for calls with no recorded answer
  JOBS=6 TRIES=3                       # cases at a time; recording, tries until a case passes

A case is JSON:
  {"name": "...", "turns": [{"text": "...", "now": "2026-12-17T09:00"} ...],
   "screen": ["words the last screen must contain", ...],
   "not_screen": ["words it must not contain", ...],
   "formation": true,   # the last answer came with a drawing of its subject for the flock to form ("held": the thing they asked to see)
   "store": [{"sql": "SELECT count(*) FROM docs WHERE kind = 'person'", "is": "1"}, ...],
   "files": {"plan.md": ["words the file must hold", ...]},   # exactly these files in Downloads, none opened
   "saves": "PDF",      # the last answer goes to the page to be made a PDF
   "told": ["words the keeper said", ...],   # with keeper turns: each said by the keeper at some minute
   "not_told": ["words"],
   "folders": {"Desktop": {"plan.txt": "what it says"}},   # what is in their folders; a name with "" has no words to read. "mac" there is how the Mac is, "does" what each thing done to it comes to
   "paints": "off",     # which image model kin has, as the settings choose it; off when it has none
   "search": "model"}   # kin's web search for the case; a case that searches says "model", since a search on
                        # ollama.com brings back whatever the web says that day and would never play the same twice
A turn is what the page sends: "text" typed, or "form" values ({"title": ..., "values": {...}}), or {"yes": true}
to press Yes on the send kin last asked about, or {"drop": {"name":
"anna.vcf", "text": "..."}} to drop something on kin (the next turn's words go with it), or {"keeper": "2026-12-19T09:30"} for one minute of kin's keeper at that time, as while kin is closed (what it
tells is checked by told, or that minute alone by the turn's own "says" and "not_says"), or {"seed": {"kind":
"recipe", "body": {...}}} to put a document in the store as kin would have kept it before; "goes_off": true beside
"text" sends the work away after its first step, as an offshoot that is still working when the next turn comes; "front": true says the last app
made is open in front of them; "now" is the
page's clock, so a replay sees the same time it was recorded at.
"""
import json, os, sqlite3, sys, threading
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent / "bench"))
from doors import Doors              # noqa: E402
from bench import turn, screen_text  # noqa: E402
from stand_in import StandIn         # noqa: E402


def day_of(now):
    import datetime
    return datetime.date.fromisoformat(now[:10]).strftime("%A")


def play(case, record):
    cassette = HERE / "cassettes" / f"{case['name']}.cassette"
    if not record and not cassette.exists():
        return [f"no cassette: record it once with RECORD=1 python3 tests/run.py {case['name']}"]
    # kin talks to the stand-in model, which replays the case's answers (or, recording, passes the calls on to
    # ollama.com and keeps them); kin never sees this Mac's keychain (a HOME of its own hides it), nor any other key:
    # the one it holds for the stand-in goes nowhere else
    import tempfile
    fill = os.environ.get("RECORD", "") == "fill"
    key = (lambda name: os.environ.get(name, "") if record or fill else "")
    stand_in = StandIn(cassette, record, key("OLLAMA_API_KEY"), fill, key("SUBQ_API_KEY"))
    env = {k: None for k in os.environ if k.endswith("_API_KEY")}
    env.update({"HOME": tempfile.mkdtemp(prefix="kin-home-"), "VOW_MODEL_CASSETTE": None, "VOW_MODEL_MODE": None,
                "VOW_MODEL": "ollama-cloud:glm-5.3-flash", "VOW_DECIDE_MODEL": f"subq-snap-1.3@{stand_in.url}/v1/systemone", "OLLAMA_CLOUD_URL": stand_in.url,
                "OLLAMA_API_KEY": "stand-in",
                # nor the Ollama on this Mac, which kin would match by meaning with: what that keeps (asked_vec) moves
                # on the ids kin gives things, which recorded answers name, so a case would play only where there is none
                "OLLAMA_HOST": "http://127.0.0.1:1",
                "VOW_CONFIRM": "1"})   # nothing opens on this Mac: Vow asks at a terminal first, and there is none
    d = Doors(env, files=True)
    d.answered = stand_in.answered
    call = d.call
    d.call = lambda door, **given: (stand_in.next_turn(), call(door, **given))[1]
    (d.dir / "Downloads").mkdir()
    # every case searches the web through the model, so what it brings back is recorded, and kin's prompt is the same
    # whichever keys are there
    d.call("set_search", choice=case.get("search", "model"))
    if "paints" in case:
        d.call("set_paint", choice=case["paints"])
    problems = []
    over = threading.Event()
    threading.Thread(target=read_folders, args=(d, case.get("folders", {}), over), daemon=True).start()
    try:
        blocks = []
        given = []
        out = []   # the offshoots the page has out
        told = []
        for t in case["turns"]:
            inp = dict(t)
            if "drop" in inp:   # the person drops something on kin: it is held for the next words
                given.append({"id": json.loads(d.call("take", **inp["drop"]))["id"]})
                continue
            if given and "text" in inp:
                inp["given"], given = given, []
            if "keeper" in inp:   # kin is closed and its keeper runs one minute at this time
                minute = d.keep_minute(inp["keeper"])
                told += minute
                said = "\n".join(minute).lower()
                for w in inp.get("says", []):   # what the keeper must say at this minute
                    if w.lower() not in said:
                        problems.append(f"at {inp['keeper']} the keeper did not say {w!r}; it said: {minute!r}")
                for w in inp.get("not_says", []):
                    if w.lower() in said:
                        problems.append(f"at {inp['keeper']} the keeper said {w!r}")
                continue
            if "seed" in inp:   # something kin kept before the case begins (a habit built over days), put straight in the store
                d.call("gist", front=0)
                db = sqlite3.connect(d.dir / "kin.db")
                db.execute("INSERT INTO docs(kind, body) VALUES (?, ?)", (inp["seed"]["kind"], json.dumps(inp["seed"]["body"])))
                db.commit()
                db.close()
                continue
            if inp.pop("yes", False):   # the person presses Yes on the send kin asked about
                asked = [b for b in blocks if b.get("type") == "ask" and b.get("send")]
                if not asked:
                    problems.append("a yes was due, but kin did not ask")
                    break
                inp = {"send": asked[-1]["send"]}
            if inp.pop("front", False):   # the last app made is open in front of them
                db = sqlite3.connect(d.dir / "kin.db")
                inp["front"] = db.execute("SELECT max(id) FROM docs WHERE kind = 'app'").fetchone()[0]
                db.close()
            if "now" in inp:
                inp.setdefault("day", day_of(inp["now"]))
            if out and "text" in inp:
                inp["out"] = out
            if inp.pop("goes_off", False):   # its first step is taken, then it goes off, still working
                d.call("turn", input=json.dumps(inp))
                out.append(int(d.call("send_away")))
                continue
            blocks, _ = turn(d, inp)
        screen = screen_text(d, blocks)
        for w in case.get("screen", []):
            if w.lower() not in screen.lower():
                problems.append(f"the screen does not say {w!r}")
        if case.get("formation") and not any(str(b.get("formation", "")).startswith("<svg") or b.get("thing") for b in blocks):
            problems.append("kin drew no formation for the answer's subject")
        if case.get("formation") == "held" and not any(b.get("held") for b in blocks):
            problems.append("kin did not hold the formation they asked to see")
        # what the flock writes, for something to be read
        written = " ".join(f"{b.get('formation', '')} {b.get('thing', '')}" for b in blocks)
        for w in case.get("writes", []):
            if w.lower() not in written.lower():
                problems.append(f"the flock does not write {w}: {written[:200]}")
        for w in case.get("not_screen", []):
            if w.lower() in screen.lower():
                problems.append(f"the screen says {w!r}")
        said = "\n".join(told).lower()
        for w in case.get("told", []):
            if w.lower() not in said:
                problems.append(f"the keeper did not say {w!r}; it said: {told!r}")
        for w in case.get("not_told", []):
            if w.lower() in said:
                problems.append(f"the keeper said {w!r}")
        if stand_in.let_go < case.get("let_go", 0):
            problems.append(f"{stand_in.let_go} steps were begun early and let go, not {case['let_go']}")
        if case.get("saves", "") != "".join(b.get("save", "") for b in blocks):
            problems.append(f"the page was not asked to save it as {case.get('saves', 'nothing')}")
        if "files" in case:
            saved = {p.name: p.read_text() for p in (d.dir / "Downloads").iterdir()}
            if sorted(saved) != sorted(case["files"]):
                problems.append(f"Downloads holds {sorted(saved)}, not {sorted(case['files'])}")
            for name, words in case["files"].items():
                problems += [f"{name} does not hold {w!r}; it is:\n{saved[name]}" for w in words if w not in saved.get(name, w)]
        db = sqlite3.connect(d.dir / "kin.db")
        for c in case.get("store", []):
            got = db.execute(c["sql"]).fetchone()
            got = "" if got is None or got[0] is None else str(got[0])
            if got != str(c["is"]):
                problems.append(f"{c['sql']} gave {got!r}, not {c['is']!r}")
        db.close()
        if problems:
            problems.append("screen was:\n    " + screen.replace("\n", "\n    "))
    except Exception as e:
        problems.append(f"stopped: {e}")
    finally:
        over.set()
        d.close()
        stand_in.close()
    return problems


# one grey dot, as any picture of theirs in a case
PICTURE = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg=="


def kind_of(name, words):
    return "Plain Text Document" if words else "PNG image" if name.endswith(".png") else "Document"


def folder_came(folders, wish):
    """what kin's reader (reader.m) would say of the case's folders for a wish"""
    if "do" in wish:
        return folders.get("does", {}).get(wish["do"], {"problem": "nothing came back"})
    if "mac" in wish:
        return folders.get("mac", {"problem": "nothing came back"})
    if wish.get("find"):
        words = wish["find"].lower().split()
        got = [(place, n, w) for place, files in folders.items() for n, w in files.items() if all(x in f"{n} {w}".lower() for x in words)]
        return {"path": "~", "found": True, "more": 0, "files": [{"name": n, "in": place, "kind": kind_of(n, w), "size": 1024,
                "changed": "2026-12-20T10:00", "words": ""} for place, n, w in got]}
    files = folders.get(wish["folder"].replace("~/", "").strip("/"))
    name = wish["name"]
    if files is None:
        return {"problem": "there is no such folder"}
    if "open" in wish:
        return {"opened": wish["app"] or "Preview"} if not name or name in files else {"problem": "there is no such file"}
    if name in files and name.endswith(".png"):
        return {"path": name, "picture": PICTURE}
    if name:
        return {"path": name, "words": files[name]} if files.get(name) else {"problem": f"{name} has no words to read (a picture, a film, or still in iCloud)"}
    return {"path": wish["folder"], "more": 0, "files": [
        {"name": n, "kind": kind_of(n, w), "size": 1024, "changed": "2026-12-20T10:00",
         "words": w[:1500] if wish["words"] else ""} for n, w in files.items()]}


def read_folders(d, folders, over):
    """stands in for grow.sh and kin-read while a case plays"""
    here = d.dir / "folders"
    while not over.wait(0.05):
        if (here / "want").exists():
            (here / "want").unlink()
            (here / "came").write_text(json.dumps(folder_came(folders, json.loads((here / "wish").read_text()))))


def main(words):
    """every case (or those named), several at a time (JOBS, 6 by default); recording, each is played until it passes,
    up to TRIES times (3), since the live model does not always answer the same way"""
    from concurrent.futures import ThreadPoolExecutor, as_completed
    record = os.environ.get("RECORD", "") not in ("", "0", "fill")
    tries = int(os.environ.get("TRIES", "3")) if record else 1
    cases = [json.loads(p.read_text()) for p in sorted((HERE / "cases").glob("*.json"))]
    cases = [c for c in cases if not words or any(w in c["name"] for w in words)]

    def run(c):
        for _ in range(tries):
            problems = play(c, record)
            if not problems:
                break
        return c, problems

    failed = 0
    with ThreadPoolExecutor(int(os.environ.get("JOBS", "6"))) as pool:
        for done in as_completed([pool.submit(run, c) for c in cases]):
            c, problems = done.result()
            print(("FAIL " if problems else "ok   ") + c["name"], flush=True)
            for p in problems:
                print("     " + p)
            failed += bool(problems)
    print(f"{len(cases) - failed} of {len(cases)} cases passed")
    return 1 if failed else 0

if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
