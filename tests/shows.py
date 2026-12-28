"""what kin shows, drawn on the real page with no model (ADR 0013): each kind of thing it can show is kept, then presented
as the page does it, with a line above it and without, and must be on the screen.

  python3 tests/shows.py [pictures DIR]
"""
import base64, http.server, json, os, re, sqlite3, sys, threading, time
from pathlib import Path

HERE = Path(__file__).resolve().parent.parent
sys.path[:0] = [str(HERE / "bench"), str(HERE / "journeys")]
from doors import Doors  # noqa: E402
from journey import Page  # noqa: E402

YEAR = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]
SHOWN = {
    "table": ("table", {"columns": ["Dinner", "Time", "Cost"], "rows": [["Leek soup", "25 min", "4.20"], ["Mushroom pasta", "15 min", "5.00"]]}, "Leek soup", "td"),
    "bars": ("chart", {"type": "bar", "labels": ["Mon", "Tue", "Wed", "Thu", "Fri"], "series": [{"name": "Steps", "values": [4200, 8100, 6400, 11200, 9000]}]}, "Thu", ".chart .bar"),
    "lines": ("chart", {"type": "line", "labels": YEAR, "series": [{"name": "Lisbon", "values": [11, 12, 14, 16, 18, 21, 23, 24, 22, 18, 14, 12]}, {"name": "Oslo", "values": [-4, -3, 1, 6, 12, 16, 18, 17, 12, 7, 1, -3]}]}, "Oslo", ".chart .line"),
    "two bars": ("chart", {"type": "bar", "labels": ["2023", "2024", "2025"], "series": [{"name": "In", "values": [310, 420, 505]}, {"name": "Out", "values": [280, 390, 410]}]}, "Out", ".chart .bar"),
    "a table's figures": ("chart", {"columns": ["Month", "Lisbon", "Oslo"], "rows": [[m, str(i + 10), i - 3] for i, m in enumerate(YEAR)]}, "Oslo", ".chart .line"),
    "both ways at once": ("chart", {"type": "bar", "columns": [], "rows": [], "labels": ["Lunch", "Cab", "Coat"], "series": [{"name": "Spend", "values": [23.5, 8, 60]}]}, "Coat", ".chart .bar"),
    "a month": ("chart", {"type": "line", "labels": [f"{d} December" for d in range(1, 32)], "series": [{"name": "Rain, mm", "values": [(d * 7) % 13 for d in range(31)]}]}, "Rain, mm", ".chart .line"),
}

