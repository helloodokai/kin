"""kin's conversation tests: each case in tests/cases/ plays turns against a fresh copy of kin's doors, with the
model's answers replayed from tests/cassettes/NAME.cassette, then checks what kin showed and what it kept.

  python3 tests/run.py                 # every case, replayed: no network, no key
  python3 tests/run.py reminders       # cases whose name contains any of these words
  RECORD=1 python3 tests/run.py NAME   # play NAME against the live model and record its answers (needs a key)

A case is JSON:
  {"name": "...", "turns": [{"text": "...", "now": "2026-12-17T09:00"} ...],
   "screen": ["words the last screen must contain", ...],
   "not_screen": ["words it must not contain", ...],
   "formation": true,   # the last answer came with a line drawing of its subject for the flock to form ("held": held large)
   "store": [{"sql": "SELECT count(*) FROM docs WHERE kind = 'person'", "is": "1"}, ...],
   "search": "model"}   # kin's web search for the case; a case that searches says "model", since a search on
                        # ollama.com brings back whatever the web says that day and would never play the same twice
A turn is what the page sends: "text" typed, or "form" values ({"title": ..., "values": {...}}), or {"yes": true}
to press Yes on the send kin last asked about, or {"let_go": true} to let go of the thread, or {"drop": {"name":
"anna.vcf", "text": "..."}} to drop something on kin (the next turn's words go with it), or {"seed": {"kind":
"recipe", "body": {...}}} to put a document in the store as kin would have kept it before; "now" is the
page's clock, so a replay sees the same time it was recorded at.
"""
import json, os, sqlite3, sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent / "bench"))
from doors import Doors              # noqa: E402
from bench import turn, screen_text  # noqa: E402


def day_of(now):
    import datetime
    return datetime.date.fromisoformat(now[:10]).strftime("%A")


def play(case, record):
    cassette = HERE / "cassettes" / f"{case['name']}.cassette"
    if record:
        cassette.unlink(missing_ok=True)
    elif not cassette.exists():
        return [f"no cassette: record it once with RECORD=1 python3 tests/run.py {case['name']}"]
    # kin under test never sees this Mac's keychain (a HOME of its own hides it); replaying, it has no keys at all, as
    # on a machine with none; recording, only the keys given in the environment are there
    import tempfile
    env = {"VOW_MODEL_CASSETTE": str(cassette), "HOME": tempfile.mkdtemp(prefix="kin-home-")}
    # recorded and replayed as on Ollama's cloud (RECORD_MODEL), deciding with the same model, so kin's prompts are
    # the same both ways; recording, no other provider's key is there
    env.update({"VOW_MODEL": os.environ.get("RECORD_MODEL", "ollama-cloud:glm-5.3-flash"), "VOW_DECIDE_MODEL": ""})
    if record:
        env.update({"VOW_MODEL_MODE": "record", "OPENAI_API_KEY": None, "ANTHROPIC_API_KEY": None, "SUBQ_API_KEY": None})
    else:
        env.update({k: None for k in os.environ if k.endswith("_API_KEY")})
    d = Doors(env)
    # every case searches the web through the model, so what it brings back is recorded, and kin's prompt is the same
    # whichever keys are there
    d.call("set_search", choice=case.get("search", "model"))
    problems = []
    try:
        blocks = []
        given = 0
        for t in case["turns"]:
            inp = dict(t)
            if "drop" in inp:   # the person drops something on kin: it is held for the next words
                given = json.loads(d.call("take", **inp["drop"]))["id"]
                continue
            if given and "text" in inp:
                inp["given"], given = given, 0
            if "seed" in inp:   # something kin kept before the case begins (a habit built over days), put straight in the store
                d.call("gist")
                db = sqlite3.connect(d.dir / "kin.db")
                db.execute("INSERT INTO docs(kind, body) VALUES (?, ?)", (inp["seed"]["kind"], json.dumps(inp["seed"]["body"])))
                db.commit()
                db.close()
                continue
            if inp.pop("let_go", False):   # the person lets go of the thread (something else)
                d.call("let_go")
                continue
            if inp.pop("yes", False):   # the person presses Yes on the send kin asked about
                asked = [b for b in blocks if b.get("type") == "ask" and b.get("send")]
                if not asked:
                    problems.append("a yes was due, but kin did not ask")
                    break
                inp = {"send": asked[-1]["send"]}
            if "now" in inp:
                inp.setdefault("day", day_of(inp["now"]))
            blocks, _ = turn(d, inp)
        screen = screen_text(d, blocks)
        for w in case.get("screen", []):
            if w.lower() not in screen.lower():
                problems.append(f"the screen does not say {w!r}")
        if case.get("formation") and not any(str(b.get("formation", "")).startswith("<svg") for b in blocks):
            problems.append("kin drew no formation for the answer's subject")
        if case.get("formation") == "held" and not any(b.get("held") for b in blocks):
            problems.append("kin did not hold the formation they asked to see")
        for w in case.get("not_screen", []):
            if w.lower() in screen.lower():
                problems.append(f"the screen says {w!r}")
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
        d.close()
    return problems


def main(words):
    record = os.environ.get("RECORD", "") not in ("", "0")
    cases = [json.loads(p.read_text()) for p in sorted((HERE / "cases").glob("*.json"))]
    cases = [c for c in cases if not words or any(w in c["name"] for w in words)]
    failed = 0
    for c in cases:
        problems = play(c, record)
        print(("FAIL " if problems else "ok   ") + c["name"])
        for p in problems:
            print("     " + p)
        failed += bool(problems)
    print(f"{len(cases) - failed} of {len(cases)} cases passed")
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
