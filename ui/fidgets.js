// fidgets: what the flock does while kin thinks, as a hand does while the mind is elsewhere. Never a picture, only a motion; one is taken at random.
// Each gives, at s seconds in, a place for every mote by its own numbers. All are fine strands, drawn in the deep
const Fidgets = (() => {
  "use strict";
  const TAU = 2 * Math.PI, ease = (u) => { u = Math.min(1, Math.max(0, u)); return u * u * u * (u * (6 * u - 15) + 10); };
  const mix = (a, b, t) => a + (b - a) * t;
  // a mote sits a hair off its strand, a few a little further, so a strand is alive and never a ruled line
  const off = (v, w, by) => { const r = by * Math.sqrt(-2 * Math.log(1 - v * .985)) * .62, a = w * TAU; return [Math.cos(a) * r, Math.sin(a) * r]; };
  const seen = ([x, y, z], turn, tip) => { const c = Math.cos(turn), n = Math.sin(turn), X = x * c + z * n, Z = z * c - x * n, C = Math.cos(tip), N = Math.sin(tip); return [X, y * C - Z * N, Z * C + y * N]; };

  // a cat's cradle: taut strings between two hands, the figure taken off and made again
  const FIGURES = [
    { x: [-1, -.5, 0, .5, 1], at: ["012345", "543210", "012345", "543210", "012345"], by: [1, .08, .86, .08, 1] },
    { x: [-1, -.42, 0, .42, 1], at: ["012345", "301452", "534201", "301452", "012345"], by: [.8, .9, 1, .9, .8] },
    { x: [-1, -.66, 0, .66, 1], at: ["012345", "120453", "543210", "120453", "012345"], by: [.35, 1, .1, 1, .35] },
    { x: [-1, -.3, 0, .3, 1], at: ["012345", "214305", "240135", "214305", "012345"], by: [1, .55, .9, .55, 1] },
  ];
  function cradle(s) {
    const T = 2.9, n = Math.floor(s / T), u = ease(((s % T) / T - .22) / .62), A = FIGURES[n % 4], B = FIGURES[(n + 1) % 4], loose = Math.sin(Math.PI * u), wide = 96 * (1 - .16 * loose + .015 * Math.sin(s * 1.7));
    const node = (k, c) => { const y = (F) => (Number(F.at[c][k]) / 5 - .5) * 104 * F.by[c]; return [mix(A.x[c], B.x[c], u) * wide, mix(y(A), y(B), u) + loose * 7 * Math.sin(k * 2.1 + c), loose * 40 * Math.sin(k * 1.9 + c * 1.3)]; };
    const strings = Array.from({ length: 6 }, (_, k) => [0, 1, 2, 3, 4].map((c) => node(k, c)));
    return (own, u2, v, w) => {
      const k = Math.floor(own * 6), at = u2 * 4, c = Math.min(3, Math.floor(at)), t = at - c, p = strings[k][c], q = strings[k][c + 1], [dx, dy] = off(v, w, 1.15);
      return seen([mix(p[0], q[0], t) + dx, mix(p[1], q[1], t) + dy, mix(p[2], q[2], t)], .22 * Math.sin(s * .45), .1 * Math.sin(s * .37));
    };
  }

  // a coin spun on a table: up on its edge, then round and round as it lies down, quicker as it goes, and flicked up again
  function coin(s) {
    const T = 5.2, t = s % T, up = ease(t / .7), down = Math.min(1, Math.max(0, (t - .5) / (T - .9))), lies = mix(.12, 1.32, down ** 1.7) * up + 1.32 * (1 - up);
    const spin = 7.2 * t - .35 * t * t, round = 2.1 * t + 9 * down ** 3 * 2.4, R = 60, hop = 34 * Math.sin(Math.PI * Math.min(1, t / .7));
    return (own, u, v, w) => {
      const rim = own < .62, a = u * TAU, r = rim ? R : R * .93 * Math.sqrt(own * 7.3 % 1), [dx, dy] = rim ? off(v, w, 1.2) : [0, (v - .5) * 1.5], edge = rim ? (w - .5) * 9 : 0;
      // stood on its edge it turns about the upright; lying down, the way it leans goes round
      let x = Math.cos(a) * (r + dx), y = Math.sin(a) * (r + dx), z = edge + dy;
      const C = Math.cos(lies), N = Math.sin(lies), y1 = y * C - z * N, z1 = y * N + z * C, g = spin * (1 - down) + round, cg = Math.cos(g), sg = Math.sin(g);
      return seen([x * cg + z1 * sg, y1 + R * (1 - C) * .8 - hop, z1 * cg - x * sg], 0, .34);
    };
  }

  // a loop of cord that ties itself, turns to be looked at, and slips loose
  function knot(s) {
    const T = 7.5, u = (s % T) / T, m = ease(u / .34) * (1 - ease((u - .66) / .34)), size = mix(58, 25, m);
    return (own, u2, v, w) => {
      const a = own * TAU + s * .25, [dx, dy] = off(v, w, 2.1);
      const x = Math.sin(a) + 2 * m * Math.sin(2 * a), y = Math.cos(a) - 2 * m * Math.cos(2 * a), z = -1.5 * m * Math.sin(3 * a) + (1 - m) * .28 * Math.sin(2 * a + s);
      return seen([x * size + dx, y * size + dy, z * size + dx], s * .62, .5 + .18 * Math.sin(s * .5));
    };
  }

  // a row of weights, each swinging a little quicker than the last: in step, then a wave, then two by two, and in step again
  function swing(s) {
    const N = 13, ROUND = 26, REST = .8;
    return (own, u, v, w) => {
      const k = Math.min(N - 1, Math.floor(own * N)), at = (d) => TAU * (9 + k) * (s + REST - d) / ROUND, trails = u < .22, d = trails ? .16 * v : 0, z = 44 * Math.cos(at(d));
      const x = (k - (N - 1) / 2) * 17.5;
      if (trails) { const [dx, dy] = off(u / .22, w, 1.3 * (1 - v)); return [x + dx, z + dy, 0]; }
      const q = 2 * v - 1, r = 6.4 * Math.cbrt((u - .22) / .78), c = Math.sqrt(1 - q * q), g = w * TAU;
      return [x + Math.cos(g) * c * r, z + q * r, Math.sin(g) * c * r];
    };
  }

  // the one an offshoot has: a turning ball, and a ring round it that fills once a minute, so a long think tells its own time
  function minute(s) {
    const gone = s / 60 % 1;
    return (own, u, v, w) => {
      if (own < .34 && u < gone) { const [dx] = off(v, w, 1.1), a = u * TAU; return [Math.sin(a) * (62 + dx), -Math.cos(a) * (62 + dx), 0]; }
      const q = 2 * v - 1, a = u * TAU + s * .9 + q * 1.4, r = Math.sqrt(1 - q * q) * 37;
      return seen([Math.cos(a) * r, q * 37, Math.sin(a) * r], 0, .3);
    };
  }
  const loose = (way) => (s) => { const place = way(s); return (own, u, v, w) => { const [x, y, z] = place(own, u, v, w); return [x, y, z, w > .97 ? 5 : .15]; }; };
  const ALL = [minute, cradle, coin, knot, swing].map(loose), held = ALL[1](0);
  let last = null;
  return {
    ALL,
    // one at random, never the one before
    next() { const rest = ALL.filter((f) => f !== last); return last = rest[Math.floor(Math.random() * rest.length)]; },
    // for whoever asked their Mac for less motion: a cradle held still
    still: () => held,
  };
})();
