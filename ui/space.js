// A space (ADR 0092, 0093): something real in three dimensions that kin's flock becomes, to go round, step into and ask
// about. kin makes none of it up. It goes and finds (seek.js) a true model, the ground of a real place, or a photo to open
// up and stand in, and all of it is surfaces (solids.js, opened.js) that motes lie on. Drag turns it, scrolling goes in
// toward what is under the pointer, a press on a part says what it is, and what was pressed goes with what they ask next.
"use strict";

const Space = (() => {
  const room = document.getElementById("space"), canvas = room.querySelector("canvas"), says = room.querySelector(".says"), tip = room.querySelector(".tip"), marks = room.querySelector(".marks"), whose_ = room.querySelector(".from");
  const MOTES = 220000, MOTES_PLACE = 420000, LINE = 240, THICK = 0.72, SIGHT = 0.42, USUAL = 1280 * 800, MOST_ROOM = 2.4;   // half of how wide it sees, in radians
  const S = Solids, now = () => performance.now() / 1000;
  let gl = null, points = null, walls = null, tones = null;

  // ---- drawing ----
  // near: as if it were that much of the way off, so that motes are not lost in the surface they lie on
  const SEEN = `
uniform mat3 uSee; uniform vec3 uEye; uniform vec4 uLens; uniform float uFar;
vec4 seen(vec3 p, float near) { vec3 c = uSee * (p - uEye); float d = -c.z, n = uFar * .0004; return vec4(c.xy * uLens.xy + uLens.zw * d, ((uFar + n) * d - 2. * uFar * n / near) / (uFar - n), d); }`;
  const POINTS = `#version 300 es
precision highp float;
layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNor; layout(location=2) in vec2 aOf;   // how light it is, which name (-1 none, -2 none and it can be seen through)
layout(location=3) in float aLit;   // how much it is in the place spoken of
${SEEN}
uniform vec3 uFrom, uInk, uLitInk, uMid; uniform float uFit, uFromR, uBorn, uDies, uNow, uSize, uDpr, uR, uClear, uOpen, uPainted, uDark, uStrong, uOthers, uPicture, uDist, uSpotOn, uLitNames[12]; uniform int uLitMany; uniform vec4 uRound, uSpot, uWords[2];
out vec4 vC; out float vPx;
float h(float n) { return fract(sin(n * 91.17 + 3.1) * 43758.5453); }
void main() {
  vec3 p = aPos, n = aNor; float faces = step(1e-12, dot(aNor, aNor));
  float id = float(gl_VertexID), a = h(id), b = h(id + .37), c = h(id + .71);
  float spot = uSpot.w > 0. ? 1. - smoothstep(uSpot.w * .55, uSpot.w, distance(p, uSpot.xyz)) : aLit;     // in a photo, all that is near it
  // it comes out of the flock a few at a time, banking as it goes, and leaves the same way
  float e = clamp((uNow - uBorn - a * .7) / 1.15, 0., 1.); e = 1. - pow(1. - e, 3.);
  float th = b * 6.2832, q = c * 2. - 1.; vec3 from = uFrom + uFromR * vec3(sqrt(1. - q * q) * cos(th), q, sqrt(1. - q * q) * sin(th)) * (.4 + .6 * a), way = p - from;
  p = mix(from, p, e) + cross(way, vec3(.2, .9, .35)) * sin(3.1416 * e) * .22 * (.5 + b * .5);
  float gone = uDies > 0. ? clamp((uNow - uDies - a * .3) / .6, 0., 1.) : 0.; p += (p - uMid) * gone * .25;
  gl_Position = seen(p, .9965); float d = gl_Position.w; if (d <= 0.) { gl_Position = vec4(9., 9., 9., 1.); gl_PointSize = 0.; return; }
  float there = smoothstep(0., .25, e + .2) * (1. - gone);
  for (int k = 0; k < 2; k++) { vec2 off = max(abs(gl_Position.xy / d - uWords[k].xy) - uWords[k].zw, 0.) * vec2(uFit, 1.); there *= mix(.16, 1., smoothstep(0., k == 0 ? .11 : .05, length(off))); }     // they part for the words, and for whose it is
  if (uPicture > 0.) { vC = vec4(uInk, .92 * there * mix(1., mix(.66, 1., spot), uSpotOn)); vPx = uDpr * (.8 + .45 * c); gl_PointSize = vPx + 1.; return; }
  vec3 to = normalize(uEye - p); float f = dot(n, to); if (uOpen > 0. && f < 0.) { n = -n; f = -f; }
  // a thing is lit from over their shoulder, the land by a low sun that stays where it is
  vec3 sun = uRound.w > 0. ? normalize(vec3(-.72, .42, -.55)) : transpose(uSee) * normalize(vec3(-.55, .7, .45)); float lit = uRound.w > 0. ? clamp(dot(n, sun) * 1.15 + .12, 0., 1.) : clamp(dot(n, sun) * .55 + .45, 0., 1.), rim = pow(1. - abs(f), 3.), shade = lit * lit * (.05 + 1.1 * aOf.x * aOf.x);
  // what is solid is known by its light, on dark or on light ground; what is clear by its edges, so what is in it shows
  // what is painted is known by its paint: light only says which way it curves
  float solid = uPainted > 0. ? 1.35 * (uDark > 0. ? (.04 + .96 * pow(aOf.x, 1.5)) * (.35 + .65 * lit) + .2 * rim : (.04 + .96 * pow(1. - aOf.x, 1.5)) * (1. - .45 * lit) + .3 * pow(1. - lit, 2.) + .1 * rim)
    : uDark > 0. ? .13 + 1.3 * shade + .22 * rim : .1 + .95 * pow(1. - min(shade, 1.), 1.5) + .1 * rim;
  float see = f > -.05 ? .13 + .6 * pow(1. - abs(f), 2.2) + .22 * lit * lit : .05 + .16 * rim;
  float al = faces > 0. ? mix(aOf.y < -1.5 ? .16 * solid : solid, see, uClear) : .85;
  bool named = uLitMany == 0; for (int k = 0; k < uLitMany; k++) if (abs(aOf.y - uLitNames[k]) < .5) named = true; float strong = max(uStrong > 0. && named ? 1. : 0., uSpotOn * spot);
  al *= mix(uOthers > 0. ? .3 : mix(1., .4, uSpotOn), 1.35, strong) * mix(1., .28, smoothstep(uDist * 1.1, uDist * 1.1 + uR * 2.4, d)) * there;
  if (uRound.z > 0.) al *= smoothstep(uRound.z, uRound.z * .68, length(p.xz - uRound.xy) + (a - .5) * uRound.z * .16);   // ground has no edge
  float shown = uSpotOn * spot; al = max(al, .62 * shown * there);
  vC = vec4(mix(uInk, uLitInk, strong), clamp(al, 0., 1.));
  vPx = uSize * uDpr * clamp(pow(uDist / d, .7), .6, 2.) * (.8 + .4 * c) * (1. + .35 * shown); gl_PointSize = vPx + 1.;
  if (vC.a < .012) gl_Position = vec4(9., 9., 9., 1.);
}`;
  const DOT = `#version 300 es
precision highp float; in vec4 vC; in float vPx; out vec4 o;
void main() { float r = length(gl_PointCoord - .5) * (vPx + 1.), a = vC.a * smoothstep(vPx * .5 + .5, vPx * .5 - .5, r); o = vec4(vC.rgb * a, a); }`;
  const WALLS = `#version 300 es
precision highp float; layout(location=0) in vec3 aPos; layout(location=1) in float aLight; out vec3 vAt; out float vLight; ${SEEN}
void main() { vAt = aPos; vLight = aLight; gl_Position = seen(aPos, 1.); }`;
  // unseen when it only hides what is behind it; plainly lit in a picture a model is to know its parts by
  const PLAIN = `#version 300 es
precision highp float; in vec3 vAt; in float vLight; out vec4 o; uniform mat3 uSee; uniform vec3 uEye;
void main() { vec3 n = normalize(cross(dFdx(vAt), dFdy(vAt))), to = normalize(uEye - vAt); if (dot(n, to) < 0.) n = -n; o = vec4(vec3((.1 + .45 * dot(n, to) + .45 * max(0., dot(n, transpose(uSee) * normalize(vec3(-.6, .7, .4))))) * (.25 + .75 * vLight)), 1.); }`;
  function program(vs, fs) {
    const p = gl.createProgram();
    for (const [k, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const s = gl.createShader(k); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); gl.attachShader(p, s); }
    gl.linkProgram(p);
    const at = {}; for (let k = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) - 1; k >= 0; k--) { const n = gl.getActiveUniform(p, k).name; at[n] = gl.getUniformLocation(p, n); }
    return { p, at };
  }
  function begin() {
    if (gl) return;
    gl = canvas.getContext("webgl2", { alpha: true, premultipliedAlpha: true, antialias: false, powerPreference: "high-performance" });
    if (!gl) throw new Error("this Mac cannot draw it");
    points = program(POINTS, DOT);
    walls = program(WALLS, PLAIN); gl.vertexAttrib1f(1, 1);     // a surface with no picture on it is light all over
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL);
  }
  const rgb = (c) => (c.match(/[\d.]+/g) || [0, 0, 0]).slice(0, 3).map((v) => v / 255);
  // kin's own ink and its accent, each made for the room it is in. A picture is drawn anew when the room goes dark or light
  function inks() {
    const probe = document.createElement("i"); room.append(probe);
    const read = (v) => { probe.style.color = v; return rgb(getComputedStyle(probe).color); };
    const ink = read("var(--ink)"), dark = S.lightness(...ink) > 0.5, was = tones && tones.dark;
    tones = { dark, ink, accent: read("var(--accent)") };
    probe.remove();
    if (stands && was !== dark) laid();
  }

  // ---- the space that is up ----
  // bodies: each a surface with its motes, {part, says, mesh, clear, faint, way, mark, weight, least}
  let id = 0, title = "", bodies = [], steps = [], afoot = false, turnNo = 0, high = null, motes = MOTES, lit = null, asleep = true, last = 0, slow = 0, thin = 1, fading = 0, tells = null, flat = null, stages = null, lands = null, brought = {}, waiting = 0, whole = 1, round = 0, rest = { yaw: 0, pitch: 0 };     // rest: the side it is best seen from
  const cam = { p: [0, 0, 0], yaw: -0.5, pitch: 0.28, d: 4, r: 1 }, goal = { ...cam, p: [0, 0, 0] };
  let stands = null;                       // the picture they stand in: {mesh, light: the picture as lights and darks, wide, high}
  let walks = null, pushed = 0;            // the pictures to walk through: {all: [{photo, by, inside}], at: which, ready, since: when they came to its end, going}; when they last pushed on
  let arrived = false;                      // they have been shown it at all: until then the view is not eased to it, but starts there
  let theirs = false;                      // they have moved it, so it is not moved under them
  let spot = { at: [0, 0, 0], r: 0, wide: 0, tall: 0, on: 0, to: 0 };      // a place spoken of that has no name, and how far it goes; r: in a photo, how far round it is brought out

  const same = (a, b) => a.trim().toLowerCase() === b.trim().toLowerCase();
  function extent({ pos }) {
    const lo = [1 / 0, 1 / 0, 1 / 0], hi = [-1 / 0, -1 / 0, -1 / 0];
    for (let k = 0; k < pos.length; k += 3) for (let h = 0; h < 3; h++) { const v = pos[k + h]; if (v < lo[h]) lo[h] = v; if (v > hi[h]) hi[h] = v; }
    return { mid: lo.map((v, h) => (v + hi[h]) / 2), half: lo.map((v, h) => (hi[h] - v) / 2), r: Math.hypot(...lo.map((v, h) => hi[h] - v)) / 2 };
  }
  // a wide window has more to fill: as many motes as cover it like a small one, as far as a Mac can turn them
  const amount = () => Math.round(motes * S.clamp(innerWidth * innerHeight / USUAL, 1, MOST_ROOM));
  // lies: where its motes go, when that is not simply all over it
  function add(b, lies = null) {
    const { mesh } = b, all = bodies.reduce((s, o) => s + (o.dies ? 0 : o.area), 0);
    Object.assign(b, { part: String(b.part), says: String(b.says || ""), turn: turnNo, born: now(), dies: 0, ...extent(mesh) });
    b.area = Math.max(1e-12, S.lie(mesh, 1, false).area) * (b.faint ? 0.5 : 1) * (b.weight || 1);
    // the more of it there is beside the rest, the more it may need; what is first or alone may need it all. A plain thing
    // is known by its corners; the ground is not
    const many = Math.round(Math.min(amount(), Math.max(b.least || 3000, 1.6 * amount() * Math.sqrt(b.area / (all + b.area))))), edged = !mesh.light && !mesh.wild;
    // what is solid has them where they are seen from outside; those in it are only drawn to someone who has gone in
    b.lies = lies || (b.clear || b.within || mesh.wild ? S.lie(mesh, many, edged) : S.outward(mesh, S.lie(mesh, Math.round(many * 1.6), edged), many));
    const { tri, a, b: c, seen = 1, out = tri.length } = b.lies;
    b.area *= seen; b.count = tri.length; b.out = out; b.picture = !!lies;
    const pos = b.pos = new Float32Array(b.count * 3), nor = new Float32Array(b.count * 3), of = new Float32Array(b.count * 2), { pos: P, nor: N, idx: I, light: L } = mesh, names = mesh.names || [];
    for (let k = 0; k < b.count; k++) {
      const f = tri[k] * 3, A = I[f], B = I[f + 1], C = I[f + 2], y = a[k], z = c[k], x = 1 - y - z;
      for (let h = 0; h < 3; h++) { pos[k * 3 + h] = P[A * 3 + h] * x + P[B * 3 + h] * y + P[C * 3 + h] * z; nor[k * 3 + h] = N[A * 3 + h] * x + N[B * 3 + h] * y + N[C * 3 + h] * z; }
      of[k * 2] = L ? L[A] * x + L[B] * y + L[C] * z : 1; of[k * 2 + 1] = f < (mesh.hides ?? I.length) ? -1 : -2;
      if (names.length) { let lo = 0, hi = names.length; while (lo < hi) { const m = (lo + hi) >> 1; if (names[m][0] <= tri[k]) lo = m + 1; else hi = m; } of[k * 2 + 1] = lo - 1; }
    }
    const kept = (to, what) => { const x = gl.createBuffer(); gl.bindBuffer(to, x); gl.bufferData(to, what, gl.STATIC_DRAW); b.bufs.push(x); }, given = (k, what, w) => { kept(gl.ARRAY_BUFFER, what); gl.enableVertexAttribArray(k); gl.vertexAttribPointer(k, w, gl.FLOAT, false, 0, 0); };
    b.bufs = [];
    b.vao = gl.createVertexArray(); gl.bindVertexArray(b.vao); given(0, pos, 3); given(1, nor, 3); given(2, of, 2);
    if (!b.clear) { b.wall = gl.createVertexArray(); gl.bindVertexArray(b.wall); given(0, P, 3); if (L) given(1, L, 1); kept(gl.ELEMENT_ARRAY_BUFFER, I); }
    gl.bindVertexArray(null);
    // where it comes from is where kin's flock is, as far off as what it is becoming
    b.from = kin ? back(...kin.at()) : goal.p; b.fromR = cam.d * 0.05;
    bodies.push(b);
    there(); wake();
    return b;
  }
  // these motes of it are the place spoken of: how much each is, 0 to 255
  function brings(b, lit) {
    gl.bindVertexArray(b.vao);
    if (!b.lit) { b.bufs.push(b.lit = gl.createBuffer()); gl.bindBuffer(gl.ARRAY_BUFFER, b.lit); gl.enableVertexAttribArray(3); gl.vertexAttribPointer(3, 1, gl.UNSIGNED_BYTE, true, 0, 0); }
    gl.bindBuffer(gl.ARRAY_BUFFER, b.lit); gl.bufferData(gl.ARRAY_BUFFER, lit, gl.DYNAMIC_DRAW); gl.bindVertexArray(null);
  }
  function free(b) { for (const x of b.bufs) gl.deleteBuffer(x); gl.deleteVertexArray(b.vao); if (b.wall) gl.deleteVertexArray(b.wall); }

  // ---- how it is seen ----
  const LEVEL = () => { const top = 70, foot = innerHeight - (document.getElementById("composer").getBoundingClientRect().top || innerHeight - 120) + 70; return { mid: (top + innerHeight - foot) / 2, tall: Math.max(160, innerHeight - foot - top) }; };
  let level = null;
  function lens() { level = level || LEVEL(); const f = 1 / Math.tan(SIGHT), k = level.tall / innerHeight; return { x: f * k * innerHeight / innerWidth, y: f * k, up: 1 - 2 * level.mid / innerHeight }; }
  const way = (c) => [Math.sin(c.yaw) * Math.cos(c.pitch), Math.sin(c.pitch), Math.cos(c.yaw) * Math.cos(c.pitch)];
  const eye = (c) => S.add(c.p, way(c), c.d);
  function see(c) { const z = way(c), x = S.unit([Math.cos(c.yaw), 0, -Math.sin(c.yaw)]), y = S.cross(z, x); return { x, y, z }; }
  // the line of sight through a place on the screen
  function sight(px, py, c = cam) { const l = lens(), s = see(c), a = (px / innerWidth * 2 - 1) / l.x, b = (1 - py / innerHeight * 2 - l.up) / l.y; return S.unit([0, 1, 2].map((h) => s.x[h] * a + s.y[h] * b - s.z[h])); }
  const back = (px, py) => S.add(eye(cam), sight(px, py), cam.d);
  // where these are, {mid, r}, and how far round (wide) and up (tall) they go from there, by where their own motes lie
  function bounds(list) {
    const at = [], lo = [1 / 0, 1 / 0, 1 / 0], hi = [-1 / 0, -1 / 0, -1 / 0];
    for (const b of list) for (let k = 0, each = Math.max(1, Math.floor(b.count / Math.max(24, Math.min(500, 16000 / list.length)))); k < b.count; k += each) {
      const q = [b.pos[k * 3], b.pos[k * 3 + 1], b.pos[k * 3 + 2]]; at.push(q);
      for (let h = 0; h < 3; h++) { lo[h] = Math.min(lo[h], q[h]); hi[h] = Math.max(hi[h], q[h]); }
    }
    if (!at.length) return null;
    const mid = lo.map((v, h) => (v + hi[h]) / 2), tall = (hi[1] - lo[1]) / 2;
    let wide = 0; for (const q of at) wide = Math.max(wide, Math.hypot(q[0] - mid[0], q[2] - mid[2]));
    return { mid, wide, tall, at, r: Math.hypot(wide, tall) || 1 };
  }
  // how far off all of that is in view, whichever way it is turned
  function reach({ wide, tall, mid, at }) {
    level = level || LEVEL();
    const up = Math.tan(SIGHT), across = up * innerWidth / level.tall;
    if (!at) return Math.max(tall / up + wide * 0.75, wide / across + wide * 0.5, Math.hypot(wide * 0.45, tall) / up + wide * 0.3) * 1.04;
    let far = 0;
    for (let turn = 0; turn < 12; turn++) {
      const { x, y, z } = see({ yaw: turn * Math.PI / 6, pitch: goal.pitch });
      for (const q of at) { const v = S.sub(q, mid); far = Math.max(far, S.dot(v, z) + Math.max(Math.abs(S.dot(v, y)) / up, Math.abs(S.dot(v, x)) / across)); }
    }
    return far * 1.06;
  }
  const up_ = () => bodies.filter((b) => !b.dies && !b.way && !b.within);
  function fit() {
    leave();
    if (stands) return void Object.assign(goal, { p: [0, Opened.EYES, 0], yaw: 0, pitch: 0 });
    const all = bounds(up_()); if (!all) return;
    level = LEVEL();
    goal.p = all.mid; goal.r = all.r; goal.d = whole = reach(all);
    if (!arrived || !(cam.r > all.r * 0.02 && cam.r < all.r * 50)) { arrived = true; cam.p = [...goal.p]; cam.d = goal.d * 1.35; }
    cam.r = all.r;
  }
  // which part, or which named piece of one, goes by a name; the nearest to it when none is quite that
  const words = (s) => String(s || "").toLowerCase().split(/[^a-z0-9\u00c0-\uffff]+/).filter(Boolean).map((w) => (w.length > 3 ? w.replace(/s$/, "") : w));
  function finds(name) {
    const want = words(name); if (!want.length) return [];
    const all = up_().flatMap((b) => [{ b, k: -1, name: b.part }, ...(b.mesh.names || []).map((n, k) => ({ b, k, name: n[1] })).filter((x) => x.name)]).map((x) => ({ ...x, has: words(x.name) }));
    const some = (which) => { const l = all.filter(which); return l.length ? l : null; };
    return some((x) => x.has.join(" ") === want.join(" ")) || some((x) => want.every((w) => x.has.includes(w))) || (some((x) => x.has.every((w) => want.includes(w))) || []).slice(0, 1);
  }
  const find = (name) => finds(name)[0] || null;
  function piece({ mesh: m }, k) {                    // where one named piece of a surface is, and how large
    const to = m.names[k + 1] ? m.names[k + 1][0] * 3 : m.idx.length, at = []; for (let f = m.names[k][0] * 3; f < to; f++) for (let h = 0; h < 3; h++) at.push(m.pos[m.idx[f] * 3 + h]);
    const { mid, half } = extent({ pos: at });
    return { mid, wide: Math.hypot(half[0], half[2]), tall: half[1] };
  }
  const where = (it) => (it.k < 0 ? bounds(up_().filter((b) => same(b.part, it.name))) : piece(it.b, it.k));
  // all of these in view together
  function around(its) {
    const all = its.map(where).filter(Boolean); if (!all.length) return;
    const lo = [0, 1, 2].map((h) => Math.min(...all.map((a) => a.mid[h] - (h === 1 ? a.tall : a.wide)))), hi = [0, 1, 2].map((h) => Math.max(...all.map((a) => a.mid[h] + (h === 1 ? a.tall : a.wide))));
    goal.p = lo.map((v, h) => (v + hi[h]) / 2); goal.d = Math.min(whole, Math.max(reach({ wide: Math.max(hi[0] - lo[0], hi[2] - lo[2]) / 2, tall: (hi[1] - lo[1]) / 2 }) * 1.5, near()));
  }
  const near = () => goal.r * (high ? 0.35 : 0.05);        // as close as they are taken: over land, never so low that there is only one roof
  const alone = (it) => it.k < 0 && up_().length === 1;      // all there is of it is never brought out: there is no rest
  function show(name, closer = true, inside = false) {
    const it = find(name); if (!it) return false;
    lit = holds(it.name) || alone(it) ? null : [it];
    const at = closer && where(it);
    if (at && inside) within(it); else leave();
    if (at && inside) { goal.p = at.mid; goal.d = Math.max(Math.min(at.wide, at.tall) * 0.2, goal.r * 0.02); }
    else if (at) { goal.p = at.mid; goal.d = it.b.mark ? whole * 0.45 : Math.min(whole, Math.max(reach(at) * 2.1, near())); }
    wake();
    return true;
  }
  // someone who has gone into something clear stands between walls: it is laid again, thick and solid, for as long as they are in it
  function within({ b, k }) {
    if (!b.clear || k >= 0 || bodies.some((o) => o.within === b.part && !o.dies)) return;
    leave(); add({ part: b.part, within: b.part, mesh: b.mesh, least: motes });
  }
  const leave = () => { for (const b of bodies) if (b.within && !b.dies) b.dies = now(); };
  // what holds all the rest is never brought out: it would only cover it
  const holds = (name) => { const b = up_().find((o) => same(o.part, name)); return !!b && b.clear && !b.least && bodies.length > 3 && b.r > goal.r * 0.7; };
  // lit is what is brought out: [{b, k: which named piece of it or -1 for the whole, name}]
  const isLit = (b) => !!lit && lit.some((x) => (x.k < 0 ? same(b.part, x.name) : x.b === b));
  // turned to that side of it, the shorter way round
  function faces(yaw, pitch) { const turn = 2 * Math.PI; goal.yaw = yaw + Math.round((cam.yaw - yaw) / turn) * turn; goal.pitch = pitch; }
  // turned to its best side, or the back of that, whichever a part of it is nearer to
  function bestSide(at) {
    const all = bounds(up_()); if (!at || !all || !at.mid) return;
    faces(rest.yaw + (S.dot(S.sub(at.mid, all.mid), see(rest).z) < 0 ? Math.PI : 0), rest.pitch);
  }
  const CLOSE = 0.42;      // as near as they are taken to a place spoken of, by how far off all of it is: near enough to see it, with enough round it to tell where it is
  // a place in it with no name of its own, gone to: at is its middle, wide and tall how far it goes from there, from where
  // they saw it from when it was pointed at. lit is what is brought out of it (S.ringed); until that is sure, nothing is
  function lights({ spot: at, r = 0, wide = 0, tall = 0, from, lit }) {
    leave();
    spot = { ...spot, at, r, wide, tall, to: lit || stands ? 1 : 0 }; if (lit) brings(up_()[0], lit);
    if (theirs || afoot) return;
    if (stands) { goal.yaw = Math.atan2(-at[0], -at[2]) * 0.35; goal.pitch = -Math.atan2(at[1] - Opened.EYES, Math.hypot(at[0], at[2])) * 0.4; goal.p = [at[0] / Math.abs(at[2] || 1) * 0.4, Opened.EYES, -0.7]; return; }
    faces(from.yaw, from.pitch); goal.p = [...at]; goal.d = S.clamp(reach({ wide, tall }) * 1.6, whole * CLOSE, whole * 0.88);
  }

  // ---- what they can do with it ----
  // once it stands there it drifts a little, so it is plainly a thing with a far side. The first times, motes of the flock
  // also become an arrow for each way it can be moved, as it moves that way; each is shown until they have done it themselves
  const WAYS = { turn: 2.4, tip: 1.8, near: 1.8 }, STILL = { yaw: 0, pitch: 0, d: 1, x: 0, z: 0 }, calm = matchMedia("(prefers-reduced-motion: reduce)");     // how long each is shown for
  const known = () => { try { return JSON.parse(localStorage.getItem("kin-ways")) || {}; } catch (_) { return {}; } };
  const learnt = (way) => { if (!known()[way]) localStorage.setItem("kin-ways", JSON.stringify({ ...known(), [way]: true })); };
  let ways = null, sway = STILL;     // ways: {left: those still to show, at: when that began, from: when it first stood there}
  const arrow = (along, r) => {
    const [a, b, c, d] = [along[0], along[1], along[along.length - 2], along[along.length - 1]], tip_ = (p, q) => S.add(p, S.unit(S.sub(p, q)), r * 9);
    const mesh = S.joined([S.tube(along, r), S.tube([a, tip_(a, b)], r * 3.4, 0), S.tube([d, tip_(d, c)], r * 3.4, 0)]); mesh.nor.fill(0); return mesh;     // it faces nowhere, so no light falls on it: it is evenly bright
  };
  // each lies about what is in view, where it is seen whatever its size: one round its foot, one over its side, one at its
  // shoulder; standing in a picture, on the ground before them
  function point(name) {
    const line = (n, f) => Array.from({ length: n }, (_, k) => f(k / (n - 1) * 2 - 1)), up = (stands ? 3 : goal.d) * Math.tan(SIGHT) * 0.9, side = up * innerWidth / level.tall * 0.85;
    if (stands) { const low = Opened.EYES - up * 0.72; return void add({ part: `way ${name}`, way: name, clear: true, accent: true, weight: 6, mesh: arrow(name === "near" ? line(2, (u) => [0, low, -3 - u * 0.5]) : line(17, (u) => [Math.sin(u * 0.45) * 3, low, -Math.cos(u * 0.45) * 3]), 0.009) }); }
    const wide = Math.min(side, up * 1.5, (bounds(up_()) || { wide: up }).wide * 1.12), { x } = see(cam), y = [0, 1, 0], z = S.cross(x, y), sin = Math.sin(cam.pitch), cos = Math.cos(cam.pitch);
    const at = (a, b, c) => S.add(S.add(S.add(goal.p, x, a), y, b), z, c), foot = (sin * wide - up * (1 - wide * cos / goal.d)) / Math.max(0.3, cos);
    const made = name === "turn" ? line(17, (u) => at(Math.sin(u * 0.75) * wide, foot, Math.cos(u * 0.75) * wide))
      : name === "tip" ? line(13, (u) => at(Math.min(side, wide * 1.12), Math.sin(u * 0.8) * up * 0.6, Math.cos(u * 0.8) * up * 0.6))
      : line(2, (u) => at(-wide * 0.98 - u * up * 0.1, (0.62 + u * 0.1) * up, 0));
    add({ part: `way ${name}`, way: name, clear: true, accent: true, weight: 6, mesh: arrow(made, goal.d * 0.0022) }).born -= 0.6;
  }
  const hush = () => { for (const b of bodies) if (b.way && !b.dies) b.dies = now(); };
  function drift(at) {
    if (theirs || waiting || !bodies.length) {
      if (theirs) { goal.yaw += sway.yaw; goal.pitch += sway.pitch; goal.d *= sway.d; if (ways && ways.left.length) { ways.left = []; hush(); } }
      sway = STILL; return false;
    }
    if (!ways) {
      if (bodies.some((b) => !b.dies && at - b.born < 1.7)) return true;
      const done = known(); ways = { left: Object.keys(WAYS).filter((w) => !done[w] && !(stands && w === "tip")), at, from: at }; for (const w of ways.left) point(w);
    }
    let since = at - ways.at - 0.9;
    for (const name of ways.left) {
      const u = Math.max(0, since / WAYS[name]);
      if (u < 1) { const go = calm.matches ? 0 : Math.sin(u * 2 * Math.PI); sway = { ...STILL, yaw: name === "turn" ? (stands ? -0.12 : -0.3) * go : 0, pitch: name === "tip" ? 0.18 * go : 0, d: name === "near" ? 1 - 0.14 * go : 1, z: name === "near" ? -Math.abs(go) : 0 }; return true; }
      since -= WAYS[name];
    }
    if (ways.left.length) { ways.left = []; ways.from = at; hush(); }
    // less and less, until it rests. In a picture it is they who sway, so what is near moves over what is far
    const s = at - ways.from, much = calm.matches ? 0 : 0.13 * Math.max(0, 1 - s / 45);
    sway = stands ? { ...STILL, yaw: much * 0.3 * Math.sin(s * 0.42), x: -much * 2.3 * Math.sin(s * 0.42), z: -much * 1.6 * (1 - Math.cos(s * 0.31)) } : { ...STILL, yaw: -much * Math.sin(s * 0.42), pitch: much * 0.25 * Math.sin(s * 0.31) };
    return much > 0;
  }

  // ---- going about ----
  // how far a picture goes before what stood behind things would show: the last of the way is slower and slower, and then
  // there is no more of it
  const ROOM = { outside: { x: 0.75, ahead: 1.7, behind: 0.5, yaw: 0.24, pitch: 0.13 }, inside: { x: 0.36, ahead: 0.6, behind: 0.2, yaw: 0.24, pitch: 0.13 } };
  const eased = (v, most) => { const a = Math.abs(v), free = most * 0.6; return a <= free ? v : Math.sign(v) * (free + (most - free) * Math.tanh((a - free) / (most - free))); };
  function settle(dt) {
    const to = { p: goal.p, yaw: goal.yaw + sway.yaw, pitch: S.clamp(goal.pitch + sway.pitch, high ? 0.02 : -1.5, 1.5), d: goal.d * sway.d };
    if (stands) {
      const R = stands.room, more = (v, most) => S.clamp(v, -most * 1.15, most * 1.15);       // pushed on past the end it is not wound up: the way back begins at once
      goal.p = [more(goal.p[0], R.x), Opened.EYES, S.clamp(goal.p[2], -R.ahead * 1.15, R.behind * 1.15)]; goal.yaw = more(goal.yaw, R.yaw); goal.pitch = more(goal.pitch, R.pitch);
      // at an end, and still going: on to the next
      const end = goal.p[2] < -R.ahead * 1.1 ? 1 : goal.p[2] > R.behind * 1.1 ? -1 : 0;
      if (!end || now() - pushed > 0.2) walks.since = 0; else if (!walks.since) walks.since = now(); else if (now() - walks.since > 0.35) { walks.since = 0; onward(end); }
      const z = goal.p[2] + sway.z; Object.assign(to, { p: [eased(goal.p[0] + sway.x, R.x), Opened.EYES, eased(z, z < 0 ? R.ahead : R.behind)], yaw: eased(to.yaw, R.yaw), pitch: eased(to.pitch, R.pitch), d: goal.d });
    }
    const by = 1 - Math.exp(-dt * 5.5), size = stands ? 3 : cam.d; let far = 0;
    for (let h = 0; h < 3; h++) { const d = to.p[h] - cam.p[h]; cam.p[h] += d * by; far += Math.abs(d) / size; }
    for (const k of ["yaw", "pitch"]) { const d = to[k] - cam[k]; cam[k] += d * by; far += Math.abs(d); }
    const d = Math.log(to.d / cam.d); cam.d *= Math.exp(d * by); far += Math.abs(d);
    if (high) { const e = eye(cam), floor = high(e[0], e[2]) + Math.max(2, goal.r * 0.002); if (e[1] < floor) cam.p[1] += floor - e[1]; }
    const lit_ = spot.to - spot.on; spot.on += lit_ * by; far += Math.abs(lit_);
    return far > 0.0008;
  }
  const keys = new Set();
  function walk(dt) {
    if (!keys.size) return false;
    const go = (keys.has("ArrowUp") ? 1 : 0) - (keys.has("ArrowDown") ? 1 : 0), turn = (keys.has("ArrowLeft") ? 1 : 0) - (keys.has("ArrowRight") ? 1 : 0);
    if (stands) { goal.p = S.add(goal.p, [-turn, 0, -go], dt * stands.room.ahead * 0.7); goal.yaw += turn * dt * 0.12; if (go) pushed = now(); }
    else {
      // turned from where they stand, not round what they look at
      const z = way(goal), f = Math.max(goal.d * 0.7, goal.r * 0.04) * dt * go, l = Math.hypot(z[0], z[2]) || 1, at = eye(goal);
      goal.yaw += turn * dt * 1.1; goal.p = S.sub(at, S.add([0, 0, 0], way(goal), goal.d));
      goal.p[0] -= z[0] / l * f; goal.p[2] -= z[2] / l * f;
    }
    theirs = true; if (go) learnt("near"); if (turn) learnt("turn");
    return true;
  }

  let inked = 0;
  function frame() {
    if (asleep) return;
    const at = now(), dt = Math.min(0.1, at - last || 0.016); last = at;
    const went = walk(dt), drifts = drift(at), swings = settle(dt);
    bodies = bodies.filter((b) => { if (b.dies && at - b.dies > 1) { free(b); return false; } return true; });
    const live = went || swings || drifts || bodies.some((b) => at - b.born < 2 || b.dies);
    if (at - inked > 0.25) { inked = at; inks(); }     // kin's own colours fade from one to the next, and this with them
    draw(at); calls();
    told(at);
    // a Mac that cannot keep up is given fewer motes, never a slower thing
    slow = slow * 0.95 + (dt > 0.03 ? 0.05 : 0); if (slow > 0.6 && thin > 0.3) { thin *= 0.8; slow = 0; }
    if (live || step >= 0 || at < fading) requestAnimationFrame(frame); else asleep = true;
  }
  function wake() { if (!id || !asleep) return; asleep = false; last = now(); requestAnimationFrame(frame); }

  // plain: for a picture, with nothing said over it, and solid where it is
  function draw(at, plain = false) {
    const dpr = Math.min(2, devicePixelRatio || 1), W = Math.round(innerWidth * dpr), H = Math.round(innerHeight * dpr);
    if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
    const l = lens(), s = see(cam), e = eye(cam), M = new Float32Array([s.x[0], s.y[0], s.z[0], s.x[1], s.y[1], s.z[1], s.x[2], s.y[2], s.z[2]]), far = cam.d + goal.r * 6;
    gl.viewport(0, 0, W, H); gl.depthMask(true); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    const common = ({ p, at: u }) => { gl.useProgram(p); gl.uniformMatrix3fv(u.uSee, false, M); gl.uniform3fv(u.uEye, e); gl.uniform4f(u.uLens, l.x, l.y, 0, l.up); gl.uniform1f(u.uFar, far); };
    // what is solid first, unseen, so that motes behind it stay behind it
    const solid = plain && up_().length && up_().every((b) => b.wall);
    common(walls); if (!solid) gl.colorMask(false, false, false, false);
    for (const b of bodies) if (b.wall && !b.dies && (solid || at - b.born > 1.2)) { gl.bindVertexArray(b.wall); gl.drawElements(gl.TRIANGLES, b.mesh.hides ?? b.mesh.idx.length, gl.UNSIGNED_INT, 0); }
    if (solid) return void gl.bindVertexArray(null);
    gl.colorMask(true, true, true, true); gl.depthMask(false);
    common(points); const u = points.at, about = bodies.find((b) => b.within && !b.dies), others = lit && bodies.some((b) => !b.dies && isLit(b));
    gl.uniform1f(u.uNow, at % 1e4); gl.uniform1f(u.uDpr, dpr); gl.uniform1f(u.uR, goal.r); gl.uniform1f(u.uDark, tones.dark ? 1 : 0); gl.uniform1f(u.uDist, about ? Math.max(cam.d, about.r) : cam.d); gl.uniform1f(u.uOthers, others ? 1 : 0); gl.uniform3fv(u.uLitInk, tones.accent);
    gl.uniform4f(u.uSpot, ...spot.at, spot.r); gl.uniform4fv(u["uWords[0]"], plain ? [...NOTHING, ...NOTHING] : wordsAt()); gl.uniform1f(u.uFit, innerWidth / innerHeight);
    // as many motes as there is room to see: the nearer it is the more, so there is always more in it as they go in. What
    // they stand in is all round them, so most are its
    const px = l.y * innerHeight / 2; let total = 0;
    for (const b of bodies) { const near = Math.max(cam.d * 0.12, Math.hypot(...S.sub(b.mid, e)) - b.r * 0.5); b.wants = b.picture ? b.count * thin : Math.max(120, b.area * (px / near) ** 2 * (b.clear ? THICK * 0.21 : tones.dark ? THICK * 1.5 : THICK) * (others && isLit(b) && !b.within ? 5 : 1)); if (about && b !== about) b.wants = Math.min(b.wants, b.out * (Math.hypot(...S.sub(b.mid, about.mid)) + b.r < about.r * 1.1 ? 1 : 0.06)); total += Math.min(b.wants, b.out); }
    const enough = Math.min(1, amount() * thin / total);
    // where there are too few for all of it even so, each is larger: what is painted on it reads as well across a wide window
    gl.uniform1f(u.uSize, (motes > MOTES ? 1.15 : 1.4) * S.clamp(Math.sqrt(0.5 / enough), 1, 1.5));
    for (const b of bodies) {
      gl.uniform1f(u.uBorn, b.born % 1e4); gl.uniform1f(u.uDies, b.dies ? b.dies % 1e4 : 0); gl.uniform3fv(u.uFrom, b.from); gl.uniform1f(u.uFromR, b.fromR); gl.uniform3fv(u.uMid, goal.p); gl.uniform1f(u.uPicture, b.picture ? 1 : 0); gl.uniform1f(u.uSpotOn, b.way ? 0 : spot.on);
      gl.uniform1f(u.uClear, b.clear ? 1 : 0); gl.uniform1f(u.uOpen, b.clear ? 0 : 1); gl.uniform1f(u.uPainted, b.mesh.painted ? 1 : 0); const mine = isLit(b); gl.uniform1f(u.uStrong, mine ? 1 : 0); const some = mine && !lit.some((x) => x.k < 0 && same(x.name, b.part)) ? lit.filter((x) => x.b === b).slice(0, 12).map((x) => x.k) : []; gl.uniform1i(u.uLitMany, some.length); if (some.length) gl.uniform1fv(u["uLitNames[0]"], some);
      const land = round && !b.way; gl.uniform4f(u.uRound, 0, 0, land ? round : 0, land ? 1 : 0);
      gl.uniform3fv(u.uInk, b.accent ? tones.accent : tones.ink);
      gl.bindVertexArray(b.vao); gl.drawArrays(gl.POINTS, 0, Math.min(b.out, Math.round(b.wants * (b.picture ? 1 : enough))));
      if (b.count > b.out && Math.hypot(...S.sub(b.mid, e)) < b.r) gl.drawArrays(gl.POINTS, b.out, b.count - b.out);
    }
    gl.bindVertexArray(null);
  }

  // the places brought out on a map have their names beside them: one round among hundreds says nothing by itself
  const NAMES = 6;
  let marked = "";
  function calls() {
    const on = high && lit ? lit.filter((x) => x.b.mark && x.k >= 0).slice(0, NAMES) : [], key = on.map((x) => x.name).join("|");
    if (key !== marked) { marked = key; marks.replaceChildren(...on.map((x) => Blocks.el("span", null, x.name))); }
    if (!on.length) return;
    const l = lens(), s = see(cam), e = eye(cam);
    // a name that would lie over one before it is left off: they are there to be read
    const kept = [];
    on.forEach((x, n) => {
      const v = S.sub((x.at = x.at || where(x)).mid, e), z = -S.dot(v, s.z), px = (S.dot(v, s.x) * l.x / z + 1) / 2 * innerWidth, py = (1 - (S.dot(v, s.y) * l.y / z + l.up)) / 2 * innerHeight, edge = x.at.wide * l.y / z * innerHeight / 2;
      const word = marks.children[n], l_ = px + edge + 9, r_ = l_ + (word.wide = word.wide || word.offsetWidth), over = kept.some((k) => Math.abs(k.y - py) < 18 && l_ < k.r + 8 && r_ > k.l - 8);
      word.style.translate = `${l_}px calc(${py}px - 50%)`; word.classList.toggle("off", over);
      if (!over) kept.push({ l: l_, r: r_, y: py });
    });
  }

  // where the words at its foot are, and those that say whose it is, as the drawing has it: their middle, and how far they go to each side
  const NOTHING = [0, -9, 0, 0];
  let said_ = null;
  function room_(all) {
    if (!all.length) return NOTHING;
    const l = Math.min(...all.map((r) => r.left)), r = Math.max(...all.map((r) => r.right)), t = Math.min(...all.map((r) => r.top)), b = Math.max(...all.map((r) => r.bottom));
    return [(l + r) / innerWidth - 1, 1 - (t + b) / innerHeight, (r - l) / innerWidth, (b - t) / innerHeight];
  }
  const wordsAt = () => said_ = said_ || [says.children, [whose_]].flatMap((words) => room_([...words].map((w) => w.getBoundingClientRect()).filter((r) => r.width)));

  // ---- what is under the pointer ----
  function under(px, py) {
    const from = eye(cam), w = sight(px, py), hits = [];
    for (const b of up_()) {
      const c = S.sub(b.mid, from), along = S.dot(c, w); if (S.dot(c, c) - along * along > b.r * b.r || along < -b.r) continue;
      const hit = S.meets(b.mesh, from, w, 1 / 0); if (hit) hits.push({ b, far: hit.far, tri: hit.tri });
    }
    if (!hits.length) return null;
    // through what is clear to what is in it; the smallest of those is what they mean
    hits.sort((a, c) => a.far - c.far);
    const first = hits.findIndex((h) => !h.b.clear), seen = first < 0 ? hits : hits.slice(0, first + 1), it = seen.reduce((a, c) => (c.b.r < a.b.r * 0.8 ? c : a));
    const name = S.named(it.b.mesh, it.tri), at = S.add(from, w, it.far);
    // on a scan, the nearest of the places it has a name for
    if (it.b.mesh.light && !name) { let near = null, far = it.b.r * 0.22; for (const b of bodies) if (b.mark && !b.dies) { const d = Math.hypot(...S.sub(b.mid, at)); if (d < far) { far = d; near = b; } } if (near) return { name: near.part, says: near.says, at }; }
    return { name: name || it.b.part, says: name ? "" : it.b.says, at };
  }

  // ---- by hand ----
  let held = null, looked = 0;
  canvas.addEventListener("pointerdown", (ev) => { if (!id || ev.button) return; held = { x: ev.clientX, y: ev.clientY, yaw: goal.yaw, pitch: goal.pitch, side: goal.p[0], far: 0 }; canvas.setPointerCapture(ev.pointerId); });
  canvas.addEventListener("pointermove", (ev) => {
    if (!id) return;
    if (held) {
      const x = ev.clientX - held.x, y = ev.clientY - held.y; held.far = Math.max(held.far, Math.hypot(x, y));
      if (held.far <= 4) return;
      theirs = true; if (Math.abs(x) > 60) learnt("turn"); if (Math.abs(y) > 60) learnt("tip");
      // a thing is turned about; in a picture it is their head that turns, and they lean the way they look past
      if (stands) { goal.yaw = held.yaw + x * 0.0009; goal.pitch = held.pitch + y * 0.0006; goal.p = [held.side - x * 0.0022, goal.p[1], goal.p[2]]; } else { goal.yaw = held.yaw - x * 0.0065; goal.pitch = S.clamp(held.pitch + y * 0.005, high ? 0.02 : -1.5, 1.5); }
      tip.classList.remove("on"); room.classList.add("held"); wake();
      return;
    }
    if (stands || now() - looked < 0.06) return;
    looked = now();
    const it = under(ev.clientX, ev.clientY);
    tip.classList.toggle("on", !!it); if (it) { tip.textContent = it.name; tip.style.transform = `translate(${Math.min(ev.clientX + 16, innerWidth - 180)}px, ${ev.clientY - 10}px)`; }
  });
  const letGo = (ev) => {
    if (!held) return;
    const pressed = held.far <= 4; held = null; room.classList.remove("held");
    if (!pressed || ev.type !== "pointerup") return;
    const it = stands ? null : under(ev.clientX, ev.clientY);
    steps = []; step = -1; spot.to = 0;
    if (!it) { lit = null; vow.space_pressed(id, "").catch(() => {}); return wake(); }
    show(it.name, false); say(it.says || it.name[0].toUpperCase() + it.name.slice(1));
    vow.space_pressed(id, it.name).catch(() => {});
  };
  canvas.addEventListener("pointerup", letGo); canvas.addEventListener("pointercancel", letGo);
  canvas.addEventListener("pointerleave", () => tip.classList.remove("on"));
  // twice on a part goes to it
  canvas.addEventListener("dblclick", (ev) => { const it = id && !stands && under(ev.clientX, ev.clientY); if (it) { theirs = true; show(it.name); } });
  let toward = null, towardAt = 0;
  canvas.addEventListener("wheel", (ev) => {
    if (!id) return;
    ev.preventDefault();
    const dy = S.clamp(ev.deltaY, -60, 60), dx = S.clamp(ev.deltaX, -60, 60);
    theirs = true; learnt("near");
    if (stands) { goal.p = S.add(goal.p, [dx * 0.0016, 0, dy * (ev.ctrlKey ? 0.02 : 0.005)]); if (Math.abs(dy) > 1) pushed = now(); return wake(); }
    if (now() - towardAt > 0.35) { const it = under(ev.clientX, ev.clientY); toward = it && it.at; }
    towardAt = now();
    const by = Math.exp(dy * (ev.ctrlKey ? 0.012 : 0.0032)), least = goal.r * 0.004;
    if (by < 1 && toward) goal.p = goal.p.map((v, h) => S.mix(v, toward[h], 1 - by));
    if (by < 1 && goal.d * by < least) goal.p = S.add(goal.p, way(goal), -goal.r * 0.02 * (1 - by) * 10); else goal.d = Math.min(goal.d * by, whole * 3);
    if (!ev.ctrlKey) goal.yaw += dx * 0.0025;
    wake();
  }, { passive: false });
  const ARROWS = ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"], empty = () => { const c = document.activeElement; return !c || !("value" in c ? c.value : c.isContentEditable ? c.textContent : "").trim(); };
  addEventListener("keydown", (ev) => { if (!id || !ARROWS.includes(ev.key) || ev.metaKey || ev.altKey || ev.ctrlKey || ev.shiftKey || !empty()) return; ev.preventDefault(); ev.stopImmediatePropagation(); keys.add(ev.key); wake(); }, true);
  addEventListener("keyup", (ev) => keys.delete(ev.key), true);
  addEventListener("blur", () => keys.clear());
  let resized = 0;
  addEventListener("resize", () => { level = null; said_ = null; clearTimeout(resized); if (stands) resized = setTimeout(() => { if (stands) opens(stands); }, 300); wake(); });

  // ---- what is said of it: its steps, one after another, each going to what it is about ----
  let step = -1, until = 0, saidAt = "", answers = false;     // answers: the lines are an answer to them, not kin taking them round
  function say(text) { if (text === saidAt) return; saidAt = text; said_ = null; Lines.form(says, text); }
  function told(at) {
    if (step < 0 || at < until || waiting || (ways && ways.left.length)) return;
    const s = steps[step];
    // an answer stays where it brought them, with what it was about still lit
    if (!s && answers) { step = -1; return; }
    // a line of an answer that is about no place of its own is said by the light of the one before
    if (!answers || s.go || s.spot || s.from) { lit = null; spot.to = 0; }
    if (!s) { step = -1; steps = []; if (!theirs) fit(); return; }
    step++;
    const text = String(s.step); say(text); aim(s);
    until = at + Lines.lasts(text);
  }
  // it is turned to what a line is about, and that is brought out
  function aim(s) {
    const go = s.go && find(s.go), on = [s.light || []].flat().flatMap(finds).filter((x) => !holds(x.name) && !alone(x));
    if (s.from === "above" || s.from === "below") {
      // the ground is not seen from under it: they stand low on it, and what rises there is over them
      const all = bounds(up_()), low = !!high && s.from === "below"; afoot = low;
      if (!stands && all) { goal.p = [...all.mid]; goal.d = low ? whole * 0.5 : whole; faces(goal.yaw, s.from === "above" ? 1.35 : low ? 0.03 : -1.1); }
      return void wake();
    }
    // said of all of it: all of it is what they see, and no one place in it is lit
    if (s.all) { spot.to = 0; if (!theirs && !afoot) { goal.p = [...bounds(up_()).mid]; goal.d = whole; } }
    if (s.spot) lights(s);
    if (s.go) { if (go && answers && !theirs && !stands) bestSide(where(go)); show(s.go, !theirs, s.inside); }
    if (on.length) { lit = on; if (!theirs && on.length > 1) around(go && !holds(go.name) && !on.some((x) => x.name === go.name) ? [...on, go] : on); }
    wake();
  }
  says.addEventListener("click", () => { if (step >= 0) { until = 0; wake(); } });
  // what a step is about, when it was pointed at in a picture of it: from there on it is a place in the space itself
  function pointed(s, from, stop) {
    if (!stands) { if (from) located(s, s.box, [from], { x: 0, y: 0, w: innerWidth, h: innerHeight }, stop); return s; }
    const [x, y] = Array.isArray(s.at) ? s.at.map((v) => S.clamp(Number(v) / 1000)) : []; if (!Number.isFinite(x) || !Number.isFinite(y)) return s;
    const at = Opened.spot(stands.mesh, x, y); return { ...s, spot: at, r: Math.abs(at[2]) * 0.3 };
  }

  // what they asked is answered in it: said a line at a time, and as each is found in it they are taken there
  async function answer(text, go, fresh = false) {
    const mine = id, mark = ++turnNo, stop = () => id !== mine || turnNo !== mark;
    const told = steps = Lines.of(text).map((step, k) => ({ step, go: k ? "" : go })); step = 0; until = 0; answers = true; theirs = false; lit = null; spot.to = 0;
    if (ways) { ways.left = []; hush(); }
    wake();
    const named = up_().length > 1 || up_().some((b) => (b.mesh.names || []).length), views = named ? [] : stands ? [{ ...cam, p: [...cam.p] }] : round_(), shown = named ? "" : stands ? shot(views) : sheet(views);
    await Lines.find(told.map((s) => s.step), (asked) => vow.space_point(mine, asked, shown, views.length, false), (l) => placed(l, views, stop), stop);
    // nowhere in it was come to, or somewhere that is not in it was asked for: kin looks at what came of its words (ADR 0097)
    const lost = told.filter((s) => s.go && !find(s.go)).map((s) => s.go);
    if (!fresh && !stop() && (lost.length || !told.some((s) => s.all || s.spot || s.from || s.go))) looks(mine, lost);
  }
  // what is truly up, in words, for kin to go by; lost: the places it was asked to go to that are not in it
  function seen(lost = []) {
    if (waiting || !bodies.length) return `${title || "something in three dimensions"}, which is still on its way: none of it is there for them to see yet`;
    const all = [...new Set(up_().flatMap((b) => (b.mesh.names || []).map((n) => n[1]).concat(high ? [] : b.part)).filter(Boolean))], wide = round * 2;
    const what = high ? `a map in three dimensions of ${brought.place}${brought.called ? ` (${brought.called})` : ""}, ${wide < 2000 ? `${Math.round(wide)} metres` : `${Math.round(wide / 1000)} km`} from side to side and nothing beyond that`
      : stands ? `a photo opened up around them to stand in: ${brought.by || title}` : `a model in three dimensions: ${brought.by || title}`;
    const on = lit ? lit.map((x) => x.name).join(", ") : spot.to ? "a place on it that has no name" : "";
    return [what, all.length > 1 ? `Named on it: ${all.slice(0, MOST_NAMED).join(", ")}${all.length > MOST_NAMED ? ` and ${all.length - MOST_NAMED} more` : ""}` : "", on ? `Picked out on it for them: ${on}` : "No one part of it is picked out for them", lost.length ? `They were to be taken to ${lost.join(", ")}, which is not on it, so they were not` : ""].filter(Boolean).join(". ");
  }
  const MOST_NAMED = 60;
  const looks = (mine, lost) => lands(seen(lost), stands ? stands.jpeg : asShown(), () => id === mine);
  const NEARER = 0.6;
  // moved because they asked for that and no more: what was lit stays lit when they only go nearer to it or away
  function moved(how) {
    theirs = false; if (ways) { ways.left = []; hush(); }
    turned(how); wake();
  }
  function turned(how) {
    const at = spot.to ? spot.at : lit && (where(lit[0]) || {}).mid;
    if (how === "above" || how === "below") return aim({ from: how });
    if (stands) { const on = { closer: -1, back: 1 }[how]; if (on) goal.p = S.add(goal.p, [0, 0, on]); else if (how === "around") goal.yaw = goal.yaw > 0 ? -stands.room.yaw : stands.room.yaw; else fit(); return; }
    if (how === "closer") { if (at) goal.p = [...at]; goal.d = Math.max(goal.d * NEARER, near()); }
    if (how === "back") goal.d = Math.min(goal.d / NEARER, whole);
    if (how === "around") goal.yaw += Math.PI;
    if (how === "whole" || (how === "around" && at)) { lit = null; spot.to = 0; afoot = false; fit(); }
  }
  // they have said something: kin leaves off what it was telling them, and what it had come to stays lit
  function asked() { if (!id) return; turnNo++; steps = []; step = -1; }
  // where a line belongs has come: gone to at once when it is the one being said, or the last one was
  function placed(at, views, stop) {
    const k = Number(at && at.n) - 1, s = steps[k]; if (!s) return;
    Object.assign(s, { go: at.go || s.go, inside: at.inside === true, from: at.from }); if (at.box) located(s, at.box, views, framed(), stop);
    if (saying(s)) aim(s);
  }
  const saying = (s) => steps[(step < 0 ? steps.length : step) - 1] === s;
  const MOST = 0.35;      // a box round more of one side's picture than this is round the thing, not a part of it
  // a line is about what a box in a picture of it is round: one side of it, or its four, two by two
  function located(s, box, views, frame, stop) {
    const [l, t, r, b] = (Array.isArray(box) ? box : []).map((v) => S.clamp(Number(v) / 1000)); if (!(r > l) || !(b > t)) return;
    if (stands) { const at = Opened.spot(stands.mesh, (l + r) / 2, (t + b) / 2); Object.assign(s, { spot: at, r: Math.abs(at[2]) * 0.3 }); return; }
    if ((r - l) * (b - t) * views.length > MOST) { s.all = true; return; }
    // which side's picture it is in, and where in that
    const each = Math.sqrt(views.length), across = Math.floor((l + r) / 2 * each), down = Math.floor((t + b) / 2 * each), from = views[down * each + across], at = [l * each - across, t * each - down, r * each - across, b * each - down], found = boxed(at, from, frame);
    if (found) { Object.assign(s, found, { from, lit: null }); nearer(s, found, Math.max(at[2] - at[0], at[3] - at[1]), stop); }
  }
  // a small part of it is only a few dots in a picture of all of it, and is taken for the one beside it. So they are taken
  // there, and it is lit once kin has looked again from closer by, with enough round it to put a wrong first look right
  const ROUND_IT = 5;
  async function nearer(s, first, size, stop) {
    const from = { ...s.from, p: first.spot, d: Math.max(near(), s.from.d * Math.min(1, size * ROUND_IT)) }; let sure = first;
    await Lines.find([s.step], (asked) => vow.space_point(id, asked, sheet([from]), 1, true), ({ box }) => { if (Array.isArray(box)) sure = boxed(box.map((v) => S.clamp(Number(v) / 1000)), from, framed()) || sure; }, stop);
    if (stop()) return;
    Object.assign(s, sure); if (saying(s)) aim(s);
  }
  // what of it a box in a picture of it seen from there is round
  function boxed(box, from, frame) {
    const b = up_()[0]; b.of = b.of || ((p) => Int32Array.from(b.lies.tri, (t) => p[b.mesh.idx[t * 3]]))(S.pieces(b.mesh));
    const lit = S.ringed({ ...seenAt(b, from, frame), of: b.of }, box, goal.r * 0.03); if (!lit) return null;
    const pos = []; lit.forEach((v, k) => { if (v > 127) pos.push(b.pos[k * 3], b.pos[k * 3 + 1], b.pos[k * 3 + 2]); });
    const at = bounds([{ count: pos.length / 3, pos }]); return at && { spot: at.mid, wide: at.wide, tall: at.tall, lit };
  }
  // where each mote of it is in a picture of it seen from there, and how far off. frame: what of the window the picture is of
  function seenAt(b, from, { x, y, w, h }) {
    const s = see(from), e = eye(from), l = lens(), at = { x: new Float32Array(b.count), y: new Float32Array(b.count), far: new Float32Array(b.count) };
    for (let k = 0; k < b.count; k++) {
      const v = [b.pos[k * 3] - e[0], b.pos[k * 3 + 1] - e[1], b.pos[k * 3 + 2] - e[2]], z = at.far[k] = -S.dot(v, s.z);
      at.x[k] = z > 0 ? ((S.dot(v, s.x) * l.x / z + 1) / 2 * innerWidth - x) / w : -1; at.y[k] = ((1 - S.dot(v, s.y) * l.y / z - l.up) / 2 * innerHeight - y) / h;
    }
    return at;
  }
  // the square of the window it is drawn in for its own picture, about where it stands
  function framed() { const mid = (1 - lens().up) / 2 * innerHeight, half = Math.min(mid, innerHeight - mid, innerWidth / 2); return { x: innerWidth / 2 - half, y: mid - half, w: half * 2, h: half * 2 }; }
  // all of it from the side they see it from, so what is said of it is never said of the piece they were close to
  function all_() { const [{ p, d }] = round_(); return { ...cam, p, d: Math.max(cam.d, d) }; }
  // it from each of its four sides, filling that square
  function round_() { const all = bounds(up_()), d = all.r * 1.12 * lens().y * innerHeight / framed().h; return [0, 1, 2, 3].map((k) => ({ ...cam, p: [...all.mid], d, yaw: rest.yaw + k * Math.PI / 2, pitch: rest.pitch })); }

  // ---- what it is, brought ----
  const surface = (part, mesh, more) => ({ part, mesh, ...more });
  const sought = (g) => !g || !!(g.find || g.stand && !g.by || g.place && g.lat === undefined);     // still to be found, not brought back
  // the line that says what it is: something to find, or what was found. True once it stands there
  async function bring(g, line, mine) {
    const got = sought(g) ? await Seek.what(g, mine, () => id !== mine) : g;
    if (id !== mine || !got) return false;
    brought = got;
    credit(got.by || ""); stages("bringing");
    const up = got.photo ? await photo(got, mine) : got.scan ? await scan(got, mine) : got.place ? await place(got, mine) : await model(got, mine);
    if (id !== mine || !up) return false;
    // what it turned out to be is kept, so it is never looked for twice
    if (line && JSON.stringify(got) !== line) await vow.space_found(mine, line, JSON.stringify(got));
    return true;
  }
  const names = async (list) => { const all = [...new Set(list.filter(Boolean))].slice(0, 300); if (all.length > 1) await vow.space_holds(id, all).catch(() => {}); };
  const WHOSE = /^(vh|allen|sbu|nih|uchi)( [fm])? /;     // an organ's names begin with whose scan it was
  async function model(g, mine) {
    const mesh = await S.glb(await Seek.bytes(g.file), picture, unpack), part = String(g.part || title);
    if (id !== mine) return false;
    // an atlas names every piece truly; what else is in the names of a model someone made is only their own notes
    mesh.names = g.clear ? mesh.names.map(([from, n]) => [from, n.replace(WHOSE, "")]) : [];
    const pieces = g.clear ? S.apart(mesh, part) : [[part, mesh]];
    if (mesh.painted) motes = MOTES_PLACE;      // what is painted on it is told by its motes, so it is given more and finer ones
    if (!theirs) { const { half } = extent(mesh), lies = S.clamp(1 - half[1] / Math.max(half[0], half[2]) / 0.4); goal.yaw = g.clear ? -0.5 : S.side(mesh) + 0.32; goal.pitch = g.clear ? 0.2 : 0.2 + 0.75 * lies; rest = { yaw: goal.yaw, pitch: goal.pitch }; }     // what lies flat is seen from above
    for (const [name, m] of pieces) add(surface(name, m, { clear: g.clear, least: g.clear ? S.clamp(Math.round(300000 / pieces.length), 500, 3000) : 0 }));
    fit();
    await names(pieces.map(([name]) => name));
    return true;
  }
  // a photo opened up around them: the Mac judges how far off each place in it is. There may be others to walk on to, each
  // made ready while they are in the one before it
  async function photo(g, mine) {
    walks = { all: [{ photo: g.photo, by: g.by, inside: g.inside }, ...(g.on || [])], at: 0, ready: new Map(), since: 0, going: false };
    // one that cannot be opened after all makes way for the next
    let s = null;
    while (!s) {
      if (!walks.all.length) throw new Error("no photo of it would open");
      s = await ready(0, mine).catch((e) => console.warn("a photo did not open:", String(e && e.message || e))); if (id !== mine) return false;
      if (!s) { walks.all.shift(); walks.ready.clear(); }
    }
    credit(s.by || "");
    motes = Opened.MOTES + MOTES; goal.r = cam.r = 25; goal.d = cam.d = 0.02;
    Object.assign(goal, { p: [0, Opened.EYES, 0], yaw: 0, pitch: 0 }); Object.assign(cam, { p: [0, Opened.EYES, 0.8], yaw: 0, pitch: 0 });
    opens(s); ready(1, mine).catch(() => {});
    return true;
  }
  function ready(k, mine) {
    if (!walks.all[k]) return Promise.resolve(null);
    if (!walks.ready.has(k)) walks.ready.set(k, prepared(walks.all[k], mine));
    return walks.ready.get(k);
  }
  async function prepared(g, mine) {
    const p = await Seek.pictured(g.photo), k = Math.min(1, 1280 / Math.max(p.width, p.height)), c = document.createElement("canvas"); c.width = Math.round(p.width * k); c.height = Math.round(p.height * k);
    c.getContext("2d").drawImage(p, 0, 0, c.width, c.height);
    const jpeg = c.toDataURL("image/jpeg", 0.88).split(",")[1], { data } = c.getContext("2d").getImageData(0, 0, c.width, c.height), light = new Float32Array(c.width * c.height); for (let o = 0; o < light.length; o++) light[o] = S.lightness(data[o * 4], data[o * 4 + 1], data[o * 4 + 2]) / 255;
    const deep = await depth(jpeg, () => id !== mine); if (id !== mine || !deep) return null;
    const raw = atob(deep.near), near = new Float32Array(deep.w * deep.h); for (let o = 0; o < near.length; o++) near[o] = (raw.charCodeAt(o * 2) + raw.charCodeAt(o * 2 + 1) * 256) / 65535;
    return { part: title, by: g.by, deep: { ...deep, near }, jpeg, picture: { width: c.width, height: c.height, light }, inside: !!g.inside, room: g.inside ? ROOM.inside : ROOM.outside };
  }
  // they walk on past the end of a picture, or back out of its near side: the next one along comes in as this one goes
  async function onward(way_) {
    const mine = id, on = walks, k = on.at + way_; if (on.going || !on.all[k]) return;
    on.going = true;
    const s = await ready(k, mine).catch(() => null);
    if (id !== mine || walks !== on) return;
    on.going = false; if (!s) return void on.all.splice(k, 1);     // one that did not come is walked past
    on.at = k; steps = []; step = -1; spot.to = 0; turnNo++; credit(s.by || "");
    const from = way_ > 0 ? s.room.behind : -s.room.ahead * 0.9;
    opens(s); Object.assign(goal, { p: [0, Opened.EYES, from * 0.3], yaw: 0, pitch: 0 }); Object.assign(cam, { p: [0, Opened.EYES, from], yaw: 0, pitch: 0 });
    says.replaceChildren(); saidAt = ""; wordsIn = null; wake();
    ready(k + way_, mine).catch(() => {});
    tour(mine, "");
  }
  async function depth(jpeg, stop) {
    const n = await vow.deepen(jpeg); if (!n) return null;
    for (const till = now() + 40; now() < till && !stop(); await new Promise((r) => setTimeout(r, 40))) { const it = await vow.see_came(n); if (it) { const said = JSON.parse(it); return said.near ? said : null; } }
    return null;
  }
  // it fills the window and a little over, whatever its shape
  function opens(s) {
    const { tall } = LEVEL(), up = Math.tan(SIGHT) * innerHeight / tall, shape = s.picture.width / s.picture.height, wide = Math.max(Math.tan(SIGHT) * innerWidth / tall * 1.12, up * shape * 1.02);
    stands = { ...s, mesh: Opened.surface(s.deep, s.inside, wide, wide / shape) };
    laid();
  }
  function laid() {
    for (const b of bodies) if (b.picture) b.dies = b.dies || now();
    add({ part: stands.part, mesh: stands.mesh }, Opened.lies(stands.mesh, stands.picture, tones.dark));
  }
  // a museum's scan, whole: every piece it was taken in, standing as its curators show it, with the places on it they name
  const said = (t, most) => { const w = String(t && (typeof t === "string" ? t : t.EN || Object.values(t)[0]) || "").replace(/<[^>]*>/g, "").replace(/\s+/g, " ").trim(); return w.length <= most ? w : (w.slice(0, most).match(/^.*[.!?](?=\s)/) || [`${w.slice(0, most).replace(/\s+\S*$/, "")}…`])[0]; };
  async function scan(g, mine) {
    const doc = await Seek.json(`${g.scan}document.json`), part = String(g.part || title), nav = ((doc.setups || [])[0] || {}).navigation, [tip_ = -20, round_ = 25] = nav && nav.orbit && nav.orbit.orbit || [];
    // what is up on their screen is up; the ways a scan lies on its side are the six ways of an axis
    const p = tip_ * Math.PI / 180, w = round_ * Math.PI / 180, seen = (x, y, z) => { const b = y * Math.cos(p) - z * Math.sin(p), c = y * Math.sin(p) + z * Math.cos(p); return [x * Math.cos(w) + c * Math.sin(w), b, c * Math.cos(w) - x * Math.sin(w)]; };
    const up = seen(0, 1, 0), axis = up.reduce((a, v, h) => (Math.abs(v) > Math.abs(up[a]) ? h : a), 1), Y = [0, 0, 0]; Y[axis] = Math.sign(up[axis]);
    const eyes = seen(0, 0, 1), X = S.unit(S.cross(Y, S.sub(eyes, Y.map((v) => v * S.dot(eyes, Y))))), Z = S.cross(X, Y), upright = (v) => [S.dot(v, X), S.dot(v, Y), S.dot(v, Z)];
    const best = (m) => { const all = (m.derivatives || []).filter((d) => d.usage === "Web3D" || d.usage === "App3D").map((d) => ({ rank: ["Low", "Medium", "AR", "High", "Highest"].indexOf(d.quality), file: d.assets.map((a) => a.uri).find((u) => /\.glb$/i.test(u)) })).filter((d) => d.file && d.rank >= 0); return all.sort((a, b) => a.rank - b.rank)[0]; };
    const nodes = (doc.nodes || []).filter((n) => n.model !== undefined && best(doc.models[n.model])).slice(0, 12), marks = [];
    let near = 0;
    if (!theirs) { goal.yaw = 0; goal.pitch = 0.16; }
    await Promise.all(nodes.map(async (n) => {
      const m = doc.models[n.model], mesh = S.stood(await S.glb(await Seek.bytes(g.scan + best(m).file), picture, unpack), m.rotation, m.translation);
      if (n.rotation || n.translation) S.stood(mesh, n.rotation, n.translation);
      for (const v of [mesh.pos, mesh.nor]) for (let k = 0; k < v.length; k += 3) { const q = upright([v[k], v[k + 1], v[k + 2]]); v[k] = q[0]; v[k + 1] = q[1]; v[k + 2] = q[2]; }
      if (id !== mine) return;
      near = Math.max(near, add(surface(nodes.length > 1 && S.tidy(n.name) || part, mesh)).r); fit();
      for (const a of m.annotations || []) marks.push({ part: said(a.titles || a.title, 60), says: said(a.leads || a.lead, LINE), at: a.position && upright(S.stood({ pos: [...a.position], nor: [] }, n.rotation, n.translation).pos) });
    }));
    if (id !== mine || !near) return false;
    for (const m of marks.filter((m) => m.part && m.at).slice(0, 40)) add(surface(m.part, S.ball(m.at, near * 0.009), { says: m.says, accent: true, mark: true }));
    await names([...bodies.filter((b) => b.mark), ...bodies.filter((b) => !b.mark && !b.way)].map((b) => b.part));
    return true;
  }
  const ROUND = 40075016.686, STREETS = 5000, COUNTRY = 30000;     // as far across as its streets and buildings can be told apart, and from where it is wide country known by its towns, in metres
  async function place(g, mine) {
    const at = { lat: Number(g.lat), lon: Number(g.lon) }, across = S.clamp(Number(g.across) || 1500, 300, 2500000), country = across > COUNTRY;
    const wide = ROUND * Math.cos(at.lat * Math.PI / 180), z = Math.min(15, Math.max(1, Math.floor(Math.log2(wide / across)) + (country ? 2 : 1))), n = 2 ** z;
    const X = (lon) => (lon + 180) / 360 * n, Y = (lat) => (1 - Math.asinh(Math.tan(lat * Math.PI / 180)) / Math.PI) / 2 * n, half = across / wide * n / 2, x = X(at.lon), y = Y(at.lat), tiles = new Map(), asks = [];
    for (let a = Math.floor(x - half); a <= Math.floor(x + half); a++) for (let b = Math.floor(y - half); b <= Math.floor(y + half); b++) asks.push(Seek.bytes(`https://s3.amazonaws.com/elevation-tiles-prod/terrarium/${z}/${((a % n) + n) % n}/${b}.png`).then((d) => picture(new Uint8Array(d), "image/png")).then((p) => tiles.set(`${a},${b}`, p)).catch(() => {}));
    const streets = across > STREETS ? null : Seek.json(streetsOf(at, across)).catch(() => null), placed = across > STREETS ? Seek.json(townsOf(at, across)).catch(() => null) : null;
    await Promise.all(asks);
    if (id !== mine || !tiles.size) return false;
    const one = (a, b) => { const p = tiles.get(`${Math.floor(a / 256)},${Math.floor(b / 256)}`); if (!p) return 0; const o = ((((b % 256) + 256) % 256) * 256 + (((a % 256) + 256) % 256)) * 4; return p.data[o] * 256 + p.data[o + 1] + p.data[o + 2] / 256 - 32768; };
    const heights = (lat, lon) => { const a = X(lon) * 256 - 0.5, b = Y(lat) * 256 - 0.5, i = Math.floor(a), j = Math.floor(b), p = a - i, q = b - j; return S.mix(S.mix(one(i, j), one(i + 1, j), p), S.mix(one(i, j + 1), one(i + 1, j + 1), p), q); };
    const land = S.ground(at, across, heights, country), highs = land.mesh.pos.filter((_, k) => k % 3 === 1), rises = highs.reduce((m, v) => Math.max(m, v), -1 / 0) - highs.reduce((m, v) => Math.min(m, v), 1 / 0), flat = rises < across * 0.006;
    // land as flat as that shows nothing from so far off: what is there is what was built on it
    if (flat && across > STREETS && !country) return place({ ...g, across: STREETS * 0.6 }, mine);
    high = land.high; round = across / 2; motes = MOTES_PLACE; rest = { yaw: 0, pitch: country ? 0.85 : across > STREETS ? 0.38 : 0.5 }; if (!theirs) goal.pitch = rest.pitch; land.mesh.wild = true;
    add(surface(streets ? "the ground" : title, land.mesh, { faint: !!streets })); fit();
    const towns = placed && await placed, homes = towns && id === mine ? S.towns(towns, at, across, high) : null;
    if (homes) { add(surface("towns", homes, { weight: 1.4, mark: true })); await names(homes.named); }
    const map = streets && await streets, t = map ? S.town(map, at, across, high) : {};
    if (id !== mine) return false;
    // open sea, or a plain with nothing on it, says nothing of what it is like to be there
    if (!t.roads && !t.buildings && !homes && flat) return false;
    if (t.roads) { t.roads.wild = true; add(surface("the streets", t.roads, { faint: true, weight: 0.8 })); }
    if (t.buildings) add(surface("buildings", t.buildings, { weight: 1.6 }));
    // what is named there is told to kin, so it can go to any of it
    if (t.named) await names(t.named.map((x) => x.name));
    return true;
  }
  const boxed_ = (at, across) => { const d = across / 2 / 111320, e = d / Math.cos(at.lat * Math.PI / 180); return [at.lat - d, at.lon - e, at.lat + d, at.lon + e].map((v) => v.toFixed(5)).join(","); };
  const mapped = (query) => `https://overpass-api.de/api/interpreter?data=${encodeURIComponent(query)}`;
  // the wider the country, the larger a place must be to be marked on it
  const townsOf = (at, across) => mapped(`[out:json][timeout:20];node["place"~"^(city${across < 600000 ? "|town" : ""}${across < COUNTRY * 2 ? "|village" : ""})$"](${boxed_(at, across)});out;`);
  const streetsOf = (at, across) => { const box = boxed_(at, across); return mapped(`[out:json][timeout:20];(way["building"](${box});way["highway"~"^(motorway|trunk|primary|secondary|tertiary|residential|pedestrian|unclassified|living_street)$"](${box}););out geom tags;`); };
  // a picture as its bytes of colour, no larger than motes can show
  async function picture(bytes, type) {
    const b = await createImageBitmap(new Blob([bytes], { type }), { colorSpaceConversion: "none", premultiplyAlpha: "none" }), k = Math.min(1, 1024 / Math.max(b.width, b.height)), c = new OffscreenCanvas(Math.round(b.width * k), Math.round(b.height * k)), x = c.getContext("2d", { willReadFrequently: true });
    x.drawImage(b, 0, 0, c.width, c.height);
    return x.getImageData(0, 0, c.width, c.height);
  }
  let opener = null;
  const unpack = () => (opener = opener || Seek.script("lib/draco.js").then(() => DracoDecoderModule()).then((D) => S.opens(D)));
  // whose it is, for as long as it is up: what is real was made by someone
  const credit = (whose) => { whose_.textContent = whose; said_ = null; };

  // ---- up, and away ----
  // kin's own flock is the thing now; it is itself while there is nothing yet, in the middle where it will be
  // while it is found the flock is out in the middle, plainly at it: stages(stage) shows which part of that it is on, "" for done
  const there = () => { document.body.classList.toggle("formed", !!id && bodies.length > 0); if (id && !bodies.length) { kin.size(0.9); kin.to(innerWidth / 2, LEVEL().mid); } };
  // b: {doc, name, lines: what it is, tell: what more they want told of it, go, text}
  async function open(b) {
    begin(); inks();
    const fresh = id !== b.doc;
    if (fresh) {
      close(true); id = b.doc; title = b.name || ""; theirs = arrived = afoot = false; stands = null; walks = null; high = null; round = 0; motes = MOTES; thin = 1; cam.r = 0; ways = null; sway = STILL; spot = { ...spot, on: 0, to: 0 }; goal.yaw = cam.yaw = -0.5; goal.pitch = cam.pitch = 0.28; rest = { yaw: -0.5, pitch: 0.28 };
      Made.close(); Easel.close();
      document.body.classList.add("app", "space"); room.inert = false; credit(""); says.replaceChildren(); saidAt = ""; said_ = null;
      dispatchEvent(new Event("front"));
    }
    steps = []; step = -1; lit = null; spot.to = 0; level = null;
    // more than a line is the answer itself; a line on the way to more is said before they are taken round
    if (!fresh && b.text && (!b.tell || Lines.of(b.text).length > 1)) return answer(b.text, b.go);
    if (b.text && !fresh) say(b.text);
    const mine = id, line = (b.lines || "").split("\n")[0], g = Lines.plain(line);
    if (fresh) {
      let up = false, later = false; waiting++; there(); stages("looking");
      try { up = !!g && await bring(g, line, mine); } catch (e) { later = true; console.warn("a space did not come:", String(e && e.message || e)); } finally { waiting--; if (id === mine) { there(); stages(""); } }
      if (id !== mine) return;
      // there is no true one of it, or it is out of reach: kin is told, and shows it another way
      if (!up) { close(); return flat(mine, later); }
      wake();
      // once it has gathered, kin looks at what came
      setTimeout(() => { if (id === mine) looks(mine, []); }, 1900);
      // a photo just found was not seen by whoever wrote the words: what is said there is said by looking
      if (g.stand && sought(g)) return void await tour(mine, "");
      // said once there is something to say it of; when it is much, a line at a time, and that is the way round it
      if (b.text && Lines.of(b.text).length > 2) return answer(b.text, b.go, true);
      if (b.text) say(b.text);
      if (sought(g)) await tour(mine, "");
    }
    if (b.tell && id === mine) await tour(mine, b.tell);
  }
  const SIDES = ["south", "south-east", "east", "north-east", "north", "north-west", "west", "south-west"];     // round the ground, as the camera goes
  // kin takes them round it: by what is named in it, or by a look at it when nothing is
  async function tour(mine, want) {
    const named = bodies.filter((b) => !b.way).length > 1; let seen = "", from = null;
    if (!named) { if (!stands) await new Promise((r) => setTimeout(r, 1900)); if (id !== mine) return; from = stands || high ? { ...cam, p: [...cam.p] } : all_(); seen = stands ? stands.jpeg : shot([from]); }
    turnNo++; answers = false;
    const mark = turnNo, stop = () => id !== mine || turnNo !== mark, ask = () => vow.space_tour(mine, want, seen, high ? SIDES[((Math.round((from || cam).yaw / (Math.PI / 4)) % 8) + 8) % 8] : "");
    const heard = Lines.heard((s) => { if (!s.step) return; steps.push(s.from ? { step: s.step, from: s.from } : pointed(s, from, stop)); if (step < 0) { step = 0; until = now() + 0.4; } wake(); });
    const job = await Seek.first(ask, (piece) => { if (!stop()) heard(piece); }, stop); if (!job || stop()) return;
    heard("", true);
    const { problem } = JSON.parse(await vow.space_written(mine, job).catch(() => "") || "{}");
    if (problem && want && !stop()) say(problem);
  }
  // it as it is seen from where they are, on their own background
  const shot = ([view]) => { const k = Math.min(1, 1000 / canvas.width); return drawn([view], { x: 0, y: 0, w: innerWidth, h: innerHeight }, Math.round(canvas.width * k), Math.round(canvas.height * k), 1); };
  // it as it is on their screen, dots and all: what kin judges is what they have
  const asShown = () => { const k = Math.min(1, 1000 / canvas.width); return drawn([{ ...cam, p: [...cam.p] }], { x: 0, y: 0, w: innerWidth, h: innerHeight }, Math.round(canvas.width * k), Math.round(canvas.height * k), 1, false); };
  // it from one side, or from four, two by two. As many dots across as a place in it is told by, so a model that counts either means the same
  const sheet = (views) => { const each = Math.sqrt(views.length); return drawn(views, framed(), 1000 / each, 1000 / each, each); };
  function drawn(views, { x, y, w, h }, wide, tall, across, plain = true) {
    const c = document.createElement("canvas"), on = c.getContext("2d"), css = getComputedStyle(document.documentElement), k = canvas.width / innerWidth;
    c.width = wide * across; c.height = tall * Math.ceil(views.length / across);
    const was = [{ ...cam, p: [...cam.p] }, lit, spot.on]; if (plain) { lit = null; spot.on = 0; }
    on.imageSmoothingQuality = "high"; on.fillStyle = css.getPropertyValue("--bg"); on.fillRect(0, 0, c.width, c.height);
    views.forEach((v, n) => { Object.assign(cam, v); draw(now(), plain); on.drawImage(canvas, x * k, y * k, w * k, h * k, n % across * wide, Math.floor(n / across) * tall, wide, tall); });
    Object.assign(cam, was[0]); lit = was[1]; spot.on = was[2]; draw(now());
    return c.toDataURL("image/jpeg", 0.88).split(",")[1];
  }
  function close(quiet = false) {
    if (!id) return false;
    if (waiting && stages) stages("");
    id = 0; for (const b of bodies) free(b); bodies = []; stands = null; walks = null; steps = []; step = -1; lit = null; asleep = true; keys.clear(); tip.classList.remove("on");
    if (quiet) return true;
    room.inert = true; document.body.classList.remove("space", "formed"); if (!Made.front() && !Easel.on()) document.body.classList.remove("app");
    dispatchEvent(new Event("front"));
    // faded away, it holds on to no window of pixels: a hundred megabytes and more, for as long as kin is open
    setTimeout(() => { if (!id) canvas.width = canvas.height = 1; }, 1000);
    return true;
  }
  addEventListener("front", () => { if (id && (Made.front() || Easel.on())) close(); });
  new MutationObserver(() => { fading = now() + 2; wake(); }).observe(document.documentElement, { attributes: true });
  // what kin says while it is up is said in it, a line at a time; what is not only words is an answer over it, and it falls quiet
  function hears(blocks) {
    if (!id || !blocks.length) return false;
    if (Lines.elsewhere(blocks)) { close(); return false; }
    if (!blocks.every(Lines.spoken)) { turnNo++; steps = []; step = -1; says.replaceChildren(); saidAt = ""; said_ = null; return false; }
    const text = blocks.map((b) => String(b.text || "").trim()).join(" "), to = blocks.find((b) => b.go), how = blocks.find((b) => b.move);
    if (how) { moved(how.move); return true; }
    answer(text, to && to.go).catch((e) => console.warn("an answer was not shown:", String(e && e.message || e)));
    return true;
  }
  return { open, close, hears, asked, on: () => id, building: () => waiting > 0, telling: () => step >= 0, gathers: () => !!id && !bodies.length, seen, begins: (hear, none, at, came) => { tells = hear; flat = none; stages = at; lands = came; Seek.begins(hear, at); }, state: () => ({ ways: bodies.filter((b) => b.way && !b.dies).map((b) => b.way), parts: up_().map((b) => b.part), motes: bodies.reduce((s, b) => s + b.count, 0), lit: lit && lit.map((x) => x.name), spot: spot.to ? spot.at : null, goes: [spot.wide, spot.tall], step, asleep, stands: !!stands, walked: walks && walks.at, says: says.textContent, from: whose_.textContent, d: cam.d, r: goal.r, p: cam.p, yaw: cam.yaw }), under, draw: () => draw(now()) };
})();
