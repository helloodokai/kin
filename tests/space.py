"""a space (ADR 0092, 0093) on the real page, with no model and no network: a true model found and gone round, a photo stood
in, what is not free to use left out, a part pressed, no true one, the ways it can be moved, and closing it.

  python3 tests/space.py [pictures DIR]
"""
import base64, itertools, json, os, sqlite3, struct, subprocess, sys, time, zlib
from pathlib import Path

HERE = Path(__file__).resolve().parent.parent
sys.path[:0] = [str(HERE / "bench"), str(HERE / "journeys")]
from doors import Doors  # noqa: E402
from journey import Page  # noqa: E402

pictures = Path(sys.argv[2]) if sys.argv[1:2] == ["pictures"] else None
if not (HERE / "ui/lib/models.js").exists():
    subprocess.run([str(HERE / "parts.sh")], check=True)
kin = Doors({k: None for k in os.environ if k.endswith("_API_KEY") or k.startswith("VOW_")}, files=True)
kin.call("gist", front=0)
failed = []

# ---- the world outside, stood in for ----


def glb(boxes):
    """a file of boxes, {name, at, size} and what each is made of, as a maker's program writes one"""
    faces = [(a, s) for a in range(3) for s in (-1, 1)]
    blob, views, reads, meshes, nodes = b"", [], [], [], []
    for b in boxes:
        pos, idx = [], []
        for a, s in faces:
            u, v, first = (a + 1) % 3, (a + 2) % 3, len(pos)
            for du, dv in ((-1, -1), (1, -1), (1, 1), (-1, 1)):
                p = [0, 0, 0]
                p[a], p[u], p[v] = s, du * s, dv
                pos.append([b["at"][k] + p[k] * b["size"][k] / 2 for k in range(3)])
            idx += [first, first + 1, first + 2, first, first + 2, first + 3]
        for data, kind, what in ((b"".join(struct.pack("<3f", *p) for p in pos), 5126, "VEC3"), (struct.pack(f"<{len(idx)}I", *idx), 5125, "SCALAR")):
            views.append({"buffer": 0, "byteOffset": len(blob), "byteLength": len(data)})
            reads.append({"bufferView": len(views) - 1, "componentType": kind, "type": what, "count": len(pos) if what == "VEC3" else len(idx),
                          **({"min": [min(p[k] for p in pos) for k in range(3)], "max": [max(p[k] for p in pos) for k in range(3)]} if what == "VEC3" else {})})
            blob += data
        meshes.append({"primitives": [{"attributes": {"POSITION": len(reads) - 2}, "indices": len(reads) - 1, "material": len(meshes)}]})
        nodes.append({"name": b["name"], "mesh": len(meshes) - 1})
    head = json.dumps({"asset": {"version": "2.0"}, "scene": 0, "scenes": [{"nodes": list(range(len(nodes)))}], "nodes": nodes, "meshes": meshes, "materials": [b.get("made", {}) for b in boxes], "accessors": reads, "bufferViews": views, "buffers": [{"byteLength": len(blob)}]}).encode()
    head += b" " * (-len(head) % 4)
    return struct.pack("<4sII", b"glTF", 2, 28 + len(head) + len(blob)) + struct.pack("<I4s", len(head), b"JSON") + head + struct.pack("<I4s", len(blob), b"BIN\0") + blob


def png(w, h, shade):
    rows = b"".join(b"\0" + bytes(shade(x / w, y / h) for x in range(w)) for y in range(h))
    part = lambda kind, data: struct.pack(">I", len(data)) + kind + data + struct.pack(">I", zlib.crc32(kind + data))
    return b"\x89PNG\r\n\x1a\n" + part(b"IHDR", struct.pack(">2I5B", w, h, 8, 0, 0, 0, 0)) + part(b"IDAT", zlib.compress(rows, 1)) + part(b"IEND", b"")


# a field under a bright sky with a dark post in it, near and to the right
POST = lambda x, y: 0.62 < x < 0.7 and 0.3 < y < 0.85
FIELD = png(640, 400, lambda x, y: 30 if POST(x, y) else 235 if y < 0.5 else 110 + int(60 * (int(x * 40) % 2)))
DEEP = base64.b64encode(b"".join(struct.pack("<H", 40000 if POST(x / 517, y / 391) else 0 if y < 196 else int((y - 196) / 196 * 60000)) for y in range(392) for x in range(518))).decode()
UID = "1795f6e907634afda88fdaf45f67b279"     # one that is in Objaverse, so where its file is can be looked up
PAINT = lambda *c, **more: {"pbrMetallicRoughness": {"baseColorFactor": [*c]}, **more}
# a sea and a land, neither lighter than the other, and a pane of glass in front of them both
LANDS = glb([{"name": "sea", "at": [-1, 0, 0], "size": [1, 1, 1], "made": PAINT(0.1, 0.42, 0.75, 1)}, {"name": "land", "at": [1, 0, 0], "size": [1, 1, 1], "made": PAINT(0.45, 0.4, 0.1, 1)},
             {"name": "pane", "at": [0, 0, 1], "size": [4, 2, 0.1], "made": PAINT(1, 1, 1, 0.1, alphaMode="BLEND")}])
# a world with cloud all round it, and a van whose body only says it could be seen through
WRAPPED = {over: glb([{"name": "sea", "at": [-1, 0, 0], "size": [2, 2, 2], "made": PAINT(0.1, 0.42, 0.75, 1)}, {"name": "land", "at": [1, 0, 0], "size": [2, 2, 2], "made": PAINT(0.45, 0.4, 0.1, 1)},
                      {"name": "over", "at": [0, 0, 0], "size": [4.1, 2.1, 2.1], "made": PAINT(1, 1, 1, over, alphaMode="BLEND")}]) for over in (0.5, 1)}
