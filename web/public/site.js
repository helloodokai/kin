// kin.odok.ai's first page: kin itself, on one canvas over the page, doing what it does in its films as you scroll.
// Each pinned section is a scene; where you are in it (0 to 1) says what is on screen, so scrolling back plays it
// backwards. The scenes from films are told in beats: what was typed, what kin said, the colour the room took and what
// the flock became, word for word from the film. The rest is shared with the original site (web/src/shared.html).
"use strict";

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const span = (p, a, b) => clamp((p - a) / (b - a));
const between = (p, a, b) => p > a && p < b;
const $ = (s, sel) => s.querySelector(sel);
const put = (el, words) => { if (el && el.textContent !== words) el.textContent = words; };
const wide = () => innerWidth > 800;
const still = matchMedia("(prefers-reduced-motion: reduce)");
// kin opens as its mark, the bank, then loosens into the murmuration
const kin = Presence(document.getElementById("kin"), { count: 640, scale: 1.1, at: [innerWidth / 2, innerHeight * 0.235], mark: true });

// ---- what the flock becomes ----
// pictures it made in the films, a place for each mote: pairs of bytes, across and down a square of 255
const shapes = {};
const shape = (name) => shapes[name] ||= fetch(`dots/${name}.bin`).then((r) => r.arrayBuffer()).then((b) => new Uint8Array(b));
async function drawn(name, x, y, size) {
  const at = await shape(name), out = [];
  // half a step either way, the same each time, so the motes never stand in rows
  for (let i = 0; i < at.length; i += 2) out.push([x + ((at[i] + Math.sin(i * 12.9)) / 255 - 0.5) * size, y + ((at[i + 1] + Math.sin(i * 78.2)) / 255 - 0.5) * size]);
  return out;
}
// a scene asks for a picture each frame; asked for nothing, kin lets go
let formed = null, want = null;
const become = (name, x, y, size) => { want = { key: [name, x, y, size].map((v) => typeof v === "number" ? Math.round(v) : v).join(" "), make: () => drawn(name, x, y, size) }; };
// four in, a hold, six out, as in the film
const breath = (now) => { const t = (now / 1000) % 12; return 0.62 + 0.38 * (t < 4 ? 0.5 - 0.5 * Math.cos(Math.PI * t / 4) : t < 6 ? 1 : 0.5 + 0.5 * Math.cos(Math.PI * (t - 6) / 6)); };
const breathe = (x, y, size) => { want = { key: `ring ${Math.round(x)} ${Math.round(y)} ${Math.round(size)}`, make: () => Formations.ring(x, y, size), by: still.matches ? null : breath }; };
function applyShape() {
  const key = want && want.key;
  if (key === formed) return;
  formed = key;
  if (!want) { kin.form(null); return; }
  const { make, by = null } = want;
  Promise.resolve(make()).then((dots) => { if (formed === key) kin.form(dots, by); }).catch(() => { /* it stays a flock */ });
}
const picture = () => [innerWidth / 2, innerHeight * 0.4, Math.min(innerHeight * 0.4, innerWidth * 0.7, 420)];

// ---- where kin is ----
// where it rests while an answer is read: in the margin when there is room, else under the answer, and a little smaller
let small = false, room = "";
const gutter = () => (innerWidth - Math.min(640, innerWidth * 0.86)) / 2;
const beside = () => { small = true; return gutter() > 260 ? [gutter() / 2, innerHeight / 2] : [innerWidth / 2, innerHeight * 0.8]; };
const middle = () => [innerWidth / 2, innerHeight * 0.45];

// ---- a line being typed ----
function typing(line, text, p, a, b) { put($(line, ".typed"), text.slice(0, Math.round(text.length * span(p, a, b)))); }
const clear = (line) => put($(line, ".typed"), "");
// the note: what kin is doing now, from a list of [from, to, words]
const doing = (s, p, steps) => { const now = steps.find(([a, b]) => between(p, a, b)); put($(s, ".note"), now ? now[2] : ""); return now; };

