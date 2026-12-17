// kin's site: kin itself, on one canvas over the page, playing out what it does as you scroll.
// Each pinned section is a scene; where you are in it (0 to 1) says what is on screen, so scrolling back
// plays it backwards. The page says little: kin does the showing.
"use strict";

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const span = (p, a, b) => clamp((p - a) / (b - a));
const kin = Presence(document.getElementById("kin"), { count: 420, scale: 1.7, at: [innerWidth / 2, innerHeight * 0.42] });

// the marks, inline so they take the ink colour
document.querySelectorAll("[data-svg]").forEach(async el => { el.innerHTML = await (await fetch(el.dataset.svg)).text(); });

// light or dark: follows the Mac until chosen
const theme = document.getElementById("theme");
const dark = () => document.documentElement.dataset.theme ? document.documentElement.dataset.theme === "dark" : matchMedia("(prefers-color-scheme: dark)").matches;
const label = () => { theme.textContent = dark() ? "light" : "dark"; };
theme.onclick = () => { document.documentElement.dataset.theme = dark() ? "light" : "dark"; label(); };
label();

// a line being typed: what they typed, then kin's guess at the rest in soft ink
function typing(el, text, p, a, b) {
  const n = Math.round(text.length * span(p, a, b));
  const guessed = n >= text.length * 0.4 && n < text.length;
  el.querySelector(".typed").textContent = guessed ? text.slice(0, Math.ceil(text.length * 0.4)) : text.slice(0, n);
  el.querySelector(".guess").textContent = guessed ? text.slice(Math.ceil(text.length * 0.4)) : "";
}
const on = (el, yes) => el && el.classList.toggle("on", !!yes);
const beside = () => [Math.max(70, innerWidth / 2 - Math.min(640, innerWidth * 0.86) / 2 - 110), innerHeight / 2];

// an offshoot for the last scene: a smaller kin that splits off, works, and comes home
const shootCanvas = Object.assign(document.createElement("canvas"), { className: "offshoot" });
shootCanvas.setAttribute("aria-hidden", "true");
document.body.prepend(shootCanvas);
const shootWord = Object.assign(document.createElement("div"), { className: "shootword" });
document.body.append(shootWord);
let shoot = null;
const shootAt = () => [Math.min(innerWidth - 110, innerWidth / 2 + 420), innerHeight * 0.3];

