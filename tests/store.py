"""The store moves itself forward without losing anything: an old store (from before versions, without `of`), and,
when there is one on this Mac, a copy of the person's own store, are opened by kin; every document must still be
there, by kind, the version must be the newest, and a copy of the store from before must sit beside it."""
import json, time, os, shutil, sqlite3, sys, tempfile
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent / "bench"))
from doors import Doors, copy_store  # noqa: E402

REAL = Path.home() / "Library/Application Support/kin/kin.db"


def old_store(path):
    db = sqlite3.connect(path)
    db.execute("CREATE TABLE docs(id INTEGER PRIMARY KEY, kind TEXT NOT NULL, body TEXT NOT NULL, at TEXT DEFAULT CURRENT_TIMESTAMP)")
    for kind, body in [("table", '{"columns": ["a"], "rows": [["1"]]}'), ("about", "vegetarian"), ("photo", "/9j/abc"), ("markdown", "# Notes"), ("link", "https://example.com/a-page"),
                       ("note", '{"title": "Packing"}'), ("cue", '{"key": "the house move"}'), ("room", '{"cues": 9}'),
                       ("state", '{"cues": [{"key": "#6", "why": "The list.", "at": 2}, {"key": "the house move", "why": "", "at": 1}]}')]:
        db.execute("INSERT INTO docs(kind, body) VALUES (?, ?)", (kind, body))
    db.commit(); db.close()


MOVES = {"markdown": "note", "link": "saved"}   # documents from before shapes, and the thing each becomes


def kinds_by_id(path):
    db = sqlite3.connect(path)
    rows = dict(db.execute("SELECT id, kind FROM docs").fetchall())
    db.close()
    return rows


def moved_right(before, after):
    """every document is still there, as its kind or the thing that kind becomes"""
    # what was on the edge for the conversation is held as cues from version 8, and `room` is no longer kept (ADR 0046)
    before = {i: k for i, k in before.items() if k != "room"}
    after = {i: k for i, k in after.items() if i in before or k != "cue"}
    if before.keys() != after.keys():
        return f"{len(before)} documents became {len(after)}"
    wrong = [i for i in before if after[i] not in (before[i], MOVES.get(before[i]))]
    return f"documents {wrong[:5]} changed kind wrongly" if wrong else ""


def by_kind(path):
    db = sqlite3.connect(path)
    rows = dict(db.execute("SELECT kind, count(*) FROM docs GROUP BY kind").fetchall())
    db.close()
    return rows


def version(path):
    db = sqlite3.connect(path)
    v = db.execute("PRAGMA user_version").fetchone()[0]
    db.close()
    return v


