// kin's presence: its flock, living on the whole screen. How a mote moves is the murmuration's (murmuration.js): each goes by
// its neighbours, so the body folds, thins and rolls by itself and is never twice the same. What is here is kin's side of it:
// where its home is, how lively it is, what draws it, and what it is asked to become. Nothing here says where a mote goes.
//
// A way (WAYS) is a temper, not a picture: resting it wheels about its home; thinking it draws in and turns on itself, the way
// the question leans; reaching it streams out and back; reading it lies flat and a slow light passes through; waiting it flows
// round an open ring; remembering it turns the other way. A shape is a place for each mote, which it is drawn to and still
// breathes in: a formation, the signal, the cog, the mic, kin's mark, a voice, a form's fields, a wing. Any set of points will do.
//
// It has a life of its own besides: what it follows wanders, now and then something passes through it and it parts and closes,
// and it feels what the person does (stir): a key, a press, a word heard goes through it as a ripple from where it was.
// It is slow by nature and quick only for a moment when it must be. kin is always one full, soft body: never thin lines of
// motes, never a few stray ones; one apart from the rest fades.
// An offshoot is a smaller one that splits from kin to work on something on its own. Side by side with an app (ADR 0054) it
// leans on the edge kin shares with it, the seam.
"use strict";

const Presence = (canvas, { count = 640, scale = 1, at = null, mark = false } = {}) => {
  const PER = 8;                 // how many motes to each one asked for: a flock of 640 is that many times finer
  const GROWS = mark ? 1.3 : 1;  // room for the birds that join kin's own over time (grow)
  const FULL = Math.round(count * PER), MOST = Math.round(FULL * GROWS);
  const hash = (n) => { const x = Math.sin(n * 127.1) * 43758.5453; return x - Math.floor(x); };
  const gauss = () => Math.sqrt(-2 * Math.log(Math.random() + 1e-9)) * Math.cos(2 * Math.PI * Math.random());
  const clamp = (x, a, b) => Math.min(b, Math.max(a, x));

  // kin's mark: the bank, the moment a flock banks, which kin's own flock forms as it opens. One curved stroke rising
  // left to right, full in the middle and fine at both ends. Its leading edge is in kin's own colour as kin opens, as its
  // icon is (the hint): those motes scatter through the flock as the bank loosens, then fade to ink
  const bend = (t) => { const m = 1 - t; return [2 * m * t * 0.38 + t * t * 0.82 - 0.4, m * m * 0.37 - 2 * m * t * 0.37 + t * t * 0.17]; };
  const BANK = 545 * scale, MARK_MS = 4600;
  function bank(i) {
    const along = hash(i + 0.5), [x0, y0] = bend(Math.max(0, along - 0.01)), [x1, y1] = bend(Math.min(1, along + 0.01));
    const len = Math.hypot(x1 - x0, y1 - y0), across = (hash(i * 3.7) + hash(i * 9.1) + hash(i * 1.3) - 1.5) / 1.5;
    const d = across * (0.1 * Math.pow(Math.sin(Math.PI * along), 0.9) + 0.004), [x, y] = bend(along);
    return [(x - (y1 - y0) / len * d) * BANK, (y + (x1 - x0) / len * d) * BANK, 0, 0.4];
  }
  const leads = (i) => hash(i + 3301) < Math.pow(clamp((hash(i + 0.5) - 0.55) / 0.25, 0, 1), 1.3);

  const flock = Murmuration(canvas, MOST, (i) => [Math.random(), Math.random(), Math.random(), mark && leads(i) ? 1 : 0]);

  // ---- its tempers ----
  // size: of its whole body. speed: how far the leader flies in a second, in body lengths. turns: how tightly it wheels. long,
  // broad, thin: the sheet that trails behind it. room: how far from home it goes, across and down. with, apart: how much a mote
  // goes by its neighbours, and keeps from them. follow: how closely it keeps to where the leader has been
  const REST = { size: 1.2, speed: 0.62, turns: 1.1, long: 2.7, broad: 1.05, thin: 0.14, roomy: 1.15, tall: 0.5, with: 0.9, apart: 0.5, follow: 2.1, roam: 0.05, hawk: 1, flat: 0, mist: 0, light: 0, out: 0, round: 0 };
  const way = (more) => ({ ...REST, ...more });
  const WAYS = {
    resting: REST,
    idle: way({ size: 1.7, speed: 0.36, broad: 1.4, thin: 0.4, mist: 1, hawk: 0.3 }),
    stirring: way({ speed: 0.85 }),
    thinking: way({ size: 1.25, speed: 1.35, turns: 2, long: 3.6, broad: 0.95, thin: 0.16, roomy: 0.95, tall: 0.75, follow: 3.6, hawk: 0 }),
    speaking: way({ size: 0.9, hawk: 0, shape: "voice" }),
    reaching: way({ size: 1.2, speed: 2, turns: 0.8, long: 3.4, broad: 0.85, out: 1, follow: 4.2, hawk: 0 }),
    reading: way({ size: 1.2, speed: 0.5, turns: 1, broad: 1.3, flat: 1, light: 1, hawk: 0, roomy: 0.95, tall: 0.42 }),
    making: way({ size: 0.9, hawk: 0, shape: "sheet" }),
    waiting: way({ size: 0.9, hawk: 0, round: 1 }),
    remembering: way({ size: 1.25, speed: -0.9, turns: 1.6, long: 3.4, broad: 0.95, tall: 0.7, follow: 3, hawk: 0 }),
    watching: way({ speed: 0.5, mist: 0.45, broad: 1.15, thin: 0.25, hawk: 0.4 }),
    gear: way({ shape: "gear" }), mic: way({ shape: "mic" }), micHearing: way({ shape: "mic" }), micDozing: way({ shape: "mic", speed: 0.3 }),
  };
  // the ways it has while kin is doing something: only then is kin's own colour on it (ADR 0096)
  const WORKS = new Set(["thinking", "reaching", "reading", "making", "waiting", "remembering"]), PART = 0.18;       // PART: how much of it wears it
  const SHOWS = Object.keys(REST);
  const now_ = { ...REST };    // how much of each it shows now, eased

  // ---- the shapes it knows by itself ----
  const V = 3.2 * scale;       // the unit the cog and the mic are drawn in
  // a mote's place in the mic, by its own number: most in the capsule's band, the rest along the cradle, stem and foot
  function mic() {
    const s = Math.random();
    // drawn large enough in units that its motes read as an outline, not a blot, at a part's small scale
    const breathe = 1.8;
    const w = V * 3, h = V * 4.6, top = -V * 4.4;
    if (s < 0.58) {
      // a stadium (straight sides, round ends) walked round its edge; a band, not a fill, so it reads as an outline
      const k = 0.78 + 0.22 * Math.random(), L = 2 * (h - w), P = 2 * L + 2 * Math.PI * w;
      let d = Math.random() * P, x, y;
      if (d < L) { x = w; y = -L / 2 + d; }
      else if ((d -= L) < Math.PI * w) { x = w * Math.cos(d / w); y = L / 2 + w * Math.sin(d / w); }
      else if ((d -= Math.PI * w) < L) { x = -w; y = L / 2 - d; }
      else { d -= L; x = -w * Math.cos(d / w); y = -L / 2 - w * Math.sin(d / w); }
      return [(x * k ) * breathe, (top + y * k ) * breathe];
    }
    if (s < 0.82) {
      // the cradle: an open arc round the capsule's lower half
      const f = (s - 0.58) / 0.24, phi = Math.PI * (0.08 + 0.84 * f), r = V * 5.2;
      return [(Math.cos(phi) * r ) * breathe, (top + V * 0.8 + Math.sin(phi) * r + gauss() * 0.3 * V) * breathe];
    }
    if (s < 0.9) return [gauss() * 0.25 * V * breathe, (top + V * 6 + (s - 0.82) / 0.08 * V * 3 ) * breathe];
    return [((s - 0.95) / 0.05 * V * 2.6 ) * breathe, (top + V * 9.2 + gauss() * 0.25 * V) * breathe];
  }
  const SHAPES = {
    bank,
    voice: (i) => { const u = clamp(gauss() * 0.42, -1, 1); return [u * 150 * scale, gauss() * 7 * scale * Math.cos(u * 1.5), gauss() * 5, 1 + 9 * Math.abs(u) ** 3]; },
    // making: a hollow body wound from one thread, turning in the deep
    sheet: (i) => { const u = (i + 0.5) / FULL % 1 * 2 - 1, a = i % 34 / 34 * 2 * Math.PI + u * 5.2, r = Math.sqrt(1 - u * u) * 88 * scale; return [Math.cos(a) * r + gauss(), u * 80 * scale, Math.sin(a) * r, 0.5]; },
    gear: () => { const a = Math.random() * 2 * Math.PI, teeth = 0.5 + 0.5 * Math.tanh(4 * Math.cos(8 * a)), out = V * (6.2 + 2.2 * teeth), r = V * 3.2 + (out - V * 3.2) * Math.random(); return [Math.cos(a) * r, Math.sin(a) * r, 0, 0]; },
    mic: () => [...mic(), 0, 0],
  };

  // ---- what kin wants of it now ----
  let want = WAYS.resting, wantName = "resting", sizeNow = 1, sizeWant = 1, lent = 0, alive = true;
  let ring = null;             // attending: the box it flows round
  let fields = null, filling = -1;   // tending a form: its fields' boxes, and the one being filled (-1 for none)
  let sways = null;                  // how a formation moves as a whole: a nod, a shake (now => [across, down, turned])
  let figure = null, inTime = null;  // a formation: its dots in window pixels, and how open it stands as it keeps time
  let signal = null, finished = 0;   // the signal: the picture of what kin is doing, and how many steps are done
  let thought = null;          // a fidget: which, since when, and how many steps are done
  let timer = null;            // the timer: since when, the picture in its middle, and until when that shows
  let wing = null;             // a sweep: the wing it carries an answer away on
  let seam = null, onLeft = false, level = innerHeight / 2, tall = innerHeight * 0.6;
  let shaken = -1e9;           // when it last shuddered
  let beaten = -1e9, beatBy = 0, hurry = 0, quick = 0, slow = 0;
  let homeX = at ? at[0] : innerWidth / 2, homeY = at ? at[1] : innerHeight / 2;
  let stretch = [1, 0, 0, 0];  // the part of it in kin's own colour: which way the flock lies, how far along that it is, and half its length
  let mid = [homeX, homeY, 0], half = [120 * scale, 90 * scale, 90 * scale], box = { x: homeX, y: homeY, wide: 90 * scale, tall: 60 * scale }, widest = 140 * scale, tallest = 80 * scale;
  let pace = 1, bendy = 1, broad = 1, pacing = 1, lean = [0.48, 0.26, 0.12, 1];
  const born = performance.now(), waves = [];
  const rush = () => { hurry = 1; };
  const KNOTS_MOST = 12, PER_KNOT = 7 * PER, STAYS = 0.34;   // STAYS: how many keep the seam while the rest think, so kin never seems to have left it

  // the window's size, and its points to a pixel
  let W = innerWidth, H = innerHeight, dpr = 1;
  function fit() { W = innerWidth; H = innerHeight; dpr = Math.min(2, devicePixelRatio || 1); cover(null); }
  // the part of the window its canvas covers, [left, top, wide, high], or all of it (null): at rest only the room it is in, so
  // a window as big as a screen is not put together again for a flock in one part of it. Where it is drawn is the same
  let view = null;
  function cover(part) {
    view = part;
    const [l, t, w, h] = view || [0, 0, W, H], by = (v) => Math.round(v * dpr);
    if (canvas.width !== by(w)) canvas.width = by(w);
    if (canvas.height !== by(h)) canvas.height = by(h);
    for (const [k, v] of Object.entries({ left: l, top: t, width: w, height: h })) canvas.style[k] = view ? `${v}px` : "";
  }
  // the room it is in and some way round it, to the edges of the window; and whether it is still well inside what is covered.
  // By eights, so what is drawn at a quarter of the size falls on the same pixels
  const AROUND = 120, WITHIN = 40, EIGHT = 8;
  const reaches = (by) => [0, 1].map((k) => [Math.max(0, mid[k] - half[k] - by), Math.min(k ? H : W, mid[k] + half[k] + by)]);
  const room = () => {
    const [[l, r], [t, b]] = reaches(AROUND), left = Math.floor(l / EIGHT) * EIGHT, under = Math.floor((H - b) / EIGHT) * EIGHT;
    return [left, H - under - Math.ceil((H - under - t) / EIGHT) * EIGHT, Math.min(W - left, Math.ceil((r - left) / EIGHT) * EIGHT), Math.ceil((H - under - t) / EIGHT) * EIGHT];
  };
  const roomed = () => { const [[l, r], [t, b]] = reaches(WITHIN); return l >= view[0] && t >= view[1] && r <= view[0] + view[2] && b <= view[1] + view[3]; };
  fit(); addEventListener("resize", refit);
  // it never leaves the window: where it goes is on screen, the way there too, and it comes in as the window closes on it
  const EDGE = 36;
  // flying free, it is given room for the whole of it, as it has been resting lately; a shape or what it shows is where it is put
  const roomy = () => (want.shape || ring || fields || figure || seam ? [EDGE, EDGE] : [widest, tallest].map((v) => Math.max(EDGE, v * sizeWant + 14)));
  const within = (x, y, [a, b] = [EDGE, EDGE]) => [Math.min(a, W / 2), Math.min(b, H / 2)].map((m, k) => clamp(k ? y : x, m, (k ? H : W) - m));
  const seen = (b) => b.top + b.height / 2 > 0 && b.top + b.height / 2 < H && b.left + b.width / 2 > 0 && b.left + b.width / 2 < W;
  function refit() { fit(); busyAt = performance.now(); if (!wing) to(homeX, homeY); }

  // the ink and kin's own colour, read now and then and at once when the theme changes, with a little of the mood's colour in the ink. They are read from the
  // page's root: WebKit does not always restyle a canvas when the Mac turns dark
  const probe = document.createElement("i");
  probe.style.cssText = "position:absolute;width:0;height:0;overflow:hidden;color:var(--ink);background-color:var(--kin)";
  document.documentElement.append(probe);
  const rgb = (c) => (String(c).match(/[\d.]+/g) || []).slice(0, 3).map(Number);
  let mood = null, ink = [0, 0, 0], own = [0, 0, 0];
  const inked = () => { let i = rgb(getComputedStyle(probe).color); if (i.length < 3) i = rgb(getComputedStyle(canvas).color); ink = i.map((v, n) => v * 0.84 + (mood || i)[n] * 0.16); own = rgb(getComputedStyle(probe).backgroundColor); };
  inked();
  const dark = matchMedia("(prefers-color-scheme: dark)"), themed = new MutationObserver(inked);
  dark.addEventListener("change", inked);
  themed.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme", "style"] });

  // everything eases in and out: a critically damped spring, never a jump. T is about how many seconds it takes
  const sp = {}, gl = {};
  const glide = (name, to, T, dt) => {
    const x = gl[name] ?? to, w = 2 / T, e = w * dt, f = 1 / (1 + e + 0.48 * e * e + 0.235 * e * e * e), v = sp[name] || 0, c = x - to, m = (v + w * c) * dt;
    sp[name] = (v - w * m) * f;
    return gl[name] = to + (c + m) * f;
  };

  // ---- its own life ----
  // the one in front, flying as it likes: it holds its pace, its turning wanders, and it bends back toward home before it is too
  // far out. Where it has been is the body. Everything here is from home, in body sizes; dist is how far it has flown
  const TRAIL = 32;
  const lead = { p: [0.4, 0, 0], d: [1, 0.2, 0.1], turn: [0, 0, 1], side: [0, 1, 0.3], dist: 0 };
  const unit = (v) => { const l = Math.hypot(...v) || 1; return v.map((x) => x / l); };
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  let flown = [];
  const LONGEST = 6;
  // as it is born it has a flight behind it already
  for (let i = 0; i < 260; i++) { fly(1 / 40, { ...REST, speed: 1 }, 1); }
  function fly(dt, w, bent) {
    // its turning wanders, about an axis that tips over slowly, so it wheels, climbs and dives, never the same loop twice
    for (let k = 0; k < 3; k++) lead.turn[k] += -lead.turn[k] * dt * 0.7 * w.turns + gauss() * Math.sqrt(dt) * [0.9, 0.9, 1.25][k] * w.turns;
    const go = Math.max(0.05, Math.abs(w.speed)), room = [w.roomy, w.tall, 0.62], q = lead.p.map((x, k) => (x - (k === 0 ? lead.aim?.[0] || 0 : k === 1 ? lead.aim?.[1] || 0 : 0)) / room[k]), far = Math.hypot(...q);
    const swing = cross(lead.turn, lead.d), back = unit(q).map((x, k) => -x / room[k]);
    const pull = Math.max(0, far - 0.45) * 3.4;
    lead.d = unit(lead.d.map((x, k) => x + (swing[k] * bent + back[k] * pull) * dt * go * 1.7));
    // the sheet lies the way they bank: out along the turn, tipping over smoothly as the turn changes
    const out = unit(swing.map((x, k) => x * bent + back[k] * pull)), flat = out.map((x, k) => x - lead.d[k] * (out[0] * lead.d[0] + out[1] * lead.d[1] + out[2] * lead.d[2]));
    const s = lead.side[0] * flat[0] + lead.side[1] * flat[1] + lead.side[2] * flat[2] < 0 ? -1 : 1;
    lead.side = unit(lead.side.map((x, k) => x + (s * flat[k] - x) * Math.min(1, dt * go * 1.5)));
    lead.p = lead.p.map((x, k) => x + lead.d[k] * go * dt);
    lead.dist += go * dt;
    flown.push([lead.dist, lead.p, lead.side]);
    if (flown.length > 40 && flown[0][0] < lead.dist - LONGEST) flown = flown.filter((f) => f[0] >= lead.dist - LONGEST - 0.2);
  }
  // the flight behind it, evenly along its length: the places, and how the sheet lay at each
  const trail = new Float32Array(TRAIL * 3), sides = new Float32Array(TRAIL * 3);
  // the middle of where it has been lately, so the body as a whole stays about home however it flies
  const heart = [0, 0, 0];
  function behind(long) {
    let j = flown.length - 1;
    for (let i = 0; i < TRAIL; i++) {
      const at = lead.dist - long * i / (TRAIL - 1);
      while (j > 1 && flown[j - 1][0] > at) j--;
      const a = flown[Math.max(0, j - 1)], b = flown[j], f = b[0] > a[0] ? clamp((at - a[0]) / (b[0] - a[0]), 0, 1) : 0;
      for (let k = 0; k < 3; k++) { heart[k] += (b[1][k] - heart[k]) / (TRAIL * 40); trail[i * 3 + k] = -0.9 * heart[k] + a[1][k] + (b[1][k] - a[1][k]) * f; sides[i * 3 + k] = a[2][k] + (b[2][k] - a[2][k]) * f; }
    }
  }
  const hawk = { from: [0, 0, 0], to: [0, 0, 0], t: -1, ms: 1, next: performance.now() + 5000 + Math.random() * 6000 };
  function wander(dt, now, bent) {
    // reaching, home itself is flung out one way and back, then another
    const on = now_.out, go = T * 0.5 + 0.9 * Math.sin(T * 0.37), r = on * (0.2 + 1.6 * (0.5 - 0.5 * Math.cos(T * 1.5)));
    lead.aim = [Math.cos(go) * r, Math.sin(go) * r * 0.7];
    fly(dt * (0.5 + 0.5 * pacing) * (1 + 0.6 * hurry), now_, bent);
    behind(now_.long);
    if (hawk.t < 0 && now > hawk.next) {
      const a = Math.random() * 2 * Math.PI, b = gauss() * 0.4;
      Object.assign(hawk, { t: now, ms: 1500 + 1400 * Math.random(), from: [Math.cos(a) * 1.7, Math.sin(a) * 1.1, b], to: [-Math.cos(a + b) * 1.7, -Math.sin(a + b) * 1.1, -b] });
    }
    if (hawk.t >= 0 && now - hawk.t > hawk.ms) { hawk.t = -1; hawk.next = now + 5000 + Math.random() * 14000; }
  }

  // ---- the shape it is drawn to now ----
  // the one that matters most: which it is (a new one gives each mote a new place), its middle, how it is turned, how firmly it
  // is held and how clearly its motes show
  let shown = "", points = null, breath = 0, nod = 0;
  function shaped(now, t, sway) {
    const turn = (s, a = 0, y = 0) => { const c = Math.cos(a) * s, n = Math.sin(a) * s, cy = Math.cos(y), sy = Math.sin(y); return [c * cy, n * cy, -sy * s, -n, c, 0, c * sy, n * sy, s * cy]; };
    const home = [here[0], here[1], 0], S = sizeNow;
    if (wing) return { key: "wing", points: wingOf, mid: [wing.x, wing.y, 0], turn: turn(1), firm: 9, clear: 0.2 };
    const [across, down, turned] = sways ? sways(now) : [0, 0, 0];
    if (figure) return { key: figure, points: (i) => { const [x, y] = figure[i % figure.length]; return [x - homeX, y - homeY, 0, 0.1]; }, mid: [here[0] + across, here[1] + down, 0], turn: turn(inTime ? inTime(now) : 1, turned), firm: inTime || sways ? 7 : 5, clear: tight() ? 0.7 : 1, few: tight() };
    if (fields) return { key: fields, points: fieldOf, mid: home, turn: turn(1), firm: 6, clear: 0.5, few: fields.reduce((sum, b) => sum + b.width, 0) < 480 };
    if (want.shape === "gear") return { key: "gear", points: SHAPES.gear, mid: home, turn: turn(S, t * 0.12), firm: 7, clear: 0.8 };
    if (want.shape === "mic") return { key: "mic", points: SHAPES.mic, mid: home, turn: turn(S * (1 + (0.035 + 0.025 * nod) * Math.sin(breath)), nod * (0.34 + 0.07 * Math.sin(breath))), firm: 7 - 3 * nod, clear: 0.8 };
    if (timer && !ring && !seam) return { key: timer, points: timerOf(now, t), mid: home, turn: turn(1), firm: 6, clear: 0.7, light: 1, moves: true };
    if (thought && !ring && !seam) return { key: thought.of, points: thoughtOf(now), mid: home, turn: turn(S), firm: 11, clear: 0.4, moves: true };
    if (signal && !ring && !seam) return { key: signal, points: signalOf, mid: [here[0] + shudders(now), here[1], 0], turn: turn(S * (1 + 0.025 * Math.sin(t * 2.2)), 0.05 * Math.sin(t * 1.3), 0.32 * Math.sin(t * 0.7)), firm: 5.5, clear: 0.35, light: 1 };
    if (want.shape && !ring && !seam) return { key: want.shape, points: SHAPES[want.shape], mid: home, turn: want.shape === "voice" ? turn(S) : turn(S, 0.1 * Math.sin(t * 0.3), t * 0.35), firm: want.shape === "voice" ? 5 : 3, clear: 0.2, voice: want.shape === "voice" };
    if (mark && now - born < MARK_MS && wantName === "resting" && !ring) return { key: "bank", points: bank, mid: home, turn: turn(0.35 + 0.65 * (1 - (1 - Math.min(1, (now - born) / 1600)) ** 3)), firm: 6, clear: 0.55, young: true };
    return null;
  }
  // a small figure would be a blot with every mote dark in it: most of them go faint there
  const tight = () => { const [l, t, r, b] = bounds(figure); return figure.length > 400 && Math.max(r - l, b - t) < 240 && count_ > 2000; };
  // the wing: as tall as the words, bowed like a crescent, its middle leading
  const wingOf = () => { const u = Math.sign(Math.random() - 0.5) * Math.random() ** 0.85; return [-wing.way * (80 * u * u + 80 * Math.random() ** 2), u * wing.tall / 2, gauss() * 12, 3]; };
  // lines along the foot of things: a form's fields, most under the one being filled, or words that matter. Each has motes
  // for its length, so all are of one weight
  const fieldOf = () => {
    let at = Math.random() * fields.reduce((sum, b) => sum + b.width, 0), b = fields.find((f) => (at -= f.width) <= 0) || fields[0];
    if (filling >= 0 && Math.random() < 0.55) b = fields[filling];
    return [b.left + b.width * Math.random() - homeX, b.top + b.height + 9 + gauss() * 1.3 - homeY, 0, 0.8];
  };
  // a shake of the head by whatever picture it is: quick, side to side, and dying away
  const SHUDDERS = 1100;
  const shudders = (now) => { const u = (now - shaken) / SHUDDERS; return u > 0 && u < 1 ? 22 * (1 - u) * Math.sin(u * 7 * Math.PI) : 0; };
  // the few motes that are the knots under it, one for each step finished, in a row at foot; null for the rest
  const knotOf = (i, done, foot, u, v) => {
    const knots = Math.min(done, KNOTS_MOST);
    if (i % FULL < FULL - knots * PER_KNOT) return null;
    const n = Math.floor((FULL - 1 - i % FULL) / PER_KNOT), a = u * 2 * Math.PI, r = 2.8 * Math.sqrt(v);
    return [(n - (knots - 1) / 2) * 13 + Math.cos(a) * r, foot + Math.sin(a) * r, 0, 0];
  };
  // a fidget: every mote keeps its own part in the motion, so it is one thing moving and never a crowd
  const thoughtOf = (now) => {
    const place = thought.of(Math.max(0, now - thought.since) / 1000);
    return (i) => { const u = hash(i * 3.7 + 1), v = hash(i * 9.1 + 2); return knotOf(i, thought.done, 88, u, v) || place(hash(i + 0.5), u, v, hash(i * 5.3 + 3)); };
  };
  // the signal: most in the picture, a few loose about its edge, and a small knot under it for each step finished
  const signalOf = (i) => {
    const knot = knotOf(i, finished, Math.max(...bounds(signal).slice(3)) + 20, Math.random(), Math.random());
    if (knot) return knot;
    const [x, y] = signal[Math.floor(Math.random() * signal.length)], stray = Math.random() < 0.07 ? 7 : 0;
    return [x + gauss() * 1.1, y + gauss() * 1.1, gauss() * 9, stray || 0.3];
  };
  // the timer, for a small flock at work: its body in the middle, a picture of the step as one begins and then a turning ball,
  // and a ring round it that fills once a minute. A mote's place on the ring is its own; it leaves the body as the time comes
  // round to it, and at each whole minute they all fall back in
  const RING_SHARE = 0.4, RING_R = 21, BALL_R = 13, PICTURE_BY = 0.2, PICTURED = 3200;
  const timerOf = (now, t) => {
    const gone = ((now - timer.since) / 60000) % 1, places = now < timer.until ? timer.places : null;
    return (i) => {
      const a = hash(i + 0.5), own = hash(i * 3.7), other = hash(i * 9.1);
      if (own < RING_SHARE && a < gone) { const r = RING_R + (other - 0.5) * 1.6, at = a * 2 * Math.PI; return [Math.sin(at) * r, -Math.cos(at) * r, 0, 0.1]; }
      if (places) { const [x, y] = places[Math.floor(other * places.length)]; return [x * PICTURE_BY, y * PICTURE_BY, 0, 0.2]; }
      const u = 2 * other - 1, round = a * 2 * Math.PI + t * 1.6 + u * 1.4, r = Math.sqrt(1 - u * u) * BALL_R;
      return [Math.cos(round) * r, u * BALL_R, Math.sin(round) * r, 0.2];
    };
  };
  let boundsOf = null, boundsAre = null;
  function bounds(list) {
    if (boundsOf !== list) { boundsOf = list; boundsAre = list.reduce(([l, t, r, b], [x, y]) => [Math.min(l, x), Math.min(t, y), Math.max(r, x), Math.max(b, y)], [Infinity, Infinity, -Infinity, -Infinity]); }
    return boundsAre;
  }

  // ---- as much as this Mac draws easily ----
  const keepUp = Presence.keeping();
  const CALM = 0.62;      // its pace, of what it was, once they are somewhere else and it is at rest

  const start = [homeX, homeY];
  if (flock) flock.begin((i) => mark ? (([x, y]) => [start[0] + x * 0.35, start[1] + y * 0.35, gauss() * 4])(bank(i)) : [start[0] + gauss() * 34 * scale, start[1] + gauss() * 22 * scale, gauss() * 22 * scale]);

  let then = null, tick = 0, T = Math.random() * 1000, shape = null, count_ = FULL, busyAt = performance.now();
  function draw(now) {
    if (!alive) return;
    tick++;
    // left alone and at rest it needs only every other frame: slow things look the same, and the Mac rests too
    const lively = wantName !== "resting" && wantName !== "idle" && wantName !== "watching" || figure || wing || ring || fields || signal || thought || timer || waves.length || quick > 0 || flight || (gl.hand || 0) > 0.02 || now - born < 9000;
    if (lively) busyAt = now;
    const spare = now - busyAt > 12000;
    // and while they are in another app it settles: it goes slower, so fewer still look as smooth
    const settles = spare && !document.hasFocus(), calm = glide("calm", settles ? CALM : 1, settles ? 6 : 0.5, clamp((now - (then ?? now)) / 1000, 0.004, 1 / 15));
    if (spare) setTimeout(() => requestAnimationFrame(draw), settles && calm < CALM + 0.05 ? 38 : 22); else requestAnimationFrame(draw);
    if (spare ? !view || !roomed() : view) cover(spare ? room() : null);
    const ms = then === null ? 16.7 : now - then; then = now;
    const share = keepUp(ms, spare);
    const dt = clamp(ms / 1000 * calm, 0.004, 1 / 30);
    if (tick % 60 === 0) inked();

    sizeNow = glide("size", sizeWant, 1.4, dt);
    for (const k of SHOWS) now_[k] = glide(`its ${k}`, want[k], k === "mist" && want.mist ? 5 : 1.1 - 0.6 * quick, dt);
    pacing = glide("pace", pace, 3, dt); const bent = glide("bend", bendy, 5, dt), wideBy = glide("broad", broad, 5, dt);
    hurry = Math.max(0, hurry - dt * 0.7); quick = Math.max(0, quick - dt * 1.3);
    T += dt * (0.7 + 0.5 * pacing) * (0.8 + now_.speed);
    const t = now / 1000 * 0.55;

    // how the flock's own body is: a few of them, asked after without waiting
    const some = spare && tick % 4 ? null : flock.some();
    if (some) measured(some, dt);
    else for (let k = 0; k < 2; k++) mid[k] += (sp.mid?.[k] || 0) * dt;

    sweeping_(ms);
    travel(now, dt);
    // the mic breathes with the talk: quicker while it hears them, slow as it dozes off, its head sinking
    breath += dt * (wantName === "micHearing" ? 3.4 : wantName === "micDozing" ? 0.55 : 0.9);
    nod = glide("nod", wantName === "micDozing" ? 1 : 0, wantName === "micDozing" ? 2.2 : 0.25, dt);
    const S = wing || landed(now) > LANDS ? shaped(now, t) : null, on = S && !(S.key === "bank" && !S.young);
    if (S) {
      if (S.key !== shown || S.moves) { shown = S.key; flock.shape(S.points); }
      shape = S;
    } else if (gl.hold < 0.02) shown = "";
    const hold = glide("hold", on ? 1 : 0, S && S.key === "wing" ? 0.3 : on ? 0.75 : flight ? 0.3 : 1, dt), clear = glide("clear", on ? S.clear : 0, 0.9, dt);
    const hint = glide("hint", mark && now - born < MARK_MS && wantName === "resting" ? 1 : 0, 3.2, dt);

    // the seam: whether it leans on the edge, where along it, reading or pointing
    const point = seam ? seam.point : null, reads = seam && point === null && wantName === "reading";
    const leans = seam && !ring && !fields && !figure && !wing && want.shape !== "gear";
    const edge = glide("edge", leans ? 1 : 0, 0.8, dt), stays = glide("stays", point !== null || reads || ["resting", "idle", "watching", "stirring"].includes(wantName) ? 1.01 : STAYS, 1, dt);
    level = glide("level", point === null ? H * 0.48 : point, 0.9, dt); tall = glide("tall", point !== null ? 180 : H * (reads ? 0.76 : stays < 0.9 ? 0.36 : 0.6), 1.1, dt);

    wander(dt, now, bent * (1 + 0.5 * (lean[0] - 0.48)) * (now_.turns > 1.8 ? lean[3] : 1));
    const R = 100 * scale * sizeNow * now_.size;
    strung(now, R);
    const h = hawk.t < 0 ? 0 : (now - hawk.t) / hawk.ms;
    const passing = [0, 1, 2].map((k) => mid[k] + (hawk.from[k] + (hawk.to[k] - hawk.from[k]) * h) * R).concat(hawk.t < 0 ? 0 : now_.hawk * 9 * Math.sin(Math.PI * h));

    const since = (now - beaten) / 700, gather = since < 1 ? beatBy * 2.2 * (since < 0.35 ? Math.sin(Math.PI * since / 0.35) : -0.5 * Math.sin(Math.PI * (since - 0.35) / 0.65)) : 0;
    while (waves.length && now - waves[0].t > 2600) waves.shift();
    const wave = Array.from({ length: 6 }, (_, i) => { const w = waves[i]; return w ? [w.x, w.y, (now - w.t) / 1000, w.by] : [0, 0, 0, 0]; }).flat();

    const n = Math.min(MOST, Math.round(count_ * glide("share", share, 1.2, dt)));
    const space = 8 * half[0] * half[1] * half[2], body = R ** 3 * now_.long * now_.broad * 1.1 * Math.max(0.3, now_.thin);
    const roundBox = ring ? [ring.x, ring.y, ring.w / 2, ring.h / 2] : [here[0], here[1], 0, 0], open = ring && !ring.open ? 0 : 1;
    const round = glide("round", (ring || want.round) && landed(now) > LANDS ? 1 : 0, flight ? 0.4 : 0.8, dt), openBy = V * 20 * sizeNow * (1 + 0.14 * Math.sin(t * 1.1));
    if (open) { roundBox[2] = roundBox[3] = 0; }
    const M = (wantName === "speaking" ? 6 : 14) * (1 - edge), quickly = quick * quick;
    const wants = {
      uMid: mid, uHalf: half, uEven: Math.max(0.05, n * space / (9216 * body)), uT: T, uR: R,
      uSpeed: R * Math.abs(now_.speed), uWith: now_.with, uApart: now_.apart, uKeep: 2.4, uRoam: now_.roam,
      uFollow: now_.follow * (1 + 0.6 * hurry), uBroad: now_.broad * wideBy, uThin: now_.thin, uTrail: trail, uSide: sides, uFlat: now_.flat, uMist: now_.mist, uPull: 1.6 + 3 * hurry + 46 * quickly, uQuick: quick, uLent: lent, uGather: gather, uStirs: 1,
      uHome: [here[0], here[1], 0], uGoes: goes, uFly: aloft, ...felt(now, dt), uWide: [1.9, 1.25, 1.3], uHawk: passing, uWave: wave,
      uHold: hold, uFirm: (shape ? shape.firm : 4) * (1 + 1.6 * quickly) * (1 + 0.5 * hurry), uTurn: shape ? shape.turn.map((v) => v * (1 - 0.35 * Math.max(0, gather))) : [1, 0, 0, 0, 1, 0, 0, 0, 1], uShape: shape ? (S || shape.key === "wing" ? shape.mid : [here[0], here[1], 0]) : [homeX, homeY, 0],
      uVoice: [glide("voice", S && S.voice ? 9 * scale * sizeNow : 0, 0.6, dt), 0.06 / (scale * sizeNow), 1, 0],
      uRound: round, uBox: roundBox, uOpen: ring && ring.open ? ring.w / 2 : open * openBy,
      uSeam: edge, uSeamOf: stays, uEdge: [onLeft ? 0 : W, onLeft ? 1 : -1, level, tall], uReads: [glide("reads", reads ? 1 : 0, 1, dt), glide("points", point !== null ? 1 : 0, 0.9, dt), level - tall * 0.5 * Math.cos(now / 5200 * 2 * Math.PI)],
      uWalls: [M, M, W - M, H - M], uWall: wing ? 0 : 420 * (1 - edge),       // firm however fast it comes: it lands inside, never over the edge and back
    };
    // a spring drawn tight, or a slow Mac, is taken in smaller steps, so nothing is ever thrown
    const steps = dt > 1 / 55 && (hold > 0.05 || quick > 0.05 || round > 0.05) ? 2 : 1;
    for (let i = 0; i < steps; i++) flock.live(n, { ...wants, uDt: dt / steps });

    const fine = Math.sqrt(FULL / n), small = Math.sqrt(clamp(scale * sizeNow, 0.25, 1.4));
    const lit = Math.max(now_.light, glide("lit", S && S.light ? 0.8 : 0, 0.8, dt)), sweep = ((t * 0.3) % 1) * 3 - 1;
    flock.draw(n, {
      uMid: mid, uHalf: half, uEven: wants.uEven, uR: R, uWindow: [W, H], uDpr: dpr, uSpeed: wants.uSpeed, uMist: now_.mist, uClear: Math.max(clear, 0.6 * edge, 0.5 * round), uLeads: hint, uOwn: glide("own", WORKS.has(wantName) ? 1 : 0, 0.7, dt), uStretch: stretch, uHush: 1.12, uFew: glide("few", S && (S.key === "gear" || S.key === "mic" || S.few) ? 1 : 0, 0.5, dt), uBirds: 1 - 0.13 * fine * fine,
      uSize: 1.35 * fine * (0.7 + 0.3 * small) * (1 + 0.35 * clear), uLight: [0.94, 0.34, sweep * R * 1.4, lit],
      uInk: ink.map((v) => v / 255), uColour: own.map((v) => v / 255), uSoft: (38 + 20 * now_.mist) * small * dpr * (1 - 0.45 * clear), uBody: 0.13 * (1 - 0.6 * clear) * (1 - 0.35 * now_.mist), uThick: 0.012 * (5760 / n) * clamp(scale * sizeNow, 0.3, 1.2) ** 2,
    }, view && [view[0], H - view[1] - view[3], W, H].map((v) => v * dpr));
  }
  if (flock) requestAnimationFrame(draw);

  // where its body is and how far it reaches: the space the flock's grid covers, and where kin rests, go by it
  function measured(p, dt) {
    const n = p.length / 4, col = [0, 1, 2].map((k) => Float32Array.from({ length: n }, (_, i) => p[i * 4 + k]).sort());
    const q = (k, f) => col[k][Math.floor(f * (n - 1))], was = [...mid];
    for (let k = 0; k < 3; k++) {
      const lo = q(k, 0.02), hi = q(k, 0.98);
      mid[k] += (col[k].reduce((a, b) => a + b, 0) / n - mid[k]) * 0.6;
      half[k] += (clamp(Math.max(hi - mid[k], mid[k] - lo) * 1.3, 30 * scale, 1600) - half[k]) * 0.4;
    }
    coloured(p, n);
    sp.mid = [0, 1].map((k) => (sp.mid?.[k] || 0) * 0.5 + clamp((mid[k] - was[k]) / Math.max(dt * 3, 0.03), -2000, 2000) * 0.5 * 0);
    const wide = (q(0, 0.97) - q(0, 0.03)) / 2, high = (q(1, 0.97) - q(1, 0.03)) / 2;
    box = { low: q(1, 0.97), x: (q(0, 0.97) + q(0, 0.03)) / 2, y: (q(1, 0.97) + q(1, 0.03)) / 2, wide: box.wide + (wide - box.wide) * 0.15, tall: box.tall + (high - box.tall) * 0.15 };
    // the most it has stretched to lately, at its whole size, as it rests: a place has to hold all of that, and all its body
    // swings through from there, or the window's edge would press it out of its place and onto what is beside it
    if (hurry < 0.1 && !flight && !shape_() && !ring && !seam) {
      const fades = 0.5 ** (dt * 3 / 20), swings = (k, is) => Math.max(is, ...span(k).map(Math.abs)) / sizeNow;
      widest = Math.max(swings(0, Math.abs(box.x - inset[0] - homeX) + box.wide), widest * fades); tallest = Math.max(swings(1, Math.abs(box.y - inset[1] - homeY) + box.tall), tallest * fades);
    }
  }
  const shape_ = () => (gl.hold || 0) > 0.05;
  // a stretch of the flock, across the way it lies, that drifts from end to end: always that much of it, whatever shape it is in
  function coloured(p, n) {
    let xx = 0, yy = 0, xy = 0;
    for (let i = 0; i < n; i++) { const x = p[i * 4] - mid[0], y = p[i * 4 + 1] - mid[1]; xx += x * x; yy += y * y; xy += x * y; }
    const lies = Math.atan2(2 * xy, xx - yy) / 2, same = Math.cos(lies) * stretch[0] + Math.sin(lies) * stretch[1] < 0 ? -1 : 1;
    const x = stretch[0] + (same * Math.cos(lies) - stretch[0]) * 0.3, y = stretch[1] + (same * Math.sin(lies) - stretch[1]) * 0.3, long = Math.hypot(x, y);
    const along = Float32Array.from({ length: n }, (_, i) => ((p[i * 4] - mid[0]) * x + (p[i * 4 + 1] - mid[1]) * y) / long).sort();
    const at = 0.5 + 0.3 * Math.sin(performance.now() / 2200), from = along[Math.floor((at - PART / 2) * n)], to = along[Math.floor((at + PART / 2) * n)];
    stretch = [x / long, y / long, stretch[2] + ((from + to) / 2 - stretch[2]) * 0.6, stretch[3] + ((to - from) / 2 - stretch[3]) * 0.6];
  }

  // an answer carried away: where the birds really are paces the wing, so what it carries goes where they have passed, never
  // ahead of them
  function sweeping_(ms) {
    if (!wing) return;
    const lead = mid[0] + wing.way * 44, behind = Math.abs(wing.x - lead);
    wing.u = Math.min(1, wing.u + Math.min(50, ms) / wing.ms * clamp(1.5 - behind / 120, 0.05, 1));
    wing.x = wing.from + (wing.to - wing.from) * wing.u * wing.u * (3 - 2 * wing.u);
    if (wing.u > 0.02) wing.front = wing.way > 0 ? Math.max(wing.front, Math.min(lead, wing.x)) : Math.min(wing.front, Math.max(lead, wing.x));
    wing.onto(wing.front);
    if (wing.u >= 1 && Math.abs(wing.to - wing.front) < 60) { const over = wing.over; wing = null; here = [mid[0], mid[1]]; to(homeX, homeY); rush(); over(); }
  }

  // ---- going somewhere ----
  // it flies there, as a flock does: off along the way it was already going, or out to one side, round in a curve, banking, and
  // settling as it comes in. The body is strung out along the flight itself, so it always lies the way it is going, and what it
  // is to be there only forms as it arrives. The curve goes round the middle of the window, where the words are, given room
  let here = [homeX, homeY], going = [0, 0], flight = null, gone = [], aloft = 0;
  const FLIES = 60, LANDS = 0.62, BEHIND = 0.42;   // the least it flies for; how much of a flight is over as a shape begins; how long the body is, in seconds
  function to(...place) {
    const [x, y] = within(...place, roomy());
    homeX = x; homeY = y;
    if (wing) return;
    const dx = x - here[0], dy = y - here[1], d = Math.hypot(dx, dy);
    if (flight && Math.hypot(flight.to[0] - x, flight.to[1] - y) < 1) return;
    if (d < FLIES && !flight) return;
    const ms = clamp(430 + d * 0.75, 520, 1250) * (1 - 0.25 * quick), fast = Math.hypot(...going);
    let off = going;
    if (fast < d * 0.5) {
      const bow = (side) => [here[0] + dx / 2 - side * dy * 0.3, here[1] + dy / 2 + side * dx * 0.3];
      const room = ([a, b]) => Math.min(a, W - a, b, H - b) > 50, out = ([a, b]) => Math.hypot(a - W / 2, b - H / 2);
      const side = [1, -1].sort((a, b) => room(bow(b)) - room(bow(a)) || out(bow(b)) - out(bow(a)))[0];
      const a = side * 0.95, c = Math.cos(a), n = Math.sin(a), go = 2.3 / (ms / 1000);
      off = [(dx * c - dy * n) * go, (dx * n + dy * c) * go];
    }
    // however fast it was going, or however little room there is, the curve stays inside the window with the whole of it, or as
    // near an edge as where it leaves from and goes to: never flattened along one
    const ends = roomy().map((m, k) => Math.max(EDGE, Math.min(m, ...[here[k], k ? y : x].map((v) => Math.min(v, (k ? H : W) - v)))));
    const way = { from: [...here], off, to: [x, y], t: performance.now(), ms }, turns = [0.15, 0.3, 0.45, 0.6, 0.75, 0.9];
    const strays = () => turns.some((u) => { const [a, b] = along(way, u), [c, d] = within(a, b, ends); return Math.abs(a - c) > 1 || Math.abs(b - d) > 1; });
    for (let n = 0; n < 12 && strays(); n++) way.off = way.off.map((v) => v * 0.8);
    flight = way;
  }
  // where a flight is, u of the way through it
  const along = (f, u) => { const u2 = u * u, u3 = u2 * u; return [0, 1].map((k) => (2 * u3 - 3 * u2 + 1) * f.from[k] + (u3 - 2 * u2 + u) * f.ms / 1000 * f.off[k] + (3 * u2 - 2 * u3) * f.to[k]); };
  const landed = (now) => flight ? clamp((now - flight.t) / flight.ms, 0, 1) : 1;
  // how far its whole body, not only its middle, has to come in from the window's edges, whatever shape it is in
  let inset = [0, 0];
  // the span its body would take from home as it flies now, with no edge near: one an edge has pressed measures small, and
  // would never move off it
  function span(k) {
    const R = 100 * scale * sizeNow * now_.size;
    let lo = 0, hi = 0;
    for (let i = 0; i < TRAIL; i++) {
      const u = 2 * i / (TRAIL - 1) - 1, out = Math.abs(sides[i * 3 + k]) * now_.broad * (gl.broad || 1) * 0.75 * (1 - u * u) ** 0.85;
      lo = Math.min(lo, trail[i * 3 + k] - out); hi = Math.max(hi, trail[i * 3 + k] + out);
    }
    return [lo * R, hi * R];
  }
  function inward(k) {
    if (!shape_()) {
      const [lo, hi] = span(k), home = k ? homeY : homeX, all = k ? H : W, least = 20;
      return hi - lo > all - 2 * least ? all / 2 - home : clamp(home, least - lo, all - least - hi) - home;
    }
    const middle = (k ? box.y : box.x) - inset[k], reach = k ? box.tall : box.wide, all = k ? H : W, least = reach + 10;
    return all < 2 * least ? all / 2 - middle : clamp(middle, least, all - least) - middle;
  }
  function travel(now, dt) {
    const was = here;
    if (wing) { here = [mid[0], mid[1]]; flight = null; }
    else if (flight) {
      const u = landed(now);
      here = along(flight, u);
      if (u >= 1) flight = null;
    } else {
      const near = 1 - Math.exp(-dt * 7), free = ring || fields || figure || seam;      // those lie where the things they show are
      inset = [0, 1].map((k) => glide(k ? "insetDown" : "insetAcross", free ? 0 : inward(k), 0.5, dt));
      here = [homeX + inset[0], homeY + inset[1]].map((v, k) => here[k] + (v - here[k]) * near);
    }
    going = [(here[0] - was[0]) / dt, (here[1] - was[1]) / dt];
    gone.push([now, here, going]); while (gone.length > 2 && gone[1][0] < now - BEHIND * 1000 - 40) gone.shift();
    aloft = glide("aloft", flight ? 1 : 0, flight ? 0.22 : 0.6, dt);
  }
  // the flight laid under the body: where home was as each part of it passed, how fast, and the sheet banked across the way it went
  const goes = new Float32Array(TRAIL * 3), flownBy = new Float32Array(TRAIL * 2);
  function strung(now, R) {
    for (let i = 0, j = gone.length - 1; i < TRAIL; i++) {
      const at = now - BEHIND * 1000 * i / (TRAIL - 1);
      while (j > 0 && gone[j][0] > at) j--;
      const [, [x, y], [vx, vy]] = gone[j], fast = Math.hypot(vx, vy), bank = aloft * Math.min(1, fast / 400), ease = 1 - 0.6 * bank;
      for (let k = 0; k < 3; k++) trail[i * 3 + k] *= ease;
      flownBy[i * 2] = (x - here[0]) / R; flownBy[i * 2 + 1] = (y - here[1]) / R;
      goes[i * 3] = vx; goes[i * 3 + 1] = vy;
      if (bank > 0) { const across = [-vy / fast * 0.8, vx / fast * 0.8, 0.6], s = across[0] * sides[i * 3] + across[1] * sides[i * 3 + 1] + across[2] * sides[i * 3 + 2] < 0 ? -1 : 1; for (let k = 0; k < 3; k++) sides[i * 3 + k] += (s * across[k] - sides[i * 3 + k]) * bank; }
    }
    // a corner in the way it went (it changed its mind, or set off from rest) is rounded: a body bends, it never kinks
    for (let n = 0; n < 10; n++) for (let i = 2; i < TRAIL * 2 - 2; i++) flownBy[i] += ((flownBy[i - 2] + flownBy[i + 2]) / 2 - flownBy[i]) * 0.7;
    for (let i = 0; i < TRAIL; i++) { trail[i * 3] += flownBy[i * 2]; trail[i * 3 + 1] += flownBy[i * 2 + 1]; }
  }

  // their hand near it (hand), and how kin's mood answers it: its touch, how far off it feels it and how long after it is still
  let hand = null;
  function felt(now, dt) {
    const on = hand && !wing && !flight && now - hand.t < hand.lasts ? 1 : 0;
    const much = glide("hand", on, on ? 0.5 : 1.1, dt);
    return hand && much > 0.01 ? { uHand: [hand.x, hand.y, hand.draws * much, hand.turns * much], uReach: hand.reach * 100 * scale * Math.max(0.6, sizeNow) } : { uHand: [0, 0, 0, 0], uReach: 0 };
  }

  const middle = (list) => { const [l, t, r, b] = bounds(list); return [(l + r) / 2, (t + b) / 2]; };

  return {
    // flow round a box on the screen ({left, top, width, height}), or let go of it (null)
    attend(box) {
      const b = box && seen(box) ? box : null;      // what is out of sight below or above is not gone to
      ring = b ? { x: b.left + b.width / 2, y: b.top + b.height / 2, w: b.width, h: b.height, open: !!b.open } : null;
      if (b) { to(ring.x, ring.y); rush(); }
    },
    attending() { return !!ring; },
    // a feeling (ADR 0028): the flock's tempo and shape, eased in over many seconds, never a switch
    feel({ pace: p = 1, bend = 1, wide = 1, hue = null } = {}) { pace = p; bendy = bend; broad = wide; mood = hue ? rgb(hue) : null; inked(); },
    // over time the flock grows: more birds join
    grow(n) { count_ = Math.min(MOST, count_ + n * PER); },
    // it feels something the person did at [x, y]: a ripple goes through it from there. by: how much, 1 a press, less a key
    stir(x, y, by = 1) {
      const last = waves[waves.length - 1], now = performance.now();
      if (last && now - last.t < 90) return;
      waves.push({ x, y, t: now, by }); if (waves.length > 6) waves.shift();
    },
    // their hand is at [x, y]: how it answers (draws: to it, or from it below 0; turns: round it; reach, in body sizes; lasts, ms)
    hand(x, y, answer) { hand = { ...answer, x, y, t: performance.now() }; },
    // lie along a form's fields ([{left, top, width, height}], the index of the one being filled or -1), or gather again (null)
    tend(all, focus = -1) {
      const boxes = all && all.filter(seen);        // only the lines they can see
      if (all && focus >= 0) focus = boxes.indexOf(all[focus]);
      // the same lines again change nothing: they would all be given new places, and never settle
      const same = fields && boxes && filling === focus && boxes.length === fields.length && boxes.every((b, i) => ["left", "top", "width", "height"].every((k) => Math.abs(b[k] - fields[i][k]) < 1));
      if (same) return;
      fields = boxes && boxes.length ? [...boxes] : null; filling = focus;
      if (!fields) return;
      to((Math.min(...fields.map((r) => r.left)) + Math.max(...fields.map((r) => r.left + r.width))) / 2, (Math.min(...fields.map((r) => r.top)) + Math.max(...fields.map((r) => r.top + r.height)) + 20) / 2);
    },
    tending() { return !!fields; },
    // lean on the edge beside the app kin is working with ("left" or "right"), or let go of it ("")
    lean(side) {
      if (!side) { seam = null; rush(); return; }
      if (seam && onLeft !== (side === "left")) quick = Math.max(quick, 0.5);
      onLeft = side === "left"; rush();
      if (!seam) { seam = { point: null }; quick = Math.max(quick, 0.5); this.ripple(H * 0.48); }
    },
    leaning() { return !!seam; },
    // gather level with something in that app (y, in window pixels) and point at it, or spread along the seam again (null)
    pointAcross(y) { if (seam && seam.point !== y) { seam.point = y; rush(); } },
    // a ripple running both ways along the seam from y
    ripple(y) { if (seam) this.stir(onLeft ? 0 : W, y, 1.2); },
    // make a formation ([[x, y]] in window pixels), or let it go (null). In time, it opens and closes about its middle: by(now)
    // says how far, 1 as it was given. sway(now) moves it whole: [across, down, turned]
    form(dots, by = null, sway = null) {
      inTime = by; sways = sway; figure = dots && dots.length ? dots : null; rush();
      if (figure) to(...middle(figure));
    },
    forming() { return !!figure; },
    // become a picture of what kin is doing now ([[x, y]] from the flock's middle, in pixels) with a knot under it for each
    // step finished, or none (null)
    signal(places, done = 0) {
      if (!places || !places.length) { signal = null; return; }
      signal = done === finished && signal && signal.of === places ? signal : Object.assign([...places], { of: places });
      finished = done; rush();
    },
    // fidget as kin thinks (one of Fidgets), with a knot for each step finished, or stop (null)
    think(of, done = 0) { thought = of ? { of, done, since: thought && thought.of === of ? thought.since : performance.now() } : null; rush(); },
    // keep time from since (performance.now's), with a picture of the step as it begins in the middle, or stop (null)
    time(since, places = null) {
      timer = since === null ? null : { since, places, until: performance.now() + (places ? PICTURED : 0) };
      rush();
    },
    // draw in and open again, once: something was taken up (by about 0.4) or finished (less)
    // shake once the picture has had time to form: it did not work
    shudder() { shaken = performance.now() + 500; rush(); },
    beat(by = 0.4) { beaten = performance.now(); beatBy = by; hurry = 1; },
    // carry a box of words away: the flock spreads into a wing as tall as it and passes over it once, from the side it is
    // nearer, in about ms; onto(x, way) hears each frame how far it has passed, over() that it is done. Then it lifts off to [x, y]
    sweep(b, ms, [x, y], onto, over) {
      const way = mid[0] <= b.left + b.width / 2 ? 1 : -1, l = b.left - 40, r = b.left + b.width + 90, from = way > 0 ? l : r;
      ring = figure = fields = null;
      if (!flock) { onto(way > 0 ? r : l, way); over(); return; }
      wing = { u: 0, ms, way, from, to: way > 0 ? r : l, x: from, front: from, over, y: b.top + b.height / 2, tall: Math.max(130, b.height + 50), onto: (at) => onto(at, way) };
      onto(wing.x, way);
      to(x, y); rush();
    },
    sweeping() { return !!wing; },
    // whether it still stands as kin's mark, as it opens
    opening() { return mark && performance.now() - born < MARK_MS && wantName === "resting"; },
    set(state) { const next = WAYS[state] || WAYS.resting; if (next !== want && next !== WAYS.resting && next !== WAYS.idle && next !== WAYS.micDozing) rush(); want = next; wantName = WAYS[state] ? state : "resting"; },
    // the words of a question, hashed: the same question always thinks the same way, others differently
    hear(words) {
      let h = 2166136261; const s = String(words || "");
      for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
      const r = (k) => ((h >>> k) & 255) / 255;
      lean = [0.3 + 0.35 * r(0) + 0.1 * Math.min(1, s.length / 160), 0.15 + 0.4 * r(8), 0.1 + 0.4 * r(16), r(24) < 0.5 ? -1 : 1];
    },
    to(x, y) { if (Math.hypot(x - homeX, y - homeY) > 160) rush(); to(x, y); },
    at() { return [homeX, homeY]; },
    // where its body is and how far it reaches to each side, as it rests; and how far it may, at its whole size
    body() { return box; },
    reach() { return [widest, tallest]; },
    // go somewhere at once ([x, y] in window pixels), the whole flock with it
    dash(x, y) { to(x, y); quick = 1; rush(); },
    // how big the flock is (ADR 0036): 1 as it was made, smaller or larger, eased in
    size(s) { sizeWant = s; },
    // a share of the flock (0 to 1) is away in parts that split off, so that much of it fades here; 0 when all are home
    lend(part) { lent = part; },
    stop() { alive = false; removeEventListener("resize", refit); dark.removeEventListener("change", inked); themed.disconnect(); probe.remove(); if (flock) flock.end(); },
  };
};

