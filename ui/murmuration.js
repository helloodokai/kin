// The murmuration: the flock itself, as a flock is (ADR 0071). Thousands of motes, each steering by the ones near it and by
// nothing else unless kin asks: it keeps with them, keeps its distance, and turns when they turn, in a deep space seen from
// the front, so bands and folds roll through the body by themselves and never twice the same. It all runs on the graphics
// chip, so it costs the page next to nothing and there can be many. What kin wants of it (presence.js) is given each frame
// as a few numbers: where home is, how lively, what draws it, and, for a shape, a place for each mote to be drawn to.
//
// How the motes know of each other: each frame they are counted into a coarse grid of the space about the flock (FIELD),
// with the way they are going. A mote reads there how crowded it is about it, where it thins, and how its neighbours go.
"use strict";

const Murmuration = (() => {
  const ACROSS = 24, DEEP = 16, TILES = 4;   // the grid: 24 by 24 by 16, its slices laid out 4 by 4 in one picture
  const HEAD = `#version 300 es
precision highp float; precision highp sampler2D;
const float A = ${ACROSS}., D = ${DEEP}., TL = ${TILES}.;
uniform vec3 uMid, uHalf;   // the middle of the space the grid covers, and how far it reaches each way
`;
  const READ = `
uniform sampler2D uField; uniform float uEven;   // uEven: how many motes a cell holds when the flock is evenly spread
vec4 slice(vec2 g, float k) { k = clamp(k, 0., D - 1.); return texture(uField, (vec2(mod(k, TL), floor(k / TL)) * A + clamp(g * A, .5, A - .5)) / (TL * A)); }
vec4 field(vec3 g) { float z = g.z * D - .5, k = floor(z); return mix(slice(g.xy, k), slice(g.xy, k + 1.), z - k); }
vec3 inGrid(vec3 p) { return (p - uMid) / uHalf * .5 + .5; }
`;
  const COUNT_V = `${HEAD}
layout(location = 0) in vec4 aPos; layout(location = 1) in vec4 aVel;
flat out vec2 vTile; out vec3 vWay; out vec2 vAt;
void main() {
  vec3 g = clamp((aPos.xyz - uMid) / uHalf * .5 + .5, 0., .9999);
  float k = floor(g.z * D);
  vTile = vec2(mod(k, TL), floor(k / TL)); vAt = vTile * A + g.xy * A; vWay = aVel.xyz * aPos.w;
  gl_Position = vec4(vAt / (TL * A) * 2. - 1., 0., 1.); gl_PointSize = 3.;
}`;
  const COUNT_F = `${HEAD}
flat in vec2 vTile; in vec3 vWay; in vec2 vAt; out vec4 o;
void main() {
  if (floor(gl_FragCoord.xy / A) != vTile) discard;
  vec2 d = gl_FragCoord.xy - vAt; float w = exp(-dot(d, d) * 1.1) * .35;
  o = vec4(vWay, 1.) * w;
}`;
  const STEER_V = `${HEAD}${READ}
layout(location = 0) in vec4 aPos; layout(location = 1) in vec4 aVel; layout(location = 2) in vec4 aTo; layout(location = 3) in vec4 aSeed;
out vec4 oPos; out vec4 oVel;
uniform float uDt, uT, uR, uSpeed, uWith, uApart, uKeep, uRoam, uFlat, uMist, uPull, uQuick, uLent, uGather, uStirs;
uniform vec3 uHome; uniform vec3 uWide; uniform vec4 uHawk;
const int TRAIL = 32;
uniform vec3 uTrail[TRAIL], uSide[TRAIL]; uniform float uFollow, uBroad, uThin;   // where the leader has flown (from home), and which way the sheet lay there
uniform vec3 uGoes[TRAIL]; uniform float uFly;                // going somewhere: how fast each part of that flight was, and how much it is flying
uniform vec4 uWave[6];                                    // a stir passing through: where from, how long ago, how strong
uniform float uHold, uFirm; uniform mat3 uTurn; uniform vec3 uShape; uniform vec4 uVoice;   // the shape it is drawn to
uniform vec4 uHand; uniform float uReach;                 // their hand by it: where, how much it is drawn to it (or from it), how much it goes round it; how far off it feels it
uniform float uRound, uOpen; uniform vec4 uBox;                  // flowing round the edge of a box: how much; its middle and half its size
uniform float uSeam, uSeamOf; uniform vec4 uEdge; uniform vec3 uReads;   // the seam: how much, who is there, x side level tall; reads points light
uniform vec4 uWalls; uniform float uWall;
float hash(float n) { return fract(sin(n * 78.233) * 43758.5453); }
void main() {
  vec3 p = aPos.xyz, v = aVel.xyz; float stir = aVel.w, s = aSeed.x;
  vec3 g = inGrid(p), e = vec3(1. / A, 1. / A, 1. / D);
  vec4 f = field(g); float crowd = f.w / uEven;
  vec3 their = f.w > 1e-4 ? f.xyz / f.w : v;
  vec3 thick = vec3(field(g + vec3(e.x, 0, 0)).w - field(g - vec3(e.x, 0, 0)).w, field(g + vec3(0, e.y, 0)).w - field(g - vec3(0, e.y, 0)).w,
    field(g + vec3(0, 0, e.z)).w - field(g - vec3(0, 0, e.z)).w) / uEven * .5;
  // living: with its neighbours, not too near, not too far
  vec3 a = uWith * (their - v);
  a += -uR * uApart * (crowd - 1.) * thick / (1. + length(thick) * (.6 + abs(crowd - 1.)));
  // home is a place it stays about, never a point it sits on: free inside, drawn back from further out
  vec3 q = (p - uHome) / (uR * uWide); float out1 = length(q);
  a -= uR * uKeep * max(0., out1 - 1.) * q / max(out1, .001);
  // it goes where the one in front has gone, each so far behind: the body is a sheet laid along that flight, broad in its middle
  // and fine at its ends, and it turns over as they bank, so where it is seen edge on it draws into a dark band
  float back = (aSeed.x + hash(aSeed.x * 311.7 + 2.) - 1.) * .72 + (hash(aSeed.x * 91.3) - .5) * .56;
  float at1 = (back * .5 + .5) * float(TRAIL - 1) + .8 * sin(uT * (.25 + .3 * aSeed.z) + s * 40.); at1 = clamp(at1, 0., float(TRAIL) - 1.001);
  int k1 = int(at1); float m1 = fract(at1);
  vec3 on = mix(uTrail[k1], uTrail[k1 + 1], m1), side = normalize(mix(uSide[k1], uSide[k1 + 1], m1) + 1e-4), along = normalize(uTrail[k1] - uTrail[min(k1 + 1, TRAIL - 1)] + 1e-4);
  float off = (hash(s * 91.7) + hash(aSeed.z * 57.3) + aSeed.z - 1.5) / 1.5, body = pow(max(0., 1. - back * back), .85) * (.74 + .26 * sin(back * 4. + uT * .4));
  float drift1 = off * .8 + .2 * sin(uT * .31 + s * 57.) * off, up = (hash(s * 33.1 + aSeed.z) - .5) * uThin;
  vec3 want1 = uHome + uR * (on + side * drift1 * uBroad * body + cross(along, side) * up * body);
  a += uFollow * uFollow * (want1 - p) - 1.5 * uFollow * v * (1. - smoothstep(0., 1., length(uHome.xy - uMid.xy) / (uR * 3.)) * .5);
  // and what it swerves from as it passes, so it parts and closes again
  { vec3 d = p - uHawk.xyz; float l = length(d) / uR; a += uHawk.w * uR * d / uR / max(l, .1) * exp(-l * l * 5.); }
  a += uR * uRoam * vec3(sin(q.y * 2.3 + uT * .71 + s * 1.7) + sin(q.z * 3.1 - uT * .43), sin(q.z * 2.1 - uT * .53 + 1.) + sin(q.x * 2.7 + uT * .37 + s), 1.3 * sin(q.x * 1.9 + uT * .61 + 2.));
  a.z -= uFlat * (3. * (p.z - uHome.z) + 2. * v.z);
  float go;
  // a new home is a place they flow to, the nearest first
  vec3 way = uHome - uMid; float far = smoothstep(.6, 2., length(way.xy) / uR);
  a += way * far * uPull * (.65 + .7 * (1. - s)) * (1. - uFly);
  // on its way somewhere each follows the flight where it lies along it, at the pace it was flown, still among its neighbours
  vec3 pace1 = mix(uGoes[k1], uGoes[k1 + 1], m1); float w1 = 6.5 + 3.5 * aSeed.y;
  a = mix(a, a * .4 + w1 * w1 * (want1 - p) + 2. * w1 * (pace1 - v), uFly);
  // a hand near it: they come to it, part before it or wheel about it, as kin's mood is
  if (uReach > 0.) { vec2 d = p.xy - uHand.xy; float l = length(d) / uReach; d /= max(length(d), uR * .25); a.xy += uR * exp(-l * l) * (vec2(-d.y, d.x) * uHand.w - d * uHand.z); }
  // a stir passes through the flock from where it began: they swerve as it reaches them, and settle after
  float hit = 0.; vec3 kick = vec3(0.);
  for (int i = 0; i < 6; i++) if (uWave[i].w != 0.) {
    vec2 d = p.xy - uWave[i].xy; float l = length(d), at = (l - uWave[i].z * 1500.) / (uR * .55), h = exp(-at * at - l / 1100.) * uWave[i].w;
    hit = max(hit, abs(h)); kick += h * vec3(d / max(l, 1.), 1.4 * sin(s * 40.));
  }
  stir = max(stir * exp(-uDt * 2.4), hit * uStirs);
  a += kick * uR * 7. * uStirs;
  a -= uGather * 26. * (p - uMid);
  // round a box: along its edge, a soft band about it
  if (uRound > .001) {
    // each has its place along the edge and moves on round it; a box with no size is an open ring, uOpen across
    float way1 = fract(s * 7.31 + aSeed.z + uT * (.045 + .02 * aSeed.y)), per = 4. * (uBox.z + uBox.w), l = way1 * per, off1 = 16. + 26. * aSeed.z * aSeed.y + 4. * sin(uT * 1.1 + s * 31.);
    vec2 h = uBox.zw, n, e1;
    if (uOpen > 0.) { n = vec2(cos(way1 * 6.28318), sin(way1 * 6.28318)); e1 = n * uOpen; off1 = 30. * (hash(s * 91.7) + aSeed.z - 1.) * uR / 100.; }
    else if (l < 2. * h.x) { e1 = vec2(-h.x + l, -h.y); n = vec2(0., -1.); }
    else if ((l -= 2. * h.x) < 2. * h.y) { e1 = vec2(h.x, -h.y + l); n = vec2(1., 0.); }
    else if ((l -= 2. * h.y) < 2. * h.x) { e1 = vec2(h.x - l, h.y); n = vec2(0., 1.); }
    else { e1 = vec2(-h.x, h.y - (l - 2. * h.x)); n = vec2(-1., 0.); }
    if (uOpen <= 0.) n = normalize(n + .9 * e1 / max(h, 1.) * pow(abs(e1 / max(h, 1.)), vec2(6.)));   // round at its corners
    vec3 b = 14. * (vec3(uBox.xy + e1 + n * off1, 6. * sin(uT + s * 20.)) - p) - 6.2 * v;
    a = mix(a, b, clamp(uRound * 1.5 - s * .5, 0., 1.));
  }
  // a shape: each has a place in it and is drawn there, the last ones a little after the first; it still breathes and jostles
  float hold = clamp(uHold * 1.6 - s * .6, 0., 1.), edge = s < uSeamOf ? uSeam : 0.;
  vec3 to = uShape + uTurn * aTo.xyz; float loose = aTo.w;
  to.y += uVoice.x * sin(aTo.x * uVoice.y - uT * 5.2) * (.6 + .4 * sin(aTo.x * uVoice.y * 2.7 + uT * 3.1)) * uVoice.z;
  to += (loose + .7) * vec3(sin(uT * .9 + s * 40.), cos(uT * .8 + s * 31.), 0.);
  // the seam: a body one side of which is the edge itself, bands rolling along it; reading, a light gathers them; pointing, a crescent
  if (edge > .001) {
    float u = aTo.x == aTo.x ? aSeed.z * 2. - 1. : 0., y0 = uEdge.z + u * uEdge.w * .5 + 9. * sin(uT * .9 + s * 40.), off = uReads.z - y0;
    float y = y0 + off * .62 * exp(-off * off / 22500.) * uReads.x, near = (y - uReads.z) / 58., light = exp(-near * near) * uReads.x;
    float roll = .5 + .5 * sin(4.4 * u - uT * 1.1) * sin(1.7 * u + uT * .43 + 1.), dp = pow(aSeed.y, 1.5) * 1.1;
    float deep = dp * sqrt(max(0., 1. - u * u)) * (30. + 78. * roll) * (1. - .5 * uReads.x) * (1. + 2.4 * light);
    deep = mix(deep, 64. * u * u + dp * 30. + 5. * sin(uT * 1.6 + u * 3.), uReads.y) + 60. * stir * (.35 + .65 * s);
    to = mix(to, vec3(uEdge.x + uEdge.y * (9. + deep), y, 0.), step(hold, edge)); hold = max(hold, edge * .92); stir = max(stir, light * .8);
  }
  if (hold > .001) {
    float w = uFirm * (.75 + .5 * aSeed.y);
    a = mix(a, w * w * (to - p) - 2. * w * v + a * .06, hold);
  }
  // the window's edges: they turn away before them, none ever leaves
  // each at a depth of its own, so a flock that comes close thins out toward the edge and is never pressed flat on it
  float keeps = .7 * uR * sqrt(aSeed.z) * aSeed.y * (1. - hold);
  a.x += uWall * (max(0., uWalls.x + keeps - p.x) - max(0., p.x + keeps - uWalls.z)); a.y += uWall * (max(0., uWalls.y + keeps - p.y) - max(0., p.y + keeps - uWalls.w));
  v += a * uDt;
  float top = uSpeed * 3.2 + uR * (1. + 30. * uQuick) + 1400. * hold + 2600. * uFly; go = length(v); if (go > top) v *= top / go;
  p += v * uDt;
  float here = s < uLent ? 0. : 1.;
  oPos = vec4(p, aPos.w + (here - aPos.w) * (1. - exp(-uDt * 4.)));
  oVel = vec4(v, stir);
}`;
  const SEEN = `${HEAD}${READ}
layout(location = 0) in vec4 aPos; layout(location = 1) in vec4 aVel; layout(location = 3) in vec4 aSeed;
uniform vec2 uWindow; uniform float uDpr, uSize, uClear, uR, uMist, uLeads, uSpeed, uHush, uBirds, uFew, uOwn; uniform vec4 uLight, uStretch;
out float vA; out float vOwn; out float vPx;
void main() {
  vec3 p = aPos.xyz; float s = aSeed.x;
  float near = 1. / (1. + (p.z - uMid.z) / (uR * 5.) * (1. - uClear));    // nearer ones a little larger, and a little further out
  vec2 at = uMid.xy + (p.xy - uMid.xy) * mix(1., near, .5);
  float crowd = field(inGrid(p)).w / uEven, turned = abs(aVel.z) / (length(aVel.xyz) + 1.);
  // one apart from the rest fades; turned edge on they darken, and that is the band that rolls through a flock
  float a = mix(smoothstep(.03, .55, crowd), 1., uClear) * mix(mix(.95, .5, turned) * clamp(near, .5, 1.4), .92, uClear);
  float light = uLight.w * exp(-pow((dot(p.xy - uMid.xy, uLight.xy) - uLight.z) / (uR * .28), 2.));
  // a few of them are seen as birds, with air between them; the rest are so fine they are the mist that gives it depth
  float bird = smoothstep(uBirds, uBirds + .02, fract(aSeed.y * 913.7 + s * 17.3));
  a *= mix(mix(.46, .66, uClear) * (1. - .78 * uFew), 1., bird) * (1. - .38 * uMist) * (1. + .7 * aVel.w + .8 * light) * aPos.w * uHush;
  // kin's own colour is on one stretch of it, its edges scattered; the rest is ink. Most of that stretch is only part way to
  // it, close to the ink beside it, and a few in it wear it whole
  float wide = uStretch.w * uOwn, off = abs(dot(p.xy - uMid.xy, uStretch.xy) - uStretch.z) + (fract(sin(s * 417.3) * 43758.5) - .5) * wide * 2.3;
  vOwn = max(aSeed.w * uLeads, wide > .5 ? (1. - smoothstep(wide * .9, wide * 1.1, off)) * mix(.45, 1., step(.86, fract(sin(s * 91.7) * 24634.6))) : 0.); vA = min(1., a);
  vPx = uSize * uDpr * mix(mix(.72, 1.5 + .5 * fract(aSeed.y * 57.), bird), mix(.85, 1.15, bird), uClear) * mix(near, 1., uClear) * (1. + .25 * aVel.w + .3 * light);
  gl_Position = vec4(at / uWindow * vec2(2., -2.) + vec2(-1., 1.), 0., 1.);
`;
  const MOTE_V = `${SEEN}  gl_PointSize = max(vPx, .9) + 1.; }`;
  const MOTE_F = `#version 300 es
precision highp float; in float vA, vOwn, vPx; out vec4 o; uniform vec3 uInk, uColour;
void main() {
  float r = length(gl_PointCoord - .5) * (max(vPx, .9) + 1.), a = vA * smoothstep(max(vPx, .9) * .5 + .5, max(vPx, .9) * .5 - .5, r);
  o = vec4(mix(uInk, uColour, vOwn) * a, a);
}`;
  // the soft body: the same motes, each a wide faint breath of ink, gathered small and laid under them
  const HAZE_V = `${SEEN.replace("out float vA;", "uniform float uSoft; out float vA;")}  gl_PointSize = uSoft; }`;
  const HAZE_F = `#version 300 es
precision highp float; in float vA, vOwn, vPx; out vec4 o;
void main() { vec2 d = gl_PointCoord - .5; float w = max(0., 1. - 4. * dot(d, d)); w *= w * vA; o = vec4(w, w * vOwn, 0., w); }`;
  const LAY_V = `#version 300 es
out vec2 v; void main() { vec2 q = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2); v = q; gl_Position = vec4(q * 2. - 1., 0., 1.); }`;
  const LAY_F = `#version 300 es
precision highp float; in vec2 v; out vec4 o; uniform sampler2D uHaze; uniform vec3 uInk, uColour; uniform float uBody, uThick;
void main() { vec4 h = texture(uHaze, v); float a = uBody * (1. - exp(-h.x * uThick)); o = vec4(mix(uInk, uColour, h.x > 0. ? min(1., h.y / h.x) : 0.) * a, a); }`;

  const HAZE_AT = 4;   // the soft body is gathered at a quarter of the window's points: it is soft, so none of it is lost

  // null when this Mac cannot draw it: kin is all there without its flock, only plainer
  return (canvas, count, seedOf) => {
    const gl = canvas.getContext("webgl2", { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false, powerPreference: "low-power" });
    if (!gl || !(gl.getExtension("EXT_color_buffer_float") || gl.getExtension("EXT_color_buffer_half_float"))) return null;
    let made = null;

    const program = (vert, frag, out = null) => {
      const p = gl.createProgram();
      for (const [kind, text] of [[gl.VERTEX_SHADER, vert], [gl.FRAGMENT_SHADER, frag]]) {
        const s = gl.createShader(kind); gl.shaderSource(s, text); gl.compileShader(s); gl.attachShader(p, s);
        if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(`the flock: ${gl.getShaderInfoLog(s)}`);
      }
      if (out) gl.transformFeedbackVaryings(p, out, gl.SEPARATE_ATTRIBS);
      gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(`the flock: ${gl.getProgramInfoLog(p)}`);
      const at = {};
      for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const { name, type } = gl.getActiveUniform(p, i); at[name.replace("[0]", "")] = [gl.getUniformLocation(p, name), type]; }
      return { p, at };
    };
    const SETS = { [gl.FLOAT]: "uniform1fv", [gl.FLOAT_VEC2]: "uniform2fv", [gl.FLOAT_VEC3]: "uniform3fv", [gl.FLOAT_VEC4]: "uniform4fv", [gl.SAMPLER_2D]: "uniform1iv" };
    const use = ({ p, at }, values) => {
      gl.useProgram(p);
      for (const name in at) {
        const [where, type] = at[name], v = values[name];
        if (v === undefined) continue;
        if (type === gl.FLOAT_MAT3) gl.uniformMatrix3fv(where, false, v); else gl[SETS[type]](where, typeof v === "number" ? [v] : v);
      }
    };
    const picture = (w, h) => {
      const t = gl.createTexture(), f = gl.createFramebuffer();
      gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, null);
      for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
      gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
      return { t, f, w, h };
    };
    const buffer = (data, use) => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data, use); return b; };

    // everything it keeps on the chip; made again if the chip was taken away (a sleep, another card) and given back
    const seeds = new Float32Array(count * 4), places = new Float32Array(count * 4), start = new Float32Array(count * 4);
    for (let i = 0; i < count; i++) seeds.set(seedOf(i), i * 4);
    function make() {
      const none = "#version 300 es\nprecision highp float; out vec4 o; void main() { o = vec4(0.); }";
      const m = { count: program(COUNT_V, COUNT_F), steer: program(STEER_V, none, ["oPos", "oVel"]), mote: program(MOTE_V, MOTE_F), haze: program(HAZE_V, HAZE_F), lay: program(LAY_V, LAY_F) };
      m.field = picture(ACROSS * TILES, ACROSS * TILES); m.hazed = null;
      m.seed = buffer(seeds, gl.STATIC_DRAW); m.to = buffer(places, gl.DYNAMIC_DRAW);
      m.side = [0, 1].map(() => ({ pos: buffer(start, gl.DYNAMIC_COPY), vel: buffer(new Float32Array(count * 4), gl.DYNAMIC_COPY) }));
      for (const s of m.side) {
        s.seen = gl.createVertexArray(); gl.bindVertexArray(s.seen);
        [s.pos, s.vel, m.to, m.seed].forEach((b, i) => { gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 0, 0); });
        gl.bindVertexArray(null);
        s.into = gl.createTransformFeedback(); gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK, s.into);
        gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER, 0, s.pos); gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER, 1, s.vel);
        gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK, null);
      }
      m.asked = gl.createBuffer(); gl.bindBuffer(gl.COPY_WRITE_BUFFER, m.asked); gl.bufferData(gl.COPY_WRITE_BUFFER, SOME * 16, gl.STREAM_READ);
      m.empty = gl.createVertexArray(); m.now = 0; m.fence = null;
      return m;
    }
    const SOME = Math.min(count, 320), read = new Float32Array(SOME * 4);
    canvas.addEventListener("webglcontextlost", (e) => { e.preventDefault(); made = null; });
    canvas.addEventListener("webglcontextrestored", () => { gl.getExtension("EXT_color_buffer_float"); gl.getExtension("EXT_color_buffer_half_float"); tries = 0; ready(); });
    // the chip can go while it is being set up, before anything says so: kin opens all the same, and it is tried again
    let tries = 0;
    function ready() {
      try { made = make(); } catch (e) { made = null; console.warn(e.message); if (tries++ < 8) setTimeout(ready, 1000); }
    }

    return {
      count,
      // where they start: [x, y, z] for each
      begin(placeOf) { for (let i = 0; i < count; i++) start.set([...placeOf(i), 1], i * 4); ready(); },
      // a place for each mote in the shape it is drawn to: [x, y, z, how loosely], from the shape's middle
      shape(placeOf) {
        for (let i = 0; i < count; i++) places.set(placeOf(i), i * 4);
        if (made) { gl.bindBuffer(gl.ARRAY_BUFFER, made.to); gl.bufferSubData(gl.ARRAY_BUFFER, 0, places); }
      },
      // one moment of its life: n of them, steered by what kin wants (the uniforms, by name)
      live(n, wants) {
        const m = made; if (!m) return;
        const from = m.side[m.now], to = m.side[1 - m.now];
        gl.bindFramebuffer(gl.FRAMEBUFFER, m.field.f); gl.viewport(0, 0, m.field.w, m.field.h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
        gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
        gl.bindVertexArray(from.seen); use(m.count, wants); gl.drawArrays(gl.POINTS, 0, n);
        gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.disable(gl.BLEND);
        gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, m.field.t);
        use(m.steer, { ...wants, uField: 0 });
        gl.enable(gl.RASTERIZER_DISCARD); gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK, to.into);
        gl.beginTransformFeedback(gl.POINTS); gl.drawArrays(gl.POINTS, 0, n); gl.endTransformFeedback();
        gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK, null); gl.disable(gl.RASTERIZER_DISCARD); gl.bindVertexArray(null);
        m.now = 1 - m.now;
      },
      // the canvas may cover only a part of the window: whole, how far the canvas is in from the window's left and foot, and the window's own size
      draw(n, looks, whole = null) {
        const m = made; if (!m) return;
        const W = canvas.width, H = canvas.height, w = Math.ceil(W / HAZE_AT), h = Math.ceil(H / HAZE_AT);
        if (!m.hazed || m.hazed.w !== w || m.hazed.h !== h) { if (m.hazed) { gl.deleteTexture(m.hazed.t); gl.deleteFramebuffer(m.hazed.f); } m.hazed = picture(w, h); }
        gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, m.field.t);
        const [left, foot, wide, high] = whole || [0, 0, W, H], onWindow = (by) => gl.viewport(Math.round(-left / by), Math.round(-foot / by), Math.ceil(wide / by), Math.ceil(high / by));
        const seen = { ...looks, uField: 0, uSoft: looks.uSoft / HAZE_AT };
        gl.enable(gl.BLEND); gl.bindVertexArray(m.side[m.now].seen);
        gl.bindFramebuffer(gl.FRAMEBUFFER, m.hazed.f); onWindow(HAZE_AT); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
        gl.blendFunc(gl.ONE, gl.ONE); use(m.haze, seen); gl.drawArrays(gl.POINTS, 0, n);
        gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, W, H); gl.clear(gl.COLOR_BUFFER_BIT);
        gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
        gl.bindTexture(gl.TEXTURE_2D, m.hazed.t); gl.bindVertexArray(m.empty); use(m.lay, { ...looks, uHaze: 0 }); gl.drawArrays(gl.TRIANGLES, 0, 3);
        onWindow(1); gl.bindTexture(gl.TEXTURE_2D, m.field.t); gl.bindVertexArray(m.side[m.now].seen); use(m.mote, seen); gl.drawArrays(gl.POINTS, 0, n);
        gl.bindVertexArray(null);
      },
      // where some of them are, a frame or two ago, so nothing ever waits for the chip: [x, y, z, here] each, or null
      some() {
        const m = made; if (!m) return null;
        if (!m.fence) {
          gl.bindBuffer(gl.COPY_READ_BUFFER, m.side[m.now].pos); gl.bindBuffer(gl.COPY_WRITE_BUFFER, m.asked);
          gl.copyBufferSubData(gl.COPY_READ_BUFFER, gl.COPY_WRITE_BUFFER, 0, 0, SOME * 16);
          gl.bindBuffer(gl.COPY_READ_BUFFER, null);
          m.fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush();
          return null;
        }
        const s = gl.clientWaitSync(m.fence, 0, 0);
        if (s === gl.TIMEOUT_EXPIRED) return null;
        gl.deleteSync(m.fence); m.fence = null;
        if (s === gl.WAIT_FAILED) return null;
        gl.bindBuffer(gl.COPY_WRITE_BUFFER, m.asked); gl.getBufferSubData(gl.COPY_WRITE_BUFFER, 0, read);
        return read;
      },
      // it is over: the screen cleared and the chip's room given back
      end() {
        if (made) { gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); }
        made = null;
        if (!canvas.id) gl.getExtension("WEBGL_lose_context")?.loseContext();
      },
    };
  };
})();