// beats: {ask, note, gist, say, room, shape, ring}. Each types, sends, works and answers; an answer stays until the next is sent
const SENT = 0.36, SAID = 0.5;
function play(s, p, beats, show) {
  const at = p * beats.length, k = Math.min(beats.length - 1, Math.floor(at)), q = at - k;
  const now = q < SENT ? beats[k - 1] : beats[k], said = q < SENT || q > SAID;
  on($(s, ".say-big"), between(p, 0.01, SENT / beats.length));
  if (q < SENT) typing($(s, ".line"), beats[k].ask, q, 0.05, SENT - 0.05); else clear($(s, ".line"));
  put($(s, ".note"), q > SENT && q < SAID ? beats[k].note : "");
  const has = !!now, answer = $(s, ".answer");
  if (has) { put($(s, ".echo"), now.ask); if (said) put(answer, now.say); put($(s, ".gist"), now.gist || ""); }
  on($(s, ".echo"), has); on($(s, ".gist"), has && said && now.gist);
  on(answer, has && said && q !== 0);
  answer.classList.toggle("under", !!(has && (now.shape || now.ring)));
  room = (has && now.room) || beats.slice(0, k + 1).map((b) => b.room).filter(Boolean)[0] || room;
  for (let i = 0; i < k + (q >= SENT ? 1 : 0); i++) if (beats[i].room) room = beats[i].room;
  on($(s, ".watch"), p > 0.06);
  if (show) { show(now, said, p, q); return; }
  if (has && said && now.shape) become(now.shape, ...picture());
  else if (has && said && now.ring) breathe(...picture());
  else if (has && said) { kin.to(...beside()); kin.set("resting"); }
  else { kin.to(...middle()); kin.set(q > SENT ? "reaching" : "resting"); }
}

const REMEMBER = [
  { ask: "Tom's coming to stay on Friday. He can't have walnuts.", note: "Keeping that in mind", say: "Tom's coming on Friday the 1st, New Year's Day, and no walnuts for him. I can give you a nudge before he arrives if you'd like.", room: "#e6dfd3" },
  { ask: "Draw me a slow cat", note: "Drawing", gist: "Naming a slow cat", say: "Here he is, taking his time.", shape: "cat", room: "#f0e29f" },
  { ask: "What cake shall I bake for Friday?", note: "Working out what you need", gist: "Cake for Tom's stay", say: "For New Year's Day with Tom, a dark chocolate and cherry cake would be festive and rich, with no walnuts in sight.", room: "#304638" },
];
const AWAKE = [
  { ask: "Are you awake?", note: "", say: "Wide awake, always, even at half three in the morning. How's it going out there?", room: "#15161a" },
  { ask: "Breathe with me", note: "Setting the pace", gist: "Steadying you before the interview", say: "Here we go, slow and easy.", ring: true },
  { ask: "Better. Draw me the moon", note: "Drawing", say: "There it is, in all its late night glory.", shape: "moon" },
];
const MAPS = [
  { ask: "Work with Maps and show me Lisbon", note: "Opening Maps", gist: "With Maps", say: "Lisbon is up in Maps for you.", room: "#17171a" },
  { ask: "Now the Doca de Alcântara, where he sailed from", note: "Looking in Maps", gist: "With Maps", say: "Doca de Alcântara is up, the docks where he sailed from." },
];
const INSIDE = [
  { ask: "Show me the Matterhorn from above", note: "Finding its real heights", say: "The Matterhorn, from its real heights. Turn it round.", room: "#eaeef4" },
  { ask: "How high is it?", note: "Checking", gist: "The Matterhorn", say: "4,478 metres. Its top is on the border, so one step takes you from Switzerland into Italy." },
  { ask: "Stand me at the bottom, looking up", note: "Walking you down", gist: "The Matterhorn", say: "You're on the Zermatt side. The ridge in front of you is the way most people climb it." },
];

