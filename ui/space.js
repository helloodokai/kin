// A space (ADR 0092): something in three dimensions that kin's flock becomes, to go round, into and ask about. It comes as
// lines, one part to a line, and is built up here as each is written: shapes kin gives, a real 3D file, or the ground and
// buildings of a real place. All of it is surfaces (solids.js) that motes lie on. Drag turns it, scrolling goes in toward
// what is under the pointer, a press on a part says what it is, and what was pressed goes with what they ask next.
"use strict";

const Space = (() => {
  const room = document.getElementById("space"), canvas = room.querySelector("canvas"), says = room.querySelector(".says"), tip = room.querySelector(".tip");
  const MOTES = 110000, MOTES_PLACE = 420000, LINE = 240, THICK = 0.34, SIGHT = 0.42;   // half of how wide it sees, in radians
  const S = Solids, now = () => performance.now() / 1000;
  let gl = null, points = null, walls = null, tones = null;

  // ---- drawing ----
  const PLACE = `
uniform sampler2D uSlots; uniform mat3 uSee; uniform vec3 uEye; uniform vec4 uLens; uniform float uFar;
void stand(int k, out mat3 M, out vec3 T) { vec4 a = texelFetch(uSlots, ivec2(0, k), 0), b = texelFetch(uSlots, ivec2(1, k), 0), c = texelFetch(uSlots, ivec2(2, k), 0); M = mat3(a.xyz, vec3(a.w, b.xy), vec3(b.zw, c.x)); T = c.yzw; }
vec4 seen(vec3 p, float near) { vec3 c = uSee * (p - uEye); float d = -c.z, n = uFar * .0004; return vec4(c.xy * uLens.xy + uLens.zw * d, ((uFar + n) * d * near - 2. * uFar * n) / (uFar - n), d); }`;
  const POINTS = `#version 300 es
precision highp float; precision highp sampler2D;
layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNor; layout(location=2) in vec3 aOf;   // which of many, how light it is, which name
${PLACE}
uniform vec3 uFrom, uInk, uLitInk, uMid; uniform float uFromR, uBorn, uDies, uNow, uSize, uDpr, uR, uClear, uOpen, uDark, uStrong, uOthers, uAmid, uDist, uLitNames[12]; uniform int uLitMany; uniform vec4 uRound;
out vec4 vC; out float vPx;
float h(float n) { return fract(sin(n * 91.17 + 3.1) * 43758.5453); }
void main() {
  mat3 M; vec3 T; stand(int(aOf.x), M, T);
  vec3 p = M * aPos + T, n = mat3(cross(M[1], M[2]), cross(M[2], M[0]), cross(M[0], M[1])) * aNor; float faces = step(1e-12, dot(aNor, aNor)); n = faces > 0. ? normalize(n) : vec3(0.);
  float id = float(gl_VertexID), a = h(id), b = h(id + .37), c = h(id + .71);
  // it comes out of the flock a few at a time, banking as it goes, and leaves the same way
  float e = clamp((uNow - uBorn - a * .7) / 1.15, 0., 1.); e = 1. - pow(1. - e, 3.);
  float th = b * 6.2832, q = c * 2. - 1.; vec3 from = uFrom + uFromR * vec3(sqrt(1. - q * q) * cos(th), q, sqrt(1. - q * q) * sin(th)) * (.4 + .6 * a), way = p - from;
  p = mix(from, p, e) + cross(way, vec3(.2, .9, .35)) * sin(3.1416 * e) * .22 * (.5 + b * .5);
  float gone = uDies > 0. ? clamp((uNow - uDies - a * .3) / .6, 0., 1.) : 0.; p += (p - uMid) * gone * .25;
  gl_Position = seen(p, .9965); float d = gl_Position.w; if (d <= 0.) { gl_Position = vec4(9., 9., 9., 1.); gl_PointSize = 0.; return; }
  vec3 to = normalize(uEye - p); float f = dot(n, to); if (uOpen > 0. && f < 0.) { n = -n; f = -f; }
  // a thing is lit from over their shoulder, the land by a low sun that stays where it is
  vec3 sun = uRound.w > 0. ? normalize(vec3(-.72, .42, -.55)) : transpose(uSee) * normalize(vec3(-.55, .7, .45)); float lit = uRound.w > 0. ? clamp(dot(n, sun) * 1.15 + .12, 0., 1.) : clamp(dot(n, sun) * .55 + .45, 0., 1.), rim = pow(1. - abs(f), 3.), shade = lit * lit * (.2 + .95 * aOf.y);
  // what is solid is known by its light, on dark or on light ground; what is clear by its edges, so what is in it shows
  float solid = uDark > 0. ? .1 + 1.05 * shade + .22 * rim : .1 + .95 * pow(1. - min(shade, 1.), 1.5) + .1 * rim;
  float see = f > -.05 ? .13 + .6 * pow(1. - abs(f), 2.2) + .22 * lit * lit : .05 + .16 * rim;
  float al = faces > 0. ? mix(solid, see, uClear) : .85;
  bool named = uLitMany == 0; for (int k = 0; k < uLitMany; k++) if (abs(aOf.z - uLitNames[k]) < .5) named = true; float mine = uOthers > 0. ? (uStrong > 0. && named ? 1.35 : uAmid > 0. ? .6 : .3) : 1.;
  al *= mine * mix(1., .28, smoothstep(uDist * 1.1, uDist * 1.1 + uR * 2.4, d)) * smoothstep(0., .25, e + .2) * (1. - gone);
  if (uRound.z > 0.) al *= smoothstep(uRound.z, uRound.z * .68, length(p.xz - uRound.xy) + (a - .5) * uRound.z * .16);   // ground has no edge
  vC = vec4(uStrong > 0. && named ? uLitInk : uInk, clamp(al, 0., 1.));
  vPx = uSize * uDpr * clamp(pow(uDist / d, .7), .6, 2.) * (.8 + .4 * c); gl_PointSize = vPx + 1.;
  if (vC.a < .012) gl_Position = vec4(9., 9., 9., 1.);
}`;
  const DOT = `#version 300 es
precision highp float; in vec4 vC; in float vPx; out vec4 o;
void main() { float r = length(gl_PointCoord - .5) * (vPx + 1.), a = vC.a * smoothstep(vPx * .5 + .5, vPx * .5 - .5, r); o = vec4(vC.rgb * a, a); }`;
  const WALLS = `#version 300 es
precision highp float; precision highp sampler2D; layout(location=0) in vec3 aPos; ${PLACE}
void main() { mat3 M; vec3 T; stand(gl_InstanceID, M, T); gl_Position = seen(M * aPos + T, 1.); }`;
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
    walls = program(WALLS, "#version 300 es\nprecision lowp float; out vec4 o; void main() { o = vec4(0.); }");
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL);
  }
  const rgb = (c) => (c.match(/[\d.]+/g) || [0, 0, 0]).slice(0, 3).map((v) => v / 255);
  // the inks: kin's own, its accent, and one opposed pair, each made for the room it is in
  function inks() {
    const probe = document.createElement("i"); room.append(probe);
    const read = (v) => { probe.style.color = v; return rgb(getComputedStyle(probe).color); };
    const ink = read("var(--ink)"), dark = S.lightness(...ink) > 0.5;
    tones = { dark, list: [ink, read(dark ? "#ee6f5b" : "#b93a2b"), read(dark ? "#7f9ff2" : "#3458b8"), read("var(--accent)"), ink] };
    probe.remove();
  }

  // ---- the space that is up ----
  let id = 0, title = "", bodies = [], steps = [], turnNo = 0, high = null, motes = MOTES, clockAt = 0, pace = 1, lit = null, asleep = true, last = 0, slow = 0, thin = 1, fading = 0, tells = null, waiting = 0, whole = 1, round = 0, replays = false;
  const cam = { p: [0, 0, 0], yaw: -0.5, pitch: 0.28, d: 4, r: 1 }, goal = { ...cam, p: [0, 0, 0] };
  let foot = null;                         // how high the ground they stand on comes at a place
  let stature = 0;                         // how high their eyes are over what they stand on
  let within = null;                       // the place they stand in it, so what is spoken of is turned to and nothing is stepped back from
  let theirs = false;                       // they have moved it, so it is not moved under them

  const parent = (b) => (b.p.within ? bodies.find((o) => !o.dies && o !== b && same(o.p.part, b.p.within)) : null);
  const same = (a, b) => a.trim().toLowerCase() === b.trim().toLowerCase();
  // what a part is set down on, as how high that comes at a place
  const under_ = (b) => { const o = b.p.on && bodies.find((o) => !o.dies && o !== b && o.p.mesh && same(o.p.part, b.p.on)); return o ? (o.top = o.top || S.top(o.p.mesh, o.slots, o.p.many)) : null; };
  // where each of a part stands now, inside whatever it is in
  function stood(b, t, seen = 0) {
    if (b.at === t) return b;
    // a part of a thing there are many of is there in every one of them: times is how many of those, each how many in one
    const each = b.p.each || b.p.many, e = { t, i: 0, n: each, u: 0, v: 0 }, up = seen < 6 ? parent(b) : null, over = up ? stood(up, t, seen + 1) : null, rests = under_(b), many = up && (up.p.each || up.p.many);
    for (let i = 0; i < b.p.many; i++) {
      const o = i * 12, whose = Math.floor(i / each); e.i = i % each;
      S.stands(b.p, e, b.frames, o); if (over) S.within(over.frames, (up.p.fit ? whose : whose * many + (many === each ? e.i : 0)) * 12, b.frames, o, b.frames, o);
      const s = b.p.size.at(e);
      if (b.p.fit) fitted(b.p.fit, s, b.frames, o);
      if (rests) {
        // of many set down round them none lands where they stand, or against their face
        const x = b.frames[o + 9] - (within || [])[0], z = b.frames[o + 11] - (within || [])[2], far = Math.hypot(x, z), room = b.p.many > 1 && within ? Math.max(...s.map(Math.abs)) * 0.55 + (within[1] - rests(within[0], within[2])) * 1.2 : 0;
        if (far < room) { const by = room * (1 + far / room * 0.5) / (far || 1); b.frames[o + 9] = within[0] + (far ? x : 1) * by; b.frames[o + 11] = within[2] + z * by; }
        b.frames[o + 10] += rests(b.frames[o + 9], b.frames[o + 11]);
      }
      for (let k = 0; k < 12; k++) b.slots[o + k] = b.frames[o + k] * (k < 9 ? s[Math.floor(k / 3)] || 1e-6 : 1);
    }
    b.at = t;
    return b;
  }
  // a thing made apart, whatever measure it was made to, comes out the size it is meant to be
  // and is stood the way round that size says, when it was made lying another way
  const WAYS_UP = [[0, 1, 2], [0, 2, 1], [1, 0, 2], [2, 1, 0]];     // which of its own ways goes across, up and along: as it is, or turned a quarter about one of them
  function fitted({ mid, half, foot }, size, f, o) {
    const by_ = (w) => w.map((own, h) => Math.max(Math.abs(size[h]), 1e-6) / Math.max(half[own] * 2, 1e-6)), off = (w) => ((b) => Math.log(Math.max(...b) / Math.min(...b)))(by_(w));
    const w = WAYS_UP.reduce((m, x) => (off(x) < off(m) - 0.7 ? x : m)), by = by_(w).sort((a, b) => a - b)[1], c = [...mid], turned = f.slice(o, o + 9);
    c[w[1]] -= foot * half[w[1]];
    // a quarter turn about the way that stays: the two others change places, one of them the other way about
    if (w !== WAYS_UP[0]) { const stays = [0, 1, 2].find((h) => w[h] === h), [a, b] = [0, 1, 2].filter((h) => h !== stays); for (let h = 0; h < 3; h++) { f[o + a * 3 + h] = turned[b * 3 + h]; f[o + b * 3 + h] = -turned[a * 3 + h]; } if (foot && a === 1) c[b] = mid[b] + half[b]; }
    for (let k = 0; k < 9; k++) f[o + k] *= by;
    for (let h = 0; h < 3; h++) f[o + 9 + h] -= f[o + h] * c[0] + f[o + 3 + h] * c[1] + f[o + 6 + h] * c[2];
  }
  // whether this is that part, or is fixed to it however far down
  const partOf = (b, name, seen = 0) => same(b.p.part, name) || (seen < 6 && !!b.p.within && ((up) => !!up && partOf(up, name, seen + 1))(parent(b)));
  const moving = (b) => { const up = parent(b); return b.p.moves || !!b.p.lay || (b.p.flow && true) || (b.p.dots && b.p.dots.moves) || (up ? moving(up) : false); };

  // standing in it, what is close is seen closest: of a few places each mote could lie, it mostly takes the one nearest them.
  // Which of the many each is on, with where on it moved to the front of b.lies
  const CHOICE = 5;
  function nearer(b) {
    const { tri, a, b: c } = b.lies, { pos, idx } = b.p.mesh, s = b.slots, on = new Float32Array(b.count), soft = Math.max(goal.r, 1) * 0.06;
    for (let k = 0; k < b.count; k++) {
      let sum = 0, best = 0, which = 0;
      for (let j = k * CHOICE; j < (k + 1) * CHOICE; j++) {
        const i = Math.floor(Math.random() * b.p.many), o = i * 12, [A, B, C] = [0, 1, 2].map((h) => idx[tri[j] * 3 + h] * 3), q = [0, 1, 2].map((h) => pos[A + h] * (1 - a[j] - c[j]) + pos[B + h] * a[j] + pos[C + h] * c[j]);
        const far = Math.hypot(...[0, 1, 2].map((h) => s[o + h] * q[0] + s[o + 3 + h] * q[1] + s[o + 6 + h] * q[2] + s[o + 9 + h] - goal.p[h])), w = 1 / (far + soft) ** 2;
        sum += w; if (Math.random() * sum < w) { best = j; which = i; }
      }
      tri[k] = tri[best]; a[k] = a[best]; c[k] = c[best]; on[k] = which;
    }
    return on;
  }
  function add(p, given = {}) {
    const b = { p, given, turn: turnNo, frames: new Float32Array(p.many * 12), slots: new Float32Array(p.many * 12), at: NaN, born: now(), dies: 0, r: 1, mid: [0, 0, 0] };
    bodies.push(b);
    if (p.joint) { b.count = 0; b.at = NaN; stood(b, clockAt); return b; }
    stood(b, clockAt);
    const [sx, sy, sz] = [0, 3, 6].map((o) => Math.hypot(b.slots[o], b.slots[o + 1], b.slots[o + 2]));
    let count = 0;
    if (p.mesh) {
      const probe = S.lie(p.mesh, 1, false), stretch = Math.cbrt((sx * sy * sz) || 1) ** 2;
      b.area = Math.max(1e-12, probe.area * stretch * p.many) * (p.tone === 4 ? 0.5 : 1) * (p.weight || 1);
      // the more of it there is beside the rest, the more it may need; what is first or alone may need it all
      const all = bodies.reduce((s, o) => s + (o.dies ? 0 : o.area || 0), 0);
      count = Math.round(Math.min(p.lay ? 16000 : motes, Math.max(p.least || 3000, 1.6 * motes * Math.sqrt(b.area / all))));
      // a plain thing is known by its corners; the ground is not, and nor is anything everything else stands on
      const wide = p.mesh.open && !bodies.some((o) => o !== b && !o.p.joint && o.r * 1.6 > extent(p.mesh).r * Math.max(sx, sy, sz));
      b.lies = S.lie(p.mesh, within ? count * CHOICE : count, !p.mesh.light && !p.mesh.wild && !wide);
    } else count = p.dots ? p.dots.count : Math.round(Math.min(9000, 2600 * p.share));
    b.count = count;
    b.pos = new Float32Array(count * 3); b.nor = new Float32Array(count * 3); b.of = new Float32Array(count * 3);
    if (p.flow) b.seeds = Float32Array.from({ length: count * 3 }, Math.random);
    const names = p.mesh && p.mesh.names || [];
    const near = p.mesh && within ? nearer(b) : null;
    for (let k = 0; k < count; k++) {
      b.of[k * 3] = near ? near[k] : p.many > 1 ? Math.floor(Math.random() * p.many) : 0; b.of[k * 3 + 1] = 1; b.of[k * 3 + 2] = -1;
      if (p.mesh && p.mesh.light) { const t = b.lies.tri[k] * 3, x = b.lies.a[k], y = b.lies.b[k], L = p.mesh.light, I = p.mesh.idx; b.of[k * 3 + 1] = L[I[t]] * (1 - x - y) + L[I[t + 1]] * x + L[I[t + 2]] * y; }
      if (names.length) { let lo = 0, hi = names.length; while (lo < hi) { const m = (lo + hi) >> 1; if (names[m][0] <= b.lies.tri[k]) lo = m + 1; else hi = m; } b.of[k * 3 + 2] = lo - 1; }
    }
    lay(b, clockAt);
    b.vao = gl.createVertexArray(); gl.bindVertexArray(b.vao);
    b.bufs = [b.pos, b.nor, b.of].map((d, k) => { const x = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, x); gl.bufferData(gl.ARRAY_BUFFER, d, k < 2 && (p.lay || !p.mesh) ? gl.DYNAMIC_DRAW : gl.STATIC_DRAW); gl.enableVertexAttribArray(k); gl.vertexAttribPointer(k, 3, gl.FLOAT, false, 0, 0); return x; });
    if (p.mesh && !p.clear) {
      b.wall = gl.createVertexArray(); gl.bindVertexArray(b.wall);
      b.wallBufs = [gl.createBuffer(), gl.createBuffer()];
      gl.bindBuffer(gl.ARRAY_BUFFER, b.wallBufs[0]); gl.bufferData(gl.ARRAY_BUFFER, p.mesh.pos, p.lay ? gl.DYNAMIC_DRAW : gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, b.wallBufs[1]); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, p.mesh.idx, gl.STATIC_DRAW);
    }
    gl.bindVertexArray(null);
    b.tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, b.tex);
    for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.NEAREST);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, 3, p.many, 0, gl.RGBA, gl.FLOAT, b.slots);
    // where it comes from is where kin's flock is, as far off as what it is becoming
    b.from = kin ? back(...kin.at()) : goal.p; b.fromR = cam.d * 0.05;
    Object.assign(b, extent(p.mesh || b));
    if (p.mesh && p.mesh.open && b.half[1] * 5 < b.half[0] && b.half[1] * 5 < b.half[2] && !bodies.some((o) => o !== b && o.r > b.r)) b.edge = [b.mid[0] * sx + b.slots[9], b.mid[2] * sz + b.slots[11], Math.min(b.half[0] * sx, b.half[2] * sz)];
    if (b.edge && within && !foot) { foot = S.top(p.mesh, b.slots, p.many); const up = foot(within[0], within[2]); for (const at of [within, goal.p, cam.p]) at[1] += up; }
    if (b.edge) b.area *= 0.3;     // what everything stands on is quieter than what stands on it
    if (!theirs && !p.way && !p.later) fit();
    there();
    wake();
    return b;
  }
  function extent({ pos }) {
    const lo = [1 / 0, 1 / 0, 1 / 0], hi = [-1 / 0, -1 / 0, -1 / 0];
    for (let k = 0; k < pos.length; k += 3) for (let h = 0; h < 3; h++) { const v = pos[k + h]; if (v < lo[h]) lo[h] = v; if (v > hi[h]) hi[h] = v; }
    return { mid: lo.map((v, h) => (v + hi[h]) / 2), half: lo.map((v, h) => (hi[h] - v) / 2), r: Math.hypot(...lo.map((v, h) => hi[h] - v)) / 2 };
  }
  // where its motes are on it now: once for what holds still, each time for what changes its form
  function lay(b, t) {
    const { p, pos, nor } = b;
    if (p.mesh) {
      if (p.lay) p.lay(p.mesh.pos, { t, i: 0, n: p.many, u: 0, v: 0 });
      const { tri, a, b: c } = b.lies, P = p.mesh.pos, N = p.mesh.nor, I = p.mesh.idx;
      for (let k = 0; k < b.count; k++) {
        const f = tri[k] * 3, A = I[f] * 3, B = I[f + 1] * 3, C = I[f + 2] * 3, y = a[k], z = c[k], x = 1 - y - z, o = k * 3;
        for (let h = 0; h < 3; h++) pos[o + h] = P[A + h] * x + P[B + h] * y + P[C + h] * z;
        if (p.lay) { const ux = P[B] - P[A], uy = P[B + 1] - P[A + 1], uz = P[B + 2] - P[A + 2], vx = P[C] - P[A], vy = P[C + 1] - P[A + 1], vz = P[C + 2] - P[A + 2], nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, l = Math.hypot(nx, ny, nz) || 1; nor[o] = nx / l; nor[o + 1] = ny / l; nor[o + 2] = nz / l; }
        else for (let h = 0; h < 3; h++) nor[o + h] = N[A + h] * x + N[B + h] * y + N[C + h] * z;
      }
    } else if (p.flow) {
      const e = { t, i: 0, n: p.many, u: 0, v: 0 };
      if (!b.line || p.flow.moves) b.line = p.flow.along(e);
      const L = b.line, last = L.length - 1, r = p.flow.r.at(e); b.gone = (b.gone || 0) + (t - (b.was ?? t)) * p.flow.speed.at(e); b.was = t;
      for (let k = 0; k < b.count; k++) {
        const s = k * 3, u = (b.seeds[s] + b.gone) % 1, x = (u < 0 ? u + 1 : u) * last, i = Math.min(last - 1, Math.floor(x)), f = x - i, A = L[i], B = L[i + 1], th = b.seeds[s + 1] * 6.2832, w = Math.sqrt(b.seeds[s + 2]) * r, c = Math.cos(th) * w, d = Math.sin(th) * w;
        for (let h = 0; h < 3; h++) pos[s + h] = A.p[h] + (B.p[h] - A.p[h]) * f + A.side[h] * c + A.up[h] * d;
      }
    } else { const e = { t, i: 0, n: b.count, u: 0, v: 0 }; for (let k = 0; k < b.count; k++) { e.i = k; e.u = S.rand(k); e.v = S.rand(k, 7); const q = p.dots.place(e); pos[k * 3] = q[0]; pos[k * 3 + 1] = q[1]; pos[k * 3 + 2] = q[2]; } }
  }
  function free(b) { if (b.p.joint) return; for (const x of [...b.bufs, ...(b.wallBufs || [])]) gl.deleteBuffer(x); gl.deleteVertexArray(b.vao); if (b.wall) gl.deleteVertexArray(b.wall); gl.deleteTexture(b.tex); }
  function leave(name, before = 1 / 0) {
    const out = (b) => !b.dies && b.turn < before && same(b.p.part, name);
    if (replays) { for (const b of bodies.filter(out)) free(b); bodies = bodies.filter((b) => !out(b)); } else for (const b of bodies) if (out(b)) b.dies = now();
    wake();
  }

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
  function bounds(list, t = clockAt) {
    const at = [], lo = [1 / 0, 1 / 0, 1 / 0], hi = [-1 / 0, -1 / 0, -1 / 0];
    for (const b of list) {
      if (b.p.joint) continue;
      const s = stood(b, t).slots, each = Math.max(1, Math.floor(b.count / Math.max(24, Math.min(500, 16000 / list.length))));
      for (let k = 0; k < b.count; k += each) {
        const o = b.of[k * 3] * 12, x = b.pos[k * 3], y = b.pos[k * 3 + 1], z = b.pos[k * 3 + 2], q = [0, 1, 2].map((h) => s[o + h] * x + s[o + 3 + h] * y + s[o + 6 + h] * z + s[o + 9 + h]);
        at.push(q); for (let h = 0; h < 3; h++) { lo[h] = Math.min(lo[h], q[h]); hi[h] = Math.max(hi[h], q[h]); }
      }
    }
    if (!at.length) return null;
    const mid = lo.map((v, h) => (v + hi[h]) / 2);
    let wide = 0; for (const q of at) wide = Math.max(wide, Math.hypot(q[0] - mid[0], q[2] - mid[2]));
    const tall = (hi[1] - lo[1]) / 2;
    return { mid, wide, tall, at, r: Math.hypot(wide, tall) || 1 };
  }
  // how far off all of that is in view, whichever way it is turned
  function reach({ wide, tall, mid, at }) {
    level = level || LEVEL();
    const up = Math.tan(SIGHT), across = up * innerWidth / level.tall;
    if (at) {
      let far = 0;
      for (let turn = 0; turn < 12; turn++) {
        const { x, y, z } = see({ yaw: turn * Math.PI / 6, pitch: goal.pitch });
        for (const q of at) { const v = S.sub(q, mid); far = Math.max(far, S.dot(v, z) + Math.max(Math.abs(S.dot(v, y)) / up, Math.abs(S.dot(v, x)) / across)); }
      }
      return far * 1.06;
    }
    return Math.max(tall / up + wide * 0.75, wide / across + wide * 0.5, Math.hypot(wide * 0.45, tall) / up + wide * 0.3) * 1.04;
  }
  function fit() {
    // what is loose (a sky of stars, a spray) is round what they came to see, never what it is fitted to
    const live = bodies.filter((b) => !b.dies && !b.p.way), firm = live.filter((b) => b.p.mesh), stood_ = firm.filter((b) => !b.edge), all = bounds(stood_.length ? stood_ : firm.length ? firm : live);     // nor to the ground or sea under it if (!all) return;
    level = LEVEL(); if (within) { goal.r = cam.r = all.r; whole = reach(all); return; }
    goal.p = all.mid; goal.r = all.r; goal.d = whole = reach(all);
    if (!(cam.r > all.r * 0.02 && cam.r < all.r * 50)) { cam.p = [...goal.p]; cam.d = goal.d * 1.35; }
    cam.r = all.r;
  }
  // which part, or which named piece of one, goes by a name; the nearest to it when none is quite that
  const words = (s) => String(s || "").toLowerCase().split(/[^a-z0-9\u00c0-\uffff]+/).filter(Boolean).map((w) => (w.length > 3 ? w.replace(/s$/, "") : w));
  function finds(name) {
    const want = words(name); if (!want.length) return [];
    const live = bodies.filter((b) => !b.dies && !b.p.way), all = [...live.map((b) => ({ b, k: -1, name: b.p.part })), ...live.flatMap((b) => (b.p.mesh && b.p.mesh.names || []).map((n, k) => ({ b, k, name: n[1] }))).filter((x) => x.name)].map((x) => ({ ...x, has: words(x.name) }));
    const some = (which) => { const l = all.filter(which); return l.length ? l : null; };
    return some((x) => x.has.join(" ") === want.join(" ")) || some((x) => want.every((w) => x.has.includes(w))) || (some((x) => x.has.every((w) => want.includes(w))) || []).slice(0, 1);
  }
  const find = (name) => finds(name)[0] || null;
  function piece(b, k) {                    // where one named piece of a surface is, and how large
    const m = b.p.mesh, from = m.names[k][0] * 3, to = (m.names[k + 1] ? m.names[k + 1][0] * 3 : m.idx.length), lo = [1 / 0, 1 / 0, 1 / 0], hi = [-1 / 0, -1 / 0, -1 / 0], s = b.slots;
    for (let f = from; f < to; f++) { const v = m.idx[f] * 3; for (let h = 0; h < 3; h++) { const q = s[h] * m.pos[v] + s[3 + h] * m.pos[v + 1] + s[6 + h] * m.pos[v + 2] + s[9 + h]; lo[h] = Math.min(lo[h], q); hi[h] = Math.max(hi[h], q); } }
    return { mid: lo.map((v, h) => (v + hi[h]) / 2), wide: Math.hypot(hi[0] - lo[0], hi[2] - lo[2]) / 2, tall: (hi[1] - lo[1]) / 2 };
  }
  const where = (it) => (it.k < 0 ? bounds(bodies.filter((b) => !b.dies && partOf(b, it.name))) : piece(it.b, it.k));
  // all of these in view together
  // what they stand on or in is all round them: it is not turned to, nor coloured from end to end
  const about = (at) => !!within && Math.hypot(at.mid[0] - goal.p[0], at.mid[2] - goal.p[2]) < at.wide;
  function facing(at) {
    if (about(at)) return;
    const to = S.sub(at.mid, goal.p), yaw = Math.atan2(-to[0], -to[2]), off = yaw - goal.yaw;
    goal.yaw += Math.atan2(Math.sin(off), Math.cos(off)); goal.pitch = S.clamp(-Math.atan2(to[1], Math.hypot(to[0], to[2])), -0.6, 0.6);
  }
  function around(its) {
    const all = its.map(where).filter(Boolean); if (!all.length) return;
    if (within) return facing(all[0]);
    const lo = [0, 1, 2].map((h) => Math.min(...all.map((a) => a.mid[h] - (h === 1 ? a.tall : a.wide)))), hi = [0, 1, 2].map((h) => Math.max(...all.map((a) => a.mid[h] + (h === 1 ? a.tall : a.wide))));
    goal.p = lo.map((v, h) => (v + hi[h]) / 2); goal.d = Math.min(whole, Math.max(reach({ wide: Math.max(hi[0] - lo[0], hi[2] - lo[2]) / 2, tall: (hi[1] - lo[1]) / 2 }) * 1.5, goal.r * 0.05));
  }
  function show(name, closer = true) {
    const it = find(name); if (!it) return false;
    lit = holds(it.name) || about(where(it)) || (it.k < 0 && bodies.length === 1) ? null : [it];
    if (closer) {
      const at = where(it);
      if (at && within) facing(at);
      else if (at) { goal.p = at.mid; if (it.b.p.mark) { goal.d = Math.min(whole, whole * 0.45); return wake(), true; } goal.d = Math.min(whole, Math.max(reach(at) * 2.1, goal.r * 0.05)); }
    }
    wake();
    return true;
  }
  // what holds all the rest is never brought out: it would only cover it
  const holds = (name) => { const b = bodies.find((o) => !o.dies && !o.p.joint && same(o.p.part, name)); return !!b && b.p.clear && !b.p.later && bodies.length > 3 && bounds([b]).r > goal.r * 0.7; };
  // lit is what is brought out: [{b, k: which named piece of it or -1 for the whole, name}]
  const isLit = (b) => !!lit && lit.some((x) => (x.k < 0 ? partOf(b, x.name) : x.b === b));

  // ---- what they can do with it ----
  // once it stands there it drifts a little, so it is plainly a thing with a far side. The first times, motes of the flock
  // also become an arrow for each way it can be moved, as it moves that way; each is shown until they have done it themselves
  const WAYS = { turn: 2.4, tip: 1.8, near: 1.8 }, still = matchMedia("(prefers-reduced-motion: reduce)");     // how long each is shown for
  const known = () => { try { return JSON.parse(localStorage.getItem("kin-ways")) || {}; } catch (_) { return {}; } };
  const learnt = (way) => { if (!known()[way]) localStorage.setItem("kin-ways", JSON.stringify({ ...known(), [way]: true })); };
  let ways = null, sway = { yaw: 0, pitch: 0, d: 1 };     // ways: {left: those still to show, at: when that began, from: when it first stood there}
  const arrow = (along, r, name) => {
    const [a, b, c, d] = [along[0], along[1], along[along.length - 2], along[along.length - 1]], tip_ = (p, q) => S.add(p, S.unit(S.sub(p, q)), r * 9);
    return [[along, r], [[a, tip_(a, b)], [r * 3.4, 0]], [[d, tip_(d, c)], [r * 3.4, 0]]].map(([line, w]) => { const p = S.part({ part: `way ${name}`, shape: "tube", along: line, r: w, tone: "accent", clear: true }); p.mesh.nor.fill(0); return { ...p, way: name, weight: 6 }; });     // it faces nowhere, so no light falls on it: it is evenly bright
  };
  // each lies about what is in view, where it is seen whatever its size: one round its foot, one over its side, one at its shoulder
  function point(name) {
    const up = goal.d * Math.tan(SIGHT) * 0.9, side = up * innerWidth / level.tall * 0.85, firm = bodies.filter((b) => !b.dies && b.p.mesh && !b.p.way), wide = Math.min(side, up * 1.5, (bounds(firm) || { wide: up }).wide * 1.12);
    const { x } = see(cam), y = [0, 1, 0], z = S.cross(x, y), sin = Math.sin(cam.pitch), cos = Math.cos(cam.pitch), line = (n, f) => Array.from({ length: n }, (_, k) => f(k / (n - 1) * 2 - 1));
    const at = (a, b, c) => S.add(S.add(S.add(goal.p, x, a), y, b), z, c), foot = (sin * wide - up * (1 - wide * cos / goal.d)) / Math.max(0.3, cos);
    const made = name === "turn" ? line(17, (u) => at(Math.sin(u * 0.75) * wide, foot, Math.cos(u * 0.75) * wide))
      : name === "tip" ? line(13, (u) => at(Math.min(side, wide * 1.12), Math.sin(u * 0.8) * up * 0.6, Math.cos(u * 0.8) * up * 0.6))
      : line(2, (u) => at(-wide * 0.98 - u * up * 0.1, (0.62 + u * 0.1) * up, 0));
    for (const p of arrow(made, goal.d * 0.0022, name)) add(p).born -= 0.6;
  }
  const hush = () => { for (const b of bodies) if (b.p.way && !b.dies) b.dies = now(); };
  function drift(at) {
    if (theirs || waiting || !bodies.length) {
      if (theirs) { goal.yaw += sway.yaw; goal.pitch += sway.pitch; goal.d *= sway.d; }
      if (theirs && ways && ways.left.length) { ways.left = []; hush(); }
      sway = { yaw: 0, pitch: 0, d: 1 }; return false;
    }
    if (!ways) {
      if (bodies.some((b) => !b.dies && at - b.born < 1.7)) return true;
      const done = known(); ways = { left: Object.keys(WAYS).filter((w) => !done[w] && !(within && w === "near")), at, from: at }; for (const w of ways.left) point(w);
    }
    let since = at - ways.at - 0.9;
    for (const name of ways.left) {
      const u = Math.max(0, since / WAYS[name]);
      if (u < 1) { const go = still.matches ? 0 : Math.sin(u * 2 * Math.PI); sway = { yaw: name === "turn" ? -0.3 * go : 0, pitch: name === "tip" ? 0.18 * go : 0, d: name === "near" ? 1 - 0.14 * go : 1 }; return true; }
      since -= WAYS[name];
    }
    if (ways.left.length) { ways.left = []; ways.from = at; hush(); }
    // less and less, until it rests
    const s = at - ways.from, much = still.matches ? 0 : 0.13 * Math.max(0, 1 - s / 45);
    sway = { yaw: -much * Math.sin(s * 0.42), pitch: much * 0.25 * Math.sin(s * 0.31), d: 1 };
    return much > 0;
  }

  // ---- going about ----
  function settle(dt) {
    const to = { yaw: goal.yaw + sway.yaw, pitch: S.clamp(goal.pitch + sway.pitch, high ? 0.02 : -1.5, 1.5), d: goal.d * sway.d };
    const by = 1 - Math.exp(-dt * 5.5); let far = 0;
    for (let h = 0; h < 3; h++) { const d = goal.p[h] - cam.p[h]; cam.p[h] += d * by; far += Math.abs(d) / cam.d; }
    for (const k of ["yaw", "pitch"]) { const d = to[k] - cam[k]; cam[k] += d * by; far += Math.abs(d); }
    const d = Math.log(to.d / cam.d); cam.d *= Math.exp(d * by); far += Math.abs(d);
    if (high) { const e = eye(cam), floor = high(e[0], e[2]) + Math.max(2, goal.r * 0.002); if (e[1] < floor) cam.p[1] += floor - e[1]; }
    return far > 0.0008;
  }
  const keys = new Set();
  function walk(dt) {
    if (!keys.size) return false;
    const go = (keys.has("ArrowUp") ? 1 : 0) - (keys.has("ArrowDown") ? 1 : 0), turn = (keys.has("ArrowLeft") ? 1 : 0) - (keys.has("ArrowRight") ? 1 : 0), z = way(goal), f = Math.max(goal.d * 0.7, goal.r * 0.04) * dt * go, l = Math.hypot(z[0], z[2]) || 1;
    // turned from where they stand, not round what they look at
    const at = eye(goal); goal.yaw += turn * dt * 1.1; const to = S.sub(at, S.add([0, 0, 0], way(goal), goal.d)); goal.p = to;
    goal.p[0] -= z[0] / l * f; goal.p[2] -= z[2] / l * f;
    if (within && foot) goal.p[1] = foot(goal.p[0], goal.p[2]) + stature;
    theirs = true; if (go) learnt("near"); if (turn) learnt("turn");
    return true;
  }

  let inked = 0;
  function frame() {
    if (asleep) return;
    const at = now(), dt = Math.min(0.1, at - last || 0.016); last = at;
    clockAt += dt * pace;
    const went = walk(dt), drifts = drift(at), swings = settle(dt);
    let live = went || swings || drifts;
    bodies = bodies.filter((b) => { if (b.dies && at - b.dies > 1) { free(b); return false; } return true; });
    for (const b of bodies) {
      if (at - b.born < 2 || b.dies) live = true;
      if (b.p.joint || !moving(b) || pace === 0) continue;
      live = true;
      stood(b, clockAt);
      gl.bindTexture(gl.TEXTURE_2D, b.tex); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 3, b.p.many, gl.RGBA, gl.FLOAT, b.slots);
      if (b.p.lay || !b.p.mesh) {
        lay(b, clockAt);
        gl.bindBuffer(gl.ARRAY_BUFFER, b.bufs[0]); gl.bufferSubData(gl.ARRAY_BUFFER, 0, b.pos);
        if (b.p.lay) { gl.bindBuffer(gl.ARRAY_BUFFER, b.bufs[1]); gl.bufferSubData(gl.ARRAY_BUFFER, 0, b.nor); if (b.wall) { gl.bindBuffer(gl.ARRAY_BUFFER, b.wallBufs[0]); gl.bufferSubData(gl.ARRAY_BUFFER, 0, b.p.mesh.pos); } }
      }
    }
    if (at - inked > 0.25) { inked = at; inks(); }     // kin's own colours fade from one to the next, and this with them
    draw(at);
    told(at);
    // a Mac that cannot keep up is given fewer motes, never a slower thing
    slow = slow * 0.95 + (dt > 0.03 ? 0.05 : 0); if (slow > 0.6 && thin > 0.3) { thin *= 0.8; slow = 0; }
    if (live || step >= 0 || at < fading) requestAnimationFrame(frame); else asleep = true;
  }
  function wake() { if (!id || !asleep) return; asleep = false; last = now(); requestAnimationFrame(frame); }

  function draw(at) {
    const dpr = Math.min(2, devicePixelRatio || 1), W = Math.round(innerWidth * dpr), H = Math.round(innerHeight * dpr);
    if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
    const l = lens(), s = see(cam), e = eye(cam), M = new Float32Array([s.x[0], s.y[0], s.z[0], s.x[1], s.y[1], s.z[1], s.x[2], s.y[2], s.z[2]]), far = cam.d + goal.r * 6;
    gl.viewport(0, 0, W, H); gl.depthMask(true); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    const common = ({ p, at: u }) => { gl.useProgram(p); gl.uniformMatrix3fv(u.uSee, false, M); gl.uniform3fv(u.uEye, e); gl.uniform4f(u.uLens, l.x, l.y, 0, l.up); gl.uniform1f(u.uFar, far); gl.uniform1i(u.uSlots, 0); };
    // what is solid first, unseen, so that motes behind it stay behind it
    common(walls); gl.colorMask(false, false, false, false);
    for (const b of bodies) if (b.wall && !b.dies && at - b.born > 1.2) { gl.bindTexture(gl.TEXTURE_2D, b.tex); gl.bindVertexArray(b.wall); gl.drawElementsInstanced(gl.TRIANGLES, b.p.mesh.idx.length, gl.UNSIGNED_INT, 0, b.p.many); }
    gl.colorMask(true, true, true, true); gl.depthMask(false);
    common(points); const u = points.at, others = lit && bodies.some((b) => !b.dies && isLit(b));
    gl.uniform1f(u.uNow, at % 1e4); gl.uniform1f(u.uDpr, dpr); gl.uniform1f(u.uR, goal.r); gl.uniform1f(u.uDark, tones.dark ? 1 : 0); gl.uniform1f(u.uDist, within ? Math.max(cam.d, goal.r * 0.3) : cam.d);  gl.uniform1f(u.uOthers, others ? 1 : 0); gl.uniform1f(u.uAmid, within ? 1 : 0); gl.uniform3fv(u.uLitInk, tones.list[3]); gl.uniform1f(u.uSize, motes > MOTES ? 1.15 : 1.4);
    // as many motes as there is room to see: the nearer it is the more, so there is always more in it as they go in
    const px = l.y * innerHeight / 2; let total = 0;
    for (const b of bodies) if (b.p.mesh) { const s = b.slots, o = 0, m = b.mid, near = Math.max(cam.d * 0.12, b.p.many > 1 ? cam.d : Math.hypot(...[0, 1, 2].map((h) => s[o + h] * m[0] + s[o + 3 + h] * m[1] + s[o + 6 + h] * m[2] + s[o + 9 + h] - e[h])) - b.r * 0.5); b.wants = Math.max(120, b.area * (px / near) ** 2 * (b.p.clear ? THICK * 0.45 : THICK) * (others && isLit(b) ? 5 : 1)); total += Math.min(b.wants, b.count); }
    const enough = Math.min(1, motes * thin / total);
    for (const b of bodies) {
      if (b.p.joint) continue;
      const n = b.p.mesh ? Math.min(b.count, Math.round(b.wants * enough)) : b.count;
      gl.uniform1f(u.uBorn, b.born % 1e4); gl.uniform1f(u.uDies, b.dies ? b.dies % 1e4 : 0); gl.uniform3fv(u.uFrom, b.from); gl.uniform1f(u.uFromR, b.fromR); gl.uniform3fv(u.uMid, goal.p);
      gl.uniform1f(u.uClear, b.p.clear ? 1 : 0); gl.uniform1f(u.uOpen, b.p.clear ? 0 : 1); const mine = isLit(b); gl.uniform1f(u.uStrong, mine ? 1 : 0); const some = mine && !lit.some((x) => x.k < 0 && same(x.name, b.p.part)) ? lit.filter((x) => x.b === b).slice(0, 12).map((x) => x.k) : []; gl.uniform1i(u.uLitMany, some.length); if (some.length) gl.uniform1fv(u["uLitNames[0]"], some);
      const land = round && !b.p.way, [X, Z, R] = land ? [0, 0, round] : b.edge || [0, 0, 0]; gl.uniform4f(u.uRound, X, Z, R, land ? 1 : 0);
      gl.uniform3fv(u.uInk, tones.list[b.p.tone]);
      gl.bindTexture(gl.TEXTURE_2D, b.tex); gl.bindVertexArray(b.vao); gl.drawArrays(gl.POINTS, 0, n);
    }
    gl.bindVertexArray(null);
  }

  // ---- what is under the pointer ----
  function under(px, py) {
    const from = eye(cam), w = sight(px, py), hits = [];
    for (const b of bodies) {
      if (b.dies || !b.p.mesh || b.p.way) continue;
      const s = stood(b, clockAt).slots;
      for (let i = 0; i < b.p.many; i++) {
        const o = i * 12, X = [s[o], s[o + 1], s[o + 2]], Y = [s[o + 3], s[o + 4], s[o + 5]], Z = [s[o + 6], s[o + 7], s[o + 8]], q = [0, 1, 2].map((h) => X[h] * b.mid[0] + Y[h] * b.mid[1] + Z[h] * b.mid[2] + s[o + 9 + h]);
        const r = b.r * Math.max(Math.hypot(...X), Math.hypot(...Y), Math.hypot(...Z)), c = S.sub(q, from), along = S.dot(c, w); if (S.dot(c, c) - along * along > r * r || along < -r) continue;
        const yz = S.cross(Y, Z), zx = S.cross(Z, X), xy = S.cross(X, Y), d = S.dot(X, yz); if (Math.abs(d) < 1e-18) continue;
        const inside = (v) => [S.dot(v, yz) / d, S.dot(v, zx) / d, S.dot(v, xy) / d], hit = S.meets(b.p.mesh, inside(S.sub(from, [s[o + 9], s[o + 10], s[o + 11]])), inside(w), 1 / 0);
        if (hit) hits.push({ b, far: hit.far, tri: hit.tri, r });
      }
    }
    hits.sort((a, c) => a.far - c.far);
    if (!hits.length) return null;
    // through what is clear to what is in it; the smallest of those is what they mean
    const first = hits.findIndex((h) => !h.b.p.clear), seen = first < 0 ? hits : hits.slice(0, first + 1), it = seen.reduce((a, c) => (c.r < a.r * 0.8 ? c : a));
    const piece_ = S.named(it.b.p.mesh, it.tri);
    const at = S.add(from, w, it.far);
    // on a scan, the nearest of the places it has a name for
    if (it.b.p.mesh.light && !piece_) { let near = null, far = it.r * 0.22; for (const b of bodies) if (b.p.mark && !b.dies) { const s = stood(b, clockAt).slots, d = Math.hypot(s[9] - at[0], s[10] - at[1], s[11] - at[2]); if (d < far) { far = d; near = b; } } if (near) return { name: near.p.part, says: near.p.says, at }; }
    return { name: piece_ || it.b.p.part, says: piece_ ? "" : it.b.p.says, at };
  }

  // ---- by hand ----
  let held = null, looked = 0;
  canvas.addEventListener("pointerdown", (ev) => { if (!id || ev.button) return; held = { x: ev.clientX, y: ev.clientY, yaw: goal.yaw, pitch: goal.pitch, far: 0 }; canvas.setPointerCapture(ev.pointerId); });
  canvas.addEventListener("pointermove", (ev) => {
    if (!id) return;
    if (held) {
      const x = ev.clientX - held.x, y = ev.clientY - held.y; held.far = Math.max(held.far, Math.hypot(x, y));
      if (held.far > 4) { theirs = true; if (Math.abs(x) > 60) learnt("turn"); if (Math.abs(y) > 60) learnt("tip"); goal.yaw = held.yaw - x * 0.0065; goal.pitch = S.clamp(held.pitch + y * 0.005, high ? 0.02 : -1.5, 1.5); tip.classList.remove("on"); room.classList.add("held"); wake(); }
      return;
    }
    if (now() - looked < 0.06) return;
    looked = now();
    const it = under(ev.clientX, ev.clientY);
    tip.classList.toggle("on", !!it); if (it) { tip.textContent = it.name; tip.style.transform = `translate(${Math.min(ev.clientX + 16, innerWidth - 180)}px, ${ev.clientY - 10}px)`; }
  });
  const letGo = (ev) => {
    if (!held) return;
    const pressed = held.far <= 4; held = null; room.classList.remove("held");
    if (!pressed || ev.type !== "pointerup") return;
    const it = under(ev.clientX, ev.clientY);
    steps = []; step = -1;
    if (!it) { lit = null; vow.space_pressed(id, "").catch(() => {}); return wake(); }
    show(it.name, false); say(it.says || it.name[0].toUpperCase() + it.name.slice(1));
    vow.space_pressed(id, it.name).catch(() => {});
  };
  canvas.addEventListener("pointerup", letGo); canvas.addEventListener("pointercancel", letGo);
  canvas.addEventListener("pointerleave", () => tip.classList.remove("on"));
  // twice on a part goes to it
  canvas.addEventListener("dblclick", (ev) => { const it = id && under(ev.clientX, ev.clientY); if (it) { theirs = true; show(it.name); } });
  let toward = null, towardAt = 0;
  canvas.addEventListener("wheel", (ev) => {
    if (!id) return;
    ev.preventDefault();
    if (now() - towardAt > 0.35) { const it = under(ev.clientX, ev.clientY); toward = it && it.at; }
    towardAt = now(); theirs = true; learnt("near");
    const by = Math.exp(S.clamp(ev.deltaY, -60, 60) * (ev.ctrlKey ? 0.012 : 0.0032)), least = goal.r * 0.004;
    if (by < 1 && toward) goal.p = goal.p.map((v, h) => S.mix(v, toward[h], 1 - by));
    if (by < 1 && goal.d * by < least) goal.p = S.add(goal.p, way(goal), -goal.r * 0.02 * (1 - by) * 10); else goal.d = Math.min(goal.d * by, whole * 3);
    if (!ev.ctrlKey) goal.yaw += S.clamp(ev.deltaX, -60, 60) * 0.0025;
    wake();
  }, { passive: false });
  const ARROWS = ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"], empty = () => { const c = document.activeElement; return !c || !("value" in c ? c.value : c.isContentEditable ? c.textContent : "").trim(); };
  addEventListener("keydown", (ev) => { if (!id || !ARROWS.includes(ev.key) || ev.metaKey || ev.altKey || ev.ctrlKey || ev.shiftKey || !empty()) return; ev.preventDefault(); ev.stopImmediatePropagation(); keys.add(ev.key); wake(); }, true);
  addEventListener("keyup", (ev) => keys.delete(ev.key), true);
  addEventListener("blur", () => keys.clear());
  addEventListener("resize", () => { level = null; wake(); });

  // ---- what is said of it: its steps, one after another, each going to what it is about ----
  let step = -1, until = 0, saidAt = "";
  function say(text) { if (text === saidAt) return; saidAt = text; says.replaceChildren(...String(text).split(/(?<=\s)/).map((w, i) => { const s = Blocks.el("span", "w", w); s.style.setProperty("--i", Math.min(i, 60)); return s; })); }
  function told(at) {
    if (step < 0 || at < until || waiting || (ways && ways.left.length)) return;
    const s = steps[step];
    if (!s) { step = -1; steps = []; lit = null; if (!theirs) fit(); return; }
    step++;
    const text = String(s.step); say(text);
    lit = null;
    const go = s.go && find(s.go), on = [s.light || []].flat().flatMap(finds).filter((x) => !holds(x.name) && !about(where(x)) && !(x.k < 0 && bodies.length === 1));
    if (s.go) show(s.go, !theirs);
    if (on.length) { lit = on; if (!theirs && on.length > 1) around(go && !holds(go.name) && !on.some((x) => x.name === go.name) ? [...on, go] : on); }
    if (s.pace !== undefined) pace = S.clamp(Number(s.pace) || 0, 0, 5);
    until = at + Math.max(Number(s.seconds) || 0, 2.4 + text.length * 0.058);
  }
  says.addEventListener("click", () => { if (step >= 0) { until = 0; wake(); } });

  // ---- its lines ----
  let lost = [];                           // what could not be used since they last asked, told when kin looks back at it
  const letGo_ = (why, line) => { lost.push(`${why} ${line.slice(0, 120)}`); console.warn("a line of a space was let go:", why, line.slice(0, 120)); };
  function read(text) {
    const plain = text.trim().replace(/^[`,[\s]+|[`,\]\s]+$/g, "");
    if (!plain.startsWith("{")) return null;
    try { return JSON.parse(plain); } catch (_) { try { return JSON.parse(S.closed(S.quoted(plain))); } catch (e) { letGo_("could not be read:", plain); return null; } }
  }
  // one line, as it comes: a part, a real file or place, a step to tell, or how it is seen. One that cannot be read is let go
  async function take(text) {
    let g = read(text); if (!g) return;
    try {
      if (g.again) return void turnNo++;
      if (g.let) return void S.lets(g.let);
      if (g.step) return void (replays || steps.push(typeof g.step === "object" ? g.step : g));
      if (g.remove) return leave(String(g.remove));
      if (g.view) return view({ ...g, ...g.view });
      if (g.pace !== undefined && !g.part) { pace = S.clamp(Number(g.pace) || 0, 0, 5); return wake(); }
      if (g.find) return await find3D(g, text);
      if (g.place) { credit("© OpenStreetMap contributors"); return await place(g, text); }
      if (g.scan) { credit("Smithsonian"); return await scan(g); }
      if (g.file) { credit(String(g.file).includes("humanatlas.io") ? "Human Reference Atlas, CC BY 4.0" : "Smithsonian"); return await real(g); }
      if (g.ground && indoors) return;
      if (g.ground) { const p = { ...surface(String(g.ground), S.land(S.clamp(Number(g.hills) || 0, 0, 1), unit()), { says: g.says }) }; leave(p.part, turnNo); earth = p.part; return void add(p, g); }
      if (g.path) return path(g);
      if (!g.thing && g.part && g.is && !g.shape) g = { ...g, thing: g.part };
      if (g.thing) {
        const was = !g.is && !g.made && bodies.find((b) => !b.dies && b.given && b.given.thing && same(b.p.part, String(g.thing)));
        if (was) g = { ...was.given, ...g };
        g = wheeling(g);
        if (within && !g.where && !g.at && !g.in) g = { ...g, where: earth || indoors ? "ahead, middle" : "round them" };     // not said where: they are inside the first of it
        const root = put(S.part({ part: String(g.thing), says: g.says, at: g.at, turn: g.turn, size: g.size, many: g.many, on: g.on, in: g.in }), g);
        if (Array.isArray(g.made)) return thing(g, root);
        return void makes.push(make(g, text.trim(), root));
      }
      if (!g.part && !g.shape) return;
      // a part named again with no shape is the one that is there with these changed
      const was = !g.shape && bodies.filter((b) => !b.dies && b.turn < turnNo && same(b.p.part, String(g.part)));
      const made = was && was.length ? was.map((b) => ({ ...b.given, ...g })) : [g];
      const ready = made.map((m) => [m.mesh ? { ...S.part({ ...m, shape: "box" }), mesh: m.mesh } : S.part(m), m]);
      leave(ready[0][0].part, turnNo);
      for (const [p, m] of ready) add(put(p, m), m);
    } catch (e) { letGo_(String(e && e.message || e), text); }
  }
  // each thing in it is modelled by a question of its own while the rest is still being written (ADR 0093), a few at a time.
  // One that comes to nothing is asked for again; its place is kept for it meanwhile
  const AT_ONCE = 6, waits = [];
  let makes = [], making = 0;
  async function make(g, line, root) {
    const mine = id, ask = () => vow.space_make(mine, JSON.stringify(g));
    if (making >= AT_ONCE) await new Promise((r) => waits.push(r)); else making++;
    try {
      for (let k = 0; k < 3 && id === mine; k++) {
        if (k) await new Promise((r) => setTimeout(r, 1500 * k));
        let said = "";
        const job = await first(Number(await ask()), ask, (piece) => { said += piece; }, () => id !== mine, 6000);
        vow.space_drop(job).catch(() => {});
        const made = said.split(NEXT).map((l) => l.trim() && read(l)).filter((l) => l && (l.part || l.let));
        if (id !== mine || !made.some((l) => l.part)) continue;
        try { thing({ ...g, made }, root); } catch (e) { letGo_(String(e.message), line); continue; }
        return [line, JSON.stringify({ ...g, made })];
      }
    } finally { const next = waits.shift(); if (next) next(); else making--; }
  }
  // all of them are up: kept with it, so they are never made twice
  async function madeAll(mine) { for (const it of await Promise.all(makes.splice(0))) if (it && id === mine) await vow.space_found(mine, ...it); }
  // a thing from lines of its own: {thing, at, turn, size, many, on, says, made: [its parts]}
  const ALL = 6000;                        // how many of any one part there may be, in all of them
  // what is round and flat (a wheel, a gear, a propeller) turns about the way it is thin, whichever way it was told to
  function wheeling(g) {
    const s = Array.isArray(g.size) && g.size.map(Number), thin = s && s.indexOf(Math.min(...s)), [a, b] = s ? s.filter((_, h) => h !== thin) : [];
    if (!s || s.length !== 3 || !(s[thin] < 0.5 * Math.min(a, b)) || Math.max(a, b) > 1.3 * Math.min(a, b) || !Array.isArray(g.turn)) return g;
    const goes = [0, 1, 2].filter((h) => { try { return S.sum(g.turn[h] ?? 0).of.includes("t"); } catch (_) { return false; } });
    if (goes.length !== 1 || goes[0] === thin) return g;
    const turn = [0, 1, 2].map((h) => g.turn[h] ?? 0); [turn[thin], turn[goes[0]]] = [turn[goes[0]], turn[thin]];
    return { ...g, turn };
  }
  function thing(g, root) {
    const name = String(g.thing), called = (n) => (words(name).every((w) => words(n).includes(w)) ? String(n) : `${name} ${n}`);
    leave(name, turnNo); for (const b of bodies) if (!b.dies && b.turn < turnNo && partOf(b, name)) b.dies = now();
    const its = S.own(() => g.made.flatMap((m) => {
      if (m.let) S.lets(m.let);
      if (!m.part) return [];
      const given = { ...m, part: called(m.part), in: m.in ? called(m.in) : name, on: "" };
      try { return [[S.part(given), given]]; } catch (e) { letGo_(String(e.message), JSON.stringify(m)); return []; }
    }));
    const fit = measured(name, its.map(([p]) => p), Array.isArray(g.size) ? g.size.map(Number) : null, g.where);
    if (!fit) throw new Error("nothing of it could be made");
    const most = Math.max(...its.map(([p]) => p.many)), times = Math.max(1, Math.min(root.many, Math.floor(ALL / most)));
    add({ ...root, many: times, fit: { ...fit, foot: g.where ? 1 : 0 } }, g);     // one stood somewhere is on its foot; one given a place is there by its middle
    for (const [p, given] of its) add({ ...p, each: p.many, many: p.many * times }, given);
  }
  // ---- where it stands, said in words (placing.js) ----
  let placed = [], indoors = null, earth = "";     // what stands where so far; the room it is all in, if it is; the ground
  const MOST = 70;                         // nothing in a place is larger than this many metres: what is (a planet, a mountain) is as large as it looks from there
  const unit = () => (stature || 1.7) / 1.7, spot = (name) => placed.find((s) => same(s.name, name)) || placed.find((s) => words(name).every((w) => words(s.name).includes(w)));
  function put(p, g) {
    // something solid they would be inside of, and were not said to be, stands before them
    if (!g.where && placed.length && p.mesh && !p.mesh.open && !p.clear && !p.within && !p.at.of && p.many === 1) {
      const [x, y, z] = p.at.at({}), s = p.size.at({ t: 0, i: 0, n: 1, u: 0, v: 0 }), { mid, half } = extent(p.mesh), over = (h, at) => Math.abs(within[h] - at - mid[h] * s[h]) < half[h] * Math.abs(s[h]);
      if (over(0, x) && over(2, z) && over(1, y)) g = { ...g, where: "ahead, middle" };
    }
    if (!g.where) return p;
    if (!within) view({ turn: 0, up: 0, inside: [0, 1.7, 0] });
    if (!placed.length) { const back = [within[0], within[2]]; for (const at of [within, goal.p, cam.p]) { at[0] -= back[0]; at[2] -= back[1]; } }     // all of it is laid out from where they stand
    if (!placed.length && !theirs) { goal.yaw = cam.yaw = 0; goal.pitch = cam.pitch = 0; }     // what is ahead is ahead of them, and level
    placed = placed.filter((s) => !same(s.name, p.part));
    const where = String(g.where), asked = p.size.at({ t: 0, i: 0, n: p.many, u: 0, v: 0 }).map(Math.abs), small = Math.min(1, MOST * unit() / Math.max(...asked)), size = asked.map((v) => v * small), box = p.mesh && extent(p.mesh), true_ = box ? size.map((v, h) => v * box.half[h] * 2) : size, u = unit();
    const own = typeof g.turn === "number" ? g.turn : undefined, [, rel, to] = where.match(/\b(over|across|around|round|beside|next to|by|on|in|at)\s+(?:the\s+)?(.+)$/i) || [], other = to && spot(to);
    let all;
    if (Placing.has(where, "round them|around them|encloses|surrounds")) { all = [{ x: 0, z: 0, r: 0, turn: own || 0 }]; indoors = true_; if (earth) leave(earth); }
    else if (other && /over|across|round|on|in|at/i.test(rel) && !/next/i.test(rel)) all = Array.from({ length: p.many }, (_, i) => { const a = i * 2.4, d = p.many > 1 ? other.r * 0.8 * Math.sqrt((i + 0.5) / p.many) : 0; return { x: other.x + Math.cos(a) * d, z: other.z + Math.sin(a) * d, r: 0, turn: own ?? (p.many > 1 ? i * 77 : 0) }; });
    else if (other) { const r = Placing.wide(true_), d = other.r + r + 0.3 * u; all = Array.from({ length: p.many }, (_, i) => { const a = [0.6, 2.5, 1.57, 0, 3.14, -0.7, 3.9, -1.57][i % 8], x = other.x + Math.cos(a) * d, z = other.z + Math.sin(a) * d; return { x, z, r, turn: own ?? Math.atan2(-x, -z) * 180 / Math.PI }; }); }
    else if (p.many > 1 && Placing.has(where, "row|rows|sides|line|lining|along")) all = Placing.row(placed, where, true_, u, p.many, Number(g.gap) || undefined);
    else if (p.many > 1) all = Placing.scattered(placed, where, true_, u, p.many, (k, q) => S.rand(k + p.part.length * 31, q));
    else all = Placing.one(placed, where, true_, u, own);
    if (!all.length) return p;
    if (indoors && all[0].r) for (const s of all) for (const [h, side] of [["x", 0], ["z", 2]]) { const most = Math.max(0, indoors[side] / 2 - s.r); s[h] = S.clamp(s[h], -most, most); }
    // what lies flat is stood on, and so is not in the way
    const flat = true_[1] < 0.12 * Math.max(true_[0], true_[2]) && true_[1] < u * 0.4;
    placed.push(...all.map((s) => ({ ...s, name: p.part, flat })));
    const up = (box ? (box.half[1] - box.mid[1]) * size[1] : 0) + (Number(g.up) || 0) + (flat ? 0.05 * u : 0), lean = p.turn, big = p.size;
    return { ...p, many: all.length, on: p.on || (other && /^on$/i.test(rel) ? other.name : earth && !indoors ? earth : ""), at: { at: (e) => [all[e.i].x, up * (all[e.i].by || 1), all[e.i].z], of: "" }, turn: { at: (e) => { const l = lean.at(e); return [l[0], all[e.i].turn + (own === undefined && l[1] || 0), l[2]]; }, of: lean.of }, size: { at: (e) => big.at(e).map((v) => v * small * (all[e.i].by || 1)), of: big.of } };
  }
  // a way from where they stand to a thing, or straight on into the distance
  function path(g) {
    const name = String(g.path), to = g.to && spot(String(g.to)), wide = Number(g.wide) || 1.4 * unit(), u = unit(), ground = bodies.find((b) => !b.dies && same(b.p.part, earth)), high = ground ? S.top(ground.p.mesh, ground.slots, 1) : () => 0;
    const d = to && Math.hypot(to.x, to.z) || 1, end = to && [to.x * (1 - to.r * 0.9 / d), to.z * (1 - to.r * 0.9 / d)];
    const through = to ? [[wide * 0.3, 5 * u], [0.2 * u, 0], [end[0] * 0.35 - end[1] * 0.12, end[1] * 0.35], [end[0] * 0.75 + end[1] * 0.06, end[1] * 0.75], end] : [[0, 24 * u], [0, -20 * u], [0, -68 * u]];
    leave(name, turnNo);
    add(surface(name, S.path(through, wide, high), { says: g.says, tone: g.tone }), g);
  }
  // how large it was made, by the corners of every part of it where they stand. A part that touches nothing is brought to
  // what is nearest first: a model knows what a thing has better than exactly where
  function measured(name, parts, size, stands) {
    const was = bodies, boxes = [];
    bodies = [S.part({ part: name }), ...parts].map((p) => ({ p, frames: new Float32Array(p.many * 12), slots: new Float32Array(p.many * 12), at: NaN }));
    try {
      for (const b of bodies) {
        if (!b.p.mesh) continue;
        const s = stood(b, 0).slots, P = b.p.mesh.pos, step = Math.max(3, Math.floor(P.length / 3 / 400) * 3), its = [];
        for (let i = 0; i < b.p.many; i++) { const q = []; for (let v = 0; v < P.length; v += step) for (let h = 0; h < 3; h++) q.push(s[i * 12 + h] * P[v] + s[i * 12 + 3 + h] * P[v + 1] + s[i * 12 + 6 + h] * P[v + 2] + s[i * 12 + 9 + h]); its.push(extent({ pos: q })); }
        boxes.push({ p: b.p, its });
      }
    } finally { bodies = was; }
    if (!boxes.length) return null;
    within_(boxes, size);
    settled(boxes, (p) => same(p.within, name) && !p.at.of.includes("t"));
    const { mid, half, r } = extent({ pos: boxes.flatMap(({ its }) => its.flatMap((x) => [...S.add(x.mid, x.half, -1), ...S.add(x.mid, x.half)])) }), low = mid[1] - half[1], top = mid[1] + half[1];
    // its foot is at 0 when it was made to its size: what hangs lower (a stair, a root, a bridge let down) goes into the ground
    if (stands && size && low < 0 && top > size[1] * 0.5 && top < size[1] * 2) return { mid: [mid[0], top / 2, mid[2]], half: [half[0], top / 2, half[2]], r };
    return { mid, half, r };
  }
  // of many of a part, those that ran on past the size it was all to be are left out: a sum for where the last few go is
  // what a model gets wrong most. Only where the rest of it was made to that size
  function within_(boxes, size) {
    const whole = boxes.filter(({ p }) => p.many === 1); if (!whole.length || !size || size.length !== 3 || !size.every(Number.isFinite)) return;
    const { mid, half } = extent({ pos: whole.flatMap(({ its }) => its.flatMap((x) => [...S.add(x.mid, x.half, -1), ...S.add(x.mid, x.half)])) }), k = size.map((v, h) => half[h] * 2 / Math.abs(v || 1e-6)).sort((a, b) => a - b)[1];
    if (k < 0.5 || k > 2) return;
    for (const b of boxes) {
      if (b.p.many === 1) continue;
      const kept = b.its.map((_, i) => i).filter((i) => [0, 1, 2].every((h) => Math.abs(b.its[i].mid[h] - mid[h]) <= Math.max(half[h], Math.abs(size[h]) * k / 2) * 1.25 + b.its[i].half[h]));
      if (!kept.length || kept.length === b.p.many) continue;
      const n = b.p.many, of = (f) => ({ at: (e) => f.at({ ...e, i: kept[e.i], n }), of: f.of });
      Object.assign(b.p, { many: kept.length, at: of(b.p.at), turn: of(b.p.turn), size: of(b.p.size) }); b.its = kept.map((i) => b.its[i]);
    }
  }
  // from the largest out, each is one with what it touches; what is left over goes by the shortest way to that. Of a few of
  // a part each goes by itself, of very many all go as one
  function settled(boxes, fixed) {
    const FEW = 40, all = boxes.flatMap(({ p, its }) => (p.many <= FEW ? its.map((x, i) => ({ p, i, its: [x] })) : [{ p, i: -1, its }])).map((b) => ({ ...b, r: Math.max(...b.its.map((x) => x.r)), far: 1 / 0 })), moves = new Map();
    const reach = (a, b) => { for (const x of a.its.slice(0, 60)) for (const y of b.its.slice(0, 60)) { const g = [0, 1, 2].map((h) => { const d = y.mid[h] - x.mid[h], over = Math.abs(d) - x.half[h] - y.half[h]; return over > 0 ? Math.sign(d) * over : 0; }), far = Math.hypot(...g); if (far < a.far) { a.far = far; a.to = g; } } };
    all.sort((a, b) => b.r - a.r);
    const slack = all[0].r * 0.03;
    for (let last = all.shift(); all.length;) {
      for (const b of all) if (b.far > 0) reach(b, last);
      const k = all.reduce((m, b, h) => (b.far < all[m].far ? h : m), 0), [b] = all.splice(k, 1);
      if (b.far > slack && fixed(b.p)) { const by = moves.get(b.p) || new Map(); by.set(b.i, b.to); moves.set(b.p, by); for (const x of b.its) x.mid = S.add(x.mid, b.to); }
      last = b;
    }
    for (const [p, by] of moves) { const at = p.at; p.at = { at: (e) => S.add(at.at(e), by.get(e.i) || by.get(-1) || [0, 0, 0]), of: at.of }; }
  }
  function view(v) {
    if (Number.isFinite(Number(v.turn))) goal.yaw = Number(v.turn) * Math.PI / 180;
    if (Number.isFinite(Number(v.up))) goal.pitch = S.clamp(Number(v.up) * Math.PI / 180, -1.5, 1.5);
    if (Array.isArray(v.inside)) { goal.p = v.inside.slice(0, 3).map(Number); goal.d = Math.max(goal.r, 1) * 0.02; if (!within) { cam.p = [...goal.p]; cam.d = goal.d; cam.yaw = goal.yaw; cam.pitch = goal.pitch; } within = [...goal.p]; stature = within[1]; foot = null; motes = MOTES_PLACE; }
    wake();
  }
  const surface = (name, mesh, more) => ({ ...S.part({ part: name, shape: "box", ...more }), mesh, lay: null });
  async function real(g) {
    const mesh = await S.glb(await bring(g.file), picture, unpack), part = String(g.part || title);
    if (!id) return;
    mesh.names = mesh.names.map(([from, n]) => [from, n.replace(WHOSE, "")]);
    leave(part, turnNo);
    const pieces = S.apart(mesh, part);
    for (const [name, m] of pieces) add({ ...surface(name, m, { says: name === part ? g.says : "", turn: g.turn, clear: g.clear }), least: S.clamp(Math.round(300000 / pieces.length), 500, 3000), later: true }, { ...g, part: name, mesh: m });
    if (!theirs) fit();
    await names(pieces.map(([name]) => name));
  }
  const names = async (list) => { const all = [...new Set(list.filter(Boolean))].slice(0, 60); if (all.length > 1) await vow.space_holds(id, all).catch(() => {}); };
  // a museum's scan, whole: every piece it was taken in, standing as its curators show it, with the places on it they name
  const said = (t, most) => { const w = String(t && (typeof t === "string" ? t : t.EN || Object.values(t)[0]) || "").replace(/<[^>]*>/g, "").replace(/\s+/g, " ").trim(); return w.length <= most ? w : (w.slice(0, most).match(/^.*[.!?](?=\s)/) || [`${w.slice(0, most).replace(/\s+\S*$/, "")}…`])[0]; };
  async function scan(g) {
    const mine = id, doc = await ask(`${g.scan}document.json`), part = String(g.part || title), nav = ((doc.setups || [])[0] || {}).navigation, [tip_ = -20, round_ = 25] = nav && nav.orbit && nav.orbit.orbit || [];
    // what is up on their screen is up; the ways a scan lies on its side are the six ways of an axis
    const p = tip_ * Math.PI / 180, w = round_ * Math.PI / 180, seen = (x, y, z) => { const b = y * Math.cos(p) - z * Math.sin(p), c = y * Math.sin(p) + z * Math.cos(p); return [x * Math.cos(w) + c * Math.sin(w), b, c * Math.cos(w) - x * Math.sin(w)]; };
    const up = seen(0, 1, 0), axis = up.reduce((a, v, h) => (Math.abs(v) > Math.abs(up[a]) ? h : a), 1), Y = [0, 0, 0]; Y[axis] = Math.sign(up[axis]);
    const eyes = seen(0, 0, 1), X = S.unit(S.cross(Y, S.sub(eyes, Y.map((v) => v * S.dot(eyes, Y))))), Z = S.cross(X, Y), upright = (v) => [S.dot(v, X), S.dot(v, Y), S.dot(v, Z)];
    const best = (m) => { const all = (m.derivatives || []).filter((d) => d.usage === "Web3D" || d.usage === "App3D").map((d) => ({ rank: ["Low", "Medium", "AR", "High", "Highest"].indexOf(d.quality), file: d.assets.map((a) => a.uri).find((u) => /\.glb$/i.test(u)) })).filter((d) => d.file && d.rank >= 0); return all.sort((a, b) => a.rank - b.rank)[0]; };
    const nodes = (doc.nodes || []).filter((n) => n.model !== undefined && best(doc.models[n.model])).slice(0, 12), marks = [];
    let near = 0;
    leave(part, turnNo);
    if (!theirs) { goal.yaw = 0; goal.pitch = 0.16; }
    await Promise.all(nodes.map(async (n) => {
      const m = doc.models[n.model], mesh = S.stood(await S.glb(await bring(g.scan + best(m).file), picture, unpack), m.rotation, m.translation);
      if (n.rotation || n.translation) S.stood(mesh, n.rotation, n.translation);
      for (const v of [mesh.pos, mesh.nor]) for (let k = 0; k < v.length; k += 3) { const q = upright([v[k], v[k + 1], v[k + 2]]); v[k] = q[0]; v[k + 1] = q[1]; v[k + 2] = q[2]; }
      if (id !== mine) return;
      add(surface(nodes.length > 1 && S.tidy(n.name) || part, mesh, { says: nodes.length > 1 ? "" : g.says }));
      near = Math.max(near, extent(mesh).r);
      for (const a of m.annotations || []) marks.push({ part: said(a.titles || a.title, 60), says: said(a.leads || a.lead, LINE), at: a.position && upright(S.stood({ pos: [...a.position], nor: [] }, n.rotation, n.translation).pos) });
    }));
    if (id !== mine) return;
    const named = marks.filter((m) => m.part && m.at).slice(0, 40);
    for (const m of named) add({ ...S.part({ ...m, shape: "ball", size: near * 0.018, tone: "accent" }), mark: true });
    await names([...named.map((m) => m.part), ...bodies.filter((b) => !b.p.mark).map((b) => b.p.part)]);
  }
  // a museum's own scan of it: every file it has by that name, and kin picks the thing itself, never a likeness of it. With
  // none, kin builds it
  const WHOSE = /^(vh|allen|sbu|nih|uchi)( [fm])? /;     // its names begin with whose scan it was
  const ORGANS = "https://apps.humanatlas.io/api/v1/reference-organs";     // the Human Reference Atlas: each organ, true, every structure in it named
  const MUSEUM = "https://3d-api.si.edu/api/v1.0/content/file/search?file_type=glb&rows=100&q=";
  const plainly = (s) => String(s).toLowerCase().split(/[^a-z]+/).filter((w) => w && !["human", "the", "a", "an", "left", "right", "male", "female", "joint"].includes(w)).map((w) => w.replace(/s$/, "")).join(" ");
  async function find3D(g, line) {
    const mine = id, kept = new Map(), [rows, organs] = await Promise.all([ask(MUSEUM + encodeURIComponent(g.find)).then((r) => r.rows || []).catch(() => []), ask(ORGANS).catch(() => [])]);
    for (const o of organs) { const file = o.object && o.object.file; if (file && o.label) kept.set(`${o.label.toLowerCase()}, human anatomy, ${String(o.sex).toLowerCase()}`, { file, clear: true }); }
    const plain = plainly(g.find), sexed = /\bmale\b|\bman/i.test(g.find) ? "Male" : "Female", known = organs.filter((o) => o.object && o.object.file && plainly(o.label) === plain).sort((a, b) => (b.sex === sexed) - (a.sex === sexed))[0];
    if (known) { const became = { part: g.part || g.find, file: known.object.file, clear: true, says: g.says }; if (id !== mine) return; await real(became); return found(line, became, mine); }
    const ofUs = kept.size;
    for (const r of rows) { const [home] = String((r.content || {}).uri).match(/^https:\/\/3d-api\.si\.edu\/.*3d_package:[-\w]+\//) || []; if (home && r.content.usage === "Web3D" && !kept.has(r.title)) kept.set(r.title, { scan: home }); }
    const all = [...kept].slice(0, ofUs + 30);
    let n = 0;
    if (all.length) { const pick = () => vow.space_pick(String(g.find), all.map(([t], k) => `${k + 1}. ${t}`).join("\n")); n = Number(await vow.space_picked(await first(Number(await pick()), pick, () => {}, () => id !== mine))); }
    if (id !== mine) return;
    if (!all[n - 1]) return instead(mine);
    const became = { part: g.part || g.find, ...all[n - 1][1], says: g.says };
    await (became.scan ? scan(became) : real(became));
    await found(line, became, mine);
  }
  // what it turned out to be is kept, and now that it is up kin takes them round it
  async function found(line, became, mine) {
    if (id !== mine) return;
    await vow.space_found(mine, line.trim(), JSON.stringify(became));
    const job = Number(await vow.space_tour(mine));
    if (id === mine) next = job;
  }
  // whose it is, for as long as it is up: what is real was made by someone
  const credit = (whose) => { room.querySelector(".from").textContent = whose; };
  // nothing real to bring: kin builds it
  async function instead(mine) {
    credit("");
    const job = Number(await vow.space_instead(mine));
    if (job && id === mine) next = job;
  }
  const ask = async (url) => JSON.parse(new TextDecoder().decode(await bring(url)));
  const ROUND = 40075016.686;
  async function place(g, line) {
    const mine = id, fresh = g.lat === undefined;
    if (g.lat === undefined) {
      // as it was said, then plainer: without what was put beside it, then the first of its names with the last
      const said = String(g.place), bits = said.split(",").map((x) => x.trim()), lone = bits[0].split(/ (?:and|&) /)[0], tries = [...new Set([said, [lone, ...bits.slice(1)].join(", "), [lone, bits[bits.length - 1]].join(", "), lone])];
      let it = null;
      for (const q of tries) if (!it) [it] = await ask(`https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(q)}`).catch(() => []);
      if (id !== mine) return;
      if (!it) return instead(mine);
      g = { ...g, lat: Number(it.lat), lon: Number(it.lon) };
    }
    const at = { lat: Number(g.lat), lon: Number(g.lon) }, across = S.clamp(Number(g.across) || 1500, 300, 60000);
    const wide = ROUND * Math.cos(at.lat * Math.PI / 180), z = Math.min(15, Math.max(1, Math.floor(Math.log2(wide / across)) + 1)), n = 2 ** z;
    const X = (lon) => (lon + 180) / 360 * n, Y = (lat) => (1 - Math.asinh(Math.tan(lat * Math.PI / 180)) / Math.PI) / 2 * n, half = across / wide * n / 2, x = X(at.lon), y = Y(at.lat), tiles = new Map(), asks = [];
    for (let a = Math.floor(x - half); a <= Math.floor(x + half); a++) for (let b = Math.floor(y - half); b <= Math.floor(y + half); b++) asks.push(bring(`https://s3.amazonaws.com/elevation-tiles-prod/terrarium/${z}/${((a % n) + n) % n}/${b}.png`).then((d) => picture(new Uint8Array(d), "image/png")).then((p) => tiles.set(`${a},${b}`, p)).catch(() => {}));
    const streets = g.streets === false || across > 5000 ? null : bring(streetsOf(at, across)).then((d) => JSON.parse(new TextDecoder().decode(d))).catch(() => null);
    await Promise.all(asks);
    if (id !== mine) return;
    if (!tiles.size) throw new Error("the ground did not come");
    const one = (a, b) => { const p = tiles.get(`${Math.floor(a / 256)},${Math.floor(b / 256)}`); if (!p) return 0; const o = ((((b % 256) + 256) % 256) * 256 + (((a % 256) + 256) % 256)) * 4; return p.data[o] * 256 + p.data[o + 1] + p.data[o + 2] / 256 - 32768; };
    const heights = (lat, lon) => { const a = X(lon) * 256 - 0.5, b = Y(lat) * 256 - 0.5, i = Math.floor(a), j = Math.floor(b), p = a - i, q = b - j; return S.mix(S.mix(one(i, j), one(i + 1, j), p), S.mix(one(i, j + 1), one(i + 1, j + 1), p), q); };
    const land = S.ground(at, across, heights); high = land.high; round = across / 2; motes = MOTES_PLACE; goal.pitch = across > 5000 ? 0.38 : 0.5; land.mesh.wild = true;
    add(surface(streets ? "the ground" : title, land.mesh, { tone: streets ? "faint" : "ink" }));
    const map = streets && await streets;
    if (id !== mine) return;
    const t = map ? S.town(map, at, across, high) : {};
    // open sea, or a plain with nothing on it, says nothing of what it is like to be there
    const highs = land.mesh.pos.filter((_, k) => k % 3 === 1), rises = highs.reduce((m, v) => Math.max(m, v), -1 / 0) - highs.reduce((m, v) => Math.min(m, v), 1 / 0);
    if (fresh && !t.roads && !t.buildings && rises < across * 0.006) { leave(bodies[bodies.length - 1].p.part, turnNo + 1); high = null; round = 0; return instead(mine); }
    if (!map) return fresh ? found(line, g, mine) : undefined;
    if (t.roads) { t.roads.wild = true; add({ ...surface("the streets", t.roads, { tone: "faint" }), clear: false, weight: 0.8 }); }
    if (t.buildings) add({ ...surface("buildings", t.buildings, {}), weight: 1.6 });
    // what is named there is told to kin, so it can go to any of it
    await vow.space_holds(id, t.named.slice(0, 60).map((x) => x.name)).catch(() => {});
    if (fresh) await found(line, g, mine);
  }
  const streetsOf = (at, across) => { const d = across / 2 / 111320, e = d / Math.cos(at.lat * Math.PI / 180), box = [at.lat - d, at.lon - e, at.lat + d, at.lon + e].map((v) => v.toFixed(5)).join(","); return `https://overpass-api.de/api/interpreter?data=${encodeURIComponent(`[out:json][timeout:20];(way["building"](${box});way["highway"~"^(motorway|trunk|primary|secondary|tertiary|residential|pedestrian|unclassified|living_street)$"](${box}););out geom tags;`)}`; };
  // a picture as its bytes of colour, no larger than motes can show
  async function picture(bytes, type) {
    const b = await createImageBitmap(new Blob([bytes], { type }), { colorSpaceConversion: "none", premultiplyAlpha: "none" }), k = Math.min(1, 1024 / Math.max(b.width, b.height)), c = new OffscreenCanvas(Math.round(b.width * k), Math.round(b.height * k)), x = c.getContext("2d", { willReadFrequently: true });
    x.drawImage(b, 0, 0, c.width, c.height);
    return x.getImageData(0, 0, c.width, c.height);
  }
  let opener = null, next = 0;
  const unpack = () => (opener = opener || new Promise((r, no) => { const s = document.createElement("script"); s.src = "lib/draco.js"; s.onload = () => DracoDecoderModule().then((D) => r(S.opens(D)), no); s.onerror = () => no(new Error("it is packed in a way kin cannot read")); document.head.append(s); }));
  const brought = new Map();
  async function bring(url) {
    if (brought.has(url)) return brought.get(url);
    const job = Number(await vow.space_fetch(url)); if (!job) throw new Error("kin does not go there for a space");
    await tells([job]);
    const got = await vow.space_came(job); if (!got) throw new Error("it did not come");
    const text = atob(got), out = new Uint8Array(text.length); for (let k = 0; k < text.length; k++) out[k] = text.charCodeAt(k);
    brought.set(url, out.buffer); if (brought.size > 24) brought.delete(brought.keys().next().value);
    return out.buffer;
  }

  // ---- up, and away ----
  // kin's own flock is the thing now; it is itself while there is nothing yet, in the middle where it will be, and off to
  // the side while it works on a change
  // put to stand somewhere outside all there is, they are not in it but before it, and it is seen whole
  function stands() {
    const all = within && bounds(bodies.filter((b) => !b.dies && b.p.mesh && !b.p.way));
    if (all && Math.hypot(within[0] - all.mid[0], within[2] - all.mid[2]) > all.wide) { within = null; fit(); }
  }
  const there = () => { const made = bodies.some((b) => !b.p.joint); document.body.classList.toggle("formed", !!id && made && !waiting); if (id && !made) { kin.size(0.9); kin.to(innerWidth / 2, LEVEL().mid); } };
  // b: {doc, name, lines: what it is so far, job: the one its next lines are being written in, go, pace, text}
  async function open(b) {
    begin(); inks();
    const fresh = id !== b.doc;
    if (fresh) {
      close(true); id = b.doc; title = b.name || ""; clockAt = 0; pace = 1; theirs = false; within = null; high = null; round = 0; placed = []; indoors = null; earth = ""; stature = 0; motes = MOTES; thin = 1; cam.r = 0; next = 0; ways = null; sway = { yaw: 0, pitch: 0, d: 1 }; S.forget(); goal.yaw = cam.yaw = -0.5; goal.pitch = cam.pitch = 0.28; turnNo = 0;
      Made.close(); Easel.close();
      document.body.classList.add("app", "space"); room.inert = false; credit(""); says.replaceChildren(); saidAt = "";
      dispatchEvent(new Event("front"));
    }
    steps = []; step = -1; lit = null; level = null; replays = false;
    if (b.text) say(b.text);
    const mine = id;
    if (fresh && b.lines) { replays = true; for (const l of b.lines.split("\n")) { const done = take(l); if (/"(find|scan|file|place)"/.test(l)) await done; if (id !== mine) return; } replays = false; if (makes.length) { waiting++; there(); try { await madeAll(mine); } finally { waiting--; there(); } if (id !== mine) return; } }
    stands();
    if (next) await written(next, mine);
    if (id !== mine) return;
    if (b.pace !== undefined) pace = S.clamp(b.pace, 0, 5);
    wake();
    if (b.job) await written(b.job, mine);
    if (id !== mine) return;
    if (b.go) { theirs = false; show(b.go); }
  }
  // the same question is answered at once or after half a minute's thought, as a model's mind takes it. With nothing said in a
  // few seconds it is asked again beside the first, and the one that speaks first is heard
  function first(job, again, onPiece, stop, after = 3000) {
    return new Promise((end) => {
      const jobs = []; let won = 0;
      const over = (j) => { clearInterval(slow); for (const o of jobs) if (o !== j) vow.space_drop(o).catch(() => {}); end(j); };
      const listen = (j) => { jobs.push(j); tells([j], (m) => { if (!m.piece || (won && won !== j)) return; if (!won) { won = j; clearInterval(slow); } onPiece(m.piece); }, () => stop() || (won && won !== j)).then(() => { if (won ? won === j : jobs[0] === j || stop()) over(j); }); };
      const slow = setInterval(async () => { if (jobs.length >= 3 || stop()) return clearInterval(slow); const j = Number(await again()); if (won || stop()) vow.space_drop(j).catch(() => {}); else listen(j); }, after);
      listen(job);
    });
  }
  const NEXT = /\n|(?<=\})\s*(?=\{\s*"(?:plan|let|view|ground|path|part|thing|step|remove|pace|again|wrong)")/;     // a new line begins where a new thing does
  async function written(job, mine) {
    const from = bodies.length; let said = null;
    turnNo++; asks++; theirs = false; waiting++; next = 0; lost = []; there();
    let text = "", done = Promise.resolve();
    const lines = (end) => { const all = text.split(NEXT); text = end ? "" : all.pop(); for (const l of all) if (l.trim()) done = done.then(() => (id === mine ? take(l) : null)); };
    try {
      job = await first(job, () => vow.space_again(mine), (piece) => { if (id === mine) { text += piece; lines(false); } }, () => id !== mine);
      text += "\n"; lines(true);
      await done;
      said = JSON.parse(await vow.space_written(mine, job).catch(() => "") || "{}");
      await madeAll(mine);
    } finally { waiting--; there(); if (id === mine) stands(); }
    if (id !== mine) return;
    if (next) return written(next, mine);
    if (said.problem) { say(said.problem); if (!bodies.length) setTimeout(() => { if (id === mine && !bodies.length) close(); }, 5000); return; }
    if (steps.length) { step = 0; until = now() + (bodies.some((b) => now() - b.born < 1.6) ? 1.8 : 0.2); wake(); }
    if (!from && !within && bodies.length) await looksBack(mine);
  }
  // one thing, just built, is looked at as it came out, and what is wrong with it is put right in front of them. They may be
  // going round it by then: nothing waits for this, and anything they ask meanwhile comes before it
  let asks = 0;
  async function looksBack(mine) {
    const mark = asks, stop = () => id !== mine || asks !== mark;
    await new Promise((r) => setTimeout(r, 1800));
    if (stop()) return;
    const job = Number(await vow.space_look(mine, lost.join("\n"), theirs ? "" : shot())); if (!job) return;
    let text = "";
    await tells([job], (m) => { text += m.piece || ""; }, stop);
    if (stop()) return void vow.space_drop(job).catch(() => {});
    turnNo++; replays = true;
    try { for (const l of text.split(NEXT)) if (!/^\s*\{\s*"(step|view|pace)"/.test(l)) await take(l); } finally { replays = false; }
    await vow.space_written(mine, job).catch(() => "");
    await madeAll(mine);
  }
  // it as it stands, on their own background
  function shot() {
    const c = document.createElement("canvas"), k = Math.min(1, 1000 / canvas.width), x = c.getContext("2d");
    c.width = Math.round(canvas.width * k); c.height = Math.round(canvas.height * k);
    x.fillStyle = getComputedStyle(document.documentElement).getPropertyValue("--bg"); x.fillRect(0, 0, c.width, c.height);
    draw(now()); x.drawImage(canvas, 0, 0, c.width, c.height);
    return c.toDataURL("image/jpeg", 0.8).split(",")[1];
  }
  function close(quiet = false) {
    if (!id) return false;
    id = 0; for (const b of bodies) free(b); bodies = []; makes = []; steps = []; step = -1; lit = null; asleep = true; keys.clear(); tip.classList.remove("on");
    if (quiet) return true;
    room.inert = true; document.body.classList.remove("space", "formed"); if (!Made.front() && !Easel.on()) document.body.classList.remove("app");
    dispatchEvent(new Event("front"));
    return true;
  }
  addEventListener("front", () => { if (id && (Made.front() || Easel.on())) close(); });
  new MutationObserver(() => { fading = now() + 2; wake(); }).observe(document.documentElement, { attributes: true });
  // a line of kin's about it stands at its foot, going to the part it is about; more than a line is an answer over it
  function hears(blocks) {
    if (!id || !blocks.length || !blocks.every((b) => b.type === "say" && !b.swatches && !b.layout && String(b.text || "").length <= LINE && !/\n|!\[|\]\(/.test(String(b.text || "").trim()))) return false;
    steps = []; step = -1; lit = null;
    for (const b of blocks) if (b.go) { theirs = false; show(b.go); }
    say(blocks.map((b) => String(b.text || "").trim()).join(" ")); wake();
    return true;
  }
  // where all there is of a part stands, for the tests: its lowest, its highest and how wide
  function box(name) {
    const got = bounds(bodies.filter((b) => !b.dies && b.p.mesh && partOf(b, name)));
    return got && { low: got.mid[1] - got.tall, high: got.mid[1] + got.tall, wide: got.wide };
  }
  return { open, close, hears, box, on: () => id, building: () => waiting > 0, telling: () => step >= 0, gathers: () => !!id && !bodies.length, begins: (h) => { tells = h; }, state: () => ({ ways: bodies.filter((b) => b.p.way && !b.dies).map((b) => b.p.way), parts: bodies.filter((b) => !b.dies && !b.p.way).map((b) => b.p.part), motes: bodies.reduce((s, b) => s + b.count, 0), lit: lit && lit.map((x) => x.name), step, asleep, says: says.textContent, d: cam.d, r: goal.r, p: cam.p, yaw: cam.yaw }), under, draw: () => draw(now()) };
})();