// how much of itself a flock draws, from how long its frames take: all of it, to begin with. Frames that come late cost it
// some, fewer and larger, so it is always smooth; when fewer make no difference it was not the flock (a Mac saving power
// draws less often), and it has them back. What made it late is mostly over in a while (another app, busy), so after a time of
// drawing easily it has a step back; late again, it waits twice as long before it tries. Its fine motes are its detail:
// it never goes on without them for want of asking
Presence.keeping = () => {
  const SHARES = [1, 0.7, 0.45, 0.28], LATE = 21, FRAMES = 90;
  let at = 0, was = 0, sure = false, frames = 0, spent = 0, easy = 0, patience = 10000, tried = false;
  return (ms, resting) => {
    if (sure || ms > 250) return SHARES[at];
    // at rest it draws every other frame, which says nothing of what it could do
    if (resting) { easy += ms; frames = spent = was = 0; }
    else {
      spent += ms;
      if (++frames < FRAMES) return SHARES[at];
      const each = spent / frames; easy += spent; frames = spent = 0;
      if (was && each > was * 0.88) { at = 0; sure = true; return SHARES[at]; }
      was = 0;
      if (each > LATE) {
        easy = 0;
        if (tried) patience = Math.min(patience * 2, 160000);
        if (at < SHARES.length - 1) { at++; if (!tried) was = each; }
      }
      tried = false;
    }
    if (at && easy > patience) { at--; easy = 0; tried = true; }
    return SHARES[at];
  };
};
