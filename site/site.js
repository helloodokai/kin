// kin's site: kin itself, on one canvas over the page, playing out what it does as you scroll.
// Each pinned section is a scene; where you are in it (0 to 1) says what is on screen, so scrolling back
// plays it backwards. The page says little: kin does the showing. The open part near the end is read, not played:
// its words form as they come into view and dissolve as they leave.
"use strict";

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const span = (p, a, b) => clamp((p - a) / (b - a));
const between = (p, a, b) => p > a && p < b;
// kin opens as its mark, the turn, then loosens into the murmuration
const kin = Presence(document.getElementById("kin"), { count: 520, scale: 1.1, at: [innerWidth / 2, innerHeight * 0.36], mark: true });
const root = document.documentElement;
const wide = () => innerWidth > 800;

// the marks, inline so they take the ink colour
document.querySelectorAll("[data-svg]").forEach(async el => { el.innerHTML = await (await fetch(el.dataset.svg)).text(); });

// light or dark: follows the Mac until chosen
const theme = document.getElementById("theme");
const dark = () => root.dataset.theme ? root.dataset.theme === "dark" : matchMedia("(prefers-color-scheme: dark)").matches;
const label = () => { theme.textContent = dark() ? "light" : "dark"; };
theme.onclick = () => { root.dataset.theme = dark() ? "light" : "dark"; label(); };
label();

// a line being typed: what they typed, then kin's guess at the rest in soft ink
function typing(el, text, p, a, b) {
  const n = Math.round(text.length * span(p, a, b));
  const guessed = n >= text.length * 0.4 && n < text.length;
  el.querySelector(".typed").textContent = guessed ? text.slice(0, Math.ceil(text.length * 0.4)) : text.slice(0, n);
  el.querySelector(".guess").textContent = guessed ? text.slice(Math.ceil(text.length * 0.4)) : "";
}
const clear = (line) => { line.querySelector(".typed").textContent = ""; line.querySelector(".guess").textContent = ""; };
const on = (el, yes) => el && el.classList.toggle("on", !!yes);
const $ = (s, sel) => s.querySelector(sel);
// where kin rests while an answer is read: in the margin when there is room, else under the answer, clear of it
const gutter = () => (innerWidth - Math.min(640, innerWidth * 0.86)) / 2;
// and a little smaller there, so it never reaches the words
let small = false;
const beside = () => { small = true; return gutter() > 260 ? [gutter() / 2, innerHeight / 2] : [innerWidth / 2, innerHeight * 0.84]; };
const middle = () => [innerWidth / 2, innerHeight * 0.48];
// the note under the gist: what kin is doing now, from a list of [from, to, words]
const doing = (s, p, steps) => { const now = steps.find(([a, b]) => between(p, a, b)); $(s, ".note").textContent = now ? now[2] : ""; return now; };

// a formation: kin forms a shape as dots for a moment, then lets go. A scene asks for one each frame by name;
// asked for nothing, kin lets go
let formed = null, wantForm = null;
const formAs = (key, points) => { wantForm = { key, points }; };
function applyForm() {
  const key = wantForm ? wantForm.key : null;
  if (key === formed) return;
  formed = key;
  if (!key) { kin.form(null); return; }
  Promise.resolve(wantForm.points()).then(pts => { if (formed === key) kin.form(pts); });
}
const SUN = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2m-7.07-15.07 1.41 1.41m11.32 11.32 1.41 1.41M2 12h2m16 0h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/></svg>';

// an offshoot for the away scene: a smaller kin that splits off, works, and comes home
const shootCanvas = Object.assign(document.createElement("canvas"), { className: "offshoot" });
shootCanvas.setAttribute("aria-hidden", "true");
document.body.prepend(shootCanvas);
const shootWord = Object.assign(document.createElement("div"), { className: "shootword" });
document.body.append(shootWord);
let shoot = null;
const shootAt = () => [Math.min(innerWidth - 110, innerWidth / 2 + 420), innerHeight * 0.3];