DOT = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg=="     # one grey dot
pictures = Path(sys.argv[2]) if sys.argv[1:2] == ["pictures"] else None
env = {k: None for k in os.environ if k.endswith("_API_KEY") or k.startswith("VOW_")}
kin = Doors(env)
kin.call("gist", front=0)
page = Page(kin, [])
failed = []
try:
    time.sleep(2)
    for name, (kind, body, word, part) in SHOWN.items():
        db = sqlite3.connect(kin.dir / "kin.db")
        doc = db.execute("INSERT INTO docs(kind, body) VALUES (?, ?)", (kind, json.dumps(body))).lastrowid
        db.commit()
        db.close()
        for line in ("", "Here it is."):
            block = json.dumps({"type": "show", "kind": kind, "doc": doc, **({"text": line} if line else {})})
            got = json.loads(page.js(f"""await present([{block}]); await new Promise((r) => setTimeout(r, {2200 if pictures else 300}));
                const s = document.getElementById("stage"); return JSON.stringify({{ said: s.textContent, parts: s.querySelectorAll({json.dumps(part)}).length }});"""))
            ok = word in got["said"] and got["parts"] > 0 and line in got["said"]
            print(f"{'ok  ' if ok else 'FAIL'} {name} {'with' if line else 'without'} a line above it" + ("" if ok else f": {got}"))
            if not ok:
                failed.append(name)
        if pictures:
            page.shot(pictures / f"{name.replace(' ', '-')}.png")
    # the flock shows what is left of a form, the words an answer turns on, and never lays the same lines twice
    FLOCK = {
        "a form's empty fields": ("""stage.replaceChildren(Blocks.ask({ title: "Book it", fields: [{ name: "who", label: "Who", kind: "text" }, { name: "day", label: "Day", kind: "text" }] }, () => {}));
            const [who] = stage.querySelectorAll("input"); who.focus(); tendForm(); const both = laid.at(-1);
            who.value = "Sam"; stage.querySelectorAll("input")[1].focus(); tendForm(); return JSON.stringify([both, laid.at(-1)]);""", [[2, 0], [1, 0]]),
        "a full form's button": ("""for (const i of stage.querySelectorAll("input")) i.value = "x"; tendForm();
            return JSON.stringify([laid.at(-1), Math.round(lines.at(-1)[0].width) === Math.round(stage.querySelector("form button").getBoundingClientRect().width)]);""", [[1, -1], True]),
        "the words that matter": ("""stage.replaceChildren(Blocks.say({ text: "The 9:12 stops everywhere. **Take the 9:40**, it is quicker." })); kin.tend(null); underline("take the 9:40");
            const n = laid.at(-1)[0]; underline("not in it"); return JSON.stringify([n, laid.at(-1)[0], kin.tending()]);""", [1, 1, True]),
        # a scene that could not be made (no key here can): the note only when the thing alone leaves something out
        "a scene that is all there in the thing": ("""note(""); await drawnFrom({ formation: "🦅", thing: "eagle", scene: "an eagle in flight" }); await wait(900); return JSON.stringify(newest);""", ""),
        "a scene with more in it than the thing": ("""await drawnFrom({ formation: "🦅", thing: "eagle", scene: "an eagle reading" }); await wait(900); return JSON.stringify(newest);""",
            "Only the eagle: the rest could not be drawn just now"),
        # asked to see things, they are shown large, in rows; beside words worth reading, or alone, the way chosen for them stands
        "pictures that are the answer": ("""const p = (n, way) => Array.from({ length: n }, (_, i) => `![a](https://a.example/${i}.jpg "${way}")`).join("\\n"), at = (t) => { const b = Blocks.say({ text: t }), m = b.querySelector(".media"); return `${m.dataset.placement} ${m.querySelectorAll(".row").length}`; };
            return JSON.stringify([at(`Three.\\n${p(3, "moment")}`), at(p(6, "strip")), at(`One.\\n${p(1, "strip")}`), at(`${"word ".repeat(60)}\\n${p(3, "strip")}`), at(`- eggs\\n- milk\\n\\n${p(3, "strip")}`), at(`Look.\\n${p(2, "margin")}`)]);""",
            ["wall 1", "wall 2", "strip 0", "strip 0", "strip 0", "margin 0"]),
        # an address is said by its site, never written out, and the stop after it is the sentence's
        "an address in the words": ("""const b = Blocks.say({ text: "See [https://a.example/a/very/long/way?to=it](https://a.example/a/very/long/way?to=it), [the page](https://b.example/x) or https://www.c.example/y." });
            return JSON.stringify([b.textContent.trim(), [...b.querySelectorAll("a")].map((a) => a.getAttribute("href"))]);""",
            ["See a.example, the page or c.example.", ["https://a.example/a/very/long/way?to=it", "https://b.example/x", "https://www.c.example/y"]]),
        # a list of theirs, ticked where it is: struck through at once, kept, and back as it was when it cannot be
        "a list ticked by hand": ("""window.kept = []; stage.replaceChildren(ticks(Blocks.say({ text: "Here:\\n\\n# Shop\\n\\n- eggs\\n- milk (done)\\n- gone" }), 9)); const li = [...stage.querySelectorAll("li")], on = () => li.map((l) => l.classList.contains("done"));
            const was = on(); li[0].click(); li[1].dispatchEvent(new KeyboardEvent("keydown", { key: " ", bubbles: true })); const at = on(); li[2].click(); const hoped = on()[2]; await wait(500); return JSON.stringify([was, at, hoped, on(), li[0].getAttribute("aria-checked")]);""",
            [[False, True, False], [True, False, False], True, [True, False, False], "true"]),
        "a thing nobody has a picture of": ("""const d = await drawnFrom({ formation: "", thing: "Acme Brewery logo" }); return JSON.stringify([d.what, d.missing]);""", ["", "Acme Brewery logo"]),
    }
    page.js("window.laid = []; window.lines = []; const tend = kin.tend; kin.tend = (b, f = -1) => { if (b) { laid.push([b.length, f]); lines.push(b); } tend(b, f); }; return ''")
    def looks(a):
        kin.on_news(json.dumps({"job": 8001, "done": True, "ok": True}))    # what it looked for is there at once
        return '{"came": [], "jobs": [8001], "emoji": ""}'
    real, told = kin.call, {"sketch": lambda a: "0", "picture_of": looks, "picture_came": lambda a: '{"draw": "", "photos": []}' if "Acme" in a["thing"] else '{"draw": "🦅"}' if a["jobs"] == [8001] else "{}", "list_tick": lambda a: "false" if a["item"] == "gone" else "true", "thing_leaves_out": lambda a: "true" if "reading" in a["scene"] else "false"}
    kin.call = lambda door, **a: told[door](a) if door in told else real(door, **a)
    for name, (js, want) in FLOCK.items():
        got = json.loads(page.js(js))
        print(f"{'ok  ' if got == want else 'FAIL'} the flock under {name}" + ("" if got == want else f": {got}"))
        if got != want:
            failed.append(name)
    # the chip gone while the flock is set up never stops kin opening, and the flock is there once it can be
    got = json.loads(page.js("""const W = WebGL2RenderingContext.prototype, was = W.getShaderParameter, link = W.linkProgram; let linked = 0;
        W.getShaderParameter = () => false; const flock = Murmuration(document.createElement("canvas"), 64, () => [0, 0, 0, 0]); let threw = false;
        try { flock.begin(() => [0, 0, 0]); } catch (_) { threw = true; }
        W.getShaderParameter = was; W.linkProgram = function (p) { linked++; return link.call(this, p); };
        await new Promise((r) => setTimeout(r, 1500)); W.linkProgram = link; return JSON.stringify([threw, linked]);"""))
    print(f"{'ok  ' if got == [False, 5] else 'FAIL'} the flock is set up again" + ("" if got == [False, 5] else f": {got}"))
    if got != [False, 5]:
        failed.append("the flock set up again")
    # cues and pins are put in order by hand, open or not, and stay so when they are looked at again
    db = sqlite3.connect(kin.dir / "kin.db")
    for word in ("Harbour", "Garden", "Lantern"):
        db.execute("INSERT INTO docs(kind, body) VALUES ('cue', ?)", (json.dumps({"key": word.lower(), "why": "You asked me to."}),))
        db.execute("INSERT INTO docs(kind, body) VALUES ('pin', ?)", (json.dumps({"what": word, "value": "9", "on": "x"}),))
    db.commit()
    db.close()
    page.js("""stage.replaceChildren(); await keepCues(); await keepPins(); await new Promise((r) => setTimeout(r, 1200));
        window.timesOpened = 0; const mind = bringToMind; bringToMind = (...a) => { timesOpened++; return mind(...a); };
        window.order = (edge) => [...edge.querySelectorAll(edge === cuesEl ? ".at:not(.going)" : ".pin:not(.going)")].map((e) => edge === cuesEl ? e.dataset.key : e.p.what.toLowerCase());
        window.drag = async (edge, from, to) => { const all = [...edge.children], r = all[from].getBoundingClientRect(), t = all[to].getBoundingClientRect(), x = r.left + 20;
            const at = (type, y, on) => on.dispatchEvent(new PointerEvent(type, { bubbles: true, clientX: x, clientY: y, button: 0 }));
            const face = all[from].querySelector(".face"), y = r.top + r.height / 2, end = t.top + t.height * (to > from ? .9 : .1);
            at("pointerdown", y, face); for (let i = 1; i <= 8; i++) { at("pointermove", y + (end - y) * i / 8, window); await new Promise((n) => setTimeout(n, 20)); }
            const lifted = all[from].classList.contains("lifted"); if (edge === cuesEl) await keepCues(); else await keepPins(); const during = order(edge);
            at("pointerup", end, window); face.click(); await new Promise((n) => setTimeout(n, 400));
            const now = order(edge); if (edge === cuesEl) await keepCues(); else await keepPins(); return [lifted, during, now, order(edge), timesOpened]; }; return ''""")
    down, up = ["garden", "lantern", "harbour"], ["harbour", "garden", "lantern"]
    ORDERED = {
        "a cue dragged down": ("return JSON.stringify(await drag(cuesEl, 0, 2));", [True, down, down, down, 0]),
        "a cue dragged up": ("return JSON.stringify(await drag(cuesEl, 2, 0));", [True, up, up, up, 0]),
        "a pin dragged down": ("return JSON.stringify(await drag(pinsEl, 0, 2));", [True, down, down, down, 0]),
        "a pin dragged up": ("return JSON.stringify(await drag(pinsEl, 2, 0));", [True, up, up, up, 0]),
        "one is dragged above one held open": ("""await holdPin(pinsEl.children[2], true); await new Promise((r) => setTimeout(r, 1300)); const held = order(pinsEl); return JSON.stringify([held, ...await drag(pinsEl, 1, 0)]);""", [["lantern", "harbour", "garden"], True, *[["harbour", "lantern", "garden"]] * 3, 0]),
        "and one held open below the rest": ("return JSON.stringify(await drag(pinsEl, 1, 2));", [True, *[["harbour", "garden", "lantern"]] * 3, 0]),
        "a press that does not move still opens it": ("""cuesEl.querySelector(".face").click(); await new Promise((n) => setTimeout(n, 100)); const n = timesOpened; outOfMind(); return JSON.stringify(n);""", 1),
    }
    for name, (js, want) in ORDERED.items():
        got = json.loads(page.js(js))
        print(f"{'ok  ' if got == want else 'FAIL'} {name}" + ("" if got == want else f": {got}"))
        if got != want:
            failed.append(name)
    page.js("""for (const e of [cuesEl, pinsEl]) e.replaceChildren(); return ''""")
    # Up and Down go round the guesses in an empty line
    page.js("""kin.tend(null); stage.replaceChildren(); suggesting++; clearTimeout(musing);
        window.press = (key, shiftKey = false) => { composing.dispatchEvent(new KeyboardEvent("keydown", { key, shiftKey, bubbles: true, cancelable: true })); return composing.value || guessing; };
        window.fresh = (...all) => { clearTimeout(musing); composing.value = ""; guessEl.replaceChildren(); guessEl.className = ""; guessing = ""; guesses = all; which = 0; };
        return ''""")
    ARROWS = {
        "Down goes round the guesses": ("""fresh("one", "two", "three"); return JSON.stringify([1, 2, 3, 4].map(() => press("ArrowDown")));""", ["one", "two", "three", "one"]),
        "Up goes round the other way": ("""fresh("one", "two", "three"); return JSON.stringify([1, 2, 3, 4].map(() => press("ArrowUp")));""", ["three", "two", "one", "three"]),
        "from the one kin is showing": ("""fresh("one", "two", "three"); await muse(); const was = guessing; return JSON.stringify([was, press("ArrowDown"), press("ArrowUp"), press("ArrowUp")]);""", ["one", "two", "one", "three"]),
        "it is there at once, and stays": ("""fresh("one", "two", "three"); await muse(); muse(); await after(200); press("ArrowDown"); const now = guessEl.textContent; await after(5800);
            return JSON.stringify([now, guessEl.textContent, guessEl.classList.contains("go")]);""", ["two", "two", False]),
        "Tab takes the one they stopped at": ("""fresh("one", "two", "three"); press("ArrowDown"); press("ArrowDown"); press("Tab"); return JSON.stringify([composing.value, guessing]);""", ["two", ""]),
        "a guess stands above the line, never in it": ("""fresh("one"); press("ArrowDown"); const g = guessEl.getBoundingClientRect(), c = composing.getBoundingClientRect();
            return JSON.stringify([g.height > 0 && g.bottom <= c.top + 4, guessesEl.classList.contains("on"), echoEl.textContent]);""", [True, True, ""]),
        "a letter typed sends it off at once": ("""fresh("one"); press("ArrowDown"); composing.value = "o"; composing.dispatchEvent(new Event("input")); const now = [guessing, guessesEl.classList.contains("on")];
            await after(200); return JSON.stringify([...now, guessEl.childElementCount, composing.value]);""", ["", False, 0, "o"]),
        "words of their own keep the arrows": ("""fresh("one", "two"); composing.value = "hello"; return JSON.stringify([press("ArrowUp"), press("ArrowDown")]);""", ["hello", "hello"]),
    }
    page.js("window.after = (ms) => new Promise((r) => setTimeout(r, ms)); return ''")
    for name, (js, want) in ARROWS.items():
        got = json.loads(page.js(js))
        print(f"{'ok  ' if got == want else 'FAIL'} the arrows: {name}" + ("" if got == want else f": {got}"))
        if got != want:
            failed.append(name)
    if pictures:
        page.js("fresh('Plan a walk for Saturday', 'What needs doing first?', 'Add milk to the list'); composing.focus(); press('ArrowDown'); press('ArrowDown'); await after(900); return ''")
        page.shot(pictures / "a-guess-by-arrow.png")
    page.js("fresh(); composing.dispatchEvent(new Event('input')); clearTimeout(musing); return ''")
    # the flock never leaves the window: what is out of sight is not gone to, however kin was asked to
    STAYS = {
        "all of it, whatever shape it is in": ("""kin.attend(null); kin.tend(null); const past = [];
            for (const [state, x, y] of [["gear", innerWidth - 40, innerHeight - 40], ["mic", 640, innerHeight - 40], ["voice", innerWidth - 60, 400], ["resting", 640, innerHeight - 40]]) {
                kin.set(state); kin.to(x, y); await after(2600); const b = kin.body(); past.push(b.y + b.tall > innerHeight + 4 || b.x + b.wide > innerWidth + 4 ? [state, Math.round(b.y + b.tall - innerHeight), Math.round(b.x + b.wide - innerWidth)] : ""); }
            kin.set("resting"); return JSON.stringify(past);""", ["", "", "", ""]),
        "nothing past an edge takes it there": ("""kin.tend(null); const far = (top) => ({ left: 300, top, width: 200, height: 40 }), worst = [];
            for (const go of [() => kin.attend(far(innerHeight + 200)), () => kin.tend([far(innerHeight - 200), far(innerHeight + 300)], 1), () => kin.to(innerWidth / 2, innerHeight + 300), () => kin.dash(innerWidth + 200, -200)]) {
                go(); await after(1500); const b = kin.body(); worst.push([b.x, b.y].every((v, k) => v > 0 && v < [innerWidth, innerHeight][k]) || [b.x, b.y].map(Math.round)); kin.attend(null); kin.tend(null); }
            return JSON.stringify(worst);""", [True, True, True, True]),
        "however it changes its mind on the way": ("""let out = 0; for (const [a, b, ms] of [[[640, 120], [640, 760], 250], [[1000, 100], [960, 770], 300], [[240, 740], [300, 740], 260], [[1200, 700], [60, 760], 330]]) {
                kin.to(...a); await after(ms); kin.to(...b); for (let n = 0; n < 16; n++) { await after(60); const m = kin.body(); if (m.y < 0 || m.low > innerHeight + 14 || m.x < 0 || m.x > innerWidth) out++; } }
            return JSON.stringify(out);""", 0),
    }
    for name, (js, want) in STAYS.items():
        got = json.loads(page.js("const after = (ms) => new Promise((r) => setTimeout(r, ms)); " + js))
        print(f"{'ok  ' if got == want else 'FAIL'} the flock stays on screen: {name}" + ("" if got == want else f": {got}"))
        if got != want:
            failed.append(name)
    # words to be read stand one line under another, and none goes missing
    rows = """const dots = await Formations.picture(%s, 0, 0, 500), ys = dots.map((d) => d[1]).sort((a, b) => a - b); let n = 1; for (let i = 1; i < ys.length; i++) if (ys[i] - ys[i - 1] > 6) n++;
        return JSON.stringify([n, Math.round(Math.max(...ys) - Math.min(...ys)), dots.length > 3000])"""
    for name, what, ok in [("a word is one line", '"hello"', lambda n, tall: n == 1), ("a time with its day and date stands in lines, large enough to read", '"09:41 Friday 9 January"', lambda n, tall: n >= 3 and tall > 300),
                           ("lines given as lines are written too", '"01:18\nSaturday 26 December"', lambda n, tall: n >= 3)]:
        n, tall, many = json.loads(page.js(rows % json.dumps(what)))
        good = ok(n, tall) and many
        print(f"{'ok  ' if good else 'FAIL'} the flock writes: {name}" + ("" if good else f": {n} lines, {tall} tall"))
        if not good:
            failed.append(name)
    # a view (fireworks, a city at night) is what stands out in it, never the square it was printed on; the sun keeps its rays
    corners = """const dots = await Formations.picture(%s, 0, 0, 200), far = (d) => Math.abs(d[0]) > 85 && Math.abs(d[1]) > 85;
        return JSON.stringify([dots.filter(far).length / dots.length, dots.filter((d) => Math.abs(d[0]) < 12 && Math.abs(d[1]) > 88).length])"""
    for name, what, ok in [("fireworks without their night", "\U0001f386", lambda far, up: far < 0.012), ("the sun with all its rays", "\u2600\ufe0f", lambda far, up: up > 20)]:
        far, up = json.loads(page.js(corners % json.dumps(what)))
        print(f"{'ok  ' if ok(far, up) else 'FAIL'} the flock draws: {name}" + ("" if ok(far, up) else f": {far}, {up}"))
        if not ok(far, up):
            failed.append(name)
    # hidden, it is out again once they set how visible or how big it is, and a change of its own never hides it
    HIDES = {"hidden when they ask": ("flockTo({ hide: true })", True), "out again when they set how visible it is": ("flockTo({ hide: true }); flockTo({ opacity: 80 })", False),
             "out again when they set its size": ("flockTo({ hide: true }); flockTo({ size: 'large' })", False), "still hidden when it only slows": ("flockTo({ hide: true }); flockTo({ pace: 0.5 })", True)}
    for name, (js, want) in HIDES.items():
        got = json.loads(page.js(f"{js}; const hid = flockNow.hide === true; flockTo({{ hide: false }}); return JSON.stringify(hid)"))
        print(f"{'ok  ' if got == want else 'FAIL'} the flock is {name}")
        if got != want:
            failed.append(name)
    # a few words leave room for a gesture, and wherever one goes, the square it has is clear of every word
    clear = """await present([{ type: 'say', text: %s }]); await new Promise((r) => setTimeout(r, 900));
        const p = openPlace(), half = p && p.room / 2, boxes = [];
        for (const walk = document.createTreeWalker(stage, NodeFilter.SHOW_TEXT); walk.nextNode();) { const r = document.createRange(); r.selectNodeContents(walk.currentNode); boxes.push(...r.getClientRects()); }
        const on = p ? boxes.filter((b) => b.width && b.height && b.right > p.x - half && b.left < p.x + half && b.bottom > p.y - half && b.top < p.y + half).length : 0;
        return JSON.stringify([!!p, boxes.length, on])"""
    for name, text, must in [("a few words", "There you go.", True), ("a long answer", "The harbour was quiet that morning. " * 90, False)]:
        room, words, on = json.loads(page.js(clear % json.dumps(text)))
        good = words > 0 and on == 0 and (room or not must)
        print(f"{'ok  ' if good else 'FAIL'} a gesture stands clear of {name}" + ("" if good else f": room {room}, {words} words, {on} under it"))
        if not good:
            failed.append(f"a gesture clear of {name}")
    # an answer grows down its column as it is said, and the flock is out of all of it from the first word
    over = page.js("""await present([]); document.body.classList.add("busy"); const [cx] = [innerWidth / 2]; kin.dash(cx, innerHeight * 0.55); await new Promise((r) => setTimeout(r, 900));
        speakLive("The harbour was quiet.", ""); await new Promise((r) => setTimeout(r, 1500));
        // it has gone aside once it is still: a Mac with much else to do draws fewer of its steps in that time
        for (let last = kin.at(), still = 0, n = 0; still < 20 && n < 600; n++) { await new Promise(requestAnimationFrame); still = Math.hypot(kin.at()[0] - last[0], kin.at()[1] - last[1]) < 0.5 ? still + 1 : 0; last = kin.at(); }
        const [x, y] = kin.at(), [wide, tall] = kin.reach(); let words = "The harbour was quiet."; const on = [];
        for (let n = 0; n < 9; n++) { words += "\\n\\nThe harbour was quiet that morning, and the boats lay still."; speakLive(words, ""); await new Promise((r) => setTimeout(r, 60)); const b = stage.firstElementChild.getBoundingClientRect(); on.push(clearOf(x, y, wide, tall, b) < 1); }
        const stays = Math.hypot(kin.at()[0] - x, kin.at()[1] - y) < 80; clearLive(); document.body.classList.remove("busy"); return JSON.stringify([on.filter(Boolean).length, stays])""")
    print(f"{'ok  ' if over == '[0,true]' else 'FAIL'} the flock is out of a growing answer from its first word" + ("" if over == "[0,true]" else f": {over}"))
    if over != "[0,true]": failed.append("clear of a growing answer")
    # a busy moment costs the flock its fine motes only while it lasts: frames at so many ms each, and the share drawn after
    KEEPS = {
        "all of itself, drawing easily": ([(17, 600, False)], [1]),
        "fewer when it comes late, and all of itself again once that is over": ([(40, 90, False), (17, 3000, False)], [0.7, 1]),
        "all of itself again though it only rests": ([(40, 90, False), (30, 90, False), (38, 1000, True)], [0.7, 0.45, 1]),
        "all of itself when fewer would make no difference": ([(33, 180, False)], [1]),
        "fewer for longer each time it was too soon": ([(40, 90, False), (17, 630, False), (30, 90, False), (17, 630, False)], [0.7, 1, 0.7, 0.7]),
    }
    for name, (runs, want) in KEEPS.items():
        got = json.loads(page.js(f"const keep = Presence.keeping(); return JSON.stringify({json.dumps(runs)}.map(([ms, n, rests]) => {{ let s; for (let i = 0; i < n; i++) s = keep(ms, rests); return s; }}))"))
        print(f"{'ok  ' if got == want else 'FAIL'} the flock keeps {name}" + ("" if got == want else f": {got}"))
        if got != want:
            failed.append(name)
    # kin's ink: its own until they give it one, theirs through a change of colour, and always readable (ADR 0078)
    INK = {
        "is near white on a dark colour and near black on a light one": ("paint('#1a2a4a'); const d = lum(v('--ink')); paint('#f5f2ea'); return JSON.stringify([d > 0.7, lum(v('--ink')) < 0.05]);", [True, True]),
        "is the one they gave, and stays through a new colour": ("paint('#f5f2ea', '#8b1a1a'); const a = v('--ink'); paint('#d9d9d9', '#8b1a1a'); return JSON.stringify([a, v('--ink'), v('--bg')]);", ["#8b1a1a", "#8b1a1a", "#d9d9d9"]),
        "moves only as far as it needs to be read": ("paint('#1a2a4a', '#404040'); const far = reads(); paint('#d9d9d9', '#404040'); return JSON.stringify([far >= 4.4 && far < 5.2, v('--ink')]);", [True, "#404040"]),
        "goes on the theme's own background, and leaves it": ("paint('default', '#8b1a1a'); return JSON.stringify([root.style.getPropertyValue('--bg'), reads() >= 4.4, v('--ink') !== '']);", ["", True, True]),
        "goes back to its own": ("paint('default', 'default'); return JSON.stringify([root.style.getPropertyValue('--ink'), localStorage.getItem('kin-paint')]);", ["", ""]),
    }
    helps = """const root = document.documentElement, v = (n) => root.style.getPropertyValue(n) || (root.style.transition = "none", getComputedStyle(root).getPropertyValue(n).trim());
        const rgb = (c) => c[0] === "#" ? [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)) : c.match(/[\\d.]+/g).slice(0, 3).map(Number);
        const lum = (c) => { const l = rgb(c).map((x) => (x /= 255) <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4); return 0.2126 * l[0] + 0.7152 * l[1] + 0.0722 * l[2]; };
        const reads = () => { const [a, b] = [lum(v("--ink")), lum(v("--bg"))].sort((p, q) => q - p); return (a + 0.05) / (b + 0.05); };
        const paint = (colour, ink = "default") => Paint.to(colour, "", ink);
        """
    for name, (js, want) in INK.items():
        got = json.loads(page.js(helps + js))
        print(f"{'ok  ' if got == want else 'FAIL'} kin's ink {name}" + ("" if got == want else f": {got}"))
        if got != want:
            failed.append(name)
    # keeping time with them ends with the next answer, however that was asked for, and lets the flock go to it
    got = json.loads(page.js("""const beat = () => { const w = document.querySelector(".beat-word.on"); return w ? w.textContent : ""; }, after = (ms) => new Promise((r) => setTimeout(r, ms));
        await present([{ type: "say", text: "With me, then.", rhythm: [{ word: "Breathe in", seconds: 4, flock: "opens" }, { word: "Out", seconds: 6, flock: "closes" }], rounds: 4 }]);
        await after(4500); const keeps = beat(); await present([{ type: "say", text: "Noon." }]); await after(900);
        return JSON.stringify([keeps, document.querySelectorAll(".beat-word").length, kin.forming(), stage.classList.contains("behind")]);"""))
    print(f"{'ok  ' if got == ['Breathe in', 0, False, False] else 'FAIL'} a rhythm ends with the next answer" + ("" if got == ["Breathe in", 0, False, False] else f": {got}"))
    if got != ["Breathe in", 0, False, False]:
        failed.append("rhythm")
    # words the ring is to stand in front of are there long enough to read first, and nothing is suggested meanwhile
    got = json.loads(page.js("""const after = (ms) => new Promise((r) => setTimeout(r, ms)); composing.value = "";
        await present([{ type: "say", text: "You will be alright. Breathe with me, slow and even, and I will keep the count for us both.\\n\\nNothing else needs doing for now.\\n\\nJust this.", rhythm: [{ word: "In", seconds: 4, flock: "opens" }, { word: "Out", seconds: 6, flock: "closes" }], rounds: 4 }]);
        const asked = suggesting; await after(3500); const read = !stage.classList.contains("behind") && !document.querySelector(".beat-word"); await after(8000);
        const keeps = stage.classList.contains("behind") && !!document.querySelector(".beat-word.on"), quiet = suggesting === asked;
        outOfTime(); await after(900); return JSON.stringify([read, keeps, quiet, suggesting - asked]);"""))
    print(f"{'ok  ' if got == [True, True, True, 1] else 'FAIL'} what is said before a rhythm can be read, and nothing is suggested until it is over" + ("" if got == [True, True, True, 1] else f": {got}"))
    if got != [True, True, True, 1]:
        failed.append("read")
    # what kin said stays while something is still being made to go with it, and recedes once that waits or is stopped. By then
    # what was made may have come home by itself, into the empty screen
    got = json.loads(page.js("""const after = (ms) => new Promise((r) => setTimeout(r, ms)), left = async () => { untouched(); clearTimeout(idle); await after(900); return stage.textContent; };
        await present([{ type: "say", text: "It grows on itself." }]); const s = sprout(-77, "Thinking it through", "composing");
        const during = await left(); s.blocks = []; const waits = await left(); if (offshoots.has(-77)) leaves(-77);
        return JSON.stringify([during, waits]);"""))
    want = ["It grows on itself.", ""]
    print(f"{'ok  ' if got == want else 'FAIL'} an answer stays while what goes with it is made" + ("" if got == want else f": {got}"))
    if got != want:
        failed.append("stays while making")
    # a timer runs down on the edge, and what kin said stays while it does
    db = sqlite3.connect(kin.dir / "kin.db")
    db.execute("INSERT INTO docs(kind, body) VALUES ('pin', ?)", (json.dumps({"what": "tea", "value": "", "until": time.strftime("%Y-%m-%dT%H:%M:%S", time.localtime(time.time() + 1500))}),))
    db.commit()
    db.close()
    # what was made above may still be on its way home: an ask waits for that, as it would here
    got = json.loads(page.js("""while (document.body.classList.contains("busy")) await new Promise((r) => setTimeout(r, 100));
        await keepPins(); await present([{ type: "say", text: "Ready at ten." }]); await new Promise((r) => setTimeout(r, 2600));
        return JSON.stringify([document.getElementById("stage").textContent, (document.querySelector("#pins .pin[data-until^='2'] .v") || {}).textContent]);"""))
    got[1] = re.fullmatch("2[45]:[0-9]{2}", got[1] or "") is not None or got[1]
    print(f"{'ok  ' if got == ['Ready at ten.', True] else 'FAIL'} an answer stays while a timer runs" + ("" if got == ["Ready at ten.", True] else f": {got}"))
    if got != ["Ready at ten.", True]:
        failed.append("timer")
    # a pin that has nothing to show is tried less and less often, at once when asked, and afresh once it has something
    PIN = {"id": 7, "what": "build", "on": "", "value": "", "line": "", "ask": "the build", "size": "medium", "icon": "", "svg": "", "link": "", "picture": "", "until": "",
           "stale": True, "every": 300, "again": False, "at": "2026-01-01T09:00", "lines": [], "held": False, "place": 0, "spot": 0, "clock": ""}
    looks, pinned = [], [PIN]
    doors = kin.call
    empty = {"pins": lambda a: json.dumps(pinned), "pin_fresh": lambda a: looks.append(a["id"]) or "0"}
    kin.call = lambda door, **a: empty[door](a) if door in empty else doors(door, **a)
    def looked(ms):
        was = len(looks)
        page.js(f"if (freshened.has(7)) freshened.set(7, freshened.get(7) - {ms}); await keepPins(); await new Promise((r) => setTimeout(r, 250)); return ''")
        return len(looks) - was
    ask = "await freshen(pinsEl.querySelector('[data-id=\"7\"]').p, true); return JSON.stringify(misses.size)"
    got = [looked(0), looked(1000), looked(61000), looked(61000), looked(61000)]
    was = len(looks); page.js(ask); got.append(len(looks) - was)
    got += json.loads(page.js("return JSON.stringify([missRests(20, 10), missRests(20, 300), missRests(20, 86400)].map((ms) => ms / 60000))"))
    pinned[0] = {**PIN, "stale": False, "value": "green", "at": time.strftime("%Y-%m-%dT%H:%M", time.localtime(time.time() + 3600))}
    got.append(json.loads(page.js(ask)))
    kin.call = doors
    want = [1, 0, 1, 0, 1, 1, 5, 30, 30, 0]
    print(f"{'ok  ' if got == want else 'FAIL'} a pin with nothing to show is tried less and less often" + ("" if got == want else f": {got}"))
    if got != want:
        failed.append("empty pin")
    # a picture from the web comes while kin does other things, and one with no copy the size of the screen comes as it is
    class Site(http.server.BaseHTTPRequestHandler):
        def do_GET(self):
            time.sleep(1.2 if "slow" in self.path else 0)
            body = b"" if "gone" in self.path else base64.b64decode(DOT) if "page" not in self.path else b"<html>"
            self.send_response(200 if body else 404); self.send_header("Content-Length", str(len(body))); self.end_headers(); self.wfile.write(body)
        def log_message(self, *a): pass
    site = http.server.ThreadingHTTPServer(("127.0.0.1", 0), Site)
    threading.Thread(target=site.serve_forever, daemon=True).start()
    at = f"http://127.0.0.1:{site.server_address[1]}"
    # words come many to a frame: the first shows at once, the rest are drawn once a frame, and none is missed
    got = json.loads(page.js("""stage.replaceChildren(); const frame = () => new Promise(requestAnimationFrame), text = "one two three four five six seven eight nine ten", words = text.split(" ");
        let drawn = 0; const forming = Blocks.forming; Blocks.forming = (...a) => { drawn++; return forming(...a); };
        const at = [], shows = () => at.push(stage.textContent.trim());
        words.forEach((_, i) => { speakLive(words.slice(0, i + 1).join(" "), ""); if (!i) shows(); });
        await frame(); await frame(); shows(); const times = drawn;
        speakLive(text + " eleven", ""); clearLive(); await frame(); await frame(); shows();
        Blocks.forming = forming; return JSON.stringify([at, times]);"""))
    want = [["one", "one two three four five six seven eight nine ten", ""], 2]
    print(f"{'ok  ' if got == want else 'FAIL'} words that come many to a frame are drawn once in it" + ("" if got == want else f": {got}"))
    if got != want:
        failed.append("words many to a frame")
    got = json.loads(page.js(f"""const began = performance.now(), slow = Blocks.source("{at}/slow.png"); await vow.image_ask("not an address", false);
        await vow.read_doc(1); const meanwhile = performance.now() - began; const src = await slow;
        return JSON.stringify([meanwhile < 1000, performance.now() - began > 1100, src.slice(0, 22), await Blocks.source("{at}/gone.png"), await Blocks.source("{at}/page.html"), await Blocks.source("nothing")]);"""))
    site.shutdown()
    want = [True, True, "data:image/png;base64,", "", "", ""]
    print(f"{'ok  ' if got == want else 'FAIL'} a picture comes while kin does other things" + ("" if got == want else f": {got}"))
    if got != want:
        failed.append("a picture beside")
    # left open overnight, kin opens again at the first sign of them on a new day: once, and never over what is in front of them
    got = json.loads(page.js("""const real = [unasked, openedOn, document.hasFocus], calls = []; unasked = async (e) => { calls.push(e); }; document.hasFocus = () => true;
        const sign = () => { document.dispatchEvent(new PointerEvent("pointermove")); return calls.length; }; await present([]); const seen = [sign()];
        openedOn = "yesterday"; await present([{ type: "say", text: "Soup." }]); seen.push(sign()); await present([]);
        composing.value = "wha"; seen.push(sign()); composing.value = ""; document.hasFocus = () => false; seen.push(sign()); document.hasFocus = () => true;
        seen.push(sign(), sign()); [unasked, openedOn, document.hasFocus] = real; return JSON.stringify([seen, calls]);"""))
    want = [[0, 0, 0, 0, 1, 1], ["opened"]]
    print(f"{'ok  ' if got == want else 'FAIL'} a new day is an opening" + ("" if got == want else f": {got}"))
    if got != want:
        failed.append("a new day")
    # words kin takes back stay, faint, and the right ones take their place: never a blank where an answer was
    got = json.loads(page.js("""await present([]); speakLive("Madrid is in Portugal, and has been the capital for years.");
        speakLive("Madrid is in Portugal, and has been the capital for years. A piece still waiting for its frame"); takeBack();
        await new Promise((r) => setTimeout(r, 900)); const back = [stage.textContent.includes("Portugal"), getComputedStyle(liveEl).opacity];
        speakLive("Madrid is"); const now = [stage.textContent, unsure()]; await present([{ type: "say", text: "Madrid is in Spain." }]);
        return JSON.stringify([...back, ...now, stage.textContent, stage.querySelectorAll(".unsure").length]);"""))
    want = [True, "0.3", "Madrid is", False, "Madrid is in Spain.", 0]
    print(f"{'ok  ' if got == want else 'FAIL'} words taken back stay until the right ones come" + ("" if got == want else f": {got}"))
    if got != want:
        failed.append("words taken back")
    # the flock is the size it is asked to be, whatever its temper: asked to be small, its body is
    got = json.loads(page.js("""const size = kin.size, wait = (ms) => new Promise((r) => setTimeout(r, ms));
        const seen = async (s) => { size(s); await wait(2500); let all = 0; for (let i = 0; i < 12; i++) { await wait(150); const b = kin.body(); all += Math.sqrt(b.wide * b.tall); } return all / 12; };
        kin.size = () => {}; const whole = await seen(1), small = await seen(0.2); kin.size = size; sized();
        return JSON.stringify([small < whole / 2, Math.round(whole), Math.round(small)]);"""))
    print(f"{'ok  ' if got[0] else 'FAIL'} the flock is the size it is asked to be" + ("" if got[0] else f": {got}"))
    if not got[0]:
        failed.append("the flock's size")
    # at rest its canvas covers only the room it is in, and what is drawn there is where the flock is; the moment it stirs it
    # has the whole window again
    got = json.loads(page.js("""const c = document.getElementById("kin"), wait = (ms) => new Promise((r) => setTimeout(r, ms)), all = () => c.getBoundingClientRect().width >= innerWidth && c.width >= innerWidth;
        for (let i = 0; i < 300 && all(); i++) await wait(100);
        const least = c.width * c.height < innerWidth * innerHeight * devicePixelRatio ** 2 / 2, look = document.createElement("canvas"), pen = look.getContext("2d", { willReadFrequently: true });
        let x = 0, y = 0, of = 0, box = null;   // read in the frame it was drawn in: after that there is nothing in it to read
        const asks = window.requestAnimationFrame, read = () => { box = c.getBoundingClientRect(); look.width = Math.ceil(box.width / 4); look.height = Math.ceil(box.height / 4); pen.drawImage(c, 0, 0, look.width, look.height);
            const d = pen.getImageData(0, 0, look.width, look.height).data; for (let k = 3; k < d.length; k += 4) if (d[k] > 8) { const n = (k - 3) / 4; x += d[k] * (n % look.width); y += d[k] * Math.floor(n / look.width); of += d[k]; } };
        window.requestAnimationFrame = (f) => asks.call(window, (n) => { f(n); if (f.name === "draw" && !of) read(); });
        for (let i = 0; i < 40 && !of; i++) await wait(50);
        window.requestAnimationFrame = asks;
        const is = kin.body(), off = Math.hypot(x / of * 4 + box.left - is.x, y / of * 4 + box.top - is.y); kin.stir(9, 9); await wait(120);
        return JSON.stringify([least, off < 60, all(), Math.round(off)]);"""))
    print(f"{'ok  ' if got[:3] == [True] * 3 else 'FAIL'} at rest the flock's canvas is only the room it is in" + ("" if got[:3] == [True] * 3 else f": {got}"))
    if got[:3] != [True] * 3:
        failed.append("the flock's room")
    # it opens in the colour they gave it, even when the page was drawn once in the theme's before kin's was put on.
    # This kin's own colour is the theme's, and it is kept from putting that back meanwhile
    got = json.loads(page.js("""const root = document.documentElement, bg = () => getComputedStyle(root).getPropertyValue("--bg"), frame = () => new Promise(requestAnimationFrame), to = Paint.to;
        to("#f8c8dc", "", "default"); Paint.to = () => {}; root.style.transition = "none"; root.removeAttribute("data-paint");
        for (const v of ["--bg", "--ink", "--soft", "--line", "--accent"]) root.style.removeProperty(v);
        const themes = bg(); root.style.transition = ""; bg(); await frame();
        const again = document.createElement("script"); again.textContent = "{" + await (await fetch("theme.js")).text() + "}"; document.head.append(again); again.remove(); await frame(); await frame();
        const opened = bg(); Paint.to = to; return JSON.stringify([themes !== "rgb(248, 200, 220)", opened]);"""))
    print(f"{'ok  ' if got == [True, 'rgb(248, 200, 220)'] else 'FAIL'} kin opens in its own colour" + ("" if got == [True, "rgb(248, 200, 220)"] else f": {got}"))
    if got != [True, "rgb(248, 200, 220)"]:
        failed.append("opens in its colour")
    # the small grey words can be read on any background, and are never as strong as the ink
    got = json.loads(page.js("""const root = document.documentElement, seen = []; root.style.transition = "none";
        const lum = (c) => { const l = c.match(/[\\d.]+/g).slice(0, 3).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * l[0] + 0.7152 * l[1] + 0.0722 * l[2]; };
        const on = (v) => { const css = getComputedStyle(root), [x, y] = [v, "--bg"].map((n) => lum(css.getPropertyValue(n))).sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
        for (const c of ["#ffffff", "#000000", "#e8f9c3", "#c9a7e8", "#0b2a4a", "#7a1f3d"]) { Paint.to(c, "", "default"); if (on("--soft") < 4.4 || on("--soft") > on("--ink") * 0.62) seen.push([c, on("--soft"), on("--ink")]); }
        root.style.transition = ""; return JSON.stringify(seen);"""))
    print(f"{'ok  ' if not got else 'FAIL'} its small grey words can be read on any background" + ("" if not got else f": {got}"))
    if got:
        failed.append("grey words read")
    # a long answer ends in …, which opens the rest where it stops; and what the flock makes beside it is on its own side of the words
    got = json.loads(page.js("""const wait = (ms) => new Promise((r) => setTimeout(r, ms)), parts = Array.from({ length: 14 }, (_, i) => `Part ${i + 1}. ` + "The tide is the sea following the moon. ".repeat(6));
        await present([{ type: "say", text: parts.join("\\n\\n") }]); await wait(2500);
        const box = stage.querySelector(".long"), has = () => [...box.querySelectorAll("p")].map((p) => p.textContent.split(".")[0]), before = has(), first = box.querySelector("p");
        const r = first.getBoundingClientRect(), side = (x) => (x < r.left ? "left" : x > r.right ? "right" : "on the words"), at = kin.at()[0], place = openPlace();
        const sides = innerWidth > 1300 ? side(place.x) === side(at) : true;
        box.querySelector(".more").click(); const after = has();
        return JSON.stringify([before.length < 14, after.length === 14 && after.at(-1) === "Part 14" && after[0] === "Part 1", box.querySelector("p") === first, !box.querySelector(".more"), box.lastElementChild.className === "ways", sides]);"""))
    print(f"{'ok  ' if all(got) else 'FAIL'} a long answer opens to its end" + ("" if all(got) else f": {got}"))
    if not all(got):
        failed.append("long answer opens")
    # a message for them to send stands apart, without its marks, and is copied as it reads; a line of someone's words is not
    got = json.loads(page.js("""await present([{ type: "say", text: "Here it is:\\n\\n> Hi Sam,\\n>\\n> The boiler has been **out for a week**, so could you send someone round this week please? Mornings are best.\\n\\n> Thanks\\n\\nWant it firmer?\\n\\n> Short words." }]);
        const quotes = [...stage.querySelectorAll("blockquote")]; let copied = "";
        addEventListener("copy", (ev) => { copied = ev.clipboardData.getData("text/plain"); ev.stopImmediatePropagation(); }, { once: true });
        quotes[0].querySelector(".way").click();
        return JSON.stringify([quotes.length === 2, quotes[0].querySelectorAll("p").length === 3, !stage.innerText.includes(">"), !quotes[1].querySelector(".way"), quotes[0].getBoundingClientRect().left === stage.querySelector("p").getBoundingClientRect().left, quotes[0].querySelector("p").getBoundingClientRect().left > stage.querySelector("p").getBoundingClientRect().left]);"""))
    print(f"{'ok  ' if all(got) else 'FAIL'} a message to send stands apart" + ("" if all(got) else f": {got}"))
    if not all(got):
        failed.append("a message to send stands apart")
    # money lines up on the right as any number does, and the words after a number stand clear of it
    got = json.loads(page.js("""const t = Blocks.table({ columns: ["Train", "Changes", "Price", "From"], rows: [["GWR", "0", "£34.50", "Bath"], ["Avanti", "2", "£119.90", "Bristol"], ["Lumo", "—", "", "York"]] });
        document.body.append(t); const at = (n) => { const r = document.createRange(); r.selectNodeContents(t.rows[1].cells[n]); return r.getBoundingClientRect(); };
        const seen = [[...t.rows[0].cells].map((c) => c.className === "num"), at(2).left - at(1).right >= 16, at(3).left - at(2).right >= 24]; t.remove(); return JSON.stringify(seen);"""))
    want = [[False, True, True, False], True, True]
    print(f"{'ok  ' if got == want else 'FAIL'} money lines up in a table" + ("" if got == want else f": {got}"))
    if got != want:
        failed.append("money lines up")
finally:
    page.close()
    kin.close()
sys.exit(1 if failed else 0)
