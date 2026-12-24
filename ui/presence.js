// kin's presence: a few hundred motes, bright where they gather and faint where they spread apart, living on the whole screen. At rest they
// wheel as a murmuration, a ribbon of small birds; thinking, the body slowly folds and reshapes the way the question leans; speaking, they stream into a line that moves
// like a voice and frays at its ends. Left alone they spread wide and fade like mist, never into specks, and gather when someone comes back.
// Working, they move the way the work does: the body leaning out into a broad plume and flowing back (searching,
// fetching), a wide soft body a slow light passes through (reading), settling into a dense lattice, a soft sheet that
// slowly turns (writing, making), and an open ring breathing slowly (waiting on the person).
// kin is always one full, soft body (a dense lattice sheet counts): never thin or sparse lines of motes, never a
// few stray motes on their own.
// Attending, they swarm around something on the screen, circling its edge, to draw the eye to it.
// An offshoot is a smaller one (fewer motes, smaller) that splits from kin to work on something on its own.
// Everything moves slowly and together, like seeds or dust in light, never darting; it is slow by nature and is
// quick only for a moment when it must be: going somewhere, forming something, starting on work.
// Working side by side with an app (ADR 0054) it leans on the edge kin shares with it, the seam (its right or its left): a tall soft body with
// bands rolling along it; a slow light runs along it as it reads there, and it gathers and points at what it means to change.
// While it works it becomes a picture of what it is doing, one solid soft body, with a knot under it for each step done: the signal.
// It can also make a formation anywhere on the screen, as dots: a picture in a dot matrix (a pin's icon), a face that
// shows how it feels, an arrow toward something that needs them. The formation forms, holds a moment and lets go. A state is a wish:
// the motes drift towards it, each with its own lag; a new home is a place they flow to, the far ones last.
"use strict";