CLOCK = glb([{"name": "case", "at": [0, 0, 0], "size": [2, 3, 1]}, {"name": "bell", "at": [0, 2, 0], "size": [0.6, 0.6, 0.6]}])
# as much to work out as in a detailed model
CROWD = glb([{"name": f"tile {k}", "at": [k % 60 * 1.5, k // 60 * 1.5, (k * 7 % 11) / 4], "size": [1, 1, 1]} for k in range(3600)])
HEART = glb([{"name": "VH_F_left_valve", "at": [-1, 0, 0], "size": [1, 1, 1]}, {"name": "VH_F_right_valve", "at": [1, 0, 0], "size": [1, 1, 1]}])


def made(uid, licence, name="", likes=0): return {"uid": uid, "likeCount": likes, "name": name or f"A clock ({licence})", "description": "Its *hammer* strikes the [bell](https://a.example/bell).", "faceCount": 5000, "license": {"label": licence}, "user": {"displayName": "Ada"}, "archives": {"glb": {"size": 9000}}, "thumbnails": {"images": [{"width": 256, "url": f"https://media.sketchfab.com/models/{uid}/small.jpeg"}]}}


def shot(k, licence): return {"title": f"File:Field {k}.jpg", "index": k, "imageinfo": [{"mime": "image/jpeg", "width": 4000, "height": 2500, "thumburl": f"https://thumb.wikimedia.org/wikipedia/commons/thumb/1280px-{k}.jpg", "extmetadata": {"LicenseShortName": {"value": licence}, "Artist": {"value": "<a href='#'>Grace</a>"}}}]}

def kept_small(): return {"title": "File:Lane 1.jpg", "imageinfo": [{"mime": "image/jpeg", "width": 1280, "height": 960, "thumburl": "https://upload.wikimedia.org/wikipedia/commons/a/ab/Lane_1.jpg", "extmetadata": {"LicenseShortName": {"value": "CC BY 2.0"}, "Artist": {"value": "Joan"}}}]}


def slope():      # ground that climbs 255 m from one side of a tile to the other, as elevation is kept in pictures
    chunk = lambda kind, data: struct.pack(">I", len(data)) + kind + data + struct.pack(">I", zlib.crc32(kind + data))
    return b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", struct.pack(">IIBBBBB", 256, 256, 8, 2, 0, 0, 0)) + chunk(b"IDAT", zlib.compress((b"\0" + b"".join(bytes([128, x, 0]) for x in range(256))) * 256)) + chunk(b"IEND", b"")


def spot_on(lat, importance): return {"lat": str(lat), "lon": "7.6", "importance": importance}


def region(): return {**spot_on(46, 0.9), "display_name": "Wickshire, England", "boundingbox": ["45.2", "46.8", "6.4", "8.8"]}


TOWNS = [("Little Wick", "town", 45.8, 7.4), ("Great Wick", "city", 46.2, 7.9), ("Stow", "town", 45.6, 8.1)]
def places(): return {"elements": [{"type": "node", "id": k, "lat": lat, "lon": lon, "tags": {"name": name, "place": kind, "population": "20000"}} for k, (name, kind, lat, lon) in enumerate(TOWNS)]}


# what a library has of one station: a scan of it, one more people liked, one under its short name, and only a clock from it
STATION = [made("f758b979f7cc4405bfa07d3bd181e698", "CC Attribution", "Wick Moor Station, 3D scan", 3), made("9f21755c637a40eeb2f62529822a65c3", "CC Attribution", "Wick Moor Station", 90), made("813f5b296e584c26bf386ca39de6c3d4", "CC Attribution", "A station clock", 900)]
SHORT = [made("8fccda739b464719b32fffda5b1fb328", "CC Attribution", "WMS", 200)]
asked, answers, busy, jobs, says = [], {}, set(), itertools.count(1), {"q": ["clock", "bell"], "within": True}
WORLD = [("https://apps.humanatlas.io/", lambda u: json.dumps([{"label": "heart", "sex": "Female", "object": {"file": "https://cdn.humanatlas.io/digital-objects/ref-organ/heart.glb"}}]).encode()),
         ("https://cdn.humanatlas.io/", lambda u: HEART),
         ("https://nominatim.openstreetmap.org/", lambda u: json.dumps([region()] if "q=Wickshire" in u else [spot_on(1, 0.1)] if "q=the" in u else [spot_on(2, 0.2), spot_on(46, 0.6)]).encode()),
         ("https://overpass-api.de/", lambda u: json.dumps(places() if "place" in u else {"elements": []}).encode()),
         ("https://s3.amazonaws.com/elevation-tiles-prod/", lambda u: slope()),
         ("https://3d-api.si.edu/", lambda u: b'{"rows": []}'),
         ("https://api.sketchfab.com/", lambda u: json.dumps({"results": SHORT if "q=WMS" in u else STATION if "tation" in u else [made("0" * 32, "CC Attribution")] + ([made(UID, "CC Attribution-NonCommercial")] if "q=bell" in u else [])}).encode()),
         ("https://huggingface.co/", lambda u: CROWD if "crowd" in u else CLOCK),
         ("https://commons.wikimedia.org/w/api.php?format=json&action=query&titles=", lambda u: json.dumps({"query": {"pages": {"1": kept_small()}}}).encode()),
         ("https://commons.wikimedia.org/", lambda u: json.dumps({"query": {"pages": {str(k): shot(k, "CC BY-SA 4.0") for k in range(1, 11)}}}).encode()),
         ("https://media.sketchfab.com/", lambda u: FIELD), ("https://thumb.wikimedia.org/", lambda u: FIELD)]
real = kin.call


def call(name, **a):
    first = next(iter(a.values()), None)
    if name == "space_fetch":
        asked.append(first)
        found = next((give(first) for at, give in WORLD if first.startswith(at)), b"")
        job = 9000 + next(jobs)     # the page asks for several at once
        answers[job] = "" if says.get("down") or first.endswith(says.get("gone", "nothing")) else "!" if first.split("?")[0] in busy else base64.b64encode(found).decode()
        busy.discard(first.split("?")[0])
        return str(job)
    if name == "space_photos" and says.get("web"):
        answers[8000] = base64.b64encode(json.dumps({"data": {"images": [{"title": "Lane", "url": "https://commons.wikimedia.org/wiki/File:Lane_1.jpg", "imageUrl": f"https://thumb.wikimedia.org/wikipedia/commons/thumb/a/ab/Lane_1.jpg/{w}px-Lane_1.jpg", "imageWidth": 1280, "imageHeight": 960} for w in range(1280, 1292)]}}).encode()).decode()
        return "8000"
    if name == "space_came": return answers[first]
    if name == "space_seek": return "7001"
    if name == "space_choose":
        says["titles"], says["opened"] = a["titles"], a["inside"]
        return "7002"
    if name == "space_answer": return json.dumps({"q": says["q"], "inside": says["within"]} if int(first) == 7001 else {"n": says.get("n", 1), "on": says.get("on", [])})
    if name == "space_tour":
        says["side"] = a["side"]
        return "7003"
    if name == "space_point":
        says["near" if a["near"] else "pointed"] = [a["lines"], a["views"], bool(a["picture"])]
        return "7004" if a["near"] else "7003"
    if name in ("space_paint", "space_drop"): return "0"
    if name == "space_written": return ""
    if name == "deepen": return "1"
    if name == "see_came": return json.dumps({"w": 518, "h": 392, "near": DEEP})
    return real(name, **a)


kin.call = call
page = Page(kin, [])


def keep(name, line):
    db = sqlite3.connect(kin.dir / "kin.db")
    doc = db.execute("INSERT INTO docs(kind, body) VALUES ('space', ?)", (json.dumps({"name": name, "want": name, "lines": json.dumps(line), "pressed": "", "holds": []}),)).lastrowid
    db.commit()
    db.close()
    return doc


def kept(doc):
    db = sqlite3.connect(kin.dir / "kin.db")
    out = json.loads(db.execute("SELECT body FROM docs WHERE id = ?", (doc,)).fetchone()[0])
    db.close()
    return out


def up(doc, name, line): return "present([" + json.dumps({"type": "space", "doc": doc, "name": name, "lines": line if isinstance(line, str) else json.dumps(line), "text": "Here it is."}) + "]);"


def check(name, js, want=True):
    got = json.loads(page.js("const S = Solids, after = (ms) => new Promise((r) => setTimeout(r, ms)), is = () => Space.state(), body = document.body.classList; " + js)) if isinstance(js, str) else js()
    print(f"{'ok  ' if got == want else 'FAIL'} {name}" + ("" if got == want else f": {got}, not {want}"))
    if got != want:
        failed.append(name)
    if pictures:
        page.shot(pictures / f"{name.replace(' ', '-')}.png")


HERE_IT_IS = " for (let k = 0; k < 80 && !is().parts.length; k++) await after(50); await after(2200);"
# the longest the page went without drawing, which is how long the flock stood still, once this has been done; true when no one would see it
def flows(js): return "let longest = 0, was = performance.now(), on = true; const beat = () => { const n = performance.now(); longest = Math.max(longest, n - was); was = n; if (on) requestAnimationFrame(beat); }; requestAnimationFrame(beat); " + js + " on = false; return JSON.stringify(longest < 200 || Math.round(longest));"


POINT = """const c = document.querySelector('#space canvas'), send = (type, x, y) => c.dispatchEvent(new PointerEvent(type, { pointerId: 1, clientX: x, clientY: y, bubbles: true, button: 0, buttons: 1, isPrimary: true }));
    const drag = async (by) => { send('pointerdown', 400, 300); for (let k = 1; k <= 15; k++) send('pointermove', 400 + by * k / 15, 300); send('pointerup', 400 + by, 300); await after(900); }; """
try:
    time.sleep(1)
    page.js("""localStorage.removeItem('kin-ways'); window.pieces = []; window.flat = 0;
        Space.begins(async (jobs, onPiece) => { if (jobs[0] === 7004) await window.held; for (const p of (onPiece && { 7003: window.pieces, 7004: window.closer }[jobs[0]]) || []) onPiece({ piece: p + '\\n' }); }, (doc, later) => { window.flat = doc; window.later = later; }, (stage) => (window.stages ||= []).push(stage), (seen, picture, stands) => (window.looks ||= []).push((window.looked = picture) && [seen, picture.length > 1000, stands()])); return '1'""")
    check("what is in something solid is told from what is seen of it", """const box = (r, at) => ({ pos: [[-1, -1, -1], [1, -1, -1], [1, 1, -1], [-1, 1, -1], [-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]].flatMap((c) => c.map((v) => v * r)), idx: [0, 2, 1, 0, 3, 2, 4, 5, 6, 4, 6, 7, 0, 1, 5, 0, 5, 4, 3, 6, 2, 3, 7, 6, 0, 4, 7, 0, 7, 3, 1, 2, 6, 1, 6, 5].map((k) => k + at) });
        const a = box(1, 0), b = box(0.5, 8), mesh = { pos: [...a.pos, ...b.pos], idx: [...a.idx, ...b.idx] }, l = Solids.outward(mesh, Solids.lie(mesh, 20000, false), 20000);
        const of = (from, to) => [...l.tri.slice(from, to)].filter((t) => t < 12).length / (to - from); return JSON.stringify([of(0, l.out) > 0.99, of(l.out, l.tri.length) < 0.05, Math.abs(l.seen - 0.8) < 0.03]);""", [True, True, True])
    pieces = """const box = (r, x, at) => ({ pos: [[-1, -1, -1], [1, -1, -1], [1, 1, -1], [-1, 1, -1], [-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]].flatMap(([a, b, c]) => [a * r + x, b * r, c * r]), idx: [0, 2, 1, 0, 3, 2, 4, 5, 6, 4, 6, 7, 0, 1, 5, 0, 5, 4, 3, 6, 2, 3, 7, 6, 0, 4, 7, 0, 7, 3, 1, 2, 6, 1, 6, 5].map((k) => k + at) }), of = (...l) => ({ pos: Float32Array.from(l.flatMap((m) => m.pos)), idx: Uint32Array.from(l.flatMap((m) => m.idx)) }); """
    check("what holds together by its corners is one piece, though each of its faces has corners of its own", pieces + """const a = box(1, 0, 0), apart = { pos: a.idx.flatMap((k) => a.pos.slice(k * 3, k * 3 + 3)), idx: a.idx.map((_, k) => k) }, b = box(0.5, 4, 36), p = S.pieces(of(apart, b)), one = new Set(p.slice(0, 36)), two = new Set(p.slice(36)); return JSON.stringify([one.size, two.size, one.has([...two][0])]);""", [1, 1, False])
    # places on two things side by side in a picture, one behind the other's edge: half of each is seen, half is the back of it
    flat = """const places = [], put = (x, y, far, of) => places.push([x, y, far, of]); for (let j = 0; j < 40; j++) for (let k = 0; k < 40; k++) for (const [at, of] of [[0.1, 1], [0.6, 2]]) { put(at + k / 130, 0.35 + j / 130, 1, of); put(at + k / 130, 0.35 + j / 130, 2, of); }
        const seen = [0, 1, 2, 3].map((h) => Float32Array.from(places, (p) => p[h])), lit = (box, one) => S.ringed({ x: seen[0], y: seen[1], far: seen[2], of: one ? seen[3].map(() => 1) : seen[3] }, box, 0.1), much = (l, is) => { const of = places.map((p, k) => [p, l[k]]).filter(([p]) => is(p)); return of.reduce((s, [, v]) => s + v, 0) / of.length / 255; }; """
    check("a piece in the box is lit whole, its far side too, and nothing beside it is", flat + "const l = lit([0.08, 0.33, 0.41, 0.66]); return JSON.stringify([much(l, (p) => p[3] === 1), much(l, (p) => p[3] === 2)]);", [1, 0])
    check("a box drawn round half of a piece, with little else in it, is round that piece", flat + "const l = lit([0.08, 0.33, 0.24, 0.66]); return JSON.stringify([much(l, (p) => p[3] === 1), much(l, (p) => p[3] === 2)]);", [1, 0])
    check("where it is all one piece, what is seen in the box is lit, fading at its edge", flat + "const l = lit([0.15, 0.4, 0.35, 0.6], true), mid = (p) => Math.hypot(p[0] - 0.25, p[1] - 0.5) < 0.06; return JSON.stringify([much(l, (p) => mid(p) && p[2] === 1), much(l, (p) => p[2] === 2), much(l, (p) => p[3] === 2), l.some((v) => v > 0 && v < 255)]);", [1, 0, 0, True])
    check("a box with nothing in it lights nothing", flat + "return JSON.stringify(lit([0.45, 0.1, 0.55, 0.2]));", None)
    check("what is painted on a thing is seen between its corners, whichever way its maker kept it", """const line = (v) => new Uint8Array(new Float32Array(v).buffer), parts = [line([0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 1, 0]), line([0, 0, 1, 0, 1, 1, 0, 1]), new Uint8Array(new Uint32Array([0, 1, 2, 0, 2, 3]).buffer), new Uint8Array(4)];
        const at = parts.map((p, k) => parts.slice(0, k).reduce((s, q) => s + q.length, 0)), made = (material) => { const head = new TextEncoder().encode(JSON.stringify({ asset: { version: '2.0' }, scenes: [{ nodes: [0] }], nodes: [{ mesh: 0 }], meshes: [{ primitives: [{ attributes: { POSITION: 0, TEXCOORD_0: 1 }, indices: 2, material: 0 }] }], materials: [material], textures: [{ source: 0 }], images: [{ bufferView: 3, mimeType: 'image/png' }],
            accessors: [[5126, 'VEC3', 4], [5126, 'VEC2', 4], [5125, 'SCALAR', 6]].map(([componentType, type, count], bufferView) => ({ bufferView, componentType, type, count })), bufferViews: parts.map((p, k) => ({ buffer: 0, byteOffset: at[k], byteLength: p.length })) }).padEnd(1600)), out = new Uint8Array(28 + head.length + 108), v = new DataView(out.buffer);
            v.setUint32(0, 0x46546c67, true); v.setUint32(4, 2, true); v.setUint32(8, out.length, true); v.setUint32(12, head.length, true); out.set(head, 20); parts.forEach((p, k) => out.set(p, 28 + head.length + at[k])); return out.buffer; };
        const band = { width: 64, height: 64, data: new Uint8Array(64 * 64 * 4).map((_, k) => (Math.abs((k >> 2) % 64 - 32) < 8 ? 10 : 240)) }, out = [];
        for (const m of [{ pbrMetallicRoughness: { baseColorTexture: { index: 0 } } }, { extensions: { KHR_materials_pbrSpecularGlossiness: { diffuseTexture: { index: 0 } } } }]) {
            const g = await S.glb(made(m), async () => band), of = (x) => { let best = 9, l = 0; for (let k = 0; k < g.light.length; k++) { const d = Math.hypot(g.pos[k * 3] - x, g.pos[k * 3 + 1] - 0.3); if (d < best) { best = d; l = g.light[k]; } } return l; };
            out.push(of(0.1) > of(0.5) + 0.5, of(0.9) > of(0.5) + 0.5); }
        return JSON.stringify(out);""", [True] * 4)
    toned = f"const file = (b) => Uint8Array.from(atob(b), (c) => c.charCodeAt(0)).buffer, g = await S.glb(file('{base64.b64encode(LANDS).decode()}')), of = (k) => g.light[k * 24]; "
    check("a sea and a land as light as each other are told apart", toned + "return JSON.stringify([Math.abs(of(0) - of(1)) > 0.35, g.painted]);", [True, True])
    check("a surface handed over in blocks is the same surface", toned + """const corners = (m) => [...m.idx].flatMap((v) => [m.pos[v * 3], m.pos[v * 3 + 1], m.pos[v * 3 + 2], m.light[v]]), all = S.blocks(g, 12), whole = S.blocks(g);
        return JSON.stringify([all.length, all.every((b) => b.count === b.idx.length && b.count <= 12), JSON.stringify(all.flatMap(corners)) === JSON.stringify(corners(g).slice(0, g.hides * 4)), whole.length, whole[0].count]);""", [6, True, True, 1, 72])
    check("cloud all round a thing hides nothing painted on it; a body as thick as any other does", f"const file = (b) => Uint8Array.from(atob(b), (c) => c.charCodeAt(0)).buffer, hides = async (b) => (await S.glb(file(b))).hides ?? 'all'; return JSON.stringify([await hides('{base64.b64encode(WRAPPED[0.5]).decode()}'), await hides('{base64.b64encode(WRAPPED[1]).decode()}')]);", [72, "all"])
    check("it is turned to where land and sea meet, not to a sea with wisps on it", """const pos = [], idx = [], light = [], W = 96, H = 48;
        for (let y = 0; y <= H; y++) for (let x = 0; x <= W; x++) { const round = (x / W - 0.5) * 2 * Math.PI, up = (0.5 - y / H) * Math.PI; pos.push(Math.sin(round) * Math.cos(up), Math.sin(up), Math.cos(round) * Math.cos(up)); light.push(Math.abs(round) < 1.6 ? (x % 8 || y % 8 ? 0 : 0.5) : x % 16 < 8 ? 1 : 0); }
        for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const a = y * (W + 1) + x, b = a + W + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); }
        return JSON.stringify(Math.abs(S.side({ pos: new Float32Array(pos), nor: new Float32Array(pos), idx: new Uint32Array(idx), light: new Float32Array(light), painted: true })) > 1.5);""")
    check("what can be seen through hides nothing behind it", toned + """const l = Solids.outward(g, Solids.lie(g, 20000, false), 20000), out = new Set([...l.tri.slice(0, l.out)].map((t) => Math.floor(t / 12)));
        return JSON.stringify([g.hides, g.idx.length, [...out].sort()]);""", [72, 108, [0, 1, 2]])
    check("it is first seen from the side with most drawn on it", """const n = 24, pos = [], idx = [], light = []; for (const z of [1, -1]) for (let y = 0; y <= n; y++) for (let x = 0; x <= n; x++) { pos.push(x / n * 2 - 1, y / n * 2 - 1, z * 0.1); light.push(z < 0 && x % 2 ? 1 : 0.5); }
        for (const z of [0, 1]) for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const a = z * (n + 1) ** 2 + y * (n + 1) + x, b = a + 1, c = a + n + 1, d = c + 1; idx.push(...(z ? [a, c, b, b, c, d] : [a, b, c, b, d, c])); }
        const m = { ...S.solid(pos, idx), light, painted: true }; return JSON.stringify(Math.cos(S.side(m)) < -0.5);""", True)
    says["q"], says["within"] = ["Wick Moor Station", "WMS", "station"], False
    page.js("await Seek.what({ find: 'the Wick Moor Station', part: 'station' }, 0, () => false); return '1'")
    check("what is truly it comes first, by any name it goes by, the best liked of those before the rest", lambda: says["titles"].split("\n"), ["1. Wick Moor Station (liked by 90)", "2. WMS (liked by 200)", "3. Wick Moor Station, 3D scan (liked by 3)", "4. A station clock (liked by 900)"])
    says["q"], says["within"] = ["clock", "bell"], True
    clock = keep("A clock", {"find": "a clock", "part": "clock"})
    page.js("""window.pieces = [JSON.stringify({ step: 'The bell on top.', box: [440, 80, 560, 270] })]; return '1'""")
    check("a true model is found", up(clock, "A clock", {"find": "a clock", "part": "clock"}) + HERE_IT_IS + " return JSON.stringify([Space.on(), body.contains('formed'), is().parts, is().from]);",
          [clock, True, ["clock"], "A clock (CC Attribution-NonCommercial) by Ada, CC BY-NonCommercial, Sketchfab"])
    check("once it has come, kin looks at what is truly there", "for (let k = 0; k < 40 && !(window.looks || []).length; k++) await after(50); return JSON.stringify(window.looks);", [["a model in three dimensions: A clock (CC Attribution-NonCommercial) by Ada, CC BY-NonCommercial, Sketchfab. No one part of it is picked out for them", True, True]])
    check("only what is there is looked at", lambda: says["titles"], "1. A clock (CC Attribution-NonCommercial)")
    check("asked what is inside it, one laid open is chosen", lambda: says["opened"], True)
    check("what was found is kept", lambda: json.loads(kept(clock)["lines"])["file"].endswith(f"000-117/{UID}.glb"))
    check("the ways it moves are shown", "await after(600); return JSON.stringify([...new Set(is().ways)]);", ["turn", "tip", "near"])
    check("turned by a drag, and not told again", POINT + "const was = window.came = is().yaw; await drag(160); return JSON.stringify([Math.abs(is().yaw - was) > 0.3, is().ways, JSON.parse(localStorage.getItem('kin-ways')).turn]);", [True, [], True])
    check("a line is said of the place it was pointed at", "window.whole_ = is().d; for (let k = 0; k < 60 && !is().spot; k++) await after(50); const at = is().spot, { goes } = is(); return JSON.stringify([!!at && Math.hypot(at[0], at[1] - 2, at[2]) < 0.1 && Math.abs(goes[1] - 0.3) < 0.05, is().says]);", [True, "The bell on top."])
    check("an answer goes round to what it is about, and close to it", "window.pieces = [JSON.stringify({ n: 1, box: [220, 550, 280, 630] }).replace(']}', '], }')]; const was = window.came, far = is().d; present([{ type: 'say', text: 'That is the bell. ' + 'It rings on the hour, and again at the half, for as long as the spring in the case below is wound. '.repeat(3) }]); await after(2600); return JSON.stringify([Math.abs(Math.abs(is().yaw - was) - Math.PI) < 0.5, is().d < far, is().spot && is().spot[1] > 1.2, is().says.startsWith('That is the bell.'), stage.innerText.trim()]);", [True, True, True, True, ""])
    check("what is lit is all of what is there, and nothing beside it", "const { spot: at, goes } = is(); return JSON.stringify(Math.hypot(at[0], at[1] - 2, at[2]) < 0.1 && Math.abs(goes[1] - 0.3) < 0.05);")
    check("it was looked at again from close by, as one line of its own", lambda: [says["near"][0].startswith("1. "), "2. " in says["near"][0], says["near"][1:]], [True, False, [1, True]])
    check("each line of it was asked after, from every side", lambda: [says["pointed"][0].startswith("1. That is the bell."), "2. " in says["pointed"][0], says["pointed"][1:]], [True, True, [4, True]])
    check("they are on their way there while kin looks again, and nothing is lit till it is sure", "let done; window.held = new Promise((r) => { done = r; }); window.closer = [JSON.stringify({ n: 1, box: [300, 120, 700, 420] })]; window.pieces = [JSON.stringify({ n: 1, box: [220, 640, 280, 690] })]; present([{ type: 'say', text: 'This is the bell.' }]); await after(1800); const going = is(); done(); await after(900); const { spot: at, goes } = is(); window.closer = []; return JSON.stringify([going.spot, going.d < window.whole_ * 0.9, !!at && Math.hypot(at[0], at[1] - 2, at[2]) < 0.1 && Math.abs(goes[1] - 0.3) < 0.05]);", [None, True, True])
    check("asked of again from close by, all of it is looked at", "window.pieces = [JSON.stringify({ step: 'The bell, once more.', box: [440, 80, 560, 270] })]; const near = is().d; present([" + json.dumps({"type": "space", "doc": clock, "name": "A clock", "lines": kept(clock)["lines"], "tell": "what is on top?"}) + "]); for (let k = 0; k < 120 && is().says !== 'The bell, once more.'; k++) await after(50); const at = is().spot; return JSON.stringify([is().says, !!at && at[1] > 1.4]);", ["The bell, once more.", True])
    check("what is said of all of it lights no one place, and all of it is seen", "window.pieces = [JSON.stringify({ n: 1, box: [20, 520, 480, 980] })]; const near = is().d; present([{ type: 'say', text: 'It stands two metres tall.' }]); await after(2600); return JSON.stringify([is().says, is().spot, is().d > near * 1.1]);", ["It stands two metres tall.", None, True])
    check("asked to go closer or round it, it does at once, with nowhere pointed at", "window.pieces = [JSON.stringify({ n: 1, box: [220, 550, 280, 630] })]; present([{ type: 'say', text: 'That is the bell.' }]); await after(2200); const was = is(); present([{ type: 'say', text: '', move: 'closer' }]); await after(1500); const near = is(); present([{ type: 'say', text: '', move: 'around' }]); await after(1500); const round = is(); present([{ type: 'say', text: '', move: 'whole' }]); await after(1500); return JSON.stringify([near.d < was.d * 0.7, !!near.spot, Math.abs(Math.abs(round.yaw - near.yaw) - Math.PI) < 0.3, round.spot, is().d > near.d * 1.5, is().says]);", [True, True, True, None, True, "That is the bell."])
    check("and that was not asked after", lambda: says["pointed"][0], "1. That is the bell.")
    check("when they speak, kin leaves off telling", "window.pieces = [1, 2, 3].map((k) => JSON.stringify({ step: `Line ${k} of what there is to tell of it.`, box: [450, 350, 550, 450] })); present([" + json.dumps({"type": "space", "doc": clock, "name": "A clock", "lines": kept(clock)["lines"], "tell": "all about it"}) + "]); for (let k = 0; k < 80 && !is().says.startsWith('Line 1'); k++) await after(50); Space.asked(); await after(5500); return JSON.stringify([is().says, is().step]);", ["Line 1 of what there is to tell of it.", -1])
    check("what is open is the title, by its name", "await titled(); await after(900); const up = document.getElementById('gist').textContent.replace(/\\u00a0/g, ' '); return JSON.stringify(up);", "A clock")
    check("a place is the best known of its name, with the or without", "return JSON.stringify((await Seek.what({ place: 'the Peak' }, 0, () => false)).lat);", 46)
    check("what its maker wrote of it is kept with it, in plain words", lambda: json.loads(kept(clock)["lines"]).get("about"), "Its hammer strikes the bell.")
    check("closed", "document.getElementById('shut').click(); await after(300); await after(900); return JSON.stringify([Space.on(), body.contains('space'), body.contains('app'), document.getElementById('gist').textContent]);", [0, False, False, ""])
    before = len(asked)
    check("open again, it is not looked for twice", up(clock, "A clock", kept(clock)["lines"]) + HERE_IT_IS + " return JSON.stringify(is().parts);", ["clock"])
    # on a green background a plain grey model would have none of the green in it; dots on it do
    check("what kin looks at is what they see, their own background and all", """Paint.to('#c8f7b4'); await after(1500); window.looks = []; Space.hears([{ type: 'say', text: 'There.', go: 'Faraway' }]); for (let k = 0; k < 240 && !window.looks.length; k++) await after(50);
        const from = await createImageBitmap(new Blob([Uint8Array.from(atob(window.looked), (c) => c.charCodeAt(0))], { type: 'image/jpeg' })), c = document.createElement('canvas'); c.width = from.width; c.height = from.height; const on = c.getContext('2d'); on.drawImage(from, 0, 0); const { data } = on.getImageData(0, 0, c.width, c.height);
        let grey = 0; for (let k = 0; k < data.length; k += 4) if (Math.max(data[k], data[k + 1], data[k + 2]) - Math.min(data[k], data[k + 1], data[k + 2]) < 12) grey++; window.grey = grey / data.length * 4; Paint.to('#141413'); return JSON.stringify(grey / data.length * 4 < 0.02);""")
    check("nothing was asked of the libraries", lambda: [u for u in asked[before:] if "api" in u], [])

    shire = keep("Wickshire", {"place": "Wickshire"})
    check("until it has come, none of it is said to be there", up(shire, "Wickshire", {"place": "Wickshire"}) + " await after(20); return JSON.stringify(Space.seen());", "Wickshire, which is still on its way: none of it is there for them to see yet")
    check("a place is all of it, however wide, with its towns", HERE_IT_IS + " for (let k = 0; k < 80 && !is().parts.includes('towns'); k++) await after(50); const seen = Space.seen(); return JSON.stringify([/ 20\\d km from side to side/.test(seen), seen.startsWith('a map in three dimensions of Wickshire (Wickshire, England)'), ['Little Wick', 'Great Wick', 'Stow'].every((n) => seen.includes(n))]);", [True, True, True])
    check("a town asked for is lit, with its name beside it", "for (let k = 0; k < 60 && !window.looks.some((l) => l[0].includes('Wickshire')); k++) await after(50); window.looks = []; Space.hears([{ type: 'say', text: 'There.', go: 'Little Wick' }]); await after(1500); const word = document.querySelector('#space .marks span'); return JSON.stringify([is().lit, word && word.textContent, Space.seen().endsWith('Picked out on it for them: Little Wick'), window.looks.length]);", [["Little Wick"], "Little Wick", True, 0])
    check("one that is not on it is never passed over: kin looks again", "Space.hears([{ type: 'say', text: 'There.', go: 'Faraway' }]); await after(1500); return JSON.stringify([window.looks.length, window.looks[0] && window.looks[0][0].endsWith('They were to be taken to Faraway, which is not on it, so they were not')]);", [1, True])
    hill = keep("The Peak", {"place": "the Peak", "across": 12000})
    check("ground is told by the side it is seen from", "window.pieces = []; " + up(hill, "The Peak", {"place": "the Peak", "across": 12000}) + HERE_IT_IS + " await after(2200); return JSON.stringify(is().parts.length);", 1)
    check("which is the south-west, turned a little as it first stands", lambda: says["side"], "south-west")
    check("stood at the foot of it, they stay there for what is said next", "window.pieces = [JSON.stringify({ step: 'You are at the foot.', from: 'below' }) + '\\n' + JSON.stringify({ step: 'The top is up there.', box: [450, 250, 550, 350] })]; present([" + json.dumps({"type": "space", "doc": hill, "name": "The Peak", "lines": kept(hill)["lines"], "tell": "stand me at the bottom"}) + "]); for (let k = 0; k < 80 && is().says !== 'You are at the foot.'; k++) await after(50); await after(2000); const low = is().d; for (let k = 0; k < 200 && is().says !== 'The top is up there.'; k++) await after(50); await after(1500); return JSON.stringify([is().says, Math.abs(is().d / low - 1) < 0.05]);", ["The top is up there.", True])

    heart = keep("A heart", {"find": "human heart", "part": "heart"})
    page.js("window.pieces = []; return '1'")
    check("an organ is known by its parts", up(heart, "A heart", {"find": "human heart", "part": "heart"}) + HERE_IT_IS + " return JSON.stringify([is().parts, is().from]);", [["left valve", "right valve"], "Human Reference Atlas, CC BY 4.0"])
    check("kin brings out what it speaks of", "present([" + json.dumps({"type": "space", "doc": heart, "text": "This lets the blood through.", "go": "left valve"}) + "]); await after(900); return JSON.stringify([is().lit, is().says]);", [["left valve"], "This lets the blood through."])
    check("a part pressed says what it is", POINT + """let hit = null;
        for (let y = 60; y < innerHeight - 40 && !hit; y += 8) for (let x = 60; x < innerWidth - 60 && !hit; x += 8) { const it = Space.under(x, y); if (it && it.name === 'right valve') hit = [x, y]; }
        if (hit) for (const type of ['pointerdown', 'pointerup']) send(type, ...hit); await after(700); return JSON.stringify([!!hit, is().lit]);""", [True, ["right valve"]])
    check("what they pressed is kept", lambda: kept(heart)["pressed"], "right valve")
    check("asked to be inside a part, they are", "window.pieces = [JSON.stringify({ n: 1, go: 'left valve', inside: true })]; present([{ type: 'say', text: 'You are in it now.' }]); await after(1800); return JSON.stringify([is().lit, is().d < 0.3]);", [["left valve"], True])
    check("what is not only words is told over it, and it falls quiet", "present([{ type: 'say', text: '- one\\n- two' }]); await after(1200); return JSON.stringify([is().says, stage.innerText.includes('two'), is().step]);", ["", True, -1])
    page.js("window.pieces = []; stage.replaceChildren(); return '1'")

    field = keep("A field", {"stand": "a field"})
    busy.add("https://commons.wikimedia.org/w/api.php")
    says["q"] = ["a field"]
    t = time.time()
    check("a photo is opened up to stand in", "window.pieces = [JSON.stringify({ step: 'A post.', at: [660, 500] })];" + up(field, "A field", {"stand": "a field"}) + " for (let k = 0; k < 300 && !is().parts.length; k++) await after(50); await after(2500); const s = is(); return JSON.stringify([s.stands, Math.abs(s.p[1] - 1.7) < 0.01, s.from]);", [True, True, "Grace, CC BY-SA 4.0, Wikimedia Commons"])
    check("a library that is busy is waited for", lambda: time.time() - t > 9)
    check("the post is nearer than the field behind it", "for (let k = 0; k < 160 && !is().spot; k++) await after(50); const at = is().spot; return JSON.stringify(!!at && at[0] > 0 && at[2] > -6 && at[2] < -2);")
    check("they step ahead, and are gently stopped", """const key = (type, key) => document.dispatchEvent(new KeyboardEvent(type, { key, bubbles: true })), was = is().p[2]; key('keydown', 'ArrowUp'); await after(700); const some = is().p[2]; await after(4000); const end = is().p[2]; key('keyup', 'ArrowUp'); key('keydown', 'ArrowDown'); await after(500); key('keyup', 'ArrowDown'); await after(300);
        return JSON.stringify([some < was - 0.2, end > -1.75 && end < -1.3, is().p[2] > end + 0.1]);""", [True, True, True])
    says["on"] = [3]
    road = keep("A road", {"stand": "a road"})
    check("the flock is shown looking, choosing and bringing it, then let go", up(keep("A pond", {"stand": "a pond"}), "A pond", {"stand": "a pond"}).replace("return", "window.stages = []; return", 0) + HERE_IT_IS + " return JSON.stringify(window.stages.slice(-4));", ["looking", "choosing", "bringing", ""])
    check("they walk on, out of one picture into the next", up(road, "A road", {"stand": "a road"}) + HERE_IT_IS + """ await after(600); const key = (type, key) => document.dispatchEvent(new KeyboardEvent(type, { key, bubbles: true }));
        const first = is().walked; key('keydown', 'ArrowUp'); for (let k = 0; k < 120 && !is().walked; k++) await after(50); key('keyup', 'ArrowUp'); await after(1500); return JSON.stringify([first, is().walked, is().stands, is().p[2] < 0.5]);""", [0, 1, True, True])
    check("and back again", """const key = (type, key) => document.dispatchEvent(new KeyboardEvent(type, { key, bubbles: true })); key('keydown', 'ArrowDown'); for (let k = 0; k < 120 && is().walked; k++) await after(50); key('keyup', 'ArrowDown'); await after(900); return JSON.stringify(is().walked);""", 0)
    says.update(n=4, on=[5], gone="1280px-4.jpg")
    check("a photo that will not open makes way for the next", up(keep("A hedge", {"stand": "a hedge"}), "A hedge", {"stand": "a hedge"}) + HERE_IT_IS + " return JSON.stringify([is().stands, is().walked, window.flat || 0]);", [True, 0, 0])
    says.update(n=1, on=[], gone="nothing", web=True)
    check("a photo the web found has its photographer's name, however large it is kept", up(keep("A lane", {"stand": "a lane"}), "A lane", {"stand": "a lane"}) + HERE_IT_IS + " return JSON.stringify(is().from);", "Joan, CC BY 2.0, Wikimedia Commons")
    says.update(web=False)
    says.update(n=1, on=[3])
    check("the room goes light, and the photo is drawn anew", """const r = document.documentElement.style, ink = (v) => r.setProperty('--ink', v), dark = getComputedStyle(document.documentElement).getPropertyValue('--ink').trim(); ink(S.lightness(...[1, 3, 5].map((k) => parseInt(dark.slice(k, k + 2), 16) / 255)) > 0.5 ? '#1d1d1b' : '#ecebe6'); await after(700); const both = is().parts.length; await after(1500); r.removeProperty('--ink'); await after(2500); return JSON.stringify([both >= 1, is().parts.length]);""", [True, 1])
    check("the way back is shown", "localStorage.removeItem('kin-way-back'); dispatchEvent(new Event('front')); await after(9500); return JSON.stringify([body.contains('way-back'), kin.forming()]);", [True, True])
    check("and is learnt by leaving", "document.getElementById('shut').click(); await after(300); return JSON.stringify([localStorage.getItem('kin-way-back'), Space.on(), body.contains('way-back')]);", ["1", 0, False])

    says["n"] = 0
    none = keep("A thing nobody made", {"find": "a thing nobody made", "part": "thing"})
    check("with no true one it goes, and kin is told", up(none, "A thing nobody made", {"find": "a thing nobody made", "part": "thing"}) + " for (let k = 0; k < 100 && !window.flat; k++) await after(50); return JSON.stringify([Space.on(), window.flat, window.later]);", [0, none, False])
    says.update(down=True, q=["a pier"])
    lost = keep("A pier", {"stand": "a pier"})
    check("with the libraries out of reach, that is what is said", up(lost, "A pier", {"stand": "a pier"}) + " for (let k = 0; k < 100 && window.flat !== " + str(lost) + "; k++) await after(50); return JSON.stringify([Space.on(), window.later]);", [0, True])
    says["down"] = False
    for what, line in (("a model", {"file": "https://huggingface.co/crowd.glb", "part": "crowd"}), ("a photo to stand in", {"stand": "a field"}), ("a place", {"place": "the Fell", "across": 12000})):
        check(f"the flock never stands still while {what} comes", flows(up(keep("A wonder", line), "A wonder", line) + HERE_IT_IS))
    check("each stage of finding it is a picture the flock can become", "return JSON.stringify(Object.values(FINDS).filter(([, picture]) => { try { return !Formations.signal(picture).length; } catch (_) { return true; } }).map(([, picture]) => picture));", [])
    check("the flock is gathered, and still, until its file is in hand; then it makes it", up(keep("A mob", {"file": "https://huggingface.co/crowd.glb?mob", "part": "mob"}), "A mob", {"file": "https://huggingface.co/crowd.glb?mob", "part": "mob"}).replace("present(", "window.stages = []; present(", 1) + HERE_IT_IS + " return JSON.stringify(window.stages);", ["looking", "gathering", "bringing", ""])
    again = {"file": "https://huggingface.co/crowd.glb", "part": "crowd"}
    twice = keep("A crowd", again)
    check("closed and opened again while it was still coming, it comes", "window.flat = 0; const ask = Beside.ask, begun = new Promise((r) => { Beside.ask = (what, given) => { if (what === 'model') { Beside.ask = ask; r(); } return ask(what, given); }; }); " + up(twice, "A crowd", again) + " await begun; Space.close(); " + up(twice, "A crowd", again) + HERE_IT_IS + " return JSON.stringify([is().parts, window.flat]);", [["crowd"], 0])
    check("the flock is asked for as something else, and this is let go", up(clock, "A clock", kept(clock)["lines"]) + HERE_IT_IS + " present([{ type: 'say', text: 'A key.', thing: 'key', formation: '🔑', held: true }]); await after(600); const on = Space.on(); stage.replaceChildren(); return JSON.stringify(on);", 0)
    check("kin puts it away", up(clock, "A clock", kept(clock)["lines"]) + " await after(300); present([{ type: 'close' }]); await after(400); return JSON.stringify([Space.on(), body.contains('space')]);", [0, False])
    check("gone, it holds on to no window of pixels", "await after(1100); const c = document.querySelector('#space canvas'); return JSON.stringify([c.width, c.height]);", [1, 1])
    check("and has them all again when it is next opened", up(clock, "A clock", kept(clock)["lines"]) + HERE_IT_IS + " return JSON.stringify([document.querySelector('#space canvas').width >= innerWidth, is().parts.length > 0]);", [True, True])
finally:
    page.close()
    kin.close()
print("a space:", "all passed" if not failed else f"FAILED {failed}")
sys.exit(bool(failed))
