// The Matterhorn, in motes, from its measured heights (matterhorn.bin: a square of 261 by 261, 26.6 metres apart, in
// tenths of a metre, north at the top, its summit in the middle; web/src/matterhorn.py says where they are from).
// Motes lie thick where a slope is in shade and thin where it is lit, as an engraver would. A solid ground, never seen,
// is drawn first, so what is behind a ridge stays behind it.
"use strict";

const Peak = (canvas) => {
  const N = 261, STEP = 0.0266, HALF = (N - 1) / 2, BASE = 3.1, MOTES = innerWidth > 800 ? 230000 : 90000;
  const gl = canvas.getContext("webgl2", { alpha: true, antialias: true, premultipliedAlpha: true });
  if (!gl) return null;
  let heights = null, points = null, ground = null, many = 0;
  const near = (v) => Math.min(N - 1, Math.max(0, v));
  const at = (i, j) => heights[near(j) * N + near(i)] / 10000 - BASE;
  // between the measured places the ground curves, so no facet shows
  const curve = (a, b, c, d, t) => b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)));
  function high(x, z) {
    const u = x / STEP + HALF, v = z / STEP + HALF, i = Math.floor(u), j = Math.floor(v), s = u - i, t = v - j;
    return curve(...[-1, 0, 1, 2].map((q) => curve(at(i - 1, j + q), at(i, j + q), at(i + 1, j + q), at(i + 2, j + q), s)), t);
  }

  const program = (vertex, fragment) => {
    const p = gl.createProgram();
    for (const [kind, text] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
      const s = gl.createShader(kind); gl.shaderSource(s, "#version 300 es\nprecision highp float;\n" + text); gl.compileShader(s); gl.attachShader(p, s);
    }
    gl.linkProgram(p);
    return { p, at: (name) => gl.getUniformLocation(p, name) };
  };
  const solid = program("in vec3 spot; uniform mat4 view; void main() { gl_Position = view * vec4(spot, 1.); }", "out vec4 c; void main() { c = vec4(0.); }");
  // form: 0 they are the flock, a loose turning body; 1 each is in its place on the mountain. Each goes in its own time
  const motes = program(`in vec4 spot; in vec4 own; uniform mat4 view; uniform vec3 eye; uniform float form, now, big; out float ink;
    void main() {
      float t = smoothstep(0., 1., clamp(form * 1.7 - own.w * .7, 0., 1.));
      float turn = now * .3 + own.y * .7 + (1. - t) * 1.4;
      vec3 loose = vec3(cos(own.x * 6.283 + turn), 0., sin(own.x * 6.283 + turn)) * (.25 + own.y) * vec3(1.5, 0., .62) + vec3(0., .9 + own.z * .5 + .3 * sin(own.x * 12. + turn), 0.);
      vec3 p = mix(loose, spot.xyz, t);
      p.y += .5 * sin(3.14159 * t) * own.z;
      gl_Position = view * vec4(p, 1.);
      float d = distance(eye, p);
      gl_PointSize = big * clamp(5.4 / d, 1.02, 2.3);
      ink = spot.w * mix(1., clamp(1.4 - d * .07, .25, 1.), t) * smoothstep(0., .06, form);
    }`, `in float ink; uniform vec3 colour; out vec4 c;
    void main() { float a = ink * smoothstep(.5, .28, length(gl_PointCoord - .5)); c = vec4(colour * a, a); }`);

  async function strew() {
    const spots = new Float32Array(MOTES * 4), own = new Float32Array(MOTES * 4), sun = [0.74, 0.5, 0.45], foot = [2.35, -1.95], span = HALF * STEP, d = 0.012;
    let n = 0, since = performance.now();
    for (let k = 1; n < MOTES && k < MOTES * 9; k++) {
      // a little at a time, so the page never waits for it
      if (k % 500 === 0 && performance.now() - since > 6) { await new Promise((r) => setTimeout(r)); since = performance.now(); }
      const x = (Math.random() * 2 - 1) * span, z = (Math.random() * 2 - 1) * span, away = Math.hypot(x, z) / span;
      if (away > 1 || Math.random() < ((away - 0.55) / 0.45) ** 1.5) continue;
      const y = high(x, z), dx = (high(x + d, z) - high(x - d, z)) / (2 * d), dz = (high(x, z + d) - high(x, z - d)) / (2 * d), steep = Math.hypot(dx, 1, dz);
      // a gully is darker than the slope it is in, and a ridge lighter
      const e = 0.055, hollow = (high(x + e, z) + high(x - e, z) + high(x, z + e) + high(x, z - e)) / 4 - y;
      const light = Math.max(0, (-dx * sun[0] + sun[1] - dz * sun[2]) / steep), shade = Math.min(1, Math.max(0, 1.02 - light + hollow * 26));
      // a steep face has more ground than it covers on a map, so it is given as many more motes; and so is where you stand
      const here = 1 + 3 * Math.exp(-((x - foot[0]) ** 2 + (z - foot[1]) ** 2) / 0.5);
      if (Math.random() > (0.035 + 0.965 * shade ** 2.3) * steep * here / 3.4) continue;
      spots.set([x, y, z, 0.35 + 0.6 * shade], n * 4);
      own.set([Math.random(), Math.sqrt(Math.random()), Math.random() * 2 - 1, Math.random()], n * 4);
      n++;
    }
    many = n;
    return [spots, own];
  }
  async function build() {
    const buffer = (kind, data) => { const b = gl.createBuffer(); gl.bindBuffer(kind, b); gl.bufferData(kind, data, gl.STATIC_DRAW); return b; };
    const attach = (p, name, size) => { const a = gl.getAttribLocation(p, name); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, size, gl.FLOAT, false, 0, 0); };
    const [spots, own] = await strew();
    points = gl.createVertexArray(); gl.bindVertexArray(points);
    buffer(gl.ARRAY_BUFFER, spots); attach(motes.p, "spot", 4); buffer(gl.ARRAY_BUFFER, own); attach(motes.p, "own", 4);
    const mesh = new Float32Array(N * N * 3), faces = new Uint32Array((N - 1) * (N - 1) * 6);
    for (let j = 0, f = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const k = j * N + i;
      mesh.set([(i - HALF) * STEP, at(i, j) - 0.012, (j - HALF) * STEP], k * 3);
      if (i < N - 1 && j < N - 1) { faces.set([k, k + 1, k + N, k + 1, k + N + 1, k + N], f); f += 6; }
    }
    ground = gl.createVertexArray(); gl.bindVertexArray(ground);
    buffer(gl.ARRAY_BUFFER, mesh); attach(solid.p, "spot", 3); buffer(gl.ELEMENT_ARRAY_BUFFER, faces);
    gl.bindVertexArray(null);
  }

  // where it is seen from: bearing round it, how high up the sky, how far, and the place looked at
  const VIEWS = [
    { bearing: 34, up: 56, far: 9.2, look: [0, -0.35, 0], wide: 40 },
    { bearing: 20, up: 13, far: 5.4, look: [0, 0.62, 0], wide: 36 },
    { bearing: 50.3, up: -20, far: 3.1, look: [0, 0.78, 0], wide: 46 },
  ];
  const ease = (t) => t * t * (3 - 2 * t), mix = (a, b, t) => a + (b - a) * t;
  function seenFrom(step, turned) {
    const k = Math.min(VIEWS.length - 2, Math.floor(step)), t = ease(step - k), a = VIEWS[k], b = VIEWS[k + 1];
    const round = (mix(a.bearing, b.bearing, t) + turned) * Math.PI / 180, up = mix(a.up, b.up, t) * Math.PI / 180, far = mix(a.far, b.far, t);
    const look = a.look.map((v, i) => mix(v, b.look[i], t));
    const eye = [look[0] + far * Math.cos(up) * Math.sin(round), look[1] + far * Math.sin(up), look[2] - far * Math.cos(up) * Math.cos(round)];
    // never under the ground: a person's height above it, and a little
    if (Math.max(Math.abs(eye[0]), Math.abs(eye[2])) < HALF * STEP) eye[1] = Math.max(eye[1], high(eye[0], eye[2]) + 0.07);
    return { eye, look, wide: mix(a.wide, b.wide, t) };
  }
  function matrix({ eye, look, wide }, ratio) {
    const unit = (v) => { const l = Math.hypot(...v); return v.map((c) => c / l); }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
    const back = unit(eye.map((c, i) => c - look[i])), side = unit(cross([0, 1, 0], back)), up = cross(back, side);
    // on a tall screen it is seen a little wider, so its sides stay in
    const f = 1 / Math.tan(wide * Math.PI / 360) * Math.min(1, 0.3 + 0.7 * ratio), n = 0.02, r = 30;
    const v = [side, up, back].map((a) => [...a, -dot(a, eye)]), rows = [v[0].map((c) => c * f / ratio), v[1].map((c) => c * f), v[2].map((c, i) => c * (r + n) / (n - r) + (i === 3 ? 2 * r * n / (n - r) : 0)), v[2].map((c) => -c)];
    // it stands a little above the middle, over the words
    rows[1] = rows[1].map((c, i) => c + 0.14 * rows[3][i]);
    return new Float32Array([0, 1, 2, 3].flatMap((c) => rows.map((row) => row[c])));
  }

  return {
    ready: fetch("matterhorn.bin").then((r) => r.arrayBuffer()).then((b) => { heights = new Uint16Array(b); return build(); }),
    // step: 0 from above, 1 from the air, 2 at the foot. form: how much of it has gathered. turned: degrees they turned it by
    draw(step, form, turned, ink) {
      if (!ground) return;
      const d = Math.min(2, devicePixelRatio || 1), w = Math.round(canvas.clientWidth * d), h = Math.round(canvas.clientHeight * d);
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
      gl.viewport(0, 0, w, h);
      gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      const from = seenFrom(step, turned), view = matrix(from, w / h);
      gl.enable(gl.DEPTH_TEST);
      if (form > 0.97) {
        gl.useProgram(solid.p); gl.uniformMatrix4fv(solid.at("view"), false, view);
        gl.colorMask(false, false, false, false); gl.disable(gl.BLEND); gl.depthMask(true);
        gl.bindVertexArray(ground); gl.drawElements(gl.TRIANGLES, (N - 1) * (N - 1) * 6, gl.UNSIGNED_INT, 0);
        gl.colorMask(true, true, true, true);
      }
      gl.useProgram(motes.p); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
      gl.uniformMatrix4fv(motes.at("view"), false, view); gl.uniform3fv(motes.at("eye"), from.eye);
      gl.uniform1f(motes.at("form"), form); gl.uniform1f(motes.at("now"), performance.now() / 1000 % 6283); gl.uniform1f(motes.at("big"), 1.25 * d); gl.uniform3fv(motes.at("colour"), ink);
      gl.bindVertexArray(points); gl.drawArrays(gl.POINTS, 0, many);
      gl.bindVertexArray(null); gl.depthMask(true);
    },
  };
};