// ---- the harp ----
// strings of light over the whole stage: one shivers when the pointer crosses it, and sounds if they asked for sound
const Harp = (() => {
  const canvas = document.querySelector(".strings"), x = canvas.getContext("2d"), button = document.getElementById("sound");
  const MANY = () => wide() ? 22 : 12, STEPS = [0, 2, 4, 7, 9];   // a scale with no wrong notes in it, from G
  let pull = [], last = null, sound = null, shown = false;
  function fit() { const d = Math.min(2, devicePixelRatio || 1); canvas.width = innerWidth * d; canvas.height = canvas.clientHeight * d; x.setTransform(d, 0, 0, d, 0, 0); pull = Array.from({ length: MANY() }, () => ({ by: 0, t: 0, y: 0.5 })); }
  const place = (i) => innerWidth * (i + 0.5) / pull.length;
  function pluck(i, y, by) {
    pull[i] = { by: clamp(by, 5, 22), t: performance.now(), y };
    if (!sound) return;
    const o = sound.createOscillator(), g = sound.createGain(), t = sound.currentTime;
    o.type = "triangle"; o.frequency.value = 98 * 2 ** ((STEPS[i % 5] + 12 * Math.floor(i / 5)) / 12);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.09, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + 1.9);
    o.connect(g).connect(sound.destination); o.start(t); o.stop(t + 2);
  }
  addEventListener("pointermove", (e) => {
    if (!shown) { last = null; return; }
    if (last !== null) pull.forEach((_, i) => { const s = place(i); if ((last - s) * (e.clientX - s) < 0) pluck(i, e.clientY / innerHeight, Math.abs(e.clientX - last)); });
    last = e.clientX;
  }, { passive: true });
  button.onclick = () => {
    if (sound) { sound.close(); sound = null; } else sound = new AudioContext();
    button.setAttribute("aria-pressed", String(!!sound)); put(button, sound ? "Turn it off" : "Turn this one's sound on");
  };
  addEventListener("resize", fit);
  fit();
  return {
    show(yes) { shown = yes; on(canvas, yes); if (!yes) last = null; },
    draw() {
      const now = performance.now(), h = canvas.clientHeight;
      x.clearRect(0, 0, innerWidth, h);
      pull.forEach((s, i) => {
        const age = (now - s.t) / 1000, live = s.t ? Math.exp(-age * 2.4) : 0, off = still.matches ? 0 : s.by * live * Math.sin(age * 46), at = place(i);
        x.strokeStyle = `rgba(${214 + 41 * live}, ${164 + 50 * live}, ${84 + 70 * live}, ${0.38 + 0.6 * live})`;
        x.lineWidth = 1.2 + 1.6 * live;
        x.beginPath(); x.moveTo(at, 0); x.quadraticCurveTo(at + off * 2, h * s.y, at, h); x.stroke();
      });
    },
  };
})();

// ---- an offshoot ----
// a smaller kin for the scene where work goes off: it splits away, works, and comes home
const shootCanvas = Object.assign(document.createElement("canvas"), { className: "offshoot" });
shootCanvas.setAttribute("aria-hidden", "true");
document.body.prepend(shootCanvas);
const shootWord = Object.assign(document.createElement("div"), { className: "shootword" });
document.body.append(shootWord);
let shoot = null;
const shootAt = () => [Math.min(innerWidth - 110, innerWidth / 2 + 420), innerHeight * 0.3];

// ---- the mountain ----
// in motes of its own, from real heights (peak.js): got ready quietly once the page is up, drawn only while it is on screen
const Mountain = (() => {
  const canvas = document.querySelector(".peak"), stage = canvas.closest(".stage");
  let peak = null, turned = 0, from = null, formed = 0, when = 0;
  addEventListener("load", () => setTimeout(() => { const p = Peak(canvas); if (p) p.ready.then(() => { peak = p; }).catch(() => { /* it stays a flock */ }); }, 2500));
  stage.addEventListener("pointerdown", (e) => { if (!e.target.closest("a, button")) from = e.clientX; });
  addEventListener("pointermove", (e) => { if (from !== null) { turned -= (e.clientX - from) * 0.22; from = e.clientX; } }, { passive: true });
  for (const end of ["pointerup", "pointercancel"]) addEventListener(end, () => { from = null; });
  return {
    get works() { return !!peak; },
    draw(there, step) {
      const now = performance.now(), dt = Math.min(0.05, (now - when) / 1000); when = now;
      formed = still.matches || !peak ? +(there && !!peak) : clamp(formed + (there ? dt / 2.6 : -dt / 1.1));
      if (from === null) turned *= Math.exp(-dt * 0.5);
      on(canvas, formed > 0);
      if (peak && formed > 0) peak.draw(step, formed, turned + (still.matches ? 0 : 3 * Math.sin(now / 5200)), getComputedStyle(document.body).color.match(/[\d.]+/g).slice(0, 3).map((c) => c / 255));
      return formed;
    },
  };
})();

