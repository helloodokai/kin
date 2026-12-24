// The drawing kit (ADR 0067): what a page kin made draws a diagram with, as kin.shader and kin.world are for a picture and a
// world. It holds the design, so every drawing is of one hand: flat tones of kin's own ink, three weights of line, one
// accent, and a layout on a grid (the title, the drawing, its names in two straight columns, its stages under it). No
// gradients, shadows or shine. It runs inside the page (page.js puts it there, as text, when the page asks for it), so it
// uses nothing of kin's but the colours the page was given
function drawingKit() {
  const FACE = "-apple-system, system-ui, sans-serif", LINES = { bold: 2.4, plain: 1.5, fine: .9 }, TONES = [0, .055, .12, .22, .4, .86];
  const probe = Object.assign(document.createElement("canvas"), { width: 1, height: 1 }).getContext("2d", { willReadFrequently: true });
  const known = new Map(), root = document.documentElement;
  function rgb(c) {
    if (Array.isArray(c)) return c;
    const said = String(c);
    if (known.has(said)) return known.get(said);
    const v = said.match(/^var\((--[\w-]+)\)$/), css = v ? getComputedStyle(root).getPropertyValue(v[1]).trim() || "#888" : said;
    probe.clearRect(0, 0, 1, 1); probe.fillStyle = "#888"; probe.fillStyle = css; probe.fillRect(0, 0, 1, 1);
    const d = probe.getImageData(0, 0, 1, 1).data, one = [d[0], d[1], d[2]];
    known.set(said, one);
    return one;
  }
  const css = (c, a = 1) => `rgba(${rgb(c).map(Math.round).join(",")},${Math.max(0, Math.min(1, a))})`;
  const mixed = (a, b, t) => { const x = rgb(a), y = rgb(b); return x.map((v, i) => v + (y[i] - v) * t); };
  const dark = () => rgb("var(--ink)").reduce((a, b) => a + b) > 380;
  // the few colours there are: ink, soft, accent, and one pair for what is truly opposed (hot and cold, in and out). Any
  // other is taken as it is written, for a thing that is about its colour
  function colour(c) {
    if (c === "warm") return dark() ? "#e8734a" : "#cf5429";
    if (c === "cool") return dark() ? "#7ba7d4" : "#3f76ad";
    return /^(ink|soft|accent|bg)$/.test(c) ? `var(--${c})` : c || "var(--ink)";
  }
  // a flat tone, 0 (the room itself) to 5 (nearly ink), of the ink or of a colour, and always solid: what is behind it is hidden
  const step = (all, n) => { const t = Math.max(0, Math.min(5, Number(n) || 0)), i = Math.min(4, Math.floor(t)); return all[i] + (all[i + 1] - all[i]) * (t - i); };
  const toned = (n, c) => mixed("var(--bg)", colour(c), c && c !== "ink" ? step([0, .16, .3, .5, .75, 1], n) : step(TONES, n));
  const ease = (t) => { const x = Math.max(0, Math.min(1, t)); return x * x * x * (x * (x * 6 - 15) + 10); };

  // ---- shapes: each a path, and the room it takes, so the drawing knows how large it is ----
  const paths = new Map(), boxes = new WeakMap();
  // a place is [x, y], or {x, y} as many write it
  const at2 = (p) => Array.isArray(p) ? p : p && Number.isFinite(p.x) && Number.isFinite(p.y) ? [p.x, p.y] : (() => { throw new Error(`kin.drawing: a point is [x, y], and this is ${JSON.stringify(p)}`); })();
  const places = (pts) => { if (!Array.isArray(pts) || pts.length < 2) throw new Error("kin.drawing: points are a list of two or more, [[x, y], [x, y]]"); return pts.map(at2); };
  const sized = (p, l, t, r, b) => { boxes.set(p, [l, t, r, b]); return p; };
  const round2 = (p, pts) => { const x = pts.map((q) => q[0]), y = pts.map((q) => q[1]); return sized(p, Math.min(...x), Math.min(...y), Math.max(...x), Math.max(...y)); };
  const ruler = document.createElementNS("http://www.w3.org/2000/svg", "path");
  function drawn(d) {
    if (!ruler.isConnected) { const s = document.createElementNS("http://www.w3.org/2000/svg", "svg"); s.setAttribute("aria-hidden", "true"); s.style.cssText = "position:absolute;width:0;height:0;overflow:hidden"; s.append(ruler); document.body.append(s); }
    ruler.setAttribute("d", d);
    const b = ruler.getBBox();
    return sized(new Path2D(d), b.x, b.y, b.x + b.width, b.y + b.height);
  }
  const shape = (d) => { if (d instanceof Path2D) return d; if (typeof d !== "string") throw new Error("kin.drawing: a shape is made by g.rect, g.disc, g.ring, g.poly, g.blob or g.gear, or is an SVG path as text"); if (!paths.has(d)) { if (paths.size > 400) paths.clear(); paths.set(d, drawn(d)); } return paths.get(d); };
  function rect(x, y, w, h, round = 4) { const p = new Path2D(); p.roundRect(x, y, w, h, Array.isArray(round) ? round : Math.min(round, Math.abs(w) / 2, Math.abs(h) / 2)); return sized(p, Math.min(x, x + w), Math.min(y, y + h), Math.max(x, x + w), Math.max(y, y + h)); }
  function disc(x, y, r, ry = r) { const p = new Path2D(); p.ellipse(x, y, Math.max(0, r), Math.max(0, ry), 0, 0, Math.PI * 2); return sized(p, x - r, y - ry, x + r, y + ry); }
  function ring(x, y, r, hole) { const p = new Path2D(); p.arc(x, y, r, 0, Math.PI * 2); p.moveTo(x + hole, y); p.arc(x, y, hole, 0, Math.PI * 2, true); return sized(p, x - r, y - r, x + r, y + r); }
  function poly(pts, round = 3) {
    pts = places(pts);
    const p = new Path2D(), n = pts.length;
    p.moveTo((pts[0][0] + pts[n - 1][0]) / 2, (pts[0][1] + pts[n - 1][1]) / 2);
    for (let i = 0; i < n; i++) {
      const a = pts[i], b = pts[(i + 1) % n], c = pts[(i + n - 1) % n], most = Math.min(Math.hypot(a[0] - b[0], a[1] - b[1]), Math.hypot(a[0] - c[0], a[1] - c[1])) / 2;
      p.arcTo(...a, ...b, Math.max(0, Math.min(round, most * .9)));
    }
    p.closePath();
    return round2(p, pts);
  }
  // a wheel with teeth, turned by angle
  function gear(x, y, r, teeth = 16, angle = 0, deep = r * .15) {
    const pts = [];
    for (let i = 0; i < teeth; i++) for (const [at, out] of [[-.27, -1], [-.15, 1], [.15, 1], [.27, -1]]) { const a = angle + (i + at) / teeth * Math.PI * 2, d = r + out * deep / 2; pts.push([x + Math.cos(a) * d, y + Math.sin(a) * d]); }
    return poly(pts, 1.5);
  }
  // points as one smooth line through them all, each with how far along it is; bend 0 keeps the corners
  function smooth(pts, closed = false, bend = 1) {
    if (pts[0] && pts[0].length > 2) return pts;
    pts = places(pts);
    const n = pts.length, at = (i) => closed ? pts[(i + n) % n] : pts[Math.max(0, Math.min(n - 1, i))], out = [[...at(0), 0]];
    for (let i = 0; i < (closed ? n : n - 1); i++) {
      const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)], steps = bend ? Math.max(2, Math.min(48, Math.ceil(Math.hypot(c[0] - b[0], c[1] - b[1]) / 5))) : 1;
      for (let s = 1; s <= steps; s++) {
        const t = s / steps, t2 = t * t, t3 = t2 * t, k = .5 * bend;
        const q = bend ? [0, 1].map((j) => (2 * t3 - 3 * t2 + 1) * b[j] + (t3 - 2 * t2 + t) * k * (c[j] - a[j]) + (3 * t2 - 2 * t3) * c[j] + (t3 - t2) * k * (d[j] - b[j])) : c;
        const l = out[out.length - 1];
        out.push([q[0], q[1], l[2] + Math.hypot(q[0] - l[0], q[1] - l[1])]);
      }
    }
    return out;
  }
  // a run with straight lengths and round corners, as pipe is bent
  function bent(pts, round = 24) {
    pts = places(pts);
    const out = [pts[0]];
    for (let i = 1; i < pts.length - 1; i++) {
      const [a, b, c] = [pts[i - 1], pts[i], pts[i + 1]], u = Math.hypot(a[0] - b[0], a[1] - b[1]) || 1, v = Math.hypot(c[0] - b[0], c[1] - b[1]) || 1, r = Math.min(round, u / 2, v / 2);
      const p = [b[0] + (a[0] - b[0]) / u * r, b[1] + (a[1] - b[1]) / u * r], q = [b[0] + (c[0] - b[0]) / v * r, b[1] + (c[1] - b[1]) / v * r];
      for (let s = 0; s <= 10; s++) { const t = s / 10, m = 1 - t; out.push([m * m * p[0] + 2 * m * t * b[0] + t * t * q[0], m * m * p[1] + 2 * m * t * b[1] + t * t * q[1]]); }
    }
    out.push(pts[pts.length - 1]);
    return smooth(out, false, 0);
  }
  function blob(pts) { const p = new Path2D(), s = smooth(pts, true); s.forEach((q, i) => i ? p.lineTo(q[0], q[1]) : p.moveTo(q[0], q[1])); p.closePath(); return round2(p, s); }
  // where a share (0 to 1) of the way along a line is, and which way it heads
  function along(line, share) {
    const s = smooth(line), all = s[s.length - 1][2], want = Math.max(0, Math.min(1, share)) * all;
    let lo = 0, hi = s.length - 1;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (s[m][2] < want) lo = m; else hi = m; }
    const a = s[lo], b = s[hi], t = (want - a[2]) / Math.max(1e-6, b[2] - a[2]);
    return { x: a[0] + (b[0] - a[0]) * t, y: a[1] + (b[1] - a[1]) * t, angle: Math.atan2(b[1] - a[1], b[0] - a[0]) };
  }

  const STYLE = `.k-fig{margin:0 auto;box-sizing:border-box;color:var(--ink);font:400 15px/1.5 ${FACE}}
.k-fig h1{font-size:26px;line-height:1.2;font-weight:500;letter-spacing:-.012em;margin:0}.k-fig .k-line{color:var(--soft);font-size:15px;margin:6px 0 0;max-width:62ch}
.k-fig canvas{display:block;width:100%;margin:22px 0 0;touch-action:pan-y}
.k-steps{display:grid;grid-auto-flow:column;grid-auto-columns:minmax(0,1fr);gap:20px;margin:22px 0 0;padding:0;list-style:none}
.k-steps button{all:unset;display:block;box-sizing:border-box;width:100%;cursor:pointer;color:var(--soft);font:400 13px/1.45 ${FACE};transition:color .4s}
.k-steps i{display:block;height:1.5px;margin:0 0 10px;background:color-mix(in srgb,var(--ink) 14%,transparent);overflow:hidden}.k-steps i b{display:block;height:100%;background:var(--ink);transform-origin:0 0;transform:scaleX(0)}
.k-steps span{display:block;font-weight:500;font-size:14px}.k-steps [aria-current=step]{color:var(--ink)}.k-steps button:focus-visible{outline:1px solid var(--accent);outline-offset:6px}
html.scene .k-fig{position:fixed;inset:96px 48px 128px;display:flex;flex-direction:column;max-width:1180px}html.scene .k-fig canvas{flex:1;min-height:0}`;

  // a drawing: `wide` by `tall` units however large it is seen. draw(g) is run once and gives back what is drawn each frame:
  // frame(time, stage), stage being {at, part}: which of its stages it is in and how far through, eased, 0 to 1
  window.__drawing = (o, draw) => {
    if (typeof o === "function") { draw = o; o = {}; }
    const { title = "", line: under = "", stages = [], seconds = 3.4 } = o;
    // the paper kin lays out on, whatever the drawing's own: low enough that the stages are in sight under it
    const wide = 1000, tall = Math.max(250, Math.min(320, Number(o.tall) || 320)), subject = [230, 0, 540, tall];
    const el = (tag, name, text) => { const e = document.createElement(tag); if (name) e.className = name; if (text) e.textContent = text; return e; };
    if (!document.getElementById("k-style")) document.head.append(Object.assign(el("style", "", STYLE), { id: "k-style" }));
    const fig = el("figure", "k-fig"), c = el("canvas"), x = c.getContext("2d"), scene = root.classList.contains("scene");
    if (title) fig.append(el("h1", "", title));
    if (under) fig.append(el("p", "k-line", under));
    if (!scene) c.style.aspectRatio = `${wide}/${tall}`;
    fig.append(c);
    (o.in ? (typeof o.in === "string" ? document.querySelector(o.in) : o.in) : document.body).prepend(fig);

    let k = 1, left = 0, top = 0, px = 1, names = [], mouse = [-1e4, -1e4], down = false, each = null, last = 0, wrong = "", time = 0;
    const say = (e) => console.error(e);
    c.addEventListener("pointermove", (e) => { const r = c.getBoundingClientRect(); mouse = [((e.clientX - r.left) * c.width / r.width - left) / k, ((e.clientY - r.top) * c.height / r.height - top) / k]; });
    c.addEventListener("pointerleave", () => { mouse = [-1e4, -1e4]; });
    c.addEventListener("pointerdown", () => { down = true; }); addEventListener("pointerup", () => { down = false; });

    // the stages, in a row under the drawing: it goes through them by itself; one pressed is held, and again, let go
    let clock = 0, held = -1;
    const steps = stages.map((s, i) => {
      const b = el("button"), bar = el("i"), fill = el("b"), one = typeof s === "string" ? { name: s } : s;
      bar.append(fill); b.type = "button"; b.append(bar, el("span", "", one.name || ""), one.note ? document.createTextNode(one.note) : "");
      b.addEventListener("click", () => { held = held === i ? -1 : i; clock = i * seconds; });
      return { b, fill };
    });
    if (steps.length) { const ol = el("ol", "k-steps"); for (const s of steps) { const li = el("li"); li.append(s.b); ol.append(li); } fig.append(ol); }
    function staged(dt) {
      if (!steps.length) return { at: 0, part: 0, time };
      clock += dt;
      if (held >= 0 && clock >= (held + 1) * seconds) clock = held * seconds;
      const t = (clock / seconds) % steps.length, at = Math.floor(t);
      steps.forEach((s, i) => { s.fill.style.transform = `scaleX(${i === at ? t - at : 0})`; if (i === at) s.b.setAttribute("aria-current", "step"); else s.b.removeAttribute("aria-current"); });
      return { at, part: ease((t - at) / .85), time };
    }

    // how large what is drawn is, found by going through it once unseen: then it stands in the middle, as large as it goes,
    // with its names beside it, wherever on its own paper it was drawn
    let bounds = null, inked = [], clips = [], fitted = { s: 1, x: 0, y: 0 };
    function takes(box, by = 0) {
      if (!bounds || !box) return;
      const m = x.getTransform();
      let [l, t, r, b] = [1e9, 1e9, -1e9, -1e9];
      for (const [px0, py0] of [[box[0] - by, box[1] - by], [box[2] + by, box[1] - by], [box[0] - by, box[3] + by], [box[2] + by, box[3] + by]]) { const u = m.a * px0 + m.c * py0 + m.e, v = m.b * px0 + m.d * py0 + m.f; l = Math.min(l, u); r = Math.max(r, u); t = Math.min(t, v); b = Math.max(b, v); }
      for (const c0 of clips) { l = Math.max(l, c0[0]); t = Math.max(t, c0[1]); r = Math.min(r, c0[2]); b = Math.min(b, c0[3]); }
      if (r < l || b < t || ![l, t, r, b].every(Number.isFinite)) return null;
      bounds = [Math.min(bounds[0], l), Math.min(bounds[1], t), Math.max(bounds[2], r), Math.max(bounds[3], b)];
      inked.push([l, t, r, b]);
      return [l, t, r, b];
    }
    const spans = (s) => { let [l, t, r, b] = [1e9, 1e9, -1e9, -1e9]; for (const q of s) { l = Math.min(l, q[0]); r = Math.max(r, q[0]); t = Math.min(t, q[1]); b = Math.max(b, q[1]); } return [l, t, r, b]; };
    function measured() {
      bounds = [1e9, 1e9, -1e9, -1e9]; clips = []; sides.clear(); settled.clear();
      const seen = new Map();
      const n = Math.max(1, stages.length) * 8, all = Math.max(1, stages.length) * seconds;
      for (let i = 0; i < n; i++) {
        time = i / n * all; names = []; inked = [];
        const t = time / seconds, at = stages.length ? Math.floor(t) % stages.length : 0;
        x.save(); x.setTransform(1, 0, 0, 1, 0, 0); x.globalAlpha = 0;
        try { each(time, { at, part: stages.length ? ease((t - Math.floor(t)) / .85) : 0, time }); } finally { x.restore(); }
        for (const q of names) { const was = seen.get(q.name) || [0, 0, 0]; const u = q.x * k + left, v = q.y * k + top, near = Math.max(6, (bounds[2] - bounds[0]) * .015), off = !inked.some((h) => u > h[0] - near && u < h[2] + near && v > h[1] - near && v < h[3] + near); seen.set(q.name, [was[0] + u, was[1] + v, was[2] + 1, (was[3] || 0) + off]); }
      }
      const [l, t, r, b] = bounds, [ax, ay, aw, ah] = subject;
      bounds = null; time = 0;
      // a name that points at nothing is a part left out, or drawn somewhere else than was meant
      const lost = [...seen].filter(([, q]) => q[3] > q[2] / 2).map(([name]) => name);
      if (lost.length) say(`kin.drawing: nothing is drawn where these names point: ${lost.join(", ")}. Draw the part there, or point at where it is`);
      if (r - l < 1 || b - t < 1) return;
      const s = Math.min((aw - 8) / (r - l), (ah - 8) / (b - t));
      fitted = { s, x: ax + aw / 2 - (l + r) / 2 * s, y: ay + ah / 2 - (t + b) / 2 * s };
      for (const [name, [u, v, n]] of seen) settled.set(name, [u / n * s + fitted.x, v / n * s + fitted.y]);
    }
    const weight = (w) => (LINES[w] || Number(w) || 0) * px;
    // one part of the thing drawn: a flat tone and an outline. tone 0 to 5; color for the one or two parts that matter; line
    // bold, plain, fine or 0; cut: hatched, as the face of a thing cut through is drawn
    function part(s, { tone = 1, color = "", line = "plain", cut = false, alpha = 1 } = {}) {
      s = shape(s); takes(boxes.get(s), 1);
      x.save(); x.globalAlpha *= alpha; x.lineJoin = "round";
      x.fillStyle = css(toned(tone, color)); x.fill(s);
      if (cut) {
        x.save(); x.clip(s);
        const gap = 6.5 * px * fitted.s, m = x.getTransform();   // hatched on the page's own slant, however the part is turned
        x.setTransform(k, 0, 0, k, left, top); x.strokeStyle = css(colour(color), .38); x.lineWidth = .8 * px * fitted.s; x.beginPath();
        for (let i = -tall; i < wide + tall; i += gap) { x.moveTo(i, tall); x.lineTo(i + tall, 0); }
        x.stroke(); x.setTransform(m); x.restore();
      }
      if (line) { x.strokeStyle = css(colour(color), color && color !== "ink" ? 1 : .88); x.lineWidth = weight(line); x.stroke(s); }
      x.restore();
      return s;
    }
    const trace = (s) => { x.beginPath(); s.forEach((q, i) => i ? x.lineTo(q[0], q[1]) : x.moveTo(q[0], q[1])); };
    function line(pts, { weight: w = "plain", color = "ink", alpha = .88, dash = false, bend = 1 } = {}) {
      const s = smooth(pts, false, bend); takes(spans(s), 1);
      x.save(); x.globalAlpha *= alpha; x.lineWidth = weight(w); x.lineCap = dash ? "butt" : "round"; x.lineJoin = "round"; x.strokeStyle = css(colour(color)); if (dash) x.setLineDash([5 * px, 4 * px]); trace(s); x.stroke(); x.restore();
      return s;
    }
    // what moves along a line: short even dashes, travelling. speed in units a second, under 0 for back
    function flow(pts, { color = "accent", speed = 40, size = 3, gap = 16, alpha = 1, bend = 1 } = {}) {
      const s = smooth(pts, false, bend), one = size * px * 2.2, every = Math.max(one * 1.6, gap * px);
      x.save(); x.globalAlpha *= alpha; x.lineWidth = size * px; x.lineCap = "butt"; x.lineJoin = "round"; x.strokeStyle = css(colour(color)); x.setLineDash([one, every - one]); x.lineDashOffset = -time * speed; takes(spans(s), size); trace(s); x.stroke(); x.restore();
      return s;
    }
    // a pipe, a vessel, a cable: two walls and what is between them. color: what fills it; run: how fast that runs
    function pipe(pts, { width = 16, color = "", tone = 1, run = 0, bend = 1, line: w = "plain", alpha = 1 } = {}) {
      const s = smooth(pts, false, bend); takes(spans(s), width / 2);
      x.save(); x.globalAlpha *= alpha; x.lineCap = "butt"; x.lineJoin = "round"; trace(s);
      x.strokeStyle = css(mixed("var(--bg)", "var(--ink)", .88)); x.lineWidth = width + weight(w) * 2; x.stroke();
      x.strokeStyle = css(toned(tone, color)); x.lineWidth = width; x.stroke(); x.restore();
      if (run) flow(s, { color: color || "ink", speed: run, size: Math.max(2, Math.min(4, width * .2)), gap: Math.max(14, width), alpha: .95 * alpha });
      return s;
    }
    // a movement or a force: a line with a small sharp head
    function arrow(pts, { color = "ink", weight: w = "plain", bend = 1, alpha = 1 } = {}) {
      const s = smooth(pts, false, bend), all = s[s.length - 1][2], head = 9 * px;
      if (all < head) return s;
      const end = along(s, 1), back = along(s, 1 - head * .8 / all), a = Math.atan2(end.y - back.y, end.x - back.x);
      line(s.filter((q) => q[2] < all - head * .7), { weight: w, color, alpha: alpha * .95 });
      x.save(); x.globalAlpha *= alpha; x.translate(end.x, end.y); x.rotate(a); x.fillStyle = css(colour(color)); x.beginPath(); x.moveTo(0, 0); x.lineTo(-head, head * .36); x.lineTo(-head, -head * .36); x.closePath(); x.fill(); x.restore();
      return s;
    }
    // words that belong at a place in the drawing itself: a reading, a number. A part's name is a label
    function words(text, wx, wy, { size = 14, color = "ink", weight: w = 500, align = "center", alpha = 1 } = {}) {
      x.save(); x.globalAlpha *= alpha; x.font = `${w} ${size * px}px ${FACE}`; x.textAlign = align; x.textBaseline = "middle"; x.fillStyle = css(colour(color)); x.fillText(String(text), wx, wy); x.restore();
    }
    // a length, from one place to another, with its measure in the middle
    function measure(a, b, text) {
      a = at2(a); b = at2(b);
      const d = Math.atan2(b[1] - a[1], b[0] - a[0]), n = [-Math.sin(d) * 5 * px, Math.cos(d) * 5 * px], m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
      x.font = `500 ${13 * px}px ${FACE}`;
      const w = x.measureText(text).width / 2 + 7 * px, all = Math.hypot(b[0] - a[0], b[1] - a[1]) / 2, flat = Math.abs(Math.cos(d)) > .5, room = flat ? w : 12 * px, u = [Math.cos(d), Math.sin(d)];
      if (all > room) for (const [e, way] of [[a, -1], [b, 1]]) line([e, [m[0] + u[0] * way * room, m[1] + u[1] * way * room]], { weight: "fine", alpha: .6, bend: 0 });
      for (const e of [a, b]) line([[e[0] - n[0], e[1] - n[1]], [e[0] + n[0], e[1] + n[1]]], { weight: "fine", alpha: .6, bend: 0 });
      words(text, ...m, { size: 13 });
    }
    // a part's name, and a few words under it if they help. Names stand in two straight columns, one each side of the
    // subject, a hairline from each to its part
    const label = (name, lx, ly, { note = "", side = "" } = {}) => { const m = x.getTransform(), u = m.a * lx + m.c * ly + m.e, v = m.b * lx + m.d * ly + m.f; if (Number.isFinite(u + v)) names.push({ name: String(name), note: String(note || ""), x: (u - left) / k, y: (v - top) / k, side }); };
    // where each part is on the whole: a name keeps its place by that, and only its hairline follows the part
    const settled = new Map(), sides = new Map();
    function wrapped(text, most, font) {
      x.font = font;
      const out = [""];
      for (const w of text.split(/\s+/)) { const i = out.length - 1, next = out[i] ? `${out[i]} ${w}` : w; if (x.measureText(next).width > most && out[i]) out.push(w); else out[i] = next; }
      return out;
    }
    function lay() {
      const big = 14 * px, small = 13 * px, first = `500 ${big}px ${FACE}`, rest = `400 ${small}px ${FACE}`, [sx, , sw] = subject, mid = sx + sw / 2, gutter = 20 * px;
      // a side is for good, so a name never crosses over as its part moves; and neither side has many more than the other
      for (const n of names) { if (!settled.has(n.name)) settled.set(n.name, [n.x, n.y]); [n.mx, n.my] = settled.get(n.name); if (!sides.has(n.name)) sides.set(n.name, n.side || (n.mx < mid ? "left" : "right")); }
      const on = (side) => names.filter((n) => sides.get(n.name) === side);
      for (const [from, to] of [["left", "right"], ["right", "left"]]) while (on(from).length > on(to).length + 2) sides.set(on(from).sort((a, b) => Math.abs(a.mx - mid) - Math.abs(b.mx - mid))[0].name, to);
      for (const side of ["left", "right"]) {
        const mine = on(side).sort((a, b) => a.my - b.my || (a.name < b.name ? -1 : 1));
        if (!mine.length) continue;
        const from = side === "left" ? 0 : sx + sw + gutter, most = Math.max(60 * px, side === "left" ? sx - gutter : wide - from);
        for (const n of mine) { n.head = wrapped(n.name, most, first); n.more = n.note ? wrapped(n.note, most, rest) : []; n.tall = n.head.length * big * 1.3 + n.more.length * small * 1.4; n.wide = Math.max(...n.head.map((t) => { x.font = first; return x.measureText(t).width; })); }
        const gap = 18 * px;
        let y = 0;
        for (const n of mine) { n.top = Math.max(n.my - big * .65, y); y = n.top + n.tall + gap; }
        let foot = tall;
        for (const n of [...mine].reverse()) { n.top = Math.max(0, Math.min(n.top, foot - n.tall)); foot = n.top - gap; }
        for (const n of mine) {
          const ty = n.top, at = ty + big * .65, near = Math.hypot(mouse[0] - n.x, mouse[1] - n.y) < 24 * px || (mouse[1] > ty - 6 * px && mouse[1] < ty + n.tall + 6 * px && mouse[0] > from && mouse[0] < from + most);
          // out along its own line, then to the part at 45 degrees
          const start = side === "left" ? n.wide + 10 * px : from - 10 * px, way = side === "left" ? 1 : -1, bend = Math.max(0, (n.x - start) * way - Math.abs(n.y - at)) * way + start, r = 2.6 * px;
          const ang = Math.atan2(n.y - at, n.x - bend);
          x.save();
          x.strokeStyle = css("var(--ink)", near ? .95 : .42); x.lineWidth = .9 * px; x.beginPath(); x.moveTo(start, at); x.lineTo(bend, at); x.lineTo(n.x - Math.cos(ang) * r, n.y - Math.sin(ang) * r); x.stroke();
          x.fillStyle = css(near ? "var(--ink)" : "var(--bg)"); x.strokeStyle = css("var(--ink)", .95); x.beginPath(); x.arc(n.x, n.y, r, 0, Math.PI * 2); x.fill(); x.stroke();
          x.textAlign = "left"; x.textBaseline = "alphabetic"; x.fillStyle = css("var(--ink)"); x.font = first;
          n.head.forEach((t, i) => x.fillText(t, from, ty + big + i * big * 1.3));
          x.font = rest; x.fillStyle = css("var(--soft)"); n.more.forEach((t, i) => x.fillText(t, from, ty + n.head.length * big * 1.3 + small + i * small * 1.4));
          x.restore();
        }
      }
    }
    const over = (s) => x.isPointInPath(shape(s), mouse[0] * k + left, mouse[1] * k + top);
    // what is drawn in `what`, seen only inside a shape: a level in a vessel, a thing passing behind a window
    const within = (s, what) => { s = shape(s); const was = bounds, box = bounds && takes(boxes.get(s)); if (was) clips.push(box || [0, 0, 0, 0]); x.save(); x.clip(s); try { what(); } finally { x.restore(); if (was) clips.pop(); } };
    // drawn moved, turned or grown about a place
    const moved = ({ x: mx = 0, y: my = 0, turn = 0, size = 1, alpha = 1 }, what) => { x.save(); x.translate(mx, my); x.rotate(turn); x.scale(size, size); x.globalAlpha *= alpha; try { what(); } finally { x.restore(); } };

    const g = { canvas: c, ctx: x, wide, tall, subject, rect, disc, ring, poly, blob, gear, shape, smooth, bent, along, part, line, flow, pipe, arrow, words, measure, label, over, within, moved, ease,
      mix: (a, b, t) => css(mixed(colour(a), colour(b), Math.max(0, Math.min(1, t)))), get mouse() { return [(mouse[0] - fitted.x) / fitted.s, (mouse[1] - fitted.y) / fitted.s]; }, get down() { return down; } };
    const fit = () => {
      const r = c.getBoundingClientRect(), d = Math.min(devicePixelRatio || 1, 2), w = Math.round(r.width * d), h = Math.round(r.height * d);
      if (!w || !h) return false;
      if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
      k = Math.min(w / wide, h / tall); left = (w - wide * k) / 2; top = (h - tall * k) / 2; px = d / k;
      return true;
    };
    // a control in the page changed what is drawn: how large it is may have changed with it
    for (const kind of ["click", "input", "change"]) document.addEventListener(kind, (e) => { if (!fig.contains(e.target)) setTimeout(() => { if (each) { const now = time; try { measured(); } catch (_) { /* told when it is drawn */ } time = now; } }, 60); });
    const run = (now) => {
      requestAnimationFrame(run);
      const dt = Math.min(.05, Math.max(0, (now - last) / 1000)); last = now;
      if (!each || !fit()) return;
      time += dt;
      x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, c.width, c.height); x.setTransform(k, 0, 0, k, left, top);
      names = [];
      x.save(); x.transform(fitted.s, 0, 0, fitted.s, fitted.x, fitted.y); px /= fitted.s;
      try { each(time, staged(dt)); } catch (e) { if (wrong !== String(e)) { wrong = String(e); say(e); } }
      px *= fitted.s; x.setTransform(1, 0, 0, 1, 0, 0); x.restore(); x.setTransform(k, 0, 0, k, left, top);
      lay();
    };
    fit();
    Promise.resolve(draw(g)).then((f) => { each = typeof f === "function" ? f : null; if (!each) say("kin.drawing: draw(g) gives back the function that draws each frame, and this one gave none"); else if (fit()) measured(); }).catch(say);
    requestAnimationFrame(run);
    return g;
  };
}
