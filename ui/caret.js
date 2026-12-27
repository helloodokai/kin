// The caret: a pinch of kin's motes that stand together as one point under the next letter (ADR 0089). It is exactly where
// the next letter goes, in the frame the last one is there, and rests while the line is theirs. Looked away from, it spreads
// into a faint line along the foot of the composer (resting.js), and is the point again at once; while kin works it is small and faint; and as kin finishes it springs back. It says what a key does by
// becoming that key's mark in the margin, stands there as rungs while they go through kin's ideas, and is a pair of
// chevrons where it is for as long as Left and Right go through what they said.
"use strict";
const Caret = (() => {
  const MOTES = 30, TAU = 2 * Math.PI, SIDE = 48, OVER = 24;   // SIDE, OVER: how far past the line its canvas goes, for the marks
  const ROW = 25;                                              // from the foot of the line to the middle of its last row
  const HIT = 80, BACK = 420, KNOCK = [-11, -13];              // the knock as they send, and its way back to the start
  const WAITS = 2200, TELLS = 2400, ENOUGH = 3;                // a key is told a while after an idea forms, three times at most
  const KEYS = { tab: "to take that", ideas: "other ideas", said: "what you said before" };
  const less = matchMedia("(prefers-reduced-motion: reduce)");
  const chance = (n) => { const x = Math.sin(n * 127.1 + 3) * 43758.5453; return x - Math.floor(x); };
  const motes = Array.from({ length: MOTES }, (_, i) => ({ x: 0, y: 0, vx: 0, vy: 0, a: chance(i) * TAU, r: Math.sqrt(chance(i + 50)), s: 0.65 + 0.6 * chance(i + 130) }));
  // the line it is while they look elsewhere: the thirty and many more, which stand in the point unseen
  const LINE = 360, FOOT = 7, FAINT = 0.26;
  const along = Array.from({ length: LINE }, (_, i) => { const u = (i + chance(i + 400)) / LINE; return { u, y: (chance(i + 700) + chance(i + 1000) - 1) * 2.6, s: 0.35 + 0.5 * chance(i + 1300), dim: Math.ceil(Math.min(1, Math.min(u, 1 - u) / 0.07) * 6) / 6 }; });
  const SHADES = [...new Set(along.map((m) => m.dim))].map((dim) => ({ dim, motes: along.filter((m) => m.dim === dim) }));   // each filled in one go: the line is there all day
  const CALM = 100;                                            // a line with nothing going through it moves so slowly that ten a second look the same
  // a mark is a few strokes with the motes spread evenly along them
  function strokes(lines) {
    const long = lines.map(([a, b, c, d]) => Math.hypot(c - a, d - b)), all = long.reduce((a, b) => a + b, 0);
    return motes.map((_, i) => {
      let at = (i + 0.5) / MOTES * all, k = 0;
      while (at > long[k]) at -= long[k++];
      const [a, b, c, d] = lines[k], u = at / long[k];
      return [a + (c - a) * u, b + (d - b) * u];
    });
  }
  const MARKS = {
    tab: strokes([[0, 0, 17, 0], [17, 0, 11, -6], [17, 0, 11, 6], [22, -8, 22, 8]]),
    ideas: strokes([[4, 8, 4, -8], [4, -8, -1, -3], [4, -8, 9, -3], [16, -8, 16, 8], [16, 8, 11, 3], [16, 8, 21, 3]]),
    said: strokes([[20, 0, 0, 0], [0, 0, 6, -6], [0, 0, 6, 6]]),
  };
  const CHEVRONS = motes.map((_, i) => {
    const back = i % 2 === 0, u = (i >> 1) / (MOTES / 2 - 1) * 2 - 1;   // from the top of one to its foot
    return [back ? 5 + Math.abs(u) * 4 : 21 - Math.abs(u) * 4, u * 5];
  });
  let form, box, busy, said, canvas, pen, laid, does, W = 0, H = 0;
  let last = 0, drawn = "", size = 1, grows = 0, light = 1, loose = 0, left = 0, at = [2, 0];
  let telling = "", timer = 0, rungs = null, going = null, knock = null;

  // where the next letter goes, on any row: their words laid again unseen, with a mark where they are in them
  const here = document.createElement("span");
  here.textContent = "\u200b";
  let words = "", spot = [0, 0], down = 0;   // down: how far a long one is scrolled
  function next() {
    const v = box.value, c = box.selectionDirection === "backward" ? box.selectionStart : box.selectionEnd, now = `${c}|${W}|${H}|${v}`;   // nothing here asks the page to be laid out, as this is asked every frame
    if (now !== words) {
      words = now;
      laid.replaceChildren(v.slice(0, c), here, v.slice(c));
      down = box.scrollTop;
      spot = [here.offsetLeft + (c ? 4 : 2), here.offsetTop + here.offsetHeight + 3];
    }
    return [spot[0], spot[1] - down - H];   // up from the foot of the line, which never moves
  }
  const attended = () => document.hasFocus() && document.activeElement === box;
  const ease = (u) => { const t = Math.min(1, Math.max(0, u)); return t * t * (3 - 2 * t); };
  function placed(now) {
    const to = next();
    if (knock && box.value) knock = null;
    if (!knock) return to;
    const ms = now - knock.since, hit = 1 - (1 - Math.min(1, ms / HIT)) ** 3, back = ease((ms - HIT) / BACK);
    if (ms > HIT + BACK) knock = null;
    const from = knock ? knock.from.map((v, i) => v + KNOCK[i] * hit) : to;
    return from.map((v, i) => v + (to[i] - v) * back);
  }

  // it asks for a frame only while something of it moves: each one asked for has the whole window put together again, and
  // kin is open all day. Still, it looks ten times a second whether anything has changed, and whatever they do wakes it at once
  let asked = 0, dozing = 0;
  function step(now) {
    asked = 0;
    if (draw(now)) wake(); else dozing = setTimeout(() => step(performance.now()), CALM);
  }
  function wake() { clearTimeout(dozing); if (!asked) asked = requestAnimationFrame(step); }
  // draws it as it is now, and says whether it is on its way to something
  function draw(now) {
    // a spring takes small steps however slow the frames are; what only eases goes by the clock
    const passed = Math.max(0, now - last) / 1000, dt = Math.min(0.03, passed), nears = (rate) => 1 - Math.exp(-rate * passed);
    last = now;
    const was = at;
    at = placed(now);
    const rests = box.disabled || (busy() && !box.value && !knock), away = !box.disabled && !attended();
    if (telling && (box.value || busy() || away)) hush();
    if (!away) left = now;
    if (rungs && now > rungs.till) rungs = null;
    going = telling ? null : said();
    const to = rests ? 0.5 : 1;
    if (less.matches) { size = to; light = rests ? 0.4 : 1; loose = away ? 1 : 0; }
    else {
      grows += ((to - size) * (rests ? 90 : 420) - grows * (rests ? 19 : 13)) * dt; size += grows * dt;
      if (Math.abs(to - size) < 0.004 && Math.abs(grows) < 0.05) { size = to; grows = 0; }
      light += ((rests ? 0.4 : 1) - light) * nears(rests ? 6 : 18);
      loose += ((away ? 1 : 0) - loose) * nears(away ? 3.5 : 16);
      if (away && loose > 0.999) loose = 1;
      if (!away && loose > 0 && loose < 0.002) { loose = 0; grows += 4; }   // back together, it lands
    }
    const wide = 2.1 * size, line = loose && !less.matches ? Resting.now(now - left, now) : { quick: false, lift: () => 0 };
    // it is one thing as a point: each mote is exactly in its place. Only in becoming something else, and coming back, do they fly
    let flying = false;
    motes.forEach((m, i) => {
      const [x, y, own] = aim(m, i, wide);
      if (!own || m.out) {   // what is in the margin stays there as the caret goes on
        if (m.out && !going) { m.x -= at[0] - was[0]; m.y -= at[1] - was[1]; }
        m.out = !own;
        if (less.matches) { m.x = x; m.y = y; } else {
          m.vx += ((x - m.x) * 230 - m.vx * 25) * dt; m.vy += ((y - m.y) * 230 - m.vy * 25) * dt; m.x += m.vx * dt; m.y += m.vy * dt;
          m.out = m.out || Math.hypot(m.x - x, m.y - y) > 1.2;
        }
        flying = flying || Math.hypot(m.vx, m.vy) > 0.5 || Math.hypot(m.x - x, m.y - y) > 0.1;
      }
      if (!m.out) { m.x = x; m.y = y; m.vx = m.vy = 0; }
    });
    const calm = loose === 1 && !line.quick && !flying && !telling;
    // at rest there is nothing to draw again, unless the ink or the line changed
    const ink = getComputedStyle(canvas).color, now_ = [at, size, light.toFixed(3), loose, loose && !less.matches && (line.quick ? now : Math.floor(now / CALM)), W, H, ink, !!telling, !!rungs, going && going.further].join();
    if (!flying && now_ === drawn) return false;
    drawn = now_;
    pen.clearRect(0, 0, W + 2 * SIDE, H + 2 * OVER);
    pen.fillStyle = ink;
    const dot = (x, y, r, alpha) => { pen.globalAlpha = alpha; pen.beginPath(); pen.arc(SIDE + x, OVER + H + y, r, 0, TAU); pen.fill(); };
    if (loose < 1) for (const m of motes) dot(at[0] + m.x, at[1] + m.y, m.s * (m.out ? 0.98 : 0.55 + 0.45 * size), 0.95 * light * m.dim * (1 - loose) ** 2);
    if (loose) for (const { dim, motes: some } of SHADES) {
      pen.globalAlpha = FAINT * (1 + (dim - 1) * loose);
      pen.beginPath();
      for (const m of some) { const x = SIDE + at[0] + (m.u * W - at[0]) * loose, y = OVER + H + at[1] + (m.y - FOOT - line.lift(m.u) - at[1]) * loose; pen.moveTo(x + m.s, y); pen.arc(x, y, m.s, 0, TAU); }
      pen.fill();
    }
    return !calm;
  }
  // where a mote is to be, from the caret: in the point, along a mark in the margin, in a chevron or in a rung
  function aim(m, i, wide) {
    m.dim = 1;
    if (telling) { const [x, y] = MARKS[telling][i]; return [x - 33 - at[0], y - ROW - at[1], false]; }
    // the one pointing back is faint when there is nothing further back
    if (going) { const [x, y] = CHEVRONS[i]; m.dim = i % 2 || going.further ? 1 : 0.3; return [x, y * size - 13, false]; }
    if (rungs && i % 2) {
      const j = (i - 1) / 2, on = j < 6, k = on ? rungs.at : j % rungs.n, r = m.r * (on ? 2.6 : 1.1);
      m.dim = on ? 1 : 0.7;
      return [Math.cos(m.a) * r - 22 - at[0], Math.sin(m.a) * r - ROW + (k - (rungs.n - 1) / 2) * 10 - at[1], false];
    }
    return [Math.cos(m.a) * m.r * wide, Math.sin(m.a) * m.r * wide, true];
  }

  // what a key does, said in the margin and the line for as long as they have not used it: a few words, a few times
  const known = () => { try { return JSON.parse(localStorage.getItem("kin-keys")) || {}; } catch (_) { return {}; } };
  const know = (key, times) => localStorage.setItem("kin-keys", JSON.stringify({ ...known(), [key]: times }));
  function tell(keys) {
    const had = known(), key = keys.filter((k) => (had[k] || 0) < ENOUGH).sort((a, b) => (had[a] || 0) - (had[b] || 0))[0];
    if (!key || telling) return;
    clearTimeout(timer);
    timer = setTimeout(() => {
      if (box.value || busy() || !attended() || !form.querySelector("#guesses.on")) return;
      know(key, (known()[key] || 0) + 1);
      telling = key; does.textContent = KEYS[key]; does.classList.add("on");
      form.classList.toggle("tells-tab", key === "tab");
      wake();
      timer = setTimeout(hush, TELLS);
    }, WAITS);
  }
  function hush() { clearTimeout(timer); telling = ""; does.classList.remove("on"); form.classList.remove("tells-tab"); }
  const used = (key) => { hush(); know(key, ENOUGH); };

  function start(of) {
    ({ form, box, busy, said } = of);
    canvas = form.querySelector("#caret"); laid = form.querySelector("#laid"); does = form.querySelector("#does"); pen = canvas.getContext("2d");
    const fit = () => {
      const by = devicePixelRatio || 1;
      W = form.clientWidth; H = form.clientHeight;
      canvas.width = (W + 2 * SIDE) * by; canvas.height = (H + 2 * OVER) * by;
      canvas.style.width = `${W + 2 * SIDE}px`; canvas.style.height = `${H + 2 * OVER}px`;
      pen.setTransform(by, 0, 0, by, 0, 0);
      drawn = ""; draw(performance.now());
    };
    fit();
    new ResizeObserver(fit).observe(form);
    box.addEventListener("keydown", hush);
    box.addEventListener("scroll", () => { down = box.scrollTop; wake(); }, { passive: true });
    for (const did of ["keydown", "input", "selectionchange", "focusin", "focusout", "pointerdown"]) document.addEventListener(did, wake, { capture: true, passive: true });
    for (const did of ["focus", "blur"]) addEventListener(did, wake);
    wake();
  }
  return {
    start, tell, used,
    // each key is felt
    felt() { if (!less.matches) grows += 5; wake(); },
    // it knocks what they send on its way
    sent() { if (!less.matches && box.value) knock = { since: performance.now(), from: next() }; wake(); },
    // going through kin's ideas: n of them, and the one they are at
    ideas(n, one) { used("ideas"); rungs = { n, at: one, till: performance.now() + 1500 }; wake(); },
    at() { const r = form.getBoundingClientRect(); return [r.left + at[0], r.bottom + at[1]]; },
    size: () => size,
  };
})();
