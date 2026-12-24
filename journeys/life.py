"""A full life in kin, all made up, to test on: an empty store hides what a year of use brings (kin once cut their own
words off the end of a prompt that a full store had filled).

    fill(store, now)     puts it in a store kin has opened once
"""
import json
import random
import sqlite3
from datetime import datetime, timedelta

FIRST = "Sam Tamsin Ruth Ines Otto Marta Joel Priya Hugo Lena Noor Felix Clara Bram Yuki Ada Milo Greta Tomas Iris".split()
LAST = "Winter Vale Moss Harrow Lund Pike Ashby Orr Finch Reyes Holt Quill Marsh Bell Dray".split()
WORK = ["Quoting the Winter table", "Harbour release readiness", "Planning a week in Lisbon", "Learning to bake",
        "Keeping up with post", "Books for the quarter", "The workshop website", "Finding a van", "The oak order", "Reading the news"]
DOING = ["reading what is left to do", "writing back about the price", "comparing two dates", "looking at pictures of joints",
         "checking the figures again", "reading a long page", "moving things between lists", "watching a video on finishing oil"]
APPS = ["Mail", "Safari", "Numbers", "Notes", "Pages", "Calendar", "Google Chrome", "Photos"]


def fill(store, now=None):
    now, r = now or datetime.now(), random.Random(7)
    db = sqlite3.connect(store)
    stamp = lambda t: t.strftime("%Y-%m-%dT%H:%M")

    def put(kind, body, ago=0.0):
        text = body if isinstance(body, str) else json.dumps(body)
        at = (now - timedelta(hours=ago)).strftime("%Y-%m-%d %H:%M:%S")
        return db.execute("INSERT INTO docs (kind, body, at, of) VALUES (?, ?, ?, '')", (kind, text, at)).lastrowid

    people = [f"{a} {b}" for a in FIRST for b in LAST][:220]
    for n, name in enumerate(people):
        put("person", {"name": name} | ({"email": f"{name.split()[0].lower()}@example.com"} if n % 3 == 0 else {}), 900 - n)
    put("person", {"name": "Ruth Vale", "relation": "sister", "birthday": "--03-14"}, 20)
    for fact in ["Makes furniture for a living, mostly oak", "Lives in Bath", "Vegetarian", "Has a dog called Biscuit", "Learning Portuguese",
                 "Prefers trains to flying", "Up at six most days", "Drinks tea, not coffee", "Working on a table for Familie Winter"]:
        put("about", {"fact": fact, "from": "told", "on": stamp(now - timedelta(days=30))[:10], "source": fact}, 700)
    for n in range(50):
        when = now.replace(minute=0) + timedelta(days=n - 30, hours=n % 5)
        put("event", {"title": r.choice(["Call with ", "Lunch with ", "Fitting for ", "Delivery to "]) + r.choice(people), "at": stamp(when), "done": when < now}, 40)
    put("event", {"title": "Dentist", "at": stamp((now + timedelta(days=2)).replace(hour=11, minute=30))}, 40)
    long = lambda about: "\n".join(f"{n + 1}. {about}: {r.choice(DOING)}, then {r.choice(DOING)}; {r.choice(people)} to say by {r.choice(['Monday', 'Friday'])}." for n in range(75))
    notes = [put("note", {"title": t, "text": long(t)}, 30 + n) for n, t in enumerate(WORK[:6])]
    put("note", {"title": "Wifi", "text": "The workshop wifi is OAKLEAF, password on the fridge."}, 60)
    lists = [put("list", {"title": t, "items": [{"text": x, "done": False} for x in xs]}, 25) for t, xs in {
        "Shopping": ["parmesan", "lemons", "oat milk", "candles"], "Workshop": ["sandpaper 240", "danish oil", "brass screws"],
        "Books to read": ["The Overstory", "Piranesi"], "Lisbon": ["tram 28", "tile museum", "pastel de nata"]}.items()]
    for id, why in zip(notes[:4] + lists[:3], ["for the Winter table", "you wanted it near", "the trip", "for Sunday", "for tonight", "for the workshop", "for later"]):
        put("cue", {"key": f"#{id}", "why": why}, 10)
    for n, (what, value, line) in enumerate([("weather in Bath", "9° cloudy", "dry until six"), ("clock in Lisbon", "", ""), ("next train", "10:42", "platform 1"),
                                             ("oak price", "£46", "a cubic foot, up 2%"), ("news", "Bridge reopens", "after two years"), ("exchange rate", "1.19", "euros to the pound")]):
        put("pin", {"what": what, "ask": what, "on": stamp(now), "at": stamp(now), "value": value or stamp(now)[11:], "line": line or "today", "place": n}, 3)
    for n in range(900):
        t = now - timedelta(minutes=4 + n * 3)
        put("noticed", {"at": t.strftime("%Y-%m-%d %H:%M"), "til": (t + timedelta(minutes=2)).strftime("%Y-%m-%d %H:%M"), "app": r.choice(APPS),
                        "doing": f"{r.choice(DOING)} for {r.choice(people)}", "stretch": WORK[(n // 6) % 10] + ("" if n < 200 else f", part {n // 60}")})
    asked = ["what's on the shopping list?", "how do I finish oak?", "draft the quote for the Winter table", "when is the tile museum open?", "add candles to the shopping"]
    for n in range(240):
        a = r.choice(asked)
        put("trail", {"at": stamp(now - timedelta(hours=3 * n + 5)), "gist": r.choice(WORK), "asked": a, "talk": a, "said": f"{r.choice(DOING)}.", "words": long(a)[:900]}, 3 * n + 5)
    # pages read, searches and past conversations: most of a real store's size, and none of it about today
    page = json.dumps({"url": "https://example.com/oak", "text": long("oak") * 2})
    for n in range(1700):
        put("fetched", page, 2 * n + 30)
    for n in range(120):
        put("past", {"outcome": r.choice(asked), "talk": [], "recent": long("then")[:9000], "began": f"{r.choice(asked)} ({n})", "turns": [], "at": stamp(now - timedelta(hours=30 + n))}, 30 + n)
    ago = lambda m: stamp(now - timedelta(minutes=m))
    # the talk they are in the middle of, about two long notes
    put("state", {"outcome": "how much oak is left to buy for the Winter table?", "screen": "said: Two boards, about £92.", "active": False, "at": ago(20), "gist": "The Winter table",
                  "focus": [{"key": f"#{notes[0]}", "why": "the quote you are on", "at": 1}, {"key": f"#{notes[1]}", "why": "what you asked before", "at": 2}, {"key": f"#{notes[2]}", "why": "the trip", "at": 3}],
                  "turns": [{"at": ago(60), "asked": "what is left on the harbour release?", "said": "Twelve changes are ready, and the tests passed."},
                            {"at": ago(40), "asked": "remind me what the quote came to", "said": "£1,180 with the finish."},
                            {"at": ago(20), "asked": "how much oak is left to buy for the Winter table?", "said": "Two boards, about £92."}],
                  "began": "what is left on the harbour release?"}, 0.3)
    for m, a, said in ((60, "what is left on the harbour release?", "Twelve changes are ready, and the tests passed."), (40, "remind me what the quote came to", "£1,180 with the finish."), (20, "how much oak is left to buy for the Winter table?", "Two boards, about £92.")):
        put("trail", {"at": ago(m), "gist": "The Winter table", "asked": a, "talk": "what is left on the harbour release?", "said": said, "words": said}, m / 60)
    db.commit()
    db.close()
