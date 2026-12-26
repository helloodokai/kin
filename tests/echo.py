"""what they asked, kept in the corner while its answer is there (ADR 0088), and the flock fidgeting while kin thinks, on
the real page with no model.

  python3 tests/echo.py [pictures DIR]
"""
import json, os, queue, sys, time
from pathlib import Path

HERE = Path(__file__).resolve().parent.parent
sys.path[:0] = [str(HERE / "bench"), str(HERE / "journeys")]
from doors import Doors  # noqa: E402
from journey import Page  # noqa: E402

LONG = "We're eight for Sam's birthday on Saturday, two don't eat meat and one can't have nuts, and I'd like something I can make the night before so I'm not in the kitchen all evening"
SETUP = """window.rest = (ms) => new Promise((r) => setTimeout(r, ms));
window.thought = []; window.shown = [];
window.answer = (blocks) => vow.perch_answered(JSON.stringify(blocks));
const think = kin.think, signal = kin.signal;
kin.think = (of, done = 0) => { if (of) thought.push([of, done]); think(of, done); };
kin.signal = (places, done = 0) => { if (places) shown.push(done); signal(places, done); };
window.send = (words) => { composing.value = words; composerEl.requestSubmit(); };
window.says = (text) => answer([{ type: "say", text }]);
return ''"""
CHECKS = {
    "with no cue or pin ever measured, the flock works in view": ("""document.body.style.removeProperty("--edge-l"); document.body.style.removeProperty("--edge-r"); workHere(); const [x, y] = kin.at();
        return JSON.stringify([x > 100 && x < innerWidth - 100, y > 100 && y < innerHeight - 100]);""", [True, True]),
    "sent, the line is theirs again and the words are on their way, in the same frame": ("""send(LONG); const a = echoEl.getAnimations().length;
        return JSON.stringify([composing.value, echoEl.textContent === LONG, a > 0]);""", ["", True, True]),
    "while kin works a long one keeps to one line, its note under it": ("""await rest(1600); const e = echoEl.getBoundingClientRect(), n = noteEl.getBoundingClientRect();
        return JSON.stringify([Math.round(e.height), n.top >= e.bottom - 1, noteEl.textContent.replaceAll("\\u00a0", " ")]);""", [20, True, "Working out what you need"]),
    "it lands in the corner, clear of the edge": ("const e = echoEl.getBoundingClientRect(); return JSON.stringify([e.left, echoEl.getAnimations().filter((a) => !(a instanceof CSSTransition)).length]);", [28, 0]),
    "kin thinking, the flock fidgets, with no knot yet": ("return JSON.stringify([thought.length, thought.at(-1)[1], shown.length]);", [1, 0, 0]),
    "a real step is pictured, and thinking after it is another fidget with its knot": ("""answer([{ type: "working", doing: "search", text: "Looking for a recipe" }]); await rest(1700); const pictures = shown.length;
        answer([{ type: "working", doing: "think" }]); await rest(1700); return JSON.stringify([pictures > 0, thought.at(-1)[0] !== thought[0][0], thought.at(-1)[1]]);""", [True, True, 1]),
    "the answer stands with what was asked over it, two lines of it": ("""says("Moussaka, made on Friday."); await rest(2600); const e = echoEl.getBoundingClientRect();
        return JSON.stringify([echoEl.textContent === LONG, Math.round(e.height), stage.textContent]);""", [True, 40, "Moussaka, made on Friday."]),
    "pointed at, all of it is there, and the cues step back": ("""echoEl.dispatchEvent(new PointerEvent("pointerenter")); await rest(700); const all = echoEl.getBoundingClientRect().height >= echoEl.scrollHeight - 1;
        const dim = Number(getComputedStyle(document.getElementById("cues")).opacity) < .2; echoEl.dispatchEvent(new PointerEvent("pointerleave")); await rest(700);
        return JSON.stringify([all, dim, Math.round(echoEl.getBoundingClientRect().height)]);""", [True, True, 40]),
    "pressed, it is back in the line to change": ("""echoEl.click(); return JSON.stringify([composing.value === LONG, echoEl.hidden]);""", [True, True]),
    "pressed while kin works, that work stops": ("""send("Pudding too"); await rest(900); echoEl.click(); await rest(1500);
        return JSON.stringify([composing.value, document.body.classList.contains("busy"), stage.textContent]);""", ["Pudding too", False, "Stopped."]),
    "words half written are not lost to it": ("""send("One"); await rest(500); says("Yes."); await rest(2400); composing.value = "half a thou"; echoEl.click(); const now = composing.value;
        composing.value = ""; sayAgain(-1); return JSON.stringify([now, composing.value]);""", ["One", "half a thou"]),
    "asked by a press, it forms there": ("""composing.value = ""; go({ text: "Show me the weather in full" }); await rest(600); const up = echoEl.textContent; says("Dry."); await rest(2400); return JSON.stringify(up);""", "Show me the weather in full"),
    "the answer sent away takes it too": ("""await clearAnswer(); await rest(700); return JSON.stringify([echoEl.hidden, document.querySelectorAll(".echo.old").length, stage.childElementCount]);""", [True, 0, 0]),
    "asked again as kin works, both are there": ("""send("First thing"); await rest(300); send("Second thing"); send("And a third"); return JSON.stringify([echoEl.textContent, composing.value]);""", ["Second thing\nAnd a third", ""]),
    "a fidget is never the one before": ("""const all = Array.from({ length: 200 }, Fidgets.next); return JSON.stringify([new Set(all).size, all.filter((f, i) => i && f === all[i - 1]).length]);""", [5, 0]),
    "a fidget has a place for every mote from its first moment to its last": ("""let lost = 0; for (const f of [...Fidgets.ALL, Fidgets.still]) for (const s of [0, .01, 1.3, 7.4, 26, 61, 3600]) { const at = f(s);
        for (let i = 0; i < 40; i++) if (!at(i / 40, (i * 7 % 40) / 40, (i * 11 % 40) / 40, (i * 13 % 40) / 40).every((n) => Number.isFinite(n) && Math.abs(n) < 150)) lost++; } return JSON.stringify(lost);""", 0),
}

pictures = Path(sys.argv[2]) if sys.argv[1:2] == ["pictures"] else None
kin = Doors({k: None for k in os.environ if k.endswith("_API_KEY") or k.startswith("VOW_")})
kin.call("gist", front=0)
# a turn waits until the test answers it, through a door the page has no other use for here; the newest is the one answered
turns, real = [], kin.call


def call(door, **args):
    if door == "turn":
        mine = queue.Queue(); turns.append(mine)
        return mine.get()
    if door == "perch_answered":
        return turns[-1].put(next(iter(args.values()))) or ""
    if door == "stop_work":
        return True
    return real(door, **args)


kin.call = call
page = Page(kin, [])
failed = []
try:
    time.sleep(2)
    page.js(SETUP)
    for at, (name, (js, want)) in enumerate(CHECKS.items()):
        got = json.loads(page.js(f"const LONG = {json.dumps(LONG)}; {js}"))
        print(f"{'ok  ' if got == want else 'FAIL'} {name}" + ("" if got == want else f": {got}"))
        if got != want:
            failed.append(name)
        if pictures:
            page.shot(pictures / f"{at:02}.png")
finally:
    page.close()
    kin.close()
sys.exit(1 if failed else 0)