def check(name, store):
    before = by_kind(store)
    ids_before = kinds_by_id(store)
    was = version(store)
    d = Doors(store=store)
    problems = []
    try:
        d.call("read_doc", id=1)   # any door opens the store
        wrong = moved_right(ids_before, kinds_by_id(d.dir / "kin.db"))
        if wrong:
            problems.append(wrong)
        db = sqlite3.connect(d.dir / "kin.db")
        for kind in list(MOVES.values()) + ["about"]:
            for (body,) in db.execute("SELECT body FROM docs WHERE kind = ?", (kind,)):
                try:
                    shaped = json.loads(body)
                except ValueError:
                    shaped = None
                if not isinstance(shaped, dict) or (kind == "about" and not shaped.get("fact")):
                    problems.append(f"a moved {kind} is not in its shape: {body[:60]}")
        db.close()
        after = by_kind(d.dir / "kin.db")
        # every cue there was is one now, each once: the kept ones and the conversation's
        db = sqlite3.connect(store)
        cues = {json.loads(b)["key"] for (b,) in db.execute("SELECT body FROM docs WHERE kind = 'cue'")}
        state = db.execute("SELECT body FROM docs WHERE kind = 'state' ORDER BY id DESC LIMIT 1").fetchone() if was < 8 else None
        cues |= {c["key"] for c in json.loads(state[0]).get("cues", [])} if state else set()
        db.close()
        db = sqlite3.connect(d.dir / "kin.db")
        now = [json.loads(b)["key"] for (b,) in db.execute("SELECT body FROM docs WHERE kind = 'cue'")]
        db.close()
        if sorted(now) != sorted(cues):
            problems.append(f"{len(cues)} cues became {len(now)}")
        db = sqlite3.connect(d.dir / "kin.db")
        v = db.execute("PRAGMA user_version").fetchone()[0]
        newest = int(next(l for l in (HERE.parent / "store.vow").read_text().splitlines() if "STORE_VERSION: i64 =" in l).split("=")[1].strip(" ;"))
        if v != newest:
            problems.append(f"store is at version {v}, not {newest}")
        cols = [r[1] for r in db.execute("PRAGMA table_info(docs)")]
        if "of" not in cols:
            problems.append("docs has no `of` column")
        db.close()
        copy = d.dir / f"kin-before-v{newest}.db"
        if was < newest and (not copy.exists() or by_kind(copy) != before):
            problems.append(f"no faithful copy from before at {copy.name}")
        if was == newest and copy.exists():
            problems.append("a store already at the newest version was copied")
        # dropping a thing drops its links, both ways
        db = sqlite3.connect(d.dir / "kin.db")
        a_ = db.execute("INSERT INTO docs(kind, body) VALUES ('person', '{\"name\": \"Test Anna\"}')").lastrowid
        b_ = db.execute("INSERT INTO docs(kind, body) VALUES ('event', '{\"title\": \"Test tea\", \"at\": \"2026-12-18\"}')").lastrowid
        db.execute("INSERT INTO links(from_id, to_id, how) VALUES (?, ?, 'with')", (b_, a_))
        db.commit(); db.close()
        d.call("drop", id=a_)
        db = sqlite3.connect(d.dir / "kin.db")
        left = db.execute("SELECT count(*) FROM links WHERE from_id = ? OR to_id = ?", (a_, a_)).fetchone()[0]
        db.execute("DELETE FROM docs WHERE id = ?", (b_,)); db.commit(); db.close()
        if left:
            problems.append("dropping a thing left its links")
        # a dropped thing comes back with undo, through kin's own doors
        db = sqlite3.connect(d.dir / "kin.db")
        n = db.execute("INSERT INTO docs(kind, body) VALUES ('note', '{\"title\": \"Test undo\", \"text\": \"x\"}')").lastrowid
        db.commit(); db.close()
        d.call("drop", id=n)
        d.call("undo", id=n)
        db = sqlite3.connect(d.dir / "kin.db")
        back = db.execute("SELECT kind FROM docs WHERE id = ?", (n,)).fetchone()
        db.execute("DELETE FROM docs WHERE id = ?", (n,)); db.execute("DELETE FROM versions WHERE doc = ?", (n,)); db.commit(); db.close()
        if not back or back[0] != "note":
            problems.append("undo did not bring a dropped thing back")
        # an app kin made reads the person's things and keeps one through kin's checks, recorded as its doing
        db = sqlite3.connect(d.dir / "kin.db")
        app = db.execute("INSERT INTO docs(kind, body) VALUES ('app', '{\"title\": \"Groceries\", \"html\": \"\"}')").lastrowid
        db.commit(); db.close()
        kept = json.loads(d.call("app_keep", app=app, kind="list", thing='{"title": "Test shop", "items": [{"text": "Milk", "done": false}]}', id=0))
        bad = json.loads(d.call("app_keep", app=app, kind="list", thing='{"items": []}', id=0))
        mine = [t for t in json.loads(d.call("app_things", app=app, kind="list")) if t.get("id") == kept.get("id")]
        db = sqlite3.connect(d.dir / "kin.db")
        said = db.execute("SELECT what FROM record ORDER BY id DESC LIMIT 1").fetchone()[0]
        db.execute("DELETE FROM docs WHERE id IN (?, ?)", (app, kept.get("id", 0))); db.commit(); db.close()
        if not kept.get("id") or not mine or mine[0].get("title") != "Test shop":
            problems.append(f"an app could not keep and read back a list: {kept}")
        if "problem" not in bad:
            problems.append("an app kept a list without a title")
        if "Groceries" not in said:
            problems.append(f"an app's keep was not recorded as its doing: {said!r}")
        # an app uses only what it was lent, whatever it asks for, and it is taken back in what kin can reach
        db = sqlite3.connect(d.dir / "kin.db")
        app = db.execute("INSERT INTO docs(kind, body) VALUES ('app', '{\"title\": \"Test meter\", \"html\": \"\"}')").lastrowid
        db.commit(); db.close()
        web = lambda url: json.loads(d.call("app_web", app=app, method="GET", url=url, headers=[], body=""))
        before = web("http://127.0.0.1:9/x")
        d.call("lend", app=app, what="127.0.0.1")
        after = web("http://127.0.0.1:9/x")
        came = json.loads(d.call("app_web_came", job=after.get("job", 0)))
        other, file = web("https://site.example/"), web("file:///etc/hosts")
        asks = json.dumps({"messages": [{"role": "user", "text": "hello"}], "model": ""})
        unlent = ("problem" in d.call("app_chat", app=app, ask=asks), "problem" in d.call("app_search", app=app, query="hello"), "problem" in d.call("app_paint", app=app, words="a cup"), "problem" in d.call("app_embed", app=app, texts='["hello"]'), d.call("app_notice", app=app, words="hello"), d.call("lend", app=app, what="everything"))
        rows = [r for r in json.loads(d.call("reach")) if r["what"] == "Test meter: 127.0.0.1"]
        d.call("turn_off", id=rows[0]["id"] if rows else 0)
        back = web("http://127.0.0.1:9/x")
        db = sqlite3.connect(d.dir / "kin.db")
        db.execute("DELETE FROM docs WHERE id = ?", (app,)); db.commit(); db.close()
        if before != {"host": "127.0.0.1"} or not after.get("job") or came.get("status") != 0 or other != {"host": "site.example"} or "problem" not in file:
            problems.append(f"an app reaching a site: {before}, lent {after}, came {came}, another {other}, a file {file}")
        if unlent != (True, True, True, True, "false", "false") or len(rows) != 1 or back != {"host": "127.0.0.1"}:
            problems.append(f"an app used what it was not lent, or kept it: {unlent}, {rows}, {back}")
        # a pin held open stays held, and is put back; only a pin can be held
        db = sqlite3.connect(d.dir / "kin.db")
        p = db.execute("INSERT INTO docs(kind, body) VALUES ('pin', '{\"what\": \"Test weather\", \"value\": \"9°\"}')").lastrowid
        note = db.execute("INSERT INTO docs(kind, body) VALUES ('note', '{\"title\": \"Not a pin\", \"text\": \"x\"}')").lastrowid
        db.commit(); db.close()
        held = lambda: [x.get("held") for x in json.loads(d.call("pins", now="2026-12-21T09:00")) if x.get("id") == p]
        d.call("pin_hold", id=p, held=True)
        up = held()
        d.call("pin_hold", id=p, held=False)
        down = held()
        wrong = d.call("pin_hold", id=note, held=True)
        db = sqlite3.connect(d.dir / "kin.db")
        db.execute("DELETE FROM docs WHERE id = ?", (note,)); db.commit(); db.close()
        # pins held open keep the order they were arranged in
        db = sqlite3.connect(d.dir / "kin.db")
        q = db.execute("INSERT INTO docs(kind, body) VALUES ('pin', '{\"what\": \"Test clock\", \"value\": \"9:00\"}')").lastrowid
        db.commit(); db.close()
        # so do the ones that are not, apart from those
        d.call("pins_arranged", ids=json.dumps([q, p]))
        spots = {x.get("id"): x.get("spot") for x in json.loads(d.call("pins", now="2026-12-21T09:00"))}
        d.call("pin_hold", id=p, held=True); d.call("pin_hold", id=q, held=True)
        d.call("pins_arranged", ids=json.dumps([q, p]))
        places = {x.get("id"): x.get("place") for x in json.loads(d.call("pins", now="2026-12-21T09:00"))}
        db = sqlite3.connect(d.dir / "kin.db")
        db.execute("DELETE FROM docs WHERE id IN (?, ?)", (p, q)); db.commit(); db.close()
        if spots.get(q) != 1 or spots.get(p) != 2:
            problems.append(f"pins not held open did not keep their arranged order: {spots}")
        if places.get(q) != 1 or places.get(p) != 2:
            problems.append(f"held pins did not keep their arranged order: {places}")
        if up != [True] or down != [False] or wrong != "false":
            problems.append(f"holding a pin open: held {up}, put back {down}, a note {wrong}")
        # every put, change and drop through kin's doors leaves one line in the record
        db = sqlite3.connect(d.dir / "kin.db")
        lines = db.execute("SELECT count(*) FROM record").fetchone()[0]
        n = db.execute("INSERT INTO docs(kind, body) VALUES ('note', '{\"title\": \"Test record\", \"text\": \"x\"}')").lastrowid
        db.commit(); db.close()
        d.call("drop", id=n)
        d.call("undo", id=n)
        d.call("drop", id=n)
        db = sqlite3.connect(d.dir / "kin.db")
        said = [w for (w,) in db.execute("SELECT what FROM record ORDER BY id DESC LIMIT 3")]
        if db.execute("SELECT count(*) FROM record").fetchone()[0] - lines != 3 or "Test record" not in said[0]:
            problems.append(f"a drop, undo and drop did not leave three record lines: {said}")
        # someone reading the store, for however long, never keeps kin from saving (it waits 5 seconds at most)
        reader = sqlite3.connect(d.dir / "kin.db")
        reader.execute("BEGIN"); reader.execute("SELECT count(*) FROM docs").fetchone()
        db.close()
        d.call("undo", id=n)
        d.call("drop", id=n)
        reader.close()
        db = sqlite3.connect(d.dir / "kin.db")
        # past the grace, a dropped thing is gone for good: its earlier copies go at kin's next tick
        db.execute("UPDATE versions SET at = datetime('now', '-31 days') WHERE doc = ?", (n,)); db.commit(); db.close()
        kept = Path(tempfile.mkdtemp(prefix="kin-grace-")) / "kin.db"
        copy_store(d.dir / "kin.db", kept)
        # a tick does what is due, and nothing of theirs may be done from a copy of their store
        quiet = sqlite3.connect(kept); quiet.execute("DELETE FROM docs WHERE kind IN ('event', 'ability', 'asking', 'away', 'model')"); quiet.commit(); quiet.close()
        d.close()
        d = Doors(store=kept)
        shutil.rmtree(kept.parent, ignore_errors=True)
        for _ in range(5):      # one that finds the store being written is done again at the next
            d.call("turn", input=json.dumps({"event": "tick", "now": "2026-01-01T09:00"}))
            left = sqlite3.connect(d.dir / "kin.db")
            gone = not left.execute("SELECT 1 FROM versions WHERE doc = ?", (n,)).fetchone(); left.close()
            if gone: break
            time.sleep(1)
        if d.call("undo", id=n) != "false":
            problems.append("a thing dropped 31 days ago came back")
        # the pages a pin was read from go with the lane it was read in; anything else it kept, and any other page, stays
        db = sqlite3.connect(d.dir / "kin.db")
        put = lambda kind, body: db.execute("INSERT INTO docs(kind, body) VALUES (?, ?)", (kind, body)).lastrowid
        page, said, note, other = put("fetched", "<rss>news</rss>"), put("used", "all green"), put("note", '{"title": "Test pin"}'), put("fetched", "another page")
        lines = f"fetched https://example.com: status 200, stored as #{page}\nused build: all green (stored as #{said})\nmade a note, stored as #{note}"
        lane = put("away", json.dumps({"state": json.dumps({"outcome": "the news", "pin": "news", "recent": lines}), "growing": ""}))
        db.commit(); db.close()
        d.call("pin_done", lane_id=lane)
        db = sqlite3.connect(d.dir / "kin.db")
        left = [i for (i,) in db.execute("SELECT id FROM docs WHERE id IN (?, ?, ?, ?, ?)", (page, said, note, other, lane))]
        if left != [note, other]:
            problems.append(f"a pin looked up left {left}, not {[note, other]}")
        db.execute("DELETE FROM docs WHERE id IN (?, ?)", (note, other)); db.commit(); db.close()
        # everything exported as files, and a fresh kin fed kin.json holds the same things
        (d.dir / "Downloads").mkdir()
        out = d.call("export_all")
        if not out or not (d.dir / out / "kin.json").exists():
            problems.append(f"export wrote no kin.json ({out!r})")
        else:
            dump = (d.dir / out / "kin.json").read_text()
            mine = {}
            for k, body in {(x["kind"], x["body"]) for x in json.loads(dump)["docs"]}:
                mine[k] = mine.get(k, 0) + 1
            fresh = Doors()
            try:
                fresh.call("import_all", text=dump)
                theirs = by_kind(fresh.dir / "kin.db")
                for k, n in mine.items():
                    if theirs.get(k, 0) < n:
                        problems.append(f"imported {theirs.get(k, 0)} {k}, not {n}")
                if fresh.call("import_all", text=dump) != "0":
                    problems.append("importing the same export twice added things")
            finally:
                fresh.close()
        after = by_kind(d.dir / "kin.db")
        d.call("read_doc", id=1)   # opening again moves nothing and copies nothing new
        if by_kind(d.dir / "kin.db") != after:
            problems.append("a second open changed the store")
    except Exception as e:
        problems.append(f"stopped: {e}")
    finally:
        d.close()
    print(("FAIL " if problems else "ok   ") + name)
    for p in problems:
        print("     " + p)
    return not problems


def main():
    tmp = Path(tempfile.mkdtemp(prefix="kin-store-"))
    ok = True
    try:
        old_store(tmp / "old.db")
        ok &= check("an old store, from before versions", tmp / "old.db")
        if REAL.exists():
            copy_store(REAL, tmp / "real.db")
            ok &= check("a copy of this Mac's kin store", tmp / "real.db")
    finally:
        shutil.rmtree(tmp, ignore_errors=True)
    return 0 if ok else 1


if __name__ == "__main__":
    sys.exit(main())
