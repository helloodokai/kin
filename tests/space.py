"""a space (ADR 0092) on the real page, with no model: sums and shapes, a thing that works, somewhere to stand, a part
pressed, a change, the ways it can be moved, and closing it.

  python3 tests/space.py [pictures DIR]
"""
import json, os, sqlite3, sys, time
from pathlib import Path

HERE = Path(__file__).resolve().parent.parent
sys.path[:0] = [str(HERE / "bench"), str(HERE / "journeys")]
from doors import Doors  # noqa: E402
from journey import Page  # noqa: E402

pictures = Path(sys.argv[2]) if sys.argv[1:2] == ["pictures"] else None
kin = Doors({k: None for k in os.environ if k.endswith("_API_KEY") or k.startswith("VOW_")}, files=True)
kin.call("gist")
page = Page(kin, [])
failed = []

FAN = [{"let": {"R": 1.3}},
       {"part": "base", "shape": "lathe", "profile": [[0, 0], [1.1, 0], [1.1, 0.12], [0.14, 0.5]], "says": "Heavy, so it does not tip."},
       {"part": "stem", "shape": "tube", "along": [[0, 0.4, 0], [0, 2.6, 0]], "r": 0.1},
       {"part": "head", "at": [0, 2.9, 0]},
       {"part": "blade", "shape": "sheet", "x": "(0.2+u)*cos(v*1.1)", "y": "(0.2+u)*sin(v*1.1)", "z": "v*0.25", "in": "head", "turn": [0, 0, "i*120+t*300"], "many": 3},
       {"part": "cage", "shape": "ring", "in": "head", "turn": [90, 0, 0], "size": "R*2", "clear": True}]
WOOD = [{"view": {"turn": 0, "up": 0, "inside": [0, 1.7, 0]}},
        {"part": "ground", "shape": "sheet", "x": "u*80-40", "z": "v*80-40", "y": "u*4"},
        {"part": "oak", "shape": "branch", "on": "ground", "leaf": 0.04, "at": ["(rand(i)-0.5)*60", 0, "(rand(i+50)-0.5)*60"], "size": 6, "many": 30},
        {"part": "stone", "shape": "rock", "on": "ground", "at": [20, 0, 0]}]

# a tower whose maker used half its measure, left its finial in the air and let the last bars run on
YARD = [{"view": {"turn": 0, "up": 0, "inside": [0, 1.7, 0]}}, {"ground": "yard", "hills": 0},
        {"thing": "tower", "is": "A round tower.", "size": [4, 12, 4], "where": "ahead, middle",
         "made": [{"part": "drum", "shape": "cylinder", "at": [0, 3, 0], "size": [2, 6, 2]}, {"part": "finial", "shape": "ball", "at": [0, 7.5, 0], "size": 0.4},
                  {"part": "bar", "shape": "box", "at": ["i*3-1", 1, 0], "size": 0.3, "many": 6}]}]


def lines(all): return "\n".join(json.dumps(x) for x in all)


def keep(name, said):
    db = sqlite3.connect(kin.dir / "kin.db")
    doc = db.execute("INSERT INTO docs(kind, body) VALUES ('space', ?)", (json.dumps({"name": name, "lines": said, "pressed": "", "holds": []}),)).lastrowid
    db.commit()
    db.close()
    return doc


def kept(doc):
    db = sqlite3.connect(kin.dir / "kin.db")
    out = json.loads(db.execute("SELECT body FROM docs WHERE id = ?", (doc,)).fetchone()[0])
    db.close()
    return out


def up(doc, name, said): return "present([" + json.dumps({"type": "space", "doc": doc, "name": name, "lines": said, "job": 0, "text": "Here it is."}) + "]);"


def check(name, js, want=True):
    got = json.loads(page.js("const S = Solids, after = (ms) => new Promise((r) => setTimeout(r, ms)), is = () => Space.state(), body = document.body.classList; " + js))
    print(f"{'ok  ' if got == want else 'FAIL'} {name}" + ("" if got == want else f": {got}, not {want}"))
    if got != want:
        failed.append(name)
    if pictures:
        page.shot(pictures / f"{name.replace(' ', '-')}.png")