const Presence = (canvas, { count = 640, scale = 1, at = null, mark = false } = {}) => {
  const ctx = canvas.getContext("2d");
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  // the largest mote's radius, in units
  const R = 2.4;
  let BOX = Math.round(900 * scale);
  const layer = document.createElement("canvas"), lctx = layer.getContext("2d");
  layer.width = layer.height = BOX * dpr;
  // U spaces the flock; D sizes each bird and the soft body's blur, so the flock can spread wide with birds
  // that stay small
  // both scale with the flock's size (ADR 0036), eased, so a change of size is a slow swell or settling, never a jump
  const U0 = 3.2 * dpr * scale, D0 = 1.8 * dpr * scale;
  let U = U0, D = D0, big = 1, bigWant = 1;
  // the soft body: the motes blurred by about r pixels, on a canvas of its own just under this one. WebKit, which
  // draws kin's window, has no canvas blur filter, but blurs any element with CSS: a true soft blur, the same in
  // every engine. It follows this canvas's place and opacity, and goes when kin stops.
  const soft = document.createElement("canvas"), sctx = soft.getContext("2d");
  soft.setAttribute("aria-hidden", "true");
  Object.assign(soft.style, { position: "fixed", left: "0", top: "0", pointerEvents: "none", zIndex: getComputedStyle(canvas).zIndex });
  canvas.before(soft);
  let blurNow = "";
  // the canvas fills the window, so where it sits is read once and on a resize, never each frame (a read of the
  // page's layout each frame stalls while an answer is forming); its opacity is read each frame only while it fades
  let place = canvas.getBoundingClientRect(), alpha = getComputedStyle(canvas).opacity, fading = 0;
  canvas.addEventListener("transitionrun", () => { fading++; });
  const faded = () => { fading = Math.max(0, fading - 1); alpha = getComputedStyle(canvas).opacity; };
  canvas.addEventListener("transitionend", faded); canvas.addEventListener("transitioncancel", faded);
  function soften(src, r, x, y) {
    if (soft.width !== src.width) {
      soft.width = soft.height = src.width;
      soft.style.width = soft.style.height = `${src.width / dpr}px`;
    }
    if (fading) alpha = getComputedStyle(canvas).opacity;
    soft.style.transform = `translate(${place.left + x / dpr}px, ${place.top + y / dpr}px)`;
    if (soft.style.opacity !== alpha) soft.style.opacity = alpha;
    const blur = `blur(${(Math.round(r / dpr * 4) / 4).toFixed(2)}px)`;
    if (blur !== blurNow) { soft.style.filter = blur; blurNow = blur; }
    sctx.clearRect(0, 0, soft.width, soft.height);
    sctx.drawImage(src, 0, 0);
  }
  // 0..1 and back again, smoothly: for motion that loops, so nothing ever snaps back to its start
  const loop = (x) => 0.5 - 0.5 * Math.cos(2 * Math.PI * x);
  const leaning = (words) => {
    let h = 2166136261;
    for (let i = 0; i < words.length; i++) h = Math.imul(h ^ words.charCodeAt(i), 16777619);
    const r = (k) => ((h >>> k) & 255) / 255;
    // a long question spreads the body wider; a short one keeps it close
    const reach = Math.min(1, words.length / 160);
    return [0.3 + 0.3 * r(0) + 0.1 * reach, 0.14 + 0.2 * r(8), 0.06 + 0.12 * r(16), (r(24) < 0.5 ? -1 : 1) * (0.8 + 0.4 * r(4))];
  };
  const gauss = () => Math.sqrt(-2 * Math.log(Math.random() + 1e-9)) * Math.cos(2 * Math.PI * Math.random());
  const motes = Array.from({ length: count }, () => ({
    x: NaN, y: 0, vx: 0, vy: 0, a: Math.random() * Math.PI * 2,
    r: Math.min(R, Math.abs(gauss()) * 0.7), u: Math.max(-1, Math.min(1, gauss() * 0.42)),
    s: Math.random(), size: 0.4 + Math.random() * 0.6,
    // its place in the murmuration: along the ribbon (thinner toward the tips) and across it (crowding to its middle)
    mu: Math.sign(Math.random() - 0.5) * Math.pow(Math.random(), 0.85), mv: Math.max(-1.2, Math.min(1.2, gauss() * 0.5)),
  }));
  // the murmuration's own clock: it runs faster when kin is stirred and slower when calm, so the flock never keeps
  // one tempo; pace is where it is heading, tempo where it is
  let lt = Math.random() * 1000, tempo = 1, pace = 1;
  // a feeling's shape: how much the ribbon bends and how wide it is, eased toward what the feeling wants
  let bendMood = 1, wideMood = 1, bendWant = 1, wideWant = 1;
  // kin's mark: the bank, the moment a flock banks, which kin's own flock forms as it opens. One curved stroke rising
  // left to right, full in the middle and fine at both ends, each mote its own place across it so it reads as a
  // flock and not a line. It breathes a little while it holds. grow is how far it has opened out, 0 to 1. Gives a
  // place relative to the flock's middle
  const hash = (n) => { const x = Math.sin(n * 127.1) * 43758.5453; return x - Math.floor(x); };
  const bend = (t) => { const m = 1 - t; return [2 * m * t * 0.38 + t * t * 0.82 - 0.4, m * m * 0.37 - 2 * m * t * 0.37 + t * t * 0.17]; };
  function theBank(i, t, grow) {
    const L = U * 170 * grow, along = hash(i + 0.5), [x0, y0] = bend(Math.max(0, along - 0.01)), [x1, y1] = bend(Math.min(1, along + 0.01));
    const len = Math.hypot(x1 - x0, y1 - y0), nx = -(y1 - y0) / len, ny = (x1 - x0) / len;
    // across the stroke: most near its middle line, fewer at its edges, as a bank of birds is densest in its core
    const across = (hash(i * 3.7) + hash(i * 9.1) + hash(i * 1.3) - 1.5) / 1.5;
    const width = 0.1 * Math.pow(Math.sin(Math.PI * along), 0.9) + 0.004;
    const [x, y] = bend(along), d = across * width + Math.sin(t * 0.9 + i) * 0.002;
    return [(x + nx * d) * L, (y + ny * d) * L + U * 1.2 * Math.sin(t * 0.31)];
  }
  // a murmuration: a ribbon of birds that bends, stretches and wheels, the bend travelling along it; the sheet twists,
  // and where it turns edge-on the birds crowd into a dark band that rolls along the body. e is its energy: 0 a
  // calm drift, 1 a busy, folding flock. Gives a place relative to the flock's middle.
  function murm(p, e) {
    const L = U * (48 + 16 * e) * (1 + 0.5 * d), Wd = U * (19 + 7 * e) * (1 + 0.3 * d) * wideMood;
    const u = p.mu;
    const bend = bendMood * L * ((0.2 + 0.14 * e + 0.12 * leant[0] * e) * Math.sin(2.2 * u + lt * 0.31) + (0.07 + 0.05 * e) * Math.sin(4.1 * u - lt * 0.53 + 1.3));
    const along = u * L * 0.5 * (1 - 0.14 * Math.sin(lt * 0.17 + u * 1.3)) + U * 0.45 * Math.sin(lt * 0.5 + p.s * 40);
    const taper = Math.pow(Math.max(0, 1 - u * u), 0.55);
    const pinch = 1 - 0.4 * Math.pow(0.5 + 0.5 * Math.sin(3.1 * u - lt * 0.29 + 0.7), 6);
    const twist = Math.cos((2.2 + 1.2 * e) * u - lt * (0.42 + 0.45 * e) + 0.4 * leant[1] * Math.sin(lt * 0.2));
    const across = p.mv * Wd * taper * pinch * (0.16 + 0.84 * Math.abs(twist)) + U * 0.3 * Math.sin(lt * 0.55 + p.s * 70);
    const y = bend + across;
    const head = 0.28 * Math.sin(lt * 0.031) + 0.14 * Math.sin(lt * 0.08 + 1) + 0.3 * turn * e;
    return [along * Math.cos(head) - y * Math.sin(head), along * Math.sin(head) + y * Math.cos(head)];
  }
  const WANT = { resting: [0, 0, 0], idle: [0, 0, 1], stirring: [0.35, 0, 0], thinking: [1, 0, 0], speaking: [0, 1, 0],
    reaching: [0.3, 0, 0, 1], reading: [0.2, 0, 0, 0, 1], making: [0.2, 0, 0, 0, 0, 1], waiting: [0, 0, 0, 0, 0, 0, 1],
    gear: [0, 0, 0, 0, 0, 0, 0, 1], remembering: [0.25, 0, 0, 0, 0, 0, 0, 0, 1],
    // the mic, while kin listens by voice: a microphone in motes, breathing; hearing them, a little quicker
    mic: [0, 0, 0, 0, 0, 0, 0, 0, 0, 1], micHearing: [0.15, 0, 0, 0, 0, 0, 0, 0, 0, 1],
    // watching (ADR 0032): while they work elsewhere, part thinking and part loose, slow and taking it in
    watching: [0.45, 0, 0.6] };
  // how much of each working motion is showing: reaching, reading, making, waiting, the cog it becomes while
  // the settings are open, and remembering
  const work = [0, 0, 0, 0, 0, 0, 0];
  let want = WANT.resting, k = 0, o = 0, d = 0, a = 0, ring = null;
  // how far the flock is the bank: all of it as kin opens, growing out from small; after a moment it loosens into
  // the murmuration, and sooner should kin be asked to do anything first
  // only kin's own flock opens as the mark; the small ones (offshoots, the perch's) are just flock
  let fe = mark ? 1 : 0;
  const born = performance.now(), MARK_MS = 4600;
  // the hint: the bank's leading edge is lime as kin opens, as its icon is, thinning back into the ink; it is still
  // there as the bank loosens, so the lime motes scatter through the flock, then fade to ink. lime is how much shows.
  // On a light room it is a deeper lime, so it is seen there too
  const LIME = [158, 219, 46], LIME_DEEP = [112, 178, 8];
  let lime = fe;
  const leads = (i) => hash(i + 3301) < Math.pow(Math.max(0, Math.min(1, (hash(i + 0.5) - 0.55) / 0.25)), 1.3);
  // tending a form: the boxes of its fields, the one being filled (-1 for none), and how far the flock has parted
  let fields = null, filling = -1, f = 0;
  // a formation: the dots it forms on the screen ([[x, y]] in window pixels, from formations.js), and how far it has formed
  let figure = null, g = 0, inTime = null;   // inTime: how open a figure stands this frame, about its middle, while it keeps time
  // the signal: a picture of what kin is doing now that the whole flock becomes, a mote to each place ([[x, y]] from its
  // middle, in pixels), one full soft body with a loose edge. A slow light passes through it as it works, and under it
  // gathers a small knot of motes for each step finished. sg is how far it has formed
  const KNOTS_MOST = 12, PER_KNOT = 7, LOOSE = 0.1;
  let signal = null, picture = [], finished = 0, sg = 0, foot = 0;
  // the beat: the whole flock draws in and opens again, once, at the moment something is taken up or finished
  const BEAT_MS = 700;
  let beaten = -1e9, beatBy = 0;
  // a sweep: the box it carries away, which way it goes and how long it takes, and how far the flock is the wing
  let wing = null, w = 0;
  // the flock is slow by nature (CALM slows every motion's clock) and quick only when a moment needs it: going
  // somewhere, forming something, starting on work. hurry is that burst, 1 at once, easing back to 0 over a second
  // or two
  const CALM = 0.55;
  // how far the resting body reaches: it extends and thins far out, its far motes faint
  const SPREAD = 1.75;
  let hurry = 0, grid = null;
  // the seam: whether the flock leans on the edge kin shares with an app, which edge, how much of it is there (ed), how far down and how
  // tall, how far it is reading and pointing, and the ripples running along it
  const STAYS = 0.34;   // how many stay at the seam while the rest think or speak, so it never looks as if kin left
  let seam = null, onLeft = false, ed = 0, lev = innerHeight / 2, tall = innerHeight * 0.6, reads = 0, points = 0, ripples = [];
  const rush = () => { hurry = 1; };
  // a dash: going somewhere it is wanted at once (into the cog, into the mic), the whole flock moves and takes its
  // shape quickly, in well under a second, and eases back to its calm pace after
  let quick = 0, dashing = null;
  // how much of the flock is lent to parts of it that split off (the mic, offshoots): those motes are not seen here
  let lent = 0;
  let wideNow = 90, tallNow = 90, midX = 0, midY = 0, widest = 90, tallest = 90;
  let hx = at ? at[0] : innerWidth / 2, hy = at ? at[1] : innerHeight / 2, homeX = hx, homeY = hy, gx0 = hx, gy0 = hy, alive = true;

  // the ink colour is read now and then, not every frame (reading styles each frame stalls typing), and at once when
  // the theme or the Mac's appearance changes. It is read from the page's root: WebKit does not always restyle a
  // canvas when the Mac turns dark, so the canvas's own colour can stay the old ink
  // the ink carries a little of the mood's colour, mixed here as plain rgb: a canvas takes rgb in every WebKit
  const probe = document.createElement("i");
  probe.style.cssText = "position:absolute;width:0;height:0;overflow:hidden;color:var(--ink)";
  document.documentElement.append(probe);
  const rgb = (c) => (String(c).match(/[\d.]+/g) || []).slice(0, 3).map(Number);
  let moodRgb = null;
  const inkNow = () => {
    const i = rgb(getComputedStyle(probe).color);
    if (i.length < 3) return getComputedStyle(canvas).color;
    const m = moodRgb || i, f = 0.16;
    return `rgb(${i.map((v, n) => Math.round(v * (1 - f) + m[n] * f)).join(",")})`;
  };
  let ink = inkNow(), frame = 0, last = null;
  matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => { ink = inkNow(); });
  new MutationObserver(() => { ink = inkNow(); }).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  function fit() { canvas.width = innerWidth * dpr; canvas.height = innerHeight * dpr; last = null; place = canvas.getBoundingClientRect(); alpha = getComputedStyle(canvas).opacity; }
  fit();
  addEventListener("resize", fit);

  // the motion keeps to time, not frames: the same on a 60 or 120 Hz screen, and a slow frame (or a hidden window)
  // is never made up in one leap
  let then = null;
  // what was asked shapes how kin thinks: its lobes and which way it turns, eased in so it never jumps
  let lean = [0.48, 0.26, 0.12, 1], leant = [0.48, 0.26, 0.12, 1], turn = 0;
  // how the whole flock is fitted inside the window: eased, so where it would cross an edge it is drawn in gently
  const held = { s: 1, dx: 0, dy: 0, mx: 0, my: 0, m: 0 };
  // everything eases in and out: each value glides toward what it wants as a critically damped spring, starting
  // gently, never overshooting and slowing into place, so no move starts at full speed or stops dead. T is
  // about how many seconds it takes; sp holds each value's speed, by name
  const sp = {};
  const glide = (name, x, want, T, dt) => {
    const w = 2 / T, e = w * dt, f = 1 / (1 + e + 0.48 * e * e + 0.235 * e * e * e), v = sp[name] || 0, c = x - want;
    const tmp = (v + w * c) * dt;
    sp[name] = (v - w * tmp) * f;
    return want + (c + tmp) * f;
  };
  function draw(now) {
    const t = now / 1000 * CALM;
    const step = (then === null ? 16.7 : Math.min(50, Math.max(4, now - then))) / 16.7;
    then = now;
    const ease = (c) => 1 - Math.pow(1 - c, step), dt = step / 60;
    if (++frame % 60 === 0) ink = inkNow();
    big = glide("big", big, bigWant, 1.6, dt); U = U0 * big; D = D0 * big;
    k = glide("k", k, want[0], 1.2, dt);
    o = glide("o", o, want[1], 0.8, dt);
    d = glide("d", d, want[2], want[2] > d ? 6 : 0.8, dt);   // loosening is slow, gathering is quick
    const young = mark && now - born < MARK_MS && want === WANT.resting && !ring && !fields && !figure;
    fe = glide("fe", fe, young ? 1 : 0, 1.4, dt);
    lime = glide("lime", lime, young ? 1 : 0, 3.2, dt);
    const grow = 0.35 + 0.65 * (1 - Math.pow(1 - Math.min(1, (now - born) / 1600), 3));
    const atSeam = !seam || ring || fields || figure || wing || want[7] ? 0
      : seam.point !== null || want === WANT.reading || want === WANT.resting || want === WANT.idle || want === WANT.watching || want === WANT.stirring ? 1 : STAYS;
    ed = glide("ed", ed, atSeam ? 1 : 0, 0.8, dt);
    const pointAt = seam ? seam.point : null, reading = seam && pointAt === null && want === WANT.reading;
    lev = glide("lev", lev, pointAt === null ? innerHeight * 0.48 : pointAt, 0.9, dt);
    tall = glide("tall", tall, pointAt !== null ? 180 : innerHeight * (reading ? 0.76 : atSeam < 1 ? 0.36 : 0.6), 1.1, dt);
    reads = glide("reads", reads, reading ? 1 : 0, 1, dt); points = glide("points", points, pointAt !== null ? 1 : 0, 0.9, dt);
    ripples = ripples.filter((q) => now - q.t < 2200);
    const lightAt = lev - tall * 0.5 * Math.cos(now / 5200 * 2 * Math.PI);
    a = glide("a", a, ring ? 1 : 0, 0.8, dt);
    f = glide("f", f, fields ? 1 : 0, 0.8, dt);
    g = glide("g", g, figure ? 1 : 0, figure ? 1.1 : 0.9, dt);
    sg = glide("sg", sg, signal && !figure && !ring && !wing && !fields && !seam && !want[7] ? 1 : 0, 0.6, dt);
    const since = Math.max(0, now - beaten) / BEAT_MS,   // a frame's time can be a little before the key that beat it
       drawn = since < 1 ? 1 - beatBy * Math.sin(Math.PI * Math.pow(since, 0.6)) : 1;
    const knots = Math.min(finished, KNOTS_MOST), inKnots = knots * PER_KNOT, tilt = 0.05 * Math.sin(t * 1.3), swellBy = 1 + 0.025 * Math.sin(t * 2.2);
    const sweepAt = (t * 0.3 % 1) * 3 - 1;   // the light crosses, and rests a while before it comes again
    if (wing) {
      // where the birds really are paces it: the wing waits for a flock still on its way, and what it carries goes
      // where they have passed, never ahead of them
      let mid = 0;
      for (const p of motes) mid += p.x;
      mid = mid / motes.length / dpr + wing.way * 36;
      const behind = Math.abs(wing.x - mid);
      wing.u = Math.min(1, wing.u + step * 16.7 / wing.ms * Math.max(0.05, Math.min(1, 1.5 - behind / 120)));
      wing.x = wing.from + (wing.to - wing.from) * wing.u * wing.u * (3 - 2 * wing.u);
      quick = Math.max(quick, behind > 160 ? 1 : 0.6);   // the wing holds its shape at speed
      if (wing.u > 0.02) wing.front = wing.way > 0 ? Math.max(wing.front, Math.min(mid, wing.x)) : Math.min(wing.front, Math.max(mid, wing.x));
      wing.onto(wing.front);
      if (wing.u >= 1 && Math.abs(wing.to - wing.front) < 60) { const over = wing.over; wing = null; rush(); over(); }
    }
    w = glide("w", w, wing ? 1 : 0, wing ? 0.35 : 1.2, dt);
    hurry = Math.max(0, hurry - dt * 0.7);
    if (!dashing) quick = Math.max(0, quick - dt * 0.7);
    for (let i = 0; i < 7; i++) work[i] = glide("w" + i, work[i], want[3 + i] || 0, 1.4 * (1 - 0.7 * quick), dt);
    const reach = t * 0.22 + 0.9 * Math.sin(t * 0.37), scan = loop(t * 0.12);
    for (let i = 0; i < 4; i++) leant[i] = glide("l" + i, leant[i], lean[i], 2.5, dt);
    turn += leant[3] * step / 60;   // how far the thinking body has turned, so a change of way slows it and turns it back
    // a move across the screen glides twice over, so even its start and end are soft: the way there eases, and the
    // flock eases after it
    if (dashing) {
      // a dash keeps its pace almost all the way and slows only right at the end, never a long slow tail
      const u = Math.min(1, (now - dashing.t0) / dashing.ms), e = 1 - Math.pow(1 - u, 3);
      hx = gx0 = dashing.from[0] + (homeX - dashing.from[0]) * e; hy = gy0 = dashing.from[1] + (homeY - dashing.from[1]) * e;
      sp.gx = sp.gy = sp.hx = sp.hy = 0;
      if (u >= 1) dashing = null;
    } else {
      gx0 = glide("gx", gx0, homeX, 0.55, dt); gy0 = glide("gy", gy0, homeY, 0.55, dt);
      hx = glide("hx", hx, gx0, 0.55, dt); hy = glide("hy", hy, gy0, 0.55, dt);
    }
    bendMood = glide("bm", bendMood, bendWant, 5, dt); wideMood = glide("wm", wideMood, wideWant, 5, dt);
    tempo = glide("tp", tempo, 0.45 * pace * (1 + 0.35 * k + 0.2 * o) * (1 - 0.5 * d), 3, dt);
    lt += tempo * step / 60;
    const busy = Math.min(1, Math.max(k, o, a, f, g, w, ...work));
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    const B = BOX * dpr, cx = B / 2, cy = B / 2, ox = hx * dpr - cx, oy = hy * dpr - cy;
    const b = 0.5 - 0.5 * Math.cos(2 * Math.PI * t / 5.5);
    const fx = cx + U * 8 * Math.sin(t * 0.31) * k, fy = cy + U * 5 * Math.sin(t * 0.43 + 0.6) * k;
      const swell = 0.55 + 0.45 * Math.sin(t * 2.1) * Math.sin(t * 0.83 + 1.3);
    lctx.fillStyle = ink;
    for (let i = 0; i < motes.length; i++) {
      const p = motes[i];
      let lit = 0;
      // resting: the murmuration, breathing. It is the resting body only: once kin is doing something it draws in,
      // so each action's own shape forms close by and quickly, not from the ribbon's far ends
      const [mx, my] = murm(p, 0.15 + 0.15 * b), inn = 1 - 0.6 * busy;
      let rx = cx + mx * inn * SPREAD, ry = cy + my * inn * SPREAD;
      if (fe > 0.001) { const [qx, qy] = theBank(i, t, grow); rx += (cx + qx - rx) * fe; ry += (cy + qy - ry) * fe; }
      // thinking: its own shape, the body slowly folding and reshaping, lobes swelling and passing round it the way
      // the question leans, the inside turning faster than the edge, the whole bending a little so it is never an oval
      const th = p.a + turn * (0.5 - 0.14 * p.r) + 0.3 * Math.sin(t * 0.8 + p.s * 6), sh = t * 0.35;
      const lobe = 1 + leant[0] * Math.sin(2 * th - t * 0.5) + leant[1] * Math.sin(3 * th + t * 0.37 + 1.1) + leant[2] * Math.sin(5 * th - t * 0.8);
      const tr = U * 26 * (0.35 + 0.65 * p.r / R) * lobe;
      const bx = Math.cos(th) * tr * (1.1 + 0.15 * Math.sin(sh)), by = Math.sin(th) * tr * (0.95 - 0.12 * Math.sin(sh));
      const tx = fx + bx, ty = fy + by + U * 8 * Math.sin(bx / (U * 14) + t * 0.55);
      // speaking: a line that moves like a voice, fraying at its ends
      const u = p.u, edge = Math.sin(Math.PI * (u + 1) / 2), fray = Math.pow(Math.abs(u), 3), drift = loop(t * 0.2 + p.s);
      const wave = U * 9 * edge * swell * (0.7 + 0.3 * Math.sin(u * 23 + t * 3)) * Math.sin(u * 9 - t * 4.2);
      const sx = cx + u * U * 48 + Math.sign(u) * fray * U * 12 * drift + U * (0.6 + 4.5 * fray) * Math.sin(t * 0.9 + p.s * 40);
      const sy = cy + wave + U * 3.2 * edge * Math.sin(p.a * 3 + t * 0.6) * p.r + U * (0.8 + 5 * fray) * Math.cos(t * 0.7 + p.s * 30) - fray * U * 6 * drift;
      let gx = rx + (tx - rx) * k, gy = ry + (ty - ry) * k;
      gx += (sx - gx) * o; gy += (sy - gy) * o;
      // reaching: the body leans out into a broad plume, turning slowly, motes flowing out along it and back in
      if (work[0] > 0.001) {
        const along = p.s < 0.3 ? 0 : loop(p.s + t * (0.1 + 0.04 * p.r)), len = U * 52 * along * (0.7 + 0.3 * p.r);
        const side = U * (p.s < 0.4 ? 9 * p.r : 14 - 7 * along) * p.u;
        const ex = cx + Math.cos(reach) * len - Math.sin(reach) * side, ey = cy + Math.sin(reach) * len + Math.cos(reach) * side;
        gx += (ex - gx) * work[0]; gy += (ey - gy) * work[0];
      }
      // reading: a wide soft body, a slow light passing through it from side to side, gathering the motes it lights
      if (work[1] > 0.001) {
        const wa = p.a + t * 0.06, wr = U * 9 * p.r;
        const bx = Math.cos(wa) * wr * 1.9, by = Math.sin(wa) * wr * 0.8;
        lit = Math.max(0, 1 - Math.abs(bx / (U * 32) + 0.5 - scan) * 4) * work[1];
        const ex = cx + bx * (1 - 0.12 * lit), ey = cy + by * (1 - 0.3 * lit) - U * 1.5 * lit;
        gx += (ex - gx) * work[1]; gy += (ey - gy) * work[1];
      }
      // making: settling into a dense lattice, a soft sheet that slowly turns, the last places still filling
      if (work[2] > 0.001) {
        const n = Math.floor(p.s * 300), col = (n % 20) - 9.5, rowm = Math.floor(n / 20) - 7, spin = t * 0.12;
        const lx = col * U * 3.2, ly = rowm * U * 3.2, settle = loop(t * 0.04 + p.s);
        const ex = cx + (lx * Math.cos(spin) - ly * Math.sin(spin)) * (0.7 + 0.3 * settle);
        const ey = cy + (lx * Math.sin(spin) + ly * Math.cos(spin)) * 0.55 * (0.7 + 0.3 * settle);
        gx += (ex - gx) * work[2]; gy += (ey - gy) * work[2];
      }
      // waiting: an open ring, breathing slowly
      if (work[3] > 0.001) {
        const wr = U * (24 + 4 * p.r + 6 * p.u) * (1 + 0.18 * b), wa = p.a + t * 0.08;
        gx += (cx + Math.cos(wa) * wr - gx) * work[3]; gy += (cy + Math.sin(wa) * wr * 0.9 - gy) * work[3];
      }
      // the cog: a small toothed wheel turning slowly, the motes filling the band between its hole and its teeth
      if (work[4] > 0.001) {
        const ga = p.a + t * 0.12, teeth = 0.5 + 0.5 * Math.tanh(4 * Math.cos(8 * (p.a + 0.04 * p.u)));
        const outer = U * (6.2 + 2.2 * teeth), inner = U * 3.2, rad = inner + (outer - inner) * Math.min(1, p.r / R * 1.15 + 0.08 * (p.s - 0.5));
        gx += (cx + Math.cos(ga) * rad - gx) * work[4]; gy += (cy + Math.sin(ga) * rad - gy) * work[4];
      }
      // the mic: a capsule (its band of motes), the cradle under it, a stem and a foot, standing still and breathing
      if (work[6] > 0.001) {
        const m = mic(p, t);
        gx += (cx + m[0] - gx) * work[6]; gy += (cy + m[1] - gy) * work[6];
      }
      // remembering: thinking back, the body turns slowly the other way, each mote drawn in toward the middle and
      // out again in its own time, like time wound gently back; one soft body, never a snap
      if (work[5] > 0.001) {
        const ra = p.a - t * (0.07 + 0.03 * p.r), pull = loop(p.s + t * 0.045);
        const rad = U * (10 + 22 * p.r / R) * (0.5 + 0.5 * pull);
        gx += (cx + Math.cos(ra) * rad - gx) * work[5]; gy += (cy + Math.sin(ra) * rad * 0.85 - gy) * work[5];
      }
      if (drawn !== 1) { gx = cx + (gx - cx) * drawn; gy = cy + (gy - cy) * drawn; }
      // the signal: each mote to its place in the picture, a few loose about its edge, the whole of it leaning and
      // breathing a little; and those of the steps finished in their knots under it
      const knot = i < inKnots;
      if (sg > 0.001) {
        let ex, ey;
        if (knot) {
          const n = Math.floor(i / PER_KNOT), r = 2.6 * Math.sqrt((i % PER_KNOT + 0.5) / PER_KNOT), th = i * 2.39996 + t * 0.4;
          ex = ((n - (knots - 1) / 2) * 13 + Math.cos(th) * r) * big; ey = (foot + 20 + Math.sin(th) * r) * big;
        } else {
          const [qx, qy] = picture[i % picture.length], stray = p.s < LOOSE ? 6 + 90 * (LOOSE - p.s) : 0, th = p.a + t * 0.25;
          const x = qx * swellBy * big, y = qy * swellBy * big;
          ex = x - y * tilt + Math.cos(th) * stray + 0.7 * Math.sin(t * 0.9 + p.s * 40);
          ey = y + x * tilt + Math.sin(th) * stray + 0.7 * Math.cos(t * 0.8 + p.s * 31);
          lit = Math.max(lit, sg * Math.exp(-Math.pow(((qx + qy * 0.4) / 75 - sweepAt) / 0.32, 2)));
        }
        gx += (cx + ex * dpr - gx) * sg; gy += (cy + ey * dpr - gy) * sg;
      }
      // attending: a full, soft flock flowing round the edge of the thing, far enough out that it never covers it, deepest in its middle
      if (a > 0.001 && ring) {
        const q = ((t - ring.t) * 0.16 + 0.09 * p.u + 0.02 * p.s) % 1 + 1, off = 18 + 22 * (p.r / R) * (0.55 + 0.45 * (1 - Math.abs(p.u)));
        const [px, py] = edgeAt(q % 1, ring.w / 2 + off, ring.h / 2 + off);
        const out = U * 5 * (0.5 + 0.5 * Math.sin(t * 0.9 + p.s * 31)) / (Math.hypot(px, py) || 1);
        const ax = cx + px * (dpr + out), ay = cy + py * (dpr + out);
        gx += (ax - gx) * a; gy += (ay - gy) * a;
      }
      // a formation: every mote takes a dot of it, several to a dot, so each dot is a small bright point that barely
      // stirs; the formation is the last of the shapes, so it forms whatever kin was doing
      if (g > 0.001 && figure) {
        const [px, py] = figure[i % figure.length], open = inTime ? inTime(now) : 1;
        const qx = homeX + (px - homeX) * open, qy = homeY + (py - homeY) * open;
        const ex = cx + (qx - hx) * dpr + 0.35 * dpr * Math.sin(t * 0.7 + p.s * 40), ey = cy + (qy - hy) * dpr + 0.35 * dpr * Math.cos(t * 0.6 + p.s * 31);
        gx += (ex - gx) * g; gy += (ey - gy) * g;
      }
      // sweeping: a wing as tall as the words, bowed like a crescent, its middle leading and its tips trailing, a
      // slow ripple running down it
      if (w > 0.001 && wing) {
        const bow = 80 * p.mu * p.mu + 70 * p.s * p.r / R, ripple = 9 * Math.sin(p.mu * 6 - t * 5);
        const ex = cx + (wing.x - wing.way * bow + ripple - hx) * dpr, ey = cy + (wing.y + p.mu * wing.tall / 2 - hy) * dpr;
        gx += (ex - gx) * w; gy += (ey - gy) * w;
      }
      // tending a form: the flock parts into faint lines of motes, one drifting just under each field, the one
      // being filled a little fuller
      let mine = 1;
      if (f > 0.001 && fields) {
        const n = fields.length;
        const g = filling >= 0 && p.s < 0.3 ? filling : Math.min(n - 1, Math.floor((filling >= 0 ? (p.s - 0.3) / 0.7 : p.s) * n));
        const fb = fields[g];
        const fx2 = fb.left + fb.width * (p.a / (Math.PI * 2)) + 5 * Math.sin(t * 0.35 + p.s * 23);
        const fy2 = fb.top + fb.height + 8 + 2.5 * (p.r / R) + 1.5 * Math.sin(t * 0.8 + p.s * 31);
        gx += (cx + (fx2 - hx) * dpr - gx) * f; gy += (cy + (fy2 - hy) * dpr - gy) * f;
        mine = g === filling ? 1 + 0.5 * f : 1 - 0.35 * f;
      }
      // at the seam: a body one side of which is the edge itself, deepest in its middle, its bands rolling along it.
      // Reading, the motes gather to a light passing down it; pointing, they are a crescent whose front touches the edge
      p.eb = (p.eb || 0) + ((p.s < atSeam ? 1 : 0) - (p.eb || 0)) * ease(0.07);
      if (p.eb > 0.001) {
        const u = p.mu, y0 = lev + u * tall / 2 + 9 * Math.sin(t * 0.9 + p.s * 40), off = lightAt - y0;
        const y = y0 + off * 0.62 * Math.exp(-Math.pow(off / 150, 2)) * reads, light = Math.exp(-Math.pow((y - lightAt) / 58, 2)) * reads;
        const roll = 0.5 + 0.5 * Math.sin(4.4 * u - t * 1.1) * Math.sin(1.7 * u + t * 0.43 + 1);
        let deep = Math.abs(p.mv) * Math.sqrt(Math.max(0, 1 - u * u)) * (30 + 78 * roll) * (1 - 0.5 * reads) * (1 + 2.4 * light);
        deep += (64 * u * u + Math.abs(p.mv) * 30 + 5 * Math.sin(t * 1.6 + u * 3) - deep) * points;
        for (const q of ripples) { const age = (now - q.t) / 1000; deep += 52 * (0.35 + 0.65 * p.s) * Math.exp(-Math.pow((Math.abs(y - q.y) - age * q.v) / 44, 2)) * Math.max(0, 1 - age / 2); }
        gx += ((onLeft ? 9 + deep * big : innerWidth - 9 - deep * big) * dpr - ox - gx) * p.eb; gy += (y * dpr - oy - gy) * p.eb;
        lit = Math.max(lit, light); mine *= 1 - 0.6 * reads * p.eb * (1 - light);
      }
      // the motes live on the screen, so a new home is somewhere they flow to
      gx += ox; gy += oy;
      if (gx < x0) x0 = gx; if (gx > x1) x1 = gx; if (gy < y0) y0 = gy; if (gy > y1) y1 = gy;
      // (a wing passes exactly over the words, whatever drawing in the flock needed where it rested)
      gx += ((gx - held.mx) * (held.s - 1) + held.dx) * (1 - w); gy += ((gy - held.my) * (held.s - 1) + held.dy) * (1 - w);
      if (Number.isNaN(p.x)) { p.x = gx; p.y = gy; }
      // a soft spring, in small even steps, and never faster than a calm glide
      // the bank is held firmly while it shows, so it reads plainly as the mark
      const pull = (0.012 + 0.02 * p.s) * (1 + 2.5 * hurry) * (1 + 3 * quick) * (1 + 5 * fe * fe) * (1 + 1.8 * sg), n = Math.ceil(step), h = step / n;
      for (let j = 0; j < n; j++) {
        // a dash is damped harder, so the flock lands where it was going rather than swinging past it
        const damp = Math.pow(0.9 - 0.18 * quick, h);
        p.vx = (p.vx + (gx - p.x) * pull * h) * damp;
        p.vy = (p.vy + (gy - p.y) * pull * h) * damp;
        const v = Math.hypot(p.vx, p.vy), cap = U * (0.9 + 2.6 * hurry + 14 * quick + 4 * fe);
        if (v > 0) { const sc = cap * Math.tanh(v / cap) / v; p.vx *= sc; p.vy *= sc; }   // eases up to the limit, never hits it, with no step on the way
        p.x += p.vx * h; p.y += p.vy * h;
      }
      // a mote lent to a part that split off fades where it is, and back when the part comes home
      p.lend = (p.lend ?? 1) + ((p.s < lent ? 0 : 1) - (p.lend ?? 1)) * ease(0.06);
      p.al = p.lend * Math.min(1, (0.55 + 0.4 * (1 - p.r / R)) * (1 - 0.92 * o * Math.pow(Math.abs(u), 1.6)) * (1 - 0.25 * d) * (1 + 0.5 * a) * (1 + 0.8 * lit) * mine);
    }
    const blurPx = (1 - 0.5 * sg) * (1 - 0.85 * g) * (1 - 0.85 * fe) * (2.5 + 6 * k + 6 * work[5] + 4 * d - 2.5 * o + 2 * b * (1 - o)) * (1 - 0.2 * a) * (1 - 0.75 * Math.max(work[4], work[6])) * (1 - 0.6 * f) * (1 + 0.25 * ed) * D / 3;
    // where the flock's shape would reach past the window, it is drawn in: scaled about its middle and moved, both eased
    // not during a dash: its shape is still changing on the way, and fitting to that would swing it about as it lands
    if (Number.isFinite(x0) && quick < 0.05) {
      const m = (blurPx * 2 + R * D * 2.2 + 6 * dpr) * (1 - 0.8 * ed), W = innerWidth * dpr, H = innerHeight * dpr;
      const mx = (x0 + x1) / 2, my = (y0 + y1) / 2;
      const sc = Math.min(1, (W - 2 * m) / Math.max(1, x1 - x0), (H - 2 * m) / Math.max(1, y1 - y0));
      const nx0 = mx + (x0 - mx) * sc, nx1 = mx + (x1 - mx) * sc, ny0 = my + (y0 - my) * sc, ny1 = my + (y1 - my) * sc;
      const dx = nx0 < m ? m - nx0 : nx1 > W - m ? W - m - nx1 : 0, dy = ny0 < m ? m - ny0 : ny1 > H - m ? H - m - ny1 : 0;
      held.s = glide("hs", held.s, sc, 0.5, dt); held.dx = glide("hdx", held.dx, dx, 0.5, dt); held.dy = glide("hdy", held.dy, dy, 0.5, dt);
      held.mx = mx; held.my = my;
    }
    keepInside(blurPx, ease(0.2));   // and should a mote still stray (a spring's overshoot), it is held inside
    // the motes are drawn where they are, not where they are going: on a move they trail behind their new home,
    // so the square they are drawn in is placed (and grown) round the motes themselves, with room for the blur,
    // and none is ever cut off at its edge
    let qx0 = Infinity, qx1 = -Infinity, qy0 = Infinity, qy1 = -Infinity;
    for (const p of motes) {
      if (p.x < qx0) qx0 = p.x; if (p.x > qx1) qx1 = p.x;
      if (p.y < qy0) qy0 = p.y; if (p.y > qy1) qy1 = p.y;
    }
    if (Number.isFinite(qx0) && hurry < 0.1) { wideNow = glide("rw", wideNow, (qx1 - qx0) / 2 / dpr, 0.8, dt); tallNow = glide("rh", tallNow, (qy1 - qy0) / 2 / dpr, 0.8, dt);
      // and the most it has stretched to lately, at its whole size: it breathes, and a place has to hold all of that
      const fades = Math.pow(0.5, dt / 20); widest = Math.max(wideNow / big, widest * fades); tallest = Math.max(tallNow / big, tallest * fades); }
    if (Number.isFinite(qx0)) { midX = (qx0 + qx1) / 2 / dpr; midY = (qy0 + qy1) / 2 / dpr; }
    const pad = blurPx * 3 + R * D * 3 + 8 * dpr;
    const need = Math.max(qx1 - qx0, qy1 - qy0) + 2 * pad;
    if (Number.isFinite(need) && need > layer.width) grown(Math.ceil(need / dpr) + 120);
    const L = layer.width;
    const dox = Number.isFinite(qx0) ? (qx0 + qx1) / 2 - L / 2 : ox, doy = Number.isFinite(qy0) ? (qy0 + qy1) / 2 - L / 2 : oy;
    lctx.clearRect(0, 0, L, L);
    // a mote apart from the others fades, and brightens again as it comes close to them: how many are near each,
    // counted on a coarse grid, eased so a mote never flickers. A formation's dots are apart by design and stay clear
    const cell = U * 4, cols = Math.max(1, Math.ceil((qx1 - qx0) / cell) + 1), rows = Math.max(1, Math.ceil((qy1 - qy0) / cell) + 1);
    if (!grid || grid.length < cols * rows) grid = new Uint16Array(cols * rows * 2);
    grid.fill(0, 0, cols * rows);
    const at = (p) => Math.floor((p.y - qy0) / cell) * cols + Math.floor((p.x - qx0) / cell);
    for (const p of motes) grid[at(p)]++;
    for (const p of motes) {
      const c = Math.floor((p.x - qx0) / cell), r = Math.floor((p.y - qy0) / cell);
      let near = 0;
      for (let j = Math.max(0, r - 1); j <= Math.min(rows - 1, r + 1); j++) for (let i = Math.max(0, c - 1); i <= Math.min(cols - 1, c + 1); i++) near += grid[j * cols + i];
      const want = Math.min(1, 0.08 + Math.pow(Math.max(0, near - 1) / 10, 1.4));
      p.dn = p.dn === undefined ? want : p.dn + (want - p.dn) * ease(0.06);
    }
    const inkRgb = rgb(ink), green = inkRgb[1] < 128 ? LIME_DEEP : LIME;
    const tint = lime > 0.01 ? `rgb(${inkRgb.map((v, n) => Math.round(v + (green[n] - v) * lime)).join(",")})` : "";
    for (let i = 0; i < motes.length; i++) {
      const p = motes[i];
      if (tint) lctx.fillStyle = leads(i) ? tint : ink;
      lctx.globalAlpha = p.al * (p.dn + (1 - p.dn) * Math.max(g, 0.7 * w, 0.7 * lime, 0.6 * sg));
      lctx.beginPath();
      lctx.arc(p.x - dox, p.y - doy, (p.size + (1.15 - p.size) * g) * D * (0.72 + 0.28 * Math.max(o, work[2], work[4], work[6], a, sg)) * (1 - 0.3 * o) * (1 + 0.4 * d), 0, Math.PI * 2);
      lctx.fill();
    }
    // a soft body under faint sharp motes: more blur while thinking, clearer while speaking
    // only where kin was last drawn is cleared, not the whole window
    if (last) ctx.clearRect(last[0] - 40, last[1] - 40, last[2] + 80, last[2] + 80);
    else ctx.clearRect(0, 0, canvas.width, canvas.height);
    last = [dox, doy, L];
    soften(layer, blurPx, dox, doy);
    // in the lattice each mote shows clearly: a full sheet of soft points
    ctx.globalAlpha = (0.5 + 0.2 * o + 0.1 * a + 0.14 * work[2] * (1 - sg) + 0.3 * Math.max(work[4], work[6]) + 0.3 * g + 0.4 * sg + 0.4 * lime) * (1 - 0.35 * d);
    ctx.drawImage(layer, dox, doy);
    if (alive) requestAnimationFrame(draw);
  }
  requestAnimationFrame(draw);

  // kin never leaves the window, not a mote of it, soft edge and all: where the flock would cross an edge it is
  // moved back in (its home with it, so it does not lean out again), and where it is wider or taller than the
  // window it gathers in. Only part of the way each frame (g), and the margin has room for that, so it reads as the
  // flock keeping to the window, never as a jolt.
  function keepInside(blurPx, g) {
    if (quick > 0.05) return;   // a dash ends where it was sent; any swing past it settles back by itself
    const m = (blurPx * 2 + R * D * 2.2 + 6 * dpr) * (1 - 0.8 * ed), W = innerWidth * dpr, H = innerHeight * dpr;
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (const p of motes) {
      if (p.x < x0) x0 = p.x; if (p.x > x1) x1 = p.x;
      if (p.y < y0) y0 = p.y; if (p.y > y1) y1 = p.y;
    }
    if (!Number.isFinite(x0)) return;
    const gx = 1 - g * (1 - Math.min(1, (W - 2 * m) / Math.max(1, x1 - x0))), gy = 1 - g * (1 - Math.min(1, (H - 2 * m) / Math.max(1, y1 - y0)));
    if (gx < 1 || gy < 1) {
      const mx = (x0 + x1) / 2, my = (y0 + y1) / 2;
      for (const p of motes) { p.x = mx + (p.x - mx) * gx; p.y = my + (p.y - my) * gy; }
      x0 = mx + (x0 - mx) * gx; x1 = mx + (x1 - mx) * gx; y0 = my + (y0 - my) * gy; y1 = my + (y1 - my) * gy;
    }
    const dx = g * (x0 < m ? m - x0 : x1 > W - m ? W - m - x1 : 0);
    const dy = g * (y0 < m ? m - y0 : y1 > H - m ? H - m - y1 : 0);
    if (!dx && !dy) return;
    for (const p of motes) { p.x += dx; p.y += dy; }
    hx += dx / dpr; hy += dy / dpr; gx0 += dx / dpr; gy0 += dy / dpr; homeX += dx / dpr; homeY += dy / dpr;
  }

  // the layer kin is drawn on is made larger when it must be, never smaller: remaking it costs a frame
  function grown(size) {
    if (size <= BOX) return;
    BOX = size; layer.width = layer.height = BOX * dpr; lctx.fillStyle = ink;
  }

  // a point on a rounded rectangle's edge, q from 0 to 1 going round, half-width w and half-height h
  function edgeAt(q, w, h) {
    const per = 4 * (w + h);
    let s = q * per;
    if (s < 2 * w) return [-w + s, -h];
    s -= 2 * w; if (s < 2 * h) return [w, -h + s];
    s -= 2 * h; if (s < 2 * w) return [w - s, h];
    s -= 2 * w; return [-w, h - s];
  }

  // a mote's place in the mic, by its own number: most in the capsule's band, the rest along the cradle, stem and foot
  function mic(p, t) {
    // drawn large enough in units that its motes read as an outline, not a blot, at a part's small scale
    const breathe = 1.8 * (1 + 0.035 * Math.sin(t * 0.9)), s = p.s, j = 0.12 * U * Math.sin(t * 0.7 + s * 40);
    const w = U * 3, h = U * 4.6, top = -U * 4.4;
    if (s < 0.58) {
      // a stadium (straight sides, round ends) walked round its edge; a band, not a fill, so it reads as an outline
      const k = 0.78 + 0.22 * Math.min(1, p.r / R * 1.2), L = 2 * (h - w), P = 2 * L + 2 * Math.PI * w;
      let d = p.a / (2 * Math.PI) * P, x, y;
      if (d < L) { x = w; y = -L / 2 + d; }
      else if ((d -= L) < Math.PI * w) { x = w * Math.cos(d / w); y = L / 2 + w * Math.sin(d / w); }
      else if ((d -= Math.PI * w) < L) { x = -w; y = L / 2 - d; }
      else { d -= L; x = -w * Math.cos(d / w); y = -L / 2 - w * Math.sin(d / w); }
      return [(x * k + j) * breathe, (top + y * k + j) * breathe];
    }
    if (s < 0.82) {
      // the cradle: an open arc round the capsule's lower half
      const f = (s - 0.58) / 0.24, phi = Math.PI * (0.08 + 0.84 * f), r = U * 5.2;
      return [(Math.cos(phi) * r + j) * breathe, (top + U * 0.8 + Math.sin(phi) * r + j) * breathe];
    }
    if (s < 0.9) return [j * breathe, (top + U * 6 + (s - 0.82) / 0.08 * U * 3 + j) * breathe];
    return [((s - 0.95) / 0.05 * U * 2.6 + j) * breathe, (top + U * 9.2 + j) * breathe];
  }

  return {
    // swarm round a box on the screen ({left, top, width, height}), or let go of it (null)
    attend(box) {
      ring = box ? { w: box.width, h: box.height, t: performance.now() / 1000 * CALM } : null;
      if (box) {
        grown(Math.ceil(Math.max(box.width, box.height)) + 140);
        homeX = box.left + box.width / 2; homeY = box.top + box.height / 2; rush();
      }
    },
    attending() { return !!ring; },
    // a feeling (ADR 0028): the flock's tempo and shape, eased in over many seconds, never a switch
    feel({ pace: p = 1, bend = 1, wide = 1, hue = null } = {}) { pace = p; bendWant = bend; wideWant = wide; moodRgb = hue ? rgb(hue) : null; ink = inkNow(); },
    // over time the flock grows: more birds join, at the edge of the body, one by one
    grow(n) {
      for (let i = 0; i < n; i++) {
        const near = motes[Math.floor(Math.random() * motes.length)];
        motes.push({ x: near.x, y: near.y, vx: 0, vy: 0, a: Math.random() * Math.PI * 2,
          r: Math.min(R, Math.abs(gauss()) * 0.7), u: Math.max(-1, Math.min(1, gauss() * 0.42)), s: Math.random(), size: 0.4 + Math.random() * 0.6,
          mu: Math.sign(Math.random() - 0.5) * Math.pow(Math.random(), 0.85), mv: Math.max(-1.2, Math.min(1.2, gauss() * 0.5)) });
      }
    },
    // part round a form's fields ([{left, top, width, height}], the index of the one being filled or -1), or
    // gather again (null)
    tend(boxes, focus = -1) {
      fields = boxes && boxes.length ? boxes : null;
      filling = focus;
      if (!fields) return;
      const l = Math.min(...fields.map((r) => r.left)), r = Math.max(...fields.map((r) => r.left + r.width));
      const tp = Math.min(...fields.map((r) => r.top)), bt = Math.max(...fields.map((r) => r.top + r.height)) + 20;
      const size = Math.max(Math.round(900 * scale), Math.ceil(Math.max(r - l, bt - tp)) + 160);
      grown(size);
      homeX = (l + r) / 2; homeY = (tp + bt) / 2;
    },
    tending() { return !!fields; },
    // lean on the edge beside the app kin is working with ("left" or "right"), or let go of it ("")
    lean(edge) {
      if (!edge) { seam = null; rush(); return; }
      const over = seam && onLeft !== (edge === "left");
      onLeft = edge === "left";
      if (over) { quick = Math.max(quick, 0.5); rush(); }
      if (!seam) { seam = { point: null }; quick = Math.max(quick, 0.5); rush(); this.ripple(innerHeight * 0.48, 650); }
    },
    leaning() { return !!seam; },
    // gather level with something in that app (y, in window pixels) and point at it, or spread along the seam again (null)
    pointAcross(y) { if (seam && seam.point !== y) { seam.point = y; rush(); } },
    // a ripple running both ways along the seam from y, v pixels a second
    ripple(y, v = 420) { if (seam) { ripples.push({ y, v, t: performance.now() }); hurry = 1; quick = Math.max(quick, 0.25); } },
    // make a formation ([[x, y]] in window pixels), or let it go (null); kin flows to its middle while it holds. In time,
    // it opens and closes about its middle: by(now) says how far, 1 as it was given
    form(points, by = null) {
      inTime = by;
      // more dots than motes: every few dots, evenly, so the whole shape is there, only sparser
      const step = points && points.length > motes.length ? points.length / motes.length : 1;
      figure = points && points.length ? (step > 1 ? motes.map((_, i) => points[Math.floor(i * step)]) : points) : null;
      rush();
      if (!figure) return;
      const xs = figure.map((q) => q[0]), ys = figure.map((q) => q[1]);
      const l = Math.min(...xs), r = Math.max(...xs), tp = Math.min(...ys), bt = Math.max(...ys);
      grown(Math.ceil(Math.max(r - l, bt - tp)) + 200);
      homeX = (l + r) / 2; homeY = (tp + bt) / 2; rush();
    },
    forming() { return !!figure; },
    // become a picture of what kin is doing now ([[x, y]] from the flock's middle, in pixels) with a knot under it for each
    // step finished, or none (null)
    signal(places, done = 0) {
      signal = places && places.length ? places : null;
      if (!signal) return;
      picture = signal; finished = done; foot = Math.max(...picture.map((q) => q[1])); rush();
    },
    // draw in and open again, once: something was taken up (by about 0.4) or finished (less)
    beat(by = 0.4) { beaten = performance.now(); beatBy = by; hurry = 1; quick = Math.max(quick, 0.5); },
    // carry a box of words away: the flock spreads into a wing as tall as it and passes over it once, from the side
    // it is nearer, in about ms; onto(x, way) hears each frame how far it has passed, over() that it is done. Then it
    // lifts off to [x, y]
    sweep(box, ms, [x, y], onto, over) {
      const way = hx <= box.left + box.width / 2 ? 1 : -1, l = box.left - 40, r = box.left + box.width + 90;
      ring = figure = fields = dashing = null;
      const from = way > 0 ? l : r;
      wing = { u: 0, ms, way, from, to: way > 0 ? r : l, x: from, front: from, over,
        y: box.top + box.height / 2, tall: Math.max(130, box.height + 50), onto: (at) => onto(at, way) };
      onto(wing.x, way);
      homeX = x; homeY = y; rush();
    },
    sweeping() { return !!wing; },
    set(state) { const next = WANT[state] || WANT.resting; if (next !== want && next !== WANT.resting && next !== WANT.idle) rush(); want = next; },
    // the words of a question, hashed: the same question always thinks the same way, others differently
    hear(words) { lean = leaning(String(words || "")); },
    to(x, y) { if (Math.hypot(x - homeX, y - homeY) > 160) rush(); if (dashing) return; homeX = x; homeY = y; },
    at() { return [homeX, homeY]; },
    // where its body is and how far it reaches to each side, as it rests; and how far it may, at its whole size
    body() { return { x: midX, y: midY, wide: wideNow, tall: tallNow }; },
    reach() { return [widest, tallest]; },
    // go somewhere at once ([x, y] in window pixels), the whole flock with it
    dash(x, y) {
      dashing = { from: [hx, hy], t0: performance.now(), ms: Math.min(600, 340 + Math.hypot(x - hx, y - hy) * 0.18) };
      homeX = x; homeY = y; quick = 1; rush();
    },
    // how big the flock is (ADR 0036): 1 as it was made, smaller or larger, eased in
    size(s) { bigWant = s; grown(Math.round(900 * scale * Math.max(1, s))); },
    // a share of the flock (0 to 1) is away in parts that split off, so that much of it fades here; 0 when all are home
    lend(share) { lent = share; },
    stop() { alive = false; removeEventListener("resize", fit); soft.remove(); },
  };
};