const margin = () => { small = true; kin.to(...(gutter() > 260 ? [gutter() / 2, innerHeight * 0.5] : [innerWidth / 2, innerHeight * 0.9])); };

const scenes = {
  hero(p, s) {
    if (Ask.now && p > 0.45) Ask.clear();
    const now = Ask.now;
    s.querySelectorAll(".words .form").forEach((el) => on(el, p < 0.5 && !now));
    s.classList.toggle("gone", p > 0.5);
    if (!now) { kin.to(innerWidth / 2, innerHeight * 0.235); kin.set(p > 0.2 ? "stirring" : "resting"); return; }
    room = now.room || "";
    const at = [innerWidth / 2, innerHeight * 0.4, Math.min(innerHeight * 0.5, innerWidth * 0.8, 560)];
    if (now.shape) become(now.shape, ...at);
    else if (now.ring) breathe(...at);
    else if (now.make) want = { key: `ask ${now.id} ${at.map(Math.round).join(" ")}`, make: () => now.make(...at) };
    else { kin.to(at[0], at[1]); kin.set("stirring"); }
  },
  // beside the words, keeping them company
  company() { margin(); kin.set("resting"); },
  remember(p, s) { play(s, p, REMEMBER); },
  awake(p, s) { play(s, p, AWAKE); },
  // the flock loosens into the mountain, and is itself again after
  inside(p, s) {
    play(s, p, INSIDE, () => {
      const at = p * 3, step = span(at, 1.36, 1.8) + span(at, 2.36, 2.86);
      const formed = Mountain.draw(p > 0.13 && p < 0.995, step);
      document.getElementById("kin").style.opacity = Mountain.works ? 1 - clamp(formed * 4) : 1;
      kin.to(...middle()); kin.set(p > 0.12 ? "reaching" : "resting");
    });
  },

  maps(p, s) {
    play(s, p, MAPS, (now, said) => {
      const there = p > 0.22;
      on($(s, ".beside"), there);
      // it leans on the edge it shares with Maps
      small = true;
      if (!wide()) kin.to(innerWidth * 0.8, innerHeight * 0.66); else kin.to(innerWidth * (there ? 0.31 : 0.19), innerHeight * (there ? 0.24 : 0.4));
      kin.set(now && !said ? "reaching" : "resting");
    });
  },

  harp(p, s) {
    room = "#17130d";
    on($(s, ".say-big"), between(p, 0.02, 0.24)); on($(s, ".watch"), p > 0.08);
    const ask = "Build me a harp, full screen: every string a line of light that shivers when my mouse crosses it, and sounds its note";
    if (p < 0.4) typing($(s, ".line"), ask, p, 0.05, 0.34); else clear($(s, ".line"));
    doing(s, p, [[0.4, 0.5, "Making your harp"]]);
    const up = p > 0.5, answer = $(s, ".answer");
    put($(s, ".echo"), "Build me a harp, full screen"); on($(s, ".echo"), p > 0.4);
    put(answer, wide() ? "Run your mouse across it. This one was strung for this page: kin built its own from that one sentence, in a few minutes." : "Draw a finger across it. This one was strung for this page: kin built its own from that one sentence, in a few minutes.");
    on(answer, up); Harp.show(up); if (up) Harp.draw();
    small = p > 0.5;
    kin.to(...(up ? [innerWidth * 0.86, innerHeight * 0.8] : middle())); kin.set(between(p, 0.4, 0.5) ? "making" : "resting");
  },

  away(p, s) {
    room = "#2a2433";
    on($(s, ".say-big"), between(p, 0.02, 0.2)); on($(s, ".watch"), p > 0.06);
    const line = $(s, ".line"), answer = $(s, ".answer"), done = p > 0.88;
    if (p < 0.3) typing(line, "Find the best night trains across Europe", p, 0.05, 0.22);
    else if (p < 0.54) typing(line, "What's 12 times 12?", p, 0.42, 0.52); else clear(line);
    // it splits off at .3, works at the side, is done at .7, and flies home at .84
    const out = between(p, 0.3, 0.86), [sx, sy] = shootAt();
    if (out && !shoot) shoot = Presence(shootCanvas, { count: 120, scale: 0.5, at: middle() });
    shootCanvas.style.opacity = out ? 0.9 : 0;
    if (shoot) {
      if (p > 0.84) { shoot.to(...middle()); shoot.set("resting"); }
      else { shoot.to(sx, sy); shoot.set(p > 0.7 ? "waiting" : p > 0.5 ? "reading" : "reaching"); }
    }
    if (!out && shoot) { shoot.stop(); shoot = null; }
    Object.assign(shootWord.style, { left: `${sx}px`, top: `${sy + 62}px` });
    put(shootWord, p > 0.7 ? "night trains, ready" : p > 0.5 ? "reading timetables" : "looking up night trains");
    on(shootWord, between(p, 0.34, 0.84));
    shootWord.classList.toggle("ready", p > 0.7);
    put($(s, ".gist"), done ? "Night trains" : "");
    if (p > 0.55) put(answer, done ? "Munich to Rome in 13 hours, or Vienna to Venice in 11, leaving after dinner. Brussels to Berlin takes 11 too." : "144");
    on($(s, ".gist"), done); on(answer, p > 0.55);
    kin.set(between(p, 0.22, 0.3) ? "thinking" : "resting");
    kin.to(...(p > 0.55 ? beside() : middle()));
  },

  yes(p, s) {
    on($(s, ".say-big"), between(p, 0.02, 0.3));
    typing($(s, ".line"), p > 0.32 ? "" : "Tell Ruth Thursday works", p, 0.08, 0.28);
    doing(s, p, [[0.32, 0.5, "Writing to Ruth"]]);
    on($(s, ".gist"), p > 0.32); on($(s, ".answer"), p > 0.52);
    if (p < 0.32) { kin.to(...middle()); kin.set("resting"); }
    else if (p < 0.52) { kin.to(...middle()); kin.set("making"); }
    else { kin.to(...beside()); kin.set("waiting"); }
  },

  voice(p, s) {
    on($(s, ".say-big"), between(p, 0.02, 0.3)); on($(s, ".say-small"), between(p, 0.04, 0.3));
    on($(s, ".heard"), between(p, 0.36, 0.62)); on($(s, ".answer"), p > 0.62); on($(s, ".voices"), p > 0.7);
    // kin's voices, one lit after another, slowly
    const vs = [...s.querySelectorAll(".voices span")], i = Math.floor(span(p, 0.7, 0.98) * (vs.length - 1));
    vs.forEach((v, j) => v.classList.toggle("on", j === i));
    // it becomes the mic and listens, hears them, then speaks
    if (p < 0.32) { kin.to(...middle()); kin.set("resting"); }
    else if (p < 0.56) { kin.to(innerWidth / 2, innerHeight * 0.55); kin.set(p < 0.36 ? "mic" : "micHearing"); }
    else if (p < 0.64) { kin.to(...middle()); kin.set("speaking"); }
    else { kin.to(...beside()); kin.set("resting"); }
  },

  perch(p, s) {
    on($(s, ".menubar"), p > 0.02);
    on($(s, ".say-big"), between(p, 0.04, 0.3)); on($(s, ".say-small"), between(p, 0.06, 0.3));
    const d = $(s, ".dropdown");
    on($(d, ".seen"), p > 0.34); on($(d, ".offer"), p > 0.44); on($(d, ".yes"), p > 0.5); on($(d, ".pause"), p > 0.56);
    kin.to(innerWidth * (wide() ? 0.36 : 0.5), innerHeight * (wide() ? 0.56 : 0.7));
    kin.set(p > 0.44 ? "resting" : "watching");
  },

  learn(p, s) {
    on($(s, ".say-big"), between(p, 0.02, 0.3));
    typing($(s, ".line"), p > 0.32 ? "" : "How many bank holidays each year since 2021?", p, 0.08, 0.3);
    doing(s, p, [[0.32, 0.55, "Learning to count bank holidays"]]);
    on($(s, ".gist"), p > 0.32); on($(s, ".answer"), p > 0.56);
    if (p < 0.32) { kin.to(...middle()); kin.set("resting"); }
    else if (p < 0.56) { kin.to(...middle()); kin.set("making"); }
    else { kin.to(...beside()); kin.set("waiting"); }
  },

  // the pictures want the room, so kin keeps small and to the side of them
  screens(p, s) {
    const left = $(s, ".films").getBoundingClientRect().left;
    small = true;
    kin.to(...(left > 180 ? [left / 2, innerHeight * 0.5] : [innerWidth / 2, innerHeight * 0.95]));
    kin.set("resting");
  },
  open() { margin(); if (gutter() <= 260) kin.to(innerWidth / 2, innerHeight * 0.14); kin.set(switching ? "stirring" : "resting"); },
  end(p, s) {
    const mark = $(s, ".turn").getBoundingClientRect();
    small = true;
    if (gutter() > 260) kin.to(gutter() / 2, mark.top + mark.height); else kin.to(innerWidth / 2, Math.max(90, mark.top - 150));
    kin.set("resting");
  },
};

