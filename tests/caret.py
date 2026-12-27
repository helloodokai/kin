"""the caret, the arrows and the one left edge of the line (ADR 0089), on the real page with no model.

  python3 tests/caret.py [pictures DIR]
"""
import json, os, sys, time
from pathlib import Path

HERE = Path(__file__).resolve().parent.parent
sys.path[:0] = [str(HERE / "bench"), str(HERE / "journeys")]
from doors import Doors  # noqa: E402
from journey import Page  # noqa: E402

SETUP = """window.rest = (ms) => new Promise((r) => setTimeout(r, ms));
window.frame = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
window.focused = true; document.hasFocus = () => focused;
window.put = (v, at = v.length) => { composing.focus(); composing.value = v; composing.setSelectionRange(at, at); composing.dispatchEvent(new Event("input")); };
window.key = (type, key, more = {}) => { const e = new KeyboardEvent(type, { key, bubbles: true, cancelable: true, ...more }); composing.dispatchEvent(e); return e.defaultPrevented; };
window.tap = (k) => { key("keydown", k); key("keyup", k); return composing.value || guessing; };
window.said = (...all) => { spoken.splice(0, spoken.length, ...all); put(""); };
window.fresh = (...all) => { clearTimeout(musing); put(""); guessing = ""; guesses = all; which = 0; clearTimeout(musing); };
window.drawn = () => document.getElementById("caret").toDataURL();
suggesting++; suggest = async () => {}; fresh(); key("keydown", "Shift"); return ''"""
CHECKS = {
    "the caret is under the next letter in the frame it is typed": ("""let worst = 0; for (const words = "What can I make for Sam's birthday?"; composing.value.length < words.length;) { put(words.slice(0, composing.value.length + 1)); await frame();
        worst = Math.max(worst, Math.abs(Caret.at()[0] - (composing.getBoundingClientRect().left + fits(composing.value) + 4))); } return JSON.stringify(worst < 1);""", True),
    "it goes where they are in the words, and to the last line of a long one": ("""put("What can I make?", 4); await frame(); const mid = Caret.at()[0] - composing.getBoundingClientRect().left - fits("What") - 4;
        put("one two three ".repeat(14)); await rest(100); const r = composing.getBoundingClientRect(), [, y] = Caret.at(); return JSON.stringify([Math.abs(mid) < 1, composerEl.classList.contains("long"), y > r.bottom - 20 && y < r.bottom]);""", [True, True, True]),
    "with the line theirs it rests": ("""put(""); await rest(900); const was = drawn(); await rest(400); return JSON.stringify(drawn() === was);""", True),
    "and resting, asks for no frames": ("""put(""); await rest(900); const asks = window.requestAnimationFrame; let of = 0; window.requestAnimationFrame = (f) => { if (f.name === "step") of++; return asks.call(window, f); }; await rest(1000); window.requestAnimationFrame = asks; return JSON.stringify(of);""", 0),
    "looked away from, it is a faint line along the foot of the composer, and moves": ("""put(""); window.across = () => { const c = document.getElementById("caret"), by = c.width / c.clientWidth, w = composing.clientWidth, d = (x, n) => { const p = c.getContext("2d").getImageData((48 + x) * by, 0, n * by, c.height).data; let most = 0, some = 0; for (let i = 3; i < p.length; i += 4) { most = Math.max(most, p[i]); some += p[i] > 8; } return [some > 0, most]; };
        return Array.from({ length: 8 }, (_, i) => d(i * w / 8, w / 8)); };
        await rest(600); const one = across().filter(([some]) => some).length; focused = false; await rest(1800); const all = across(), was = drawn(); await rest(400);
        return JSON.stringify([one, all.filter(([some]) => some).length, Math.max(...all.map(([, most]) => most)) < 190, drawn() !== was]);""", [1, 8, True, True]),
    "a line all day, it asks little of the Mac": ("""focused = false; await rest(1800); const its = document.getElementById("caret").getContext("2d"), fill = its.fill; let fills = 0; its.fill = function (...a) { fills++; return fill.apply(this, a); }; await rest(5600); its.fill = fill; return JSON.stringify([fills > 50, fills < 2000]);""", [True, True]),
    "looked at again, it is the point within a third of a second, and rests": ("""focused = true; await rest(330); const x = Caret.at()[0] - composing.getBoundingClientRect().left, far = across().slice(1).filter(([some]) => some).length; await rest(1200); const now = drawn(); await rest(300); return JSON.stringify([Math.round(x), far, drawn() === now]);""", [2, 0, True]),
    "under words half written it is a line too, and comes back to the letter they were at": ("""put("Something to finish", 9); focused = false; await rest(1800); const n = across().filter(([some]) => some).length; focused = true; await rest(1000); const back = across().filter(([some]) => some).length; const x = Caret.at()[0] - composing.getBoundingClientRect().left; put(""); return JSON.stringify([n, back, Math.abs(x - fits("Something") - 4) < 1]);""", [8, 1, True]),
    "what goes through the line is small, starts and ends as nothing, and is never the last one again": ("""let most = 0, ends = 0; for (const p of Resting.PLAYS) for (let u = 0; u <= 1; u += .02) { for (let t = 0; t <= 1; t += .02) most = Math.max(most, Math.abs(p(u, t))); ends = Math.max(ends, Math.abs(p(u, 0)), Math.abs(p(u, 1))); }
        const shapes = [], begins = [], breath = Resting.now(0, 0).lift; for (let since = 2200, was = false; begins.length < 40; since += 100) { const { quick, lift } = Resting.now(since, 0); if (quick && !was) begins.push(since); was = quick;
            if (since - begins.at(-1) === 900) { const f = Array.from({ length: 21 }, (_, i) => (lift(i / 20) - breath(i / 20)).toFixed(2)); shapes.push([f.join(), [...f].reverse().join()].sort()[0]); } }
        return JSON.stringify([most > 3 && most < 9, ends < .1, new Set(shapes).size, shapes.some((s, i) => i && s === shapes[i - 1])]);""", [True, True, 3, False]),
    "and the longer they are away the calmer it is": ("""const begins = []; for (let since = 0, was = false; begins.length < 30; since += 100) { const { quick } = Resting.now(since, 0); if (quick && !was) begins.push(since); was = quick; }
        const gaps = begins.slice(1).map((b, i) => b - begins[i]); return JSON.stringify([gaps[0], gaps.every((g, i) => !i || g >= gaps[i - 1] - 100), gaps.at(-1)]);""", [5600, True, 60000]),
    "while kin works it is small, until they type": ("""document.body.classList.add("busy"); await rest(900); const small = Caret.size(); put("a"); await rest(700); const theirs = Caret.size(); put(""); await rest(900); let most = 0;
        document.body.classList.remove("busy"); for (let i = 0; i < 40; i++) { await frame(); most = Math.max(most, Caret.size()); } await rest(300); return JSON.stringify([small < .6, Math.round(theirs), most > 1.08, Math.round(Caret.size() * 20) / 20]);""", [True, 1, True, 1]),
    "every word starts at one left edge, with the marks outside it": ("""fresh("Plan a walk"); tap("ArrowDown"); await rest(500); const left = (e) => Math.round(e.getBoundingClientRect().left), edge = left(composing);
        const [tab] = guessesEl.getElementsByTagName("svg"); return JSON.stringify([left(guessEl) - edge, left(document.getElementById("does")) - edge, tab.getBoundingClientRect().right < edge, getComputedStyle(guessEl).fontSize === getComputedStyle(composing).fontSize]);""", [0, 0, True, True]),
    "the return mark is there only with something to send": ("""const seen = () => Number(getComputedStyle(document.getElementById("sends")).opacity) > 0; put(""); await rest(500); const none = seen(); put("Hello"); await rest(500); return JSON.stringify([none, seen()]);""", [False, True]),
    "Up and Down are kin's ideas": ("""said("first", "second"); fresh("one", "two", "three"); return JSON.stringify([tap("ArrowDown"), tap("ArrowDown"), tap("ArrowUp"), composing.value]);""", ["one", "two", "one", ""]),
    "and never what they said": ("""said("first", "second"); fresh(); return JSON.stringify(tap("ArrowUp"));""", ""),
    "Left is what they said, further back each time, and Right comes forward to an empty line": ("""said("first", "second"); fresh("one"); return JSON.stringify([tap("ArrowLeft"), tap("ArrowLeft"), tap("ArrowLeft"), tap("ArrowRight"), (tap("ArrowRight"), composing.value)]);""", ["second", "first", "first", "second", ""]),
    "held, Left goes into the words to change them": ("""said("first", "second"); tap("ArrowLeft"); key("keydown", "ArrowLeft"); await rest(150); const waits = [composing.value, composing.selectionStart, key("keydown", "ArrowLeft", { repeat: true })]; await rest(250);
        const inside = [composing.value, composing.selectionStart, key("keydown", "ArrowLeft", { repeat: true })]; key("keyup", "ArrowLeft"); return JSON.stringify([waits, inside, key("keydown", "ArrowLeft"), key("keydown", "ArrowRight"), composing.value]);""",
        [["second", 6, True], ["second", 5, False], False, False, "second"]),
    "from an empty line one hold brings the last and goes into it": ("""said("first", "second"); key("keydown", "ArrowLeft"); const at = composing.value; await rest(400); key("keyup", "ArrowLeft"); return JSON.stringify([at, composing.value, composing.selectionStart]);""", ["second", "second", 5]),
    "back at the end, the arrows go through what they said again": ("""said("first", "second"); tap("ArrowLeft"); composing.setSelectionRange(3, 3); const inside = tap("ArrowLeft"); composing.setSelectionRange(6, 6); return JSON.stringify([inside, tap("ArrowLeft")]);""", ["second", "first"]),
    "going through what they said, the caret is a pair of chevrons, the one back faint with nothing further back, and a point again as they go in": ("""const wide = () => { const c = document.getElementById("caret"), by = c.width / c.clientWidth, [x, y] = Caret.at(), r = c.getBoundingClientRect(), side = (from) => { const d = c.getContext("2d").getImageData((x - r.left + from) * by, (y - r.top - 20) * by, 7 * by, 16 * by).data; let n = 0; for (let i = 3; i < d.length; i += 4) n += d[i]; return n; }; return [side(3), side(15)]; };
        said("first", "second"); tap("ArrowLeft"); await rest(600); const [back, on] = wide(); tap("ArrowLeft"); await rest(600); const [none, still] = wide(); composing.setSelectionRange(2, 2); await rest(600); const [, gone] = wide();
        return JSON.stringify([back > on * .7, none < still * .5, gone]);""", [True, True, 0]),
    "words they changed keep the arrows": ("""said("first", "second"); tap("ArrowLeft"); put("seconds"); return JSON.stringify([key("keydown", "ArrowLeft"), key("keydown", "ArrowRight"), key("keydown", "ArrowUp"), composing.value]);""", [False, False, False, "seconds"]),
    "a letter typed before Left is let go is not lost": ("""said("first", "second"); tap("ArrowLeft"); key("keydown", "ArrowLeft"); key("keydown", "s"); put("seconds"); key("keyup", "ArrowLeft"); await rest(400); return JSON.stringify([composing.value, composing.selectionStart]);""", ["seconds", 7]),
    "with a modifier the arrows are the Mac's own": ("""said("first"); return JSON.stringify([key("keydown", "ArrowLeft", { metaKey: true }), key("keydown", "ArrowLeft", { altKey: true }), key("keydown", "ArrowLeft", { shiftKey: true })]);""", [False, False, False]),
    "a key is told beside an idea, and not once they have used it": ("""localStorage.removeItem("kin-keys"); said("first"); fresh("one", "two"); const does = document.getElementById("does"), told = async () => { Caret.tell(["tab"]); await rest(2700); const on = does.classList.contains("on") && does.textContent; await rest(2700); return on; };
        await muse(); clearTimeout(musing); const first = await told(); await muse(); clearTimeout(musing); tap("Tab"); put(""); guesses = ["one"]; const used = await told(); return JSON.stringify([first, used]);""", ["to take that", False]),
    "sent, the caret knocks the words on their way and is back at the start": ("""put("What can I make for Sam's birthday?"); await frame(); const [x] = Caret.at(); handOver(composing.value); await frame(); const [near] = Caret.at(); await rest(900);
        return JSON.stringify([near < x + 1 && near > x - 40, Math.round(Caret.at()[0] - composing.getBoundingClientRect().left)]);""", [True, 2]),
    "and they pass clear of the answer": ("""echo(""); centreEl.style.minHeight = "300px"; put("What can I make for Sam's birthday?"); const from = composing.getBoundingClientRect(), edge = centreEl.getBoundingClientRect(); echo("What can I make for Sam's birthday?", from);
        let over = 0; const fly = echoEl.getAnimations().find((a) => a.effect.getTiming().duration > 600); fly.pause(); for (let t = 0; t < 720; t += 20) { fly.currentTime = t; const r = echoEl.getBoundingClientRect(); if (r.top < edge.bottom - 60 && r.right > edge.left + 8) over++; }
        fly.cancel(); echo(""); centreEl.style.minHeight = ""; return JSON.stringify(over);""", 0),
}

pictures = Path(sys.argv[2]) if sys.argv[1:2] == ["pictures"] else None
kin = Doors({k: None for k in os.environ if k.endswith("_API_KEY") or k.startswith("VOW_")})
kin.call("gist", front=0)
page = Page(kin, [])
failed = []
try:
    time.sleep(2)
    page.js(SETUP)
    for at, (name, (js, want)) in enumerate(CHECKS.items()):
        got = json.loads(page.js(js))
        print(f"{'ok  ' if got == want else 'FAIL'} {name}" + ("" if got == want else f": {got}"))
        if got != want:
            failed.append(name)
        if pictures:
            page.shot(pictures / f"{at:02}.png")
finally:
    page.close()
    kin.close()
sys.exit(1 if failed else 0)