E = "const e = { t: 2, i: 3, n: 10, u: 0.5, v: 0.25 }, sum = (s) => S.sum(s).at(e), fails = (f) => { try { f(); return false; } catch (_) { return true; } }; "
try:
    time.sleep(2)
    page.js("localStorage.removeItem('kin-ways'); return '1'")
    check("sums", E + "return JSON.stringify([sum('i^2 - -1'), sum('-2^2'), sum('t<1 ? 5 : 6'), sum('[4, 5, 6][i-1]*2'), sum('2*(u+v)')]);", [10, -4, 6, 12, 1.5])
    check("nothing but a sum is one", E + "return JSON.stringify(['alert(1)', 'constructor', 't.x', 'window', '1;2', '(()=>1)()', '', 'sin'].every((s) => fails(() => S.sum(s))));")
    check("names are shared", E + "S.lets({ R: 2.5, r: 0.5, cut: [1, 2, 3, 4], ph: 't*R', bad: 'alert(1)' }); const got = [sum('R-r'), sum('cut[i]'), sum('ph'), fails(() => S.sum('bad'))]; S.forget(); return JSON.stringify(got);", [2, 4, 5, True])
    check("sums left without quotes are read", """const g = JSON.parse(S.quoted('{"part": "a, [b", "at": [-h, "h/2", max(a,b)*2], "many": 2}')); return JSON.stringify([g.part, g.at, g.many]);""", ["a, [b", ["-h", "h/2", "max(a,b)*2"], 2])
    check("every shape is whole", """const more = { lathe: { profile: [[0, 0], [1, 0], [0.4, 2]] }, slab: { outline: [[0, 0], [2, 0], [1, 2]], height: 1 }, tube: { along: [["u*4", "sin(u*pi)", 0]] }, sheet: { x: "u", y: "0", z: "v" } };
        return JSON.stringify(S.SHAPES.filter((s) => s !== "flow" && s !== "dots" && !(([m]) => m.idx.length && m.idx.every((v) => v < m.pos.length / 3) && m.pos.every(Number.isFinite))([S.part({ part: s, shape: s, ...more[s] }).mesh])));""", [])
    check("a form may be told in sums, never less than a number", E + "const w = (o) => S.part({ part: 'k', shape: 'slab', outline: o, height: 1 }).mesh.pos.every(Number.isFinite); return JSON.stringify([w([['1+1', 0], [4, 0], [4, 'sqrt(4)']]), [sum('1/0'), sum('sqrt(-1)'), sum('log(-1)')].every(Number.isFinite)]);", [True, True])
    check("set down on a slope", "const g = S.part({ part: 'g', shape: 'sheet', x: 'u*10-5', y: 'u*2', z: 'v*10-5' }).mesh, h = S.top(g, [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 3, 0], 1); return JSON.stringify([Math.abs(h(0, 0) - 4) < 0.05, Math.abs(h(4, 2) - 4.8) < 0.05]);", [True, True])

    check("slips are read past", """const r = (l) => JSON.parse(S.closed(S.quoted(l)));
        return JSON.stringify([r('{"at": [1, "2.5], "n": [3, 4"]}'), r('{"step": "step": "Hello, there.", "go": "x"}').step, r('{"a": [1, 2}').a]);""", [{"at": [1, 2.5], "n": [3, 4]}, "Hello, there.", [1, 2]])
    check("names told late, lists by name, and either side", E + "S.lets({ a: 'b*2', b: 3, hx: [5, 6, 7] }); const got = [sum('a'), sum('hx'), sum('±2')]; S.forget(); return JSON.stringify(got);", [6, 5, 2])
    check("a surface goes by its own x and z", "const m = S.part({ part: 's', shape: 'sheet', x: 'u*4', z: 'v*4', y: 'x+z' }).mesh.pos; let ok = true; for (let k = 0; k < m.length; k += 3) ok = ok && Math.abs(m[k + 1] - m[k] - m[k + 2]) < 1e-3; return JSON.stringify(ok);")
    check("places said in words", """const all = [], put = (where, size, many) => { const got = many > 1 ? (/row/.test(where) ? Placing.row(all, where, size, 1, many) : Placing.scattered(all, where, size, 1, many, S.rand)) : Placing.one(all, where, size, 1); all.push(...got); return got; };
        const [house] = put('ahead, middle', [8, 6, 8]), [cart] = put('ahead left, near', [2, 1, 1]), row = put('row on both sides', [0.5, 3, 0.5], 6), wood = put('scattered, far', [4, 8, 4], 30);
        return JSON.stringify([house.z < -10, cart.x < 0 && cart.z < 0 && cart.z > house.z, row.filter((s) => s.x < 0).length, wood.every((s) => Math.hypot(s.x, s.z) > 20), all.every((a, i) => all.every((b, j) => j <= i || a.r + b.r === 0 || Math.hypot(a.x - b.x, a.z - b.z) > (a.r + b.r) * 0.5))]);""", [True, True, 3, True, True])

    fan = keep("A desk fan", lines(FAN))
    check("a thing takes shape", up(fan, "A desk fan", lines(FAN)) + " await after(2600); return JSON.stringify([Space.on(), body.contains('space'), body.contains('formed'), is().parts, is().says]);",
          [fan, True, True, ["base", "stem", "head", "blade", "cage"], "Here it is."])
    check("the ways it moves are shown", "return JSON.stringify([...new Set(is().ways)]);", ["turn", "tip", "near"])
    check("turned by a drag, and not told again", """const c = document.querySelector('#space canvas'), was = is().yaw, go = (type, x) => c.dispatchEvent(new PointerEvent(type, { pointerId: 1, clientX: x, clientY: innerHeight / 2, bubbles: true, button: 0, buttons: 1, isPrimary: true }));
        go('pointerdown', 400); for (let x = 410; x <= 560; x += 10) go('pointermove', x); go('pointerup', 560); await after(900); return JSON.stringify([Math.abs(is().yaw - was) > 0.3, is().ways, JSON.parse(localStorage.getItem('kin-ways')).turn]);""", [True, [], True])
    check("kin brings out what it speaks of", "present([" + json.dumps({"type": "space", "doc": fan, "job": 0, "text": "These push the air.", "go": "blades"}) + "]); await after(900); return JSON.stringify([is().lit, is().says]);", [["blade"], "These push the air."])
    check("a part pressed says what it is", """const c = document.querySelector('#space canvas'); let hit = null;
        for (let y = 60; y < innerHeight - 40 && !hit; y += 8) for (let x = 60; x < innerWidth - 60 && !hit; x += 8) { const it = Space.under(x, y); if (it && it.name === 'base') hit = [x, y]; }
        if (hit) for (const type of ['pointerdown', 'pointerup']) c.dispatchEvent(new PointerEvent(type, { pointerId: 1, clientX: hit[0], clientY: hit[1], bubbles: true, button: 0, isPrimary: true }));
        await after(700); return JSON.stringify([!!hit, is().lit]);""", [True, ["base"]])
    if kept(fan)["pressed"] != "base":
        failed.append(f"what they pressed is kept: {kept(fan)['pressed']!r}")
    check("closed", "document.getElementById('shut').click(); await after(300); return JSON.stringify([Space.on(), body.contains('space'), body.contains('app')]);", [0, False, False])

    wood = keep("A wood", lines(WOOD))
    check("somewhere to stand", up(wood, "A wood", lines(WOOD)) + " await after(2600); return JSON.stringify([Space.on(), Math.abs(is().p[1] - 3.7) < 0.15, is().parts]);", [wood, True, ["ground", "oak", "stone"]])
    check("spoken of, it is turned to", "present([" + json.dumps({"type": "space", "doc": wood, "job": 0, "text": "A stone.", "go": "stone"}) + "]); await after(1500); const s = is(); return JSON.stringify([Math.abs(s.p[0]) < 0.5, Math.abs(Math.sin(s.yaw) + 1) < 0.1]);", [True, True])
    check("walked, their feet stay on the ground", """const key = (type) => dispatchEvent(new KeyboardEvent(type, { key: 'ArrowUp', bubbles: true })); document.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true })); await after(900); document.dispatchEvent(new KeyboardEvent('keyup', { key: 'ArrowUp', bubbles: true })); await after(900);
        const s = is(); return JSON.stringify([s.p[0] > 1, Math.abs(s.p[1] - ((s.p[0] + 40) / 80 * 4 + 1.7)) < 0.2]);""", [True, True])
    lock = [{"view": {"inside": [0, 1, 9]}}, {"part": "case", "shape": "box"}, {"part": "pin", "shape": "ball", "at": [1, 0, 0]}]
    lone = keep("A lock", lines(lock))
    check("put outside it, they see it whole", up(lone, "A lock", lines(lock)) + " await after(2200); return JSON.stringify(Math.abs(is().p[2]) < 0.6 && is().d > 1);")
    yard = keep("A yard", lines(YARD))
    # looked at from where a mote of it is drawn: it stands on the ground, as tall as it was said to be, all in one piece
    check("a thing modelled apart is the size it was said to be", up(yard, "A yard", lines(YARD)) + """ await after(2600); const s = is(); const seen = (n) => Space.box(n);
        const tower = seen('tower'), ball = seen('tower finial'), bars = Space.box('tower bar'); return JSON.stringify([s.parts.includes('tower drum'), Math.abs(tower.high - tower.low - 12) < 1, Math.abs(tower.low) < 0.3, ball.high - tower.high < 0.1, bars.wide < 6]);""", [True, True, True, True, True])
    check("the way back is shown", "localStorage.removeItem('kin-way-back'); dispatchEvent(new Event('front')); await after(9500); return JSON.stringify([body.contains('way-back'), kin.forming()]);", [True, True])
    check("and is learnt by leaving", "document.getElementById('shut').click(); await after(300); return JSON.stringify([localStorage.getItem('kin-way-back'), Space.on(), body.contains('way-back')]);", ["1", 0, False])
    up_again = up(lone, "A lock", lines(lock))
    check("kin puts it away", up_again + " await after(300); present([{ type: 'close' }]); await after(400); return JSON.stringify([Space.on(), body.contains('space')]);", [0, False])
finally:
    page.close()
    kin.close()
print("a space:", "all passed" if not failed else f"FAILED {failed}")
sys.exit(bool(failed))
