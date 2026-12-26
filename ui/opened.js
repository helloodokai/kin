// A picture opened up to stand in (ADR 0093): each place in it as far off as the Mac judged it to be, torn where something
// near stands before something far, and motes laid on it as its own lights and darks fall. Nothing here draws.
"use strict";

const Opened = (() => {
  const EYES = 1.7, NEAR = 2.6, TORN = 1.13, MOTES = 560000;     // how high their eyes are; how far off the nearest thing in it is, in metres; how much farther off a neighbour is part of something else
  const FAR = { outside: 110, inside: 8.5 };
  // near: {w, h, near}, how near each place is (0 to 1); wide, high: how far out of straight ahead its edges are
  function surface({ w, h, near }, inside, wide, high) {
    const far = inside ? FAR.inside : FAR.outside, pos = new Float32Array(w * h * 3), z = new Float32Array(w * h), idx = [], face = new Int32Array(w * h * 2).fill(-1);
    for (let k = 0; k < z.length; k++) {
      z[k] = 1 / (1 / far + near[k] * (1 / NEAR - 1 / far));
      pos[k * 3] = ((k % w) / (w - 1) * 2 - 1) * wide * z[k]; pos[k * 3 + 1] = EYES + (1 - Math.floor(k / w) / (h - 1) * 2) * high * z[k]; pos[k * 3 + 2] = -z[k];
    }
    const whole = (a, b, c) => Math.max(z[a], z[b], z[c]) < Math.min(z[a], z[b], z[c]) * TORN;
    for (let y = 0; y < h - 1; y++) for (let x = 0; x < w - 1; x++) {
      const a = y * w + x, b = a + 1, c = a + w, d = c + 1;
      if (whole(a, c, b)) { face[a * 2] = idx.length / 3; idx.push(a, c, b); }
      if (whole(d, b, c)) { face[a * 2 + 1] = idx.length / 3; idx.push(d, b, c); }
    }
    return { pos, idx: Uint32Array.from(idx), nor: new Float32Array(w * h * 3), names: [], face, w, h, near };
  }
  // where the motes go, as lie() has it in solids.js: more where there is more ink to show, which is its light on a dark
  // room and its dark on a light one, and how each place differs from what is round it. Its edges thin out to nothing
  function lies(m, { width, height, light }, dark) {
    const sums = new Float64Array(width * height + 1), w1 = width + 1, S = new Float64Array(w1 * (height + 1)), sign = dark ? 1 : -1;
    for (let y = 0; y < height; y++) for (let x = 0, r = 0; x < width; x++) { r += light[y * width + x]; S[(y + 1) * w1 + x + 1] = S[y * w1 + x + 1] + r; }
    const round = (x, y, R) => { const x0 = Math.max(0, x - R), x1 = Math.min(width, x + R + 1), y0 = Math.max(0, y - R), y1 = Math.min(height, y + R + 1); return (S[y1 * w1 + x1] - S[y0 * w1 + x1] - S[y1 * w1 + x0] + S[y0 * w1 + x0]) / ((x1 - x0) * (y1 - y0)); };
    const edge = (x, y) => Solids.smooth(0, 0.07, Math.min(x / width, 1 - x / width)) * Solids.smooth(0, 0.09, Math.min(y / height, 1 - y / height));
    for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
      const k = y * width + x, l = light[k], at = Math.floor(y / height * m.h) * m.w + Math.floor(x / width * m.w), own = dark ? l : 1 - l;
      const ink = Solids.clamp(own * 0.5 + 0.12 + (l - round(x, y, 40)) * sign * 1.1 + (l - round(x, y, 4)) * sign * 1.8, 0.01, 1);
      sums[k + 1] = sums[k] + (m.near[at] < 0.006 ? 0.03 : 1) * ink * ink * edge(x, y);     // the sky is only air
    }
    const all = sums[width * height], tri = new Uint32Array(MOTES), a = new Float32Array(MOTES), b = new Float32Array(MOTES);
    for (let k = 0, tries = 0; k < MOTES && tries < MOTES * 6; tries++) {
      const want = Math.random() * all; let lo = 0, hi = width * height; while (lo < hi - 1) { const q = (lo + hi) >> 1; if (sums[q] <= want) lo = q; else hi = q; }
      const x = (lo % width + Math.random()) / width * (m.w - 1), y = (Math.floor(lo / width) + Math.random()) / height * (m.h - 1), cx = Math.floor(x), cy = Math.floor(y), fx = x - cx, fy = y - cy, low = fx + fy > 1, f = m.face[(cy * m.w + cx) * 2 + (low ? 1 : 0)];
      if (f < 0) continue;
      tri[k] = f; a[k] = low ? 1 - fy : fy; b[k] = low ? 1 - fx : fx; k++;
    }
    return { tri, a, b, area: 1 };
  }
  // where in it a place in the picture is (x and y from 0 to 1)
  const spot = (m, x, y) => { const k = (Math.round(Solids.clamp(y) * (m.h - 1)) * m.w + Math.round(Solids.clamp(x) * (m.w - 1))) * 3; return [m.pos[k], m.pos[k + 1], m.pos[k + 2]]; };
  return { surface, lies, spot, EYES, MOTES };
})();