// the switch: one provider and model after another, each forming where the last dissolved
const switchEl = document.querySelector(".switch"), brains = JSON.parse(switchEl.dataset.brains);
const vals = [...switchEl.querySelectorAll(".val")], who = [...document.querySelectorAll(".who span")];
let brain = brains.length - 1, switching = false;
const showBrain = () => { put(vals[0], brains[brain][0]); put(vals[1], brains[brain][1]); who.forEach((w, i) => w.classList.toggle("on", i === brain)); };
showBrain();
setInterval(() => {
  if (!switchEl.classList.contains("on") || still.matches) return;
  switching = true;
  vals.forEach((v) => v.classList.add("out"));
  setTimeout(() => { brain = (brain + 1) % brains.length; showBrain(); vals.forEach((v) => v.classList.remove("out")); }, 700);
  setTimeout(() => { switching = false; }, 1600);
}, 3600);

// each frame: which scene holds the middle of the screen, and how far through it we are
const sections = [...document.querySelectorAll("[data-scene]")];
let last = null;
function frame() {
  const mid = innerHeight / 2;
  want = null; small = false; room = "";
  const s = sections.find((el) => { const r = el.getBoundingClientRect(); return r.top <= mid && r.bottom > mid; });
  if (s) {
    const r = s.getBoundingClientRect();
    if (last && last !== s && last.dataset.scene === "away") { on(shootWord, false); shootCanvas.style.opacity = 0; if (shoot) { shoot.stop(); shoot = null; } }
    if (last && last !== s && last.dataset.scene === "harp") Harp.show(false);
    if (last && last !== s && last.dataset.scene === "inside") { Mountain.draw(false, 0); document.getElementById("kin").style.opacity = 1; }
    // the perch has its own menu bar: the page's corner steps back for it
    document.body.classList.toggle("bare", s.dataset.scene === "perch");
    document.body.classList.toggle("read", !s.classList.contains("pin"));
    scenes[s.dataset.scene](s.classList.contains("pin") ? clamp(-r.top / Math.max(1, r.height - innerHeight)) : clamp((innerHeight - r.top) / r.height), s);
    last = s;
  }
  Room.to(room);
  applyShape();
  kin.size(!wide() && last && last.dataset.scene === "hero" ? 0.5 : last && last.dataset.scene === "hero" ? 0.74 : small || !wide() ? 0.62 : 0.85);
  requestAnimationFrame(frame);
}
// once the rest of the page's scripts are in (ask.js)
addEventListener("DOMContentLoaded", () => requestAnimationFrame(frame));