const scenes = {
  hero(p, s) {
    kin.to(innerWidth / 2, innerHeight * 0.36);
    kin.set(p > 0.2 ? "stirring" : "resting");
    s.querySelectorAll(".form").forEach(el => on(el, p < 0.5));
  },

  ask(p, s) {
    on($(s, ".say-big"), between(p, 0.02, 0.3));
    typing($(s, ".line"), "What's on tomorrow?", p, 0.12, 0.38);
    doing(s, p, [[0.42, 0.55, "Looking at your calendar"]]);
    on($(s, ".gist"), p > 0.5); on($(s, ".answer"), p > 0.56);
    if (p > 0.56) clear($(s, ".line"));
    if (p < 0.4) { kin.to(...middle()); kin.set("resting"); }
    else if (p < 0.48) { kin.to(...middle()); kin.set("reaching"); }
    else if (p < 0.56) { kin.to(...middle()); kin.set("speaking"); }
    else { kin.to(...beside()); kin.set("resting"); }
  },

  apps(p, s) {
    on($(s, ".say-big"), between(p, 0.02, 0.3)); on($(s, ".say-small"), between(p, 0.04, 0.3));
    typing($(s, ".line"), "Find me something thought provoking on Netflix", p, 0.1, 0.32);
    const now = doing(s, p, [[0.34, 0.43, "Opening Netflix"], [0.43, 0.52, "Searching Netflix for documentaries"], [0.52, 0.6, "Opening My Octopus Teacher"]]);
    on($(s, ".gist"), p > 0.34); on($(s, ".answer"), p > 0.62); on($(s, ".apps"), p > 0.68);
    if (p > 0.34) clear($(s, ".line"));
    kin.hear("something thought provoking");
    if (p > 0.62) { kin.to(...beside()); kin.set("resting"); }
    else { kin.to(...middle()); kin.set(!now ? "resting" : p < 0.43 ? "reaching" : p < 0.52 ? "reading" : "reaching"); }
  },

  yes(p, s) {
    on($(s, ".say-big"), between(p, 0.02, 0.3));
    typing($(s, ".line"), "Tell Ruth Thursday works", p, 0.08, 0.28);
    doing(s, p, [[0.32, 0.5, "Writing to Ruth"]]);
    on($(s, ".gist"), p > 0.32); on($(s, ".answer"), p > 0.52);
    if (p > 0.32) clear($(s, ".line"));
    if (p < 0.32) { kin.to(...middle()); kin.set("resting"); }
    else if (p < 0.52) { kin.to(...middle()); kin.set("making"); }
    else {
      kin.to(...beside()); kin.set("waiting");
      // a soft arrow toward what waits on them, for a moment
      if (p < 0.68) {
        const yes = $(s, ".keep").getBoundingClientRect();
        formAs("arrow", () => Formations.arrow(yes.left - 12, yes.top + yes.height / 2, [yes.left - 200, yes.top + yes.height / 2 - 50]));
      }
    }
  },

  voice(p, s) {
    on($(s, ".say-big"), between(p, 0.02, 0.3)); on($(s, ".say-small"), between(p, 0.04, 0.3));
    on($(s, ".heard"), between(p, 0.36, 0.62)); on($(s, ".answer"), p > 0.62); on($(s, ".voices"), p > 0.7);
    // kin's voices, one lit after another, slowly
    const vs = [...s.querySelectorAll(".voices span")], i = Math.floor(span(p, 0.7, 0.98) * (vs.length - 1));
    vs.forEach((v, j) => v.classList.toggle("on", j === i));
    // it becomes the mic and listens, hears them, then speaks
    if (p < 0.32) { kin.to(...middle()); kin.set("resting"); }
    else if (p < 0.36) { kin.to(innerWidth / 2, innerHeight * 0.55); kin.set("mic"); }
    else if (p < 0.56) { kin.to(innerWidth / 2, innerHeight * 0.55); kin.set("micHearing"); }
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

  ways(p, s) {
    on($(s, ".say-big"), between(p, 0.02, 0.9));
    const lis = [...s.querySelectorAll(".ways li")];
    const i = Math.min(lis.length - 1, Math.floor(span(p, 0.1, 0.95) * lis.length));
    lis.forEach((li, j) => li.classList.toggle("on", j === i));
    kin.to(innerWidth * (wide() ? 0.64 : 0.5), innerHeight * (wide() ? 0.52 : 0.76));
    kin.set(p < 0.1 ? "resting" : lis[i].dataset.state);
  },

  pins(p, s) {
    on($(s, ".say-big"), between(p, 0.02, 0.3));
    typing($(s, ".line"), "Keep the weather in view", p, 0.08, 0.28);
    doing(s, p, [[0.32, 0.45, "Looking up the weather"]]);
    on($(s, ".gist"), p > 0.32); on($(s, ".pinned"), p > 0.6);
    if (p > 0.32) clear($(s, ".line"));
    if (p < 0.32) { kin.to(...middle()); kin.set("resting"); }
    else if (p < 0.45) { kin.to(...middle()); kin.set("reaching"); }
    else if (p < 0.62) formAs("sun", () => Formations.matrix(SUN, innerWidth / 2, innerHeight * 0.5, Math.min(240, innerWidth * 0.55), 40));
    else { kin.to(innerWidth * (wide() ? 0.42 : 0.5), innerHeight * (wide() ? 0.55 : 0.42)); kin.set("resting"); }
  },

  colour(p, s) {
    on($(s, ".say-big"), between(p, 0.02, 0.28));
    typing($(s, ".line"), "Make it the colour of the sea", p, 0.08, 0.3);
    root.classList.toggle("sea", p > 0.36);
    on($(s, ".answer"), p > 0.42); on($(s, ".swatches"), p > 0.48);
    if (p > 0.36) clear($(s, ".line"));
    kin.to(...(p > 0.42 ? beside() : middle()));
    kin.set(between(p, 0.3, 0.42) ? "making" : "resting");
  },

  learn(p, s) {
    on($(s, ".say-big"), between(p, 0.02, 0.3));
    typing($(s, ".line"), "How many bank holidays each year since 2021?", p, 0.08, 0.3);
    doing(s, p, [[0.32, 0.55, "Learning to count bank holidays"]]);
    on($(s, ".gist"), p > 0.12); on($(s, ".answer"), p > 0.56);
    if (p > 0.32) clear($(s, ".line"));
    if (p < 0.32) { kin.to(...middle()); kin.set("resting"); }
    else if (p < 0.56) { kin.to(...middle()); kin.set("making"); }
    else { kin.to(...beside()); kin.set("waiting"); }
  },

  away(p, s) {
    on($(s, ".say-big"), between(p, 0.02, 0.22));
    const line = $(s, ".line"), answer = $(s, ".answer"), gist = $(s, ".gist");
    if (p < 0.3) typing(line, "Compare the cheapest electric cars", p, 0.06, 0.22);
    else typing(line, "What's 12 times 12?", p, 0.42, 0.52);
    // it splits off at .3, works at the side, is done at .7, and flies home at .84
    const out = between(p, 0.3, 0.86);
    if (out && !shoot) shoot = Presence(shootCanvas, { count: 120, scale: 0.62, at: middle() });
    shootCanvas.style.opacity = out ? 0.9 : 0;
    if (shoot) {
      if (p > 0.84) { shoot.to(...middle()); shoot.set("resting"); }
      else { shoot.to(...shootAt()); shoot.set(p > 0.7 ? "waiting" : p > 0.5 ? "reading" : "reaching"); }
    }
    if (!out && shoot && p < 0.3) { shoot.stop(); shoot = null; }
    const [sx, sy] = shootAt();
    Object.assign(shootWord.style, { left: `${sx}px`, top: `${sy + 70}px` });
    shootWord.textContent = p > 0.7 ? "cheapest electric cars" : p > 0.5 ? "reading BYD" : "looking up prices";
    on(shootWord, between(p, 0.34, 0.84));
    shootWord.classList.toggle("ready", p > 0.7);

    if (p < 0.55) { answer.textContent = ""; gist.textContent = ""; }
    else if (p < 0.88) { answer.textContent = "144"; gist.textContent = "Twelve twelves"; }
    else {
      gist.textContent = "Cheapest electric cars";
      answer.innerHTML = "The Dacia Spring, at £11,990, then the BYD Dolphin Surf and the Leapmotor T03. <span class=\"soft\">All three charge from 10 to 80% in about half an hour.</span>";
    }
    answer.classList.add("form"); gist.classList.add("form");
    on(answer, p > 0.55); on(gist, p > 0.55);
    if (p > 0.52) clear(line);
    kin.set(between(p, 0.22, 0.3) ? "thinking" : "resting");
    kin.to(...(p > 0.55 ? beside() : middle()));
  },

  // the open part: kin rests in the margin beside the words, or above them where there is no margin
  open() {
    small = true;
    if (gutter() > 260) kin.to(gutter() / 2, innerHeight * 0.5);
    else kin.to(innerWidth / 2, innerHeight * 0.14);
    kin.set(switching ? "stirring" : "resting");
  },

  company(p, s) {
    // beside the words, keeping them company; below them when there is no margin
    small = true;
    if (gutter() > 260) kin.to(gutter() / 2, innerHeight * 0.5);
    else kin.to(innerWidth / 2, innerHeight * 0.9);
    kin.set("resting");
  },

  screens(p, s) {
    // in the margin beside the pictures, small; at the foot of the screen when there is no margin
    const left = $(s, ".shot:not(.narrow)").getBoundingClientRect().left;
    small = true;
    if (left > 220) kin.to(left / 2, innerHeight * 0.5);
    else kin.to(innerWidth / 2, innerHeight * 0.92);
    kin.set("resting");
  },

  end(p, s) {
    const mark = $(s, ".turn").getBoundingClientRect();
    // in the margin beside the mark when there is one, else above it
    if (gutter() > 260) { small = true; kin.to(gutter() / 2, mark.top + mark.height); }
    else kin.to(innerWidth / 2, Math.max(90, mark.top - 150));
    kin.set("resting");
  },
};

// the words of the open part and the end form as they come into view and dissolve as they leave
const seen = new IntersectionObserver(es => es.forEach(e => on(e.target, e.isIntersecting)), { threshold: 0.15 });
document.querySelectorAll(".company .form, .film .form, .screens .form, .open .form, .end .form").forEach(el => seen.observe(el));

// the switch: one provider and model after another, each forming where the last dissolved
const brains = [
  ["OpenAI", "gpt-6.2-sol"], ["Anthropic", "claude-sonnet-5-5"], ["Ollama, on this Mac", "gemma4:12b-mlx"],
  ["Ollama, on another Mac", "gemma4:12b-mlx at 10.0.0.2"], ["Ollama cloud", "glm-5.3-flash"], ["Any OpenAI-shaped server", "whatever it serves"],
];
const vals = [...document.querySelectorAll(".switch .val")], who = [...document.querySelectorAll(".who span")];
let brain = 2, switching = false;
const showBrain = () => { vals[0].textContent = brains[brain][0]; vals[1].textContent = brains[brain][1]; who.forEach((w, i) => w.classList.toggle("on", i === brain)); };
showBrain();
const switchEl = document.querySelector(".switch");
setInterval(() => {
  if (!switchEl.classList.contains("on") || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  switching = true;
  vals.forEach(v => v.classList.add("out"));
  setTimeout(() => { brain = (brain + 1) % brains.length; showBrain(); kin.hear(brains[brain][1]); vals.forEach(v => v.classList.remove("out")); }, 700);
  setTimeout(() => { switching = false; }, 1600);
}, 3600);

// each frame: which scene holds the middle of the screen, and how far through it we are
const sections = [...document.querySelectorAll("[data-scene]")];
let lastScene = null;
function frame() {
  const mid = innerHeight / 2;
  wantForm = null; small = false;
  for (const s of sections) {
    const r = s.getBoundingClientRect();
    if (r.top <= mid && r.bottom > mid) {
      const p = s.classList.contains("pin") ? clamp(-r.top / Math.max(1, r.height - innerHeight)) : clamp((innerHeight - r.top) / r.height);
      if (lastScene && lastScene !== s && lastScene.dataset.scene === "away") { shootCanvas.style.opacity = 0; on(shootWord, false); }
      if (s.dataset.scene !== "colour") root.classList.remove("sea");
      // the perch scene has its own menu bar: the page's corner steps back for it
      document.body.classList.toggle("bare", s.dataset.scene === "perch");
      scenes[s.dataset.scene](p, s);
      lastScene = s;
      break;
    }
  }
  applyForm();
  kin.size(small || !wide() ? 0.7 : 1);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