const scenes = {
  hero(p, s) {
    kin.to(innerWidth / 2, innerHeight * 0.42);
    kin.set(p > 0.15 ? "stirring" : "resting");
    s.querySelectorAll(".form").forEach(el => on(el, p < 0.5));
  },

  ask(p, s) {
    const [cap, gist, answer] = ["say-big", "gist", "answer"].map(c => s.querySelector("." + c));
    on(cap, p > 0.02 && p < 0.3);
    typing(s.querySelector(".line"), "What's on tomorrow?", p, 0.12, 0.38);
    const note = s.querySelector(".note");
    note.textContent = p > 0.42 && p < 0.55 ? "Looking at your calendar" : "";
    on(gist, p > 0.5); on(answer, p > 0.56);
    if (p > 0.56) s.querySelector(".line .typed").textContent = "";
    if (p < 0.4) { kin.to(innerWidth / 2, innerHeight * 0.48); kin.set("resting"); }
    else if (p < 0.48) { kin.to(innerWidth / 2, innerHeight * 0.48); kin.set("reaching"); }
    else if (p < 0.56) { kin.to(innerWidth / 2, innerHeight * 0.48); kin.set("speaking"); }
    else { kin.to(...beside()); kin.set("resting"); }
  },

  ways(p, s) {
    on(s.querySelector(".say-big"), p > 0.02 && p < 0.9);
    const lis = [...s.querySelectorAll(".ways li")];
    const i = Math.min(lis.length - 1, Math.floor(span(p, 0.1, 0.95) * lis.length));
    lis.forEach((li, j) => li.classList.toggle("on", j === i));
    kin.to(innerWidth * (innerWidth > 800 ? 0.64 : 0.5), innerHeight * (innerWidth > 800 ? 0.52 : 0.72));
    kin.set(p < 0.1 ? "resting" : lis[i].dataset.state);
  },

  learn(p, s) {
    on(s.querySelector(".say-big"), p > 0.02 && p < 0.3);
    typing(s.querySelector(".line"), "How many bank holidays each year since 2021?", p, 0.08, 0.3);
    const note = s.querySelector(".note");
    note.textContent = p > 0.32 && p < 0.55 ? "Learning to count bank holidays" : "";
    on(s.querySelector(".gist"), p > 0.12);
    on(s.querySelector(".answer"), p > 0.56);
    if (p > 0.32) s.querySelector(".line .typed").textContent = "";
    if (p > 0.32) s.querySelector(".line .guess").textContent = "";
    if (p < 0.32) { kin.to(innerWidth / 2, innerHeight * 0.48); kin.set("resting"); }
    else if (p < 0.56) { kin.to(innerWidth / 2, innerHeight * 0.48); kin.set("making"); }
    else { kin.to(...beside()); kin.set("waiting"); }
  },

  away(p, s) {
    on(s.querySelector(".say-big"), p > 0.02 && p < 0.22);
    const line = s.querySelector(".line"), answer = s.querySelector(".answer"), gist = s.querySelector(".gist");
    if (p < 0.3) typing(line, "Compare the cheapest electric cars", p, 0.06, 0.22);
    else typing(line, "What's 12 times 12?", p, 0.42, 0.52);
    // it splits off at .3, works at the side, is done at .7, and flies home at .84
    const out = p > 0.3 && p < 0.86;
    if (out && !shoot) shoot = Presence(shootCanvas, { count: 120, scale: 0.62, at: [innerWidth / 2, innerHeight * 0.48] });
    shootCanvas.style.opacity = out ? 0.9 : 0;
    if (shoot) {
      if (p > 0.84) { shoot.to(innerWidth / 2, innerHeight * 0.48); shoot.set("resting"); }
      else { shoot.to(...shootAt()); shoot.set(p > 0.7 ? "waiting" : p > 0.5 ? "reading" : "reaching"); }
    }
    if (!out && shoot && p < 0.3) { shoot.stop(); shoot = null; }
    const [sx, sy] = shootAt();
    Object.assign(shootWord.style, { left: `${sx}px`, top: `${sy + 70}px` });
    shootWord.textContent = p > 0.7 ? "cheapest electric cars" : p > 0.5 ? "reading BYD" : "looking up prices";
    on(shootWord, p > 0.34 && p < 0.84);
    shootWord.classList.toggle("ready", p > 0.7);

    if (p < 0.55) { answer.textContent = ""; gist.textContent = ""; }
    else if (p < 0.88) { answer.textContent = "144"; gist.textContent = "Twelve twelves"; }
    else {
      gist.textContent = "Cheapest electric cars";
      answer.innerHTML = "The Dacia Spring, at £11,990, then the BYD Dolphin Surf and the Leapmotor T03. <span class=\"soft\">All three charge from 10 to 80% in about half an hour.</span>";
    }
    answer.classList.add("form"); gist.classList.add("form");
    on(answer, p > 0.55); on(gist, p > 0.55);
    if (p > 0.52) line.querySelector(".typed").textContent = "", line.querySelector(".guess").textContent = "";
    kin.set(p > 0.22 && p < 0.3 ? "thinking" : "resting");
    kin.to(...(p > 0.55 ? beside() : [innerWidth / 2, innerHeight * 0.48]));
  },

  end(p, s) {
    s.querySelectorAll(".form").forEach(el => on(el, p > 0.3));
    const word = s.querySelector(".word").getBoundingClientRect();
    kin.to(innerWidth / 2, word.top - 110);
    kin.set("resting");
  },
};

// each frame: which scene holds the middle of the screen, and how far through it we are
const sections = [...document.querySelectorAll("[data-scene]")];
let lastScene = null;
function frame() {
  const mid = innerHeight / 2;
  for (const s of sections) {
    const r = s.getBoundingClientRect();
    if (r.top <= mid && r.bottom > mid) {
      const p = s.classList.contains("pin") ? clamp(-r.top / Math.max(1, r.height - innerHeight)) : clamp((innerHeight - r.top) / r.height);
      if (lastScene && lastScene !== s && lastScene.dataset.scene === "away") { shootCanvas.style.opacity = 0; on(shootWord, false); }
      scenes[s.dataset.scene](p, s);
      lastScene = s;
      break;
    }
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
