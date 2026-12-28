// One screen at a time: the answer fades out, the thinking state breathes, the next answer fades in.
"use strict";
let centring = 0;
// text is measured on a canvas, not by laying out the page, so typing never waits on layout
const measure = document.createElement("canvas").getContext("2d");
let lineFont = "";

const stage = document.getElementById("stage");
const thinking = document.getElementById("thinking");
const composing = document.getElementById("compose");
const noteEl = document.getElementById("note");
const threadEl = document.getElementById("thread");
const FADE = 420;
// they have asked their Mac for less motion
const stillness = matchMedia("(prefers-reduced-motion: reduce)");
const SPEAKS = 160;     // the flock's breath before an answer's words: seen, never waited for
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
// kin's presence: one cloud on the whole screen that comes to where it is working and steps aside after
const kin = Presence(document.getElementById("kin"), { mark: true });
// while the settings are open kin stays the cog in the top left, whatever else asks it to move; it dashes there
// and back, never a slow drift
{
  const set = kin.set, attend = kin.attend, to = kin.to;
  kin.set = (state) => set(settingsOpen() ? "gear" : state);
  kin.attend = (box) => { if (!(box && settingsOpen())) attend(box); };
  kin.to = (x, y) => { if (!settingsOpen()) to(x, y); };
}

// a part of kin splits off (the mic, an offshoot): a smaller flock is born inside kin's own body and dashes away
// whole, while as many of kin's motes fade where they were, so kin is plainly lighter by what left and stays to
// answer. Coming home it dashes back into kin, and kin is whole again (the look: splitting)
const parts = new Set();
const lending = () => kin.lend(Math.min(0.45, 0.22 * parts.size));
function split(state, x, y, { count = 220, scale = 0.62 } = {}) {
  const c = document.createElement("canvas");
  c.className = "offshoot";
  document.body.append(c);
  const s = { c, p: Presence(c, { count, scale, at: kin.at() }) };
  s.p.set(state);
  s.p.dash(x, y);
  parts.add(s); lending();
  c.getBoundingClientRect();          // let the start state apply before it fades in
  c.classList.add("on");
  return s;
}
function rejoin(s) {
  if (!parts.delete(s)) return;
  s.p.set("thinking");
  s.p.dash(...kin.at());
  setTimeout(() => { lending(); s.c.classList.remove("on"); }, 420);
  setTimeout(() => { s.p.stop(); s.c.remove(); }, 1400);
}

// while kin listens by voice, a mic splits from it into the top right; it breathes a little quicker while it hears
// them, dozes before the call ends for want of a word, and goes home into kin when voice ends
let micPart = null;
const micAt = () => [innerWidth - 64, 74];
function micShows(state) {
  document.body.classList.toggle("talking", state !== "off");
  alongTop();
  if (state === "off") { if (micPart) rejoin(micPart); micPart = null; return; }
  if (!micPart) micPart = split("mic", ...micAt(), { scale: 0.8 });
  // nobody has spoken for a while: it dozes, thinner and fainter, and a word wakes it
  const dozes = state === "dozing";
  micPart.p.set(dozes ? "micDozing" : state === "hearing" || state === "both" ? "micHearing" : "mic");
  micPart.p.lend(dozes ? 0.45 : 0);
  micPart.c.classList.toggle("dozing", dozes);
}

// Nothing moves while kin works. The middle is centred in the window, so anything that changes its height (the
// old answer leaving, the thinking space, an answer forming) would shift what is there. So for a turn it is held
// where it is, at the old answer's height; once the answer is in, it glides once to the centre. The composer is not in
// it: it lives at the bottom of the window and never moves.
const centreEl = document.getElementById("centre");
function pin() {
  if (centreEl.style.marginTop) return;
  const main = document.querySelector("main");
  const top = centreEl.getBoundingClientRect().top - main.getBoundingClientRect().top + main.scrollTop - parseFloat(getComputedStyle(main).paddingTop);
  thinking.style.minHeight = `${stage.offsetHeight}px`;
  centreEl.style.marginTop = `${Math.max(0, top)}px`;
}
function settle() {
  if (!centreEl.style.marginTop) return;
  const before = centreEl.getBoundingClientRect().top;
  centreEl.style.marginTop = ""; thinking.style.minHeight = "";
  const shift = before - centreEl.getBoundingClientRect().top;
  if (stillness.matches) return centre();
  if (Math.abs(shift) < 2) return;
  centreEl.style.transition = "none";
  centreEl.style.translate = `0 ${shift}px`;
  centreEl.getBoundingClientRect();
  centreEl.style.transition = "translate 700ms cubic-bezier(.4, 0, .2, 1)";
  centreEl.style.translate = "0 0";
  const done = () => { centreEl.style.transition = ""; centreEl.style.translate = ""; centre(); };
  centreEl.addEventListener("transitionend", done, { once: true });
}

// before: what kin had just answered when they asked this, shown with it, so no answer is lost to the next
async function go(input, pictures = [], before = []) {
  const from = stops, over = () => stops !== from;   // they stopped it: what comes back after that is let go
  onIt = true;
  asks++;
  Observed.close();
  Shelf.close();
  outOfMind();    // the answer comes where they can see it
  Blocks.stopEyes();
  pin();
  forget();
  outOfTime();
  // kin hears when nothing is on screen (a fresh window, or the answer faded away), so it never assumes it is
  if (!stage.childElementCount) input = { ...input, blank: true };
  const front = Made.front() || Easel.on() || Space.on();
  if (front) input = { ...input, front };
  const looked = Look.told();
  if (looked) input = { ...input, looking: looked };
  const there = input.text ? (Easel.works() ? "what they gave you, as it was: the change to it is still being made" : Space.on() ? Space.seen() : Look.on() ? Look.seen() : "") : "";
  if (there) input = { ...input, seen: there };
  if (input.text) { Space.asked(); Look.asked(); }
  input = { ...input, ...clock(input.text) };
  document.body.classList.add("busy");
  for (const el of pinsEl.querySelectorAll(".fresh")) el.classList.remove("fresh");
  // the ask goes the moment it is handed over; the last answer fades meanwhile, never holding it up
  // the offshoots that are out go with it: what they say may change what one is doing, and then it joins them
  if (input.text) input = { ...input, out: [...offshoots.keys()].filter((id) => id > 0) };
  const asking = vow.turn(JSON.stringify(input)).then((r) => joined(JSON.parse(r)));
  asking.catch(() => {});
  stage.classList.add("out");
  if (input.text) echo(input.text);
  // kin takes it at once: it hears and starts thinking in the same frame, while the last answer fades
  if (input.text) kin.hear(input.text);
  kin.beat();
  Doing.begin();
  await wait(FADE);
  if (over()) return STOPPED;
  stage.replaceChildren();
  thinking.classList.add("on");
  if (Easel.on()) Easel.working(); else if (inFront()) aside(); else workHere();
  let blocks;
  try {
    // kin works one step per call; while it works, a few faint words say what it is doing
    blocks = await asking;
    // side by side with an app (ADR 0054): the windows move, then the work goes on; what they want done there is next
    const w = blocks.find((b) => b.type === "with");
    if (w) {
      blocks = blocks.filter((b) => b !== w);
      const wrong = w.app ? await workWith(w.app, w.page) : await workAlone();
      if (wrong) blocks = [{ type: "say", text: wrong }];
      else if (w.then && !upNext) upNext = { input: { text: w.then } };
    }
    let began = performance.now();
    for (let n = 0; !over() && blocks.length && ["working", "signin"].includes(blocks[blocks.length - 1].type) && n < TURNS_MOST; n++) {
      const last = blocks[blocks.length - 1];
      // work that takes time (learning something new, or anything past half a minute) goes off as an offshoot,
      // and the composer is theirs again; it comes home with its answer
      // so does anything they did not wait for: they have asked for something else
      if (last.type === "working" && (last.doing === "grow" || giveWay() || performance.now() - began > AWAY_AFTER)) {
        const id = Number(await vow.send_away());
        if (id) { away(id, last, input.text); blocks = []; break; }
      }
      // what it explains is the answer already, and the composer is theirs: what it makes goes off to be made, and opens
      // beside these words if they are still on them
      if (last.words && !before.length) {
        const id = Number(await vow.send_away());
        if (id) { away(id, last, input.text); offshoots.get(id).follows = true; blocks = [{ type: "say", text: last.words }]; break; }
      }
      Doing.step(last);
      // it is kept, and what kin says of it is there to read while kin makes sure of the words
      if (last.kept && !before.length && !Space.on() && !Look.on()) speakLive(last.kept);
      if (last.easel) Easel.show(last.easel).then(() => { if (!over() && Easel.on() === last.easel.doc && working()) Easel.working(); });
      if (withApp && last.level !== undefined) { kin.pointAcross(null); kin.ripple(innerHeight * last.level / 100); }
      // a service's own sign-in page opens in their browser; kin waits for its answer, then carries on
      if (last.type === "signin") { signing = true; document.body.classList.add("signing"); window.open(last.url); }
      // work in the background (kin's own thinking, a page, a search): kin waits to hear it is done, and an answer
      // forms as it is said; past half a minute the work goes off as an offshoot, still waiting
      if (last.jobs && last.jobs.length) {
        const heard = (m) => { if (over()) return; Doing.heard(m); if (m.saying && !last.unsure && !before.length && !Space.on() && !Look.on()) speakLive(m.saying, m.layout); };
        for (const j of last.jobs) if (news.has(j)) heard(news.get(j));   // what came while the turn was still with kin
        const back = await hear(last.jobs, heard, () => over() || ((!liveEl || unsure()) && (giveWay() || performance.now() - began > AWAY_AFTER)), limitOf(last));
        if (over()) break;
        if (!back) {
          const id = Number(await vow.send_away());
          if (id) { away(id, last, input.text); blocks = []; break; }
        }
      }
      // a busy model, or an app other work has in hand, is given a moment before it is tried again
      if (last.doing === "wait") { await wait(TURN_AT_APP); if (over()) break; }
      blocks = JSON.parse(await vow.turn(JSON.stringify(last.type === "signin" ? { signin: true } : { next: true })));
      signing = false; document.body.classList.remove("signing");
      keepGist();
      // what it began to say was not the answer after all (refused, or more work): it stays, faint, until the right
      // words take its place, and kin has as long again to find them before the work goes off
      if (liveEl && !unsure() && blocks.length && ["working", "signin"].includes(blocks[blocks.length - 1].type) && !blocks[blocks.length - 1].words) {
        takeBack();
        began = performance.now();
      }
    }
  } catch (e) {
    blocks = broke(e);
  }
  if (over()) return STOPPED;
  cold = false;
  onIt = false;
  Doing.over();
  // what they asked for since is next, and kin goes straight on to it; a question of kin's they went past goes
  const shown = [...before, ...blocks];
  if (upNext) {
    const next = upNext;
    upNext = null;
    if (next.spoken) next.spoken.taken();
    const then = go(next.input, next.pictures, shown.filter((b) => b.type !== "ask"));
    if (next.spoken) then.then(next.spoken.heard, () => next.spoken.heard([]));
  } else {
    if (!shown.length) echo("");    // it went off to be done, and what they asked goes with it
    await present(shown, pictures);
  }
  showLevel(blocks);
  return blocks;
}
// Escape stops whatever kin is doing, never kin: its own work and every offshoot still working, at once. Pressed in
// another app it is heard too, while kin is acting in one. What was stopped is told to kin, so it is never taken for
// done. False when there was nothing to stop
// something broke inside kin: said plainly, with why kept for the console
const broke = (e) => {
  console.error("kin broke:", e && e.message ? e.message : e);
  return [{ type: "say", text: "Something broke on my side before I could finish that. Ask me again and I'll have another go." }];
};
const STOPPED = [{ type: "say", text: "Stopped." }];
let stops = 0, onIt = false;
const underWay = () => onIt || [...offshoots.values()].some((s) => !s.blocks);
function stopOwn() {
  const own = onIt;
  stops++;
  onIt = false;
  upNext = null;
  if (!own) return;
  for (const w of [...waiters]) w(null);
  clearLive();
  Doing.over();
  present(STOPPED);
}
function stopWork() {
  const own = onIt, any = underWay();
  if (any) {
    for (const [id, s] of [...offshoots]) if (!s.blocks) stopAway(id);
    stopOwn();
  }
  vow.stop_work(own).catch(() => {});
  return any;
}
// asked while kin was still working: the work goes off as an offshoot, and this is taken up at once
let upNext = null;
// said twice before kin could turn to it: both go
function askNext(input, pictures, spoken = null) {
  const was = upNext;
  if (was && was.spoken) was.spoken.heard([]);
  upNext = was ? { input: { ...was.input, ...input, text: `${was.input.text}\n${input.text}`, given: [...(was.input.given || []), ...(input.given || [])] }, pictures: [...was.pictures || [], ...pictures], spoken } : { input, pictures, spoken };
}
const giveWay = () => !!upNext && !perchBusy;
const working = () => document.body.classList.contains("busy");

// the voice asks kin as the composer does, and hears back what was shown. Said while kin is still working, it is next,
// as words typed then are
Voice.ask = async (text, taken) => {
  // said from another app, kin is told which window is in front of them, and looks at it if it needs to
  const from = elsewhere && !withApp ? await vow.talking_from().catch(() => "") : "";
  if (Voice.seeing && await vow.look_away(text).catch(() => false)) Voice.see("off");
  const input = { text, in_call: true, sees: Voice.seeing, ...(from && { talking_from: from }) };
  if (!working()) { taken(); return go(input); }
  return new Promise((heard) => {
    askNext(input, [], { taken, heard });
    for (const look of [...waiters]) look(null);
  });
};
// the perch shows the call too, and can start and end it: this window holds it, open or hidden
const voiceSaid = (state, why = "") => vow.voice_is(state, why, Voice.seeing).catch(() => {});
voiceSaid("off");
async function talk(on) {
  if (!on) return Voice.stop();
  // without a key for it there is no call, so the microphone is never asked for
  const lack = Settings.lack("live");
  if (lack) { voiceSaid("off", lack.text); throw Object.assign(new Error(lack.text), { lack }); }
  try { await Voice.start(); }
  catch (e) { const why = String(e && e.message || e); voiceSaid("off", why); throw e; }
}
const voiceEl = document.getElementById("voice");
// what kin sees in the call, as it sees it: a small picture beside the mic for as long as it is looking, and never
// longer. A press on it and kin looks away
const sightEl = document.getElementById("sight"), sightPic = sightEl.querySelector("img");
Voice.onSeen((what, { still, of }) => {
  if (still) { sightPic.src = still; sightEl.title = "Press to stop"; sightEl.querySelector("span").textContent = `kin sees ${of}`; }
  const looks = what !== "" && sightPic.hasAttribute("src");
  document.body.classList.toggle("seeing", looks);
  if (looks === !sightEl.disabled) return;
  sightEl.disabled = !looks;
  if (!looks) setTimeout(() => { if (!Voice.seeing) sightPic.removeAttribute("src"); }, 900);
  alongTop();
  voiceSaid(document.body.dataset.voice || "off");
});
sightEl.addEventListener("click", () => { document.body.classList.remove("seeing"); Voice.see("off"); });
Voice.on((state) => {
  document.body.dataset.voice = state;
  voiceEl.setAttribute("aria-pressed", String(state !== "off"));
  micShows(state);
  voiceSaid(state);
  if (document.body.classList.contains("busy")) return;     // kin's own turn moves the cloud meanwhile
  kin.set({ starting: "stirring", listening: "idle", dozing: "resting", hearing: "stirring", speaking: "speaking", both: "speaking", off: "resting" }[state] || "resting");
});
voiceEl.addEventListener("click", async () => {
  if (Voice.live) { talk(false); composing.focus({ preventScroll: true }); return; }
  try { await talk(true); }
  catch (e) { if (e && e.lack) gesture("shake"); await present([e && e.lack || { type: "say", text: String(e && e.message || e) }]); }
});

// an answer takes the middle: kin streams into a line, then gives way to the words
async function present(blocks, pictures = []) {
  // kin's own words said again: it is seen to think back a moment before they form
  if (blocks.some((b) => b.back)) { kin.set("remembering"); await wait(1600); }
  const live = liveEl;
  liveEl = toDraw = null;
  if (stage.childElementCount && !live) { stage.classList.add("out"); await wait(FADE); }
  letDrawingGo();
  const nodes = [];
  if (Easel.on() || blocks.some((b) => b.type === "easel")) pictures = [];   // what they gave is what is up
  if (pictures.length) {
    const row = Blocks.el("div", "given");
    for (const p of pictures) { const img = document.createElement("img"); img.src = p; img.alt = ""; row.append(img); }
    nodes.unshift(row);
  }
  if (blocks.some((b) => b.type === "close")) { Made.close(); Easel.close(); Space.close(); Look.close(); }
  // what is worked on together stays up, and a line of kin's stands at its foot
  const up = blocks.filter((b) => b.type === "easel");
  if (up.length) { blocks = blocks.filter((b) => b.type !== "easel"); await Easel.show(up[up.length - 1]); }
  Easel.rest();
  // a space goes up at once and takes shape as it is written, with the composer theirs meanwhile
  const about = blocks.filter((b) => b.type === "space");
  if (about.length) { blocks = blocks.filter((b) => b.type !== "space"); Space.open(about[about.length - 1]).catch((e) => console.error("a space broke:", String(e && e.message || e))); }
  if (Look.hears(blocks) || Easel.hears(blocks) || Space.hears(blocks)) blocks = [];
  for (const b of blocks.filter((b) => b.type !== "close")) { const n = b.type === "setup" && nodes.length ? setup(b, true) : await draw(b); if (n) nodes.push(n); }
  // what the answer is about, drawn by kin: the flock forms it in dots a moment, where it is, before it speaks
  const timed = blocks.find((b) => b.rhythm), drawn = timed ? null : blocks.find((b) => b.formation || b.thing);
  drewSubject = !!(drawn || timed) || blocks.some((b) => b.point || b.mark || b.gesture);   // one thing at a time
  // with hardly any words to it, it is the answer, and takes the middle before they form
  const alone = drawn && drawn.held && !nodes.some((n) => n.textContent.length > ITS_WORDS);
  // the answer arrives as a voice: the cloud streams toward a line, and the words are forming already as it does
  if (nodes.length && !live) { kin.set("speaking"); await wait(SPEAKS); }
  thinking.classList.remove("on");
  if (!Space.gathers()) kin.set("resting");     // it is out finding what they are to see
  feelNow();
  stage.classList.remove("out");
  if (!live) stage.classList.add("in");
  if (live) for (const n of nodes) if (n instanceof Element) Blocks.keep([live, strip], n);
  const were = live ? partsAt() : [];
  roomFor(nodes);
  stage.replaceChildren(...nodes);
  settleParts(were);
  for (const s of offshoots.values()) if (s.follows && !s.words) s.words = nodes[0];
  for (const w of stage.querySelectorAll(".ways")) waysSeen.observe(w);
  settle();
  stage.getBoundingClientRect();          // let the start state apply before fading in
  stage.classList.remove("in");
  document.body.classList.remove("busy");
  // while kin asks something, the composer steps back: the form is the question
  const asking = !!stage.querySelector("form");
  document.body.classList.toggle("asking", asking);
  if (asking) outOfMind();   // nothing lies over a question
  document.querySelector("main").scrollTop = 0;
  if (!asking) composing.focus({ preventScroll: true });
  if (timed) stillWords().then(() => keepTime(timed));
  else if (alone) showAlone(drawn);
  else if (drawn) stillWords().then(() => showHeld(drawn, openPlace())); else aside();
  picturesCame().catch((e) => console.warn("kin could not look at what came:", String(e && e.message || e)));
  // nothing is suggested to someone keeping time: it waits until they are done
  if (timed) forget(); else suggest(3200);
  keepGist();
  keepCues(true);
  keepPins();
}

// cues (ADR 0046): what the person asked kin to hold on to, small along the left edge in every conversation, each as
// itself (a face or initials, a picture, a time, a word), quiet until used. They form and dissolve; a touch brings one to
// mind, the small cross lets it go, and nothing else takes one away. When an answer is about one, kin passes by it so
// it is noticed. More than fit the window scroll, fading out where there are more.
const cuesEl = document.querySelector("#cues .col");
function cuesReach() {
  cuesEl.classList.toggle("above", cuesEl.scrollTop > 2);
  cuesEl.classList.toggle("below", cuesEl.scrollTop + cuesEl.clientHeight < cuesEl.scrollHeight - 2);
}
cuesEl.addEventListener("scroll", () => { cuesReach(); if (recalling && cuesEl.contains(recalling)) outOfMind(); }, { passive: true });
addEventListener("resize", cuesReach);
const initials = (name) => name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join("");
// the cues are kin's company too: the flock comes to greet a thing as it is cued, circling round the whole
// of it, its mark and its name, and passes round the ones the newest answer was about, which stand out until the next.
// It flies round them, never over them, and never settles on the edge.
// Nothing is greeted as kin opens: what was already cued is simply there
let cuesSeen = false;
const cueAt = new Map();   // each thing's place in the conversation when last seen, so what the answer touched is lit
async function keepCues(answered = false) {
  if (typeof vow === "undefined") return;
  const greet = cuesSeen;
  cuesSeen = true;
  let items = [];
  try { items = JSON.parse((await vow.cues()) || "[]"); } catch (_) { return; }
  const keys = new Set(items.map((i) => String(i.key)));
  const live = () => [...cuesEl.querySelectorAll(".at:not(.going)")];
  cuesLeave(live().filter((el) => !keys.has(el.dataset.key)));
  // where each was, so whatever changes place as one comes glides there rather than jumping
  const was = new Map(live().map((el) => [el.dataset.key, el.getBoundingClientRect().top]));
  const fresh = [], lit = [];
  for (const it of items) {
    const key = String(it.key);
    const before = cueAt.get(key);
    cueAt.set(key, it.at || 0);
    let el = live().find((e) => e.dataset.key === key);
    // new here, what the newest answer was about, or come due just now
    const touched = greet && (before === undefined || (it.at || 0) > before || (it.due && el && !el.classList.contains("due")));
    if (el) cueNow(el, it);
    else { el = cueThing(it); cuesEl.append(el); fresh.push(el); }
    // lit until the next answer: one let go beside it changes nothing here
    if (answered || before === undefined) el.classList.toggle("lit", touched);
    if (touched && !fresh.includes(el)) lit.push(el);
  }
  for (const k of [...cueAt.keys()]) if (!keys.has(k)) cueAt.delete(k);
  // each in its place; what moved glides from where it was
  const order = items.map((it) => live().find((el) => el.dataset.key === String(it.key)));
  if (!dragging && order.some((el, n) => el !== live()[n])) for (const el of order) cuesEl.append(el);
  for (const el of order) {
    if (el === dragging) continue;   // it is under the hand
    const from = was.get(el.dataset.key);
    const by = from === undefined ? 0 : from - el.getBoundingClientRect().top;
    if (!by) continue;
    el.style.transition = "none";
    el.style.transform = `translateY(${by}px)`;
    el.getBoundingClientRect();
    el.style.transition = "";
    el.style.transform = "";
  }
  for (const el of fresh) { el.getBoundingClientRect(); el.classList.add("on"); }
  // brought into view first, when there are more than fit
  const seen = greet && [...fresh, ...lit].at(-1);
  if (seen) seen.scrollIntoView({ block: "nearest" });
  cuesReach();
  // the flock greets what came, then passes round what the answer was about
  const round = [...(greet ? fresh : []), ...lit];
  round.forEach((el, n) => setTimeout(() => { if (!recalling) notice(beside(el), 2200); }, FADE + n * 2400));
  // two or more cues: a soft line under them lets them all go, seen off together by the flock
  const all = cuesEl.parentElement.querySelector(".all");
  const many = items.length > 1;
  if (many && !all) {
    const b = Blocks.el("button", "all", "let go of them all");
    b.type = "button";
    b.addEventListener("click", async () => {
      outOfMind();
      notice(cuesEl, 1800);
      cuesLeave([...cuesEl.querySelectorAll(".at:not(.going)")]);
      b.remove();
      await vow.let_go_of_all();
      keepCues();
    });
    cuesEl.after(b);
  } else if (!many && all) all.remove();
}

// cues leaving the column, in the frame they are let go: each dissolves exactly where it was on the screen, and the
// rest close up and centre again, gliding there
function cuesLeave(els) {
  if (!els.length) return;
  const was = new Map([...cuesEl.querySelectorAll(".at")].map((el) => [el, el.getBoundingClientRect().top]));
  for (const el of els) {
    if (recalling === el) outOfMind();
    el.style.top = `${el.offsetTop}px`;
    el.classList.add("going");
    el.classList.remove("on", "lit");
    setTimeout(() => el.remove(), FADE);
  }
  for (const el of cuesEl.querySelectorAll(".at")) {
    const by = was.get(el) - el.getBoundingClientRect().top;
    if (!by) continue;
    if (el.classList.contains("going")) { el.style.top = `${parseFloat(el.style.top) + by}px`; continue; }
    el.style.transition = "none";
    el.style.transform = `translateY(${by}px)`;
    el.getBoundingClientRect();
    el.style.transition = "";
    el.style.transform = "";
  }
}
// one thing on the edge, as itself: a face or initials for a person, a picture for a photo, a time or a day for an
// event, a sender for a message, a soft dot for the rest. Three states: present (just the thing), close by (under the
// pointer: its name, why it is here and the cross that lets it go), and opened (a click: all of it, with close and let go)
const whyOf = (it) => it.why || heldSince(it);
const heldSince = (it) => sinceWords(it.since).replace(/^in mind/, "Held");
async function letGoOf(el) {
  notice(beside(el), 1500);
  cuesLeave([el]);
  await vow.let_go_of(String(el.dataset.key));
  keepCues();
}
function cueThing(it) {
  const el = Blocks.el("div", `at ${it.kind}`);
  el.dataset.key = String(it.key);
  el.it = it;
  el.classList.toggle("due", !!it.due);
  const face = Blocks.el("button", `face ${it.kind}`);
  face.type = "button";
  face.setAttribute("aria-label", `${it.label}: open`);
  if (it.photo) {
    const img = document.createElement("img");
    img.alt = "";
    Blocks.source(`photo:${it.photo}`).then((src) => { if (src) img.src = src; });
    face.append(img);
  } else { face.textContent = cueMark(it); cueIcon(face, it); }
  face.classList.toggle("marked", !!face.textContent || !!it.photo || !!face.dataset.svg);
  // the whole cue opens it, the mark and its words alike; only the cross does something else
  el.addEventListener("click", (ev) => { if (ev.target.closest(".drop")) return; if (recalling === el) outOfMind(); else bringToMind(el, el.it); });
  const words = Blocks.el("span", "words");
  words.append(Blocks.el("span", "name", it.label), Blocks.el("span", "why", whyOf(it)));
  const drop = Blocks.el("button", "drop", "×");
  drop.type = "button";
  drop.setAttribute("aria-label", `Let go of ${it.label}`);
  drop.addEventListener("click", (ev) => { ev.stopPropagation(); letGoOf(el); });
  el.append(face, words, drop);
  return el;
}
const cueMark = (it) => it.kind === "person" ? initials(it.label) : it.mark || "";
// a cue with no mark of its own (a subject, a note, a file) shows the icon kin named for it, thin and grey as a pin's;
// where kin named none, its kind's; a kind with none is a quiet dot
const KIND_ICONS = { subject: "message-circle", note: "notebook", saved: "globe", file: "file-text", place: "map-pin", list: "list", event: "calendar", message: "mail" };
const cueSvg = (it) => it.photo || cueMark(it) ? "" : Icons.svg(it.icon || KIND_ICONS[it.kind] || "");
function cueIcon(face, it) {
  const svg = cueSvg(it);
  face.dataset.svg = svg;
  face.classList.toggle("pictured", !!svg);
  if (!svg) return;
  const pic = face.querySelector(".pic") || face.appendChild(Object.assign(document.createElement("img"), { className: "pic", alt: "" }));
  pic.src = inked(svg);
}

// a cue, as it is now: a new name or mark (a meeting moved to 11) dissolves and forms again in place
function cueNow(el, it) {
  el.it = it;
  el.classList.toggle("due", !!it.due);
  const name = el.querySelector(".name"), face = el.querySelector(".face");
  const mark = it.photo ? face.textContent : cueMark(it);
  if (name.textContent === it.label && face.textContent === mark && (face.dataset.svg || "") === cueSvg(it)) return;
  el.classList.add("changing");
  setTimeout(() => {
    name.textContent = it.label;
    if (!it.photo) { face.textContent = mark; cueIcon(face, it); }
    face.classList.toggle("marked", !!mark || !!it.photo || !!face.dataset.svg);
    el.classList.remove("changing");
  }, 320);
}
keepCues();

// pins (ADR 0029): small live things kept in view down the right edge because the person asked. Each is a word in
// the soft voice, what it is now in ink, and a line under it; faint at rest, clear under the hand. One on their own
// thing reads from the store each time; one from the world is looked up again, quietly, once it is a while old.
const pinsEl = document.getElementById("pins");
const freshening = new Set();
// the pins there when kin opened are not new; after that a new pin is shown arriving
let pinsKnown = false;
setTimeout(() => { pinsKnown = true; }, 4000);
// a new pin's picture, formed in dots in the open just left of it, a moment, before the flock lets go
async function pinFormation(el, svg) {
  const r = el.getBoundingClientRect();
  formation(await Formations.matrix(svg, r.left - 120, r.top + r.height / 2, 96), 2600);
}
// the column changes (one taken down, one arriving, one stepping out of view): the rest glide to their new places
// rather than jumping there
const pinsGlide = (change) => glides(pinsEl, change);
function glides(edge, change) {
  const was = new Map([...edge.children].map((el) => [el, el.getBoundingClientRect().top]));
  change();
  for (const el of edge.children) {
    if (!was.has(el)) continue;
    const dy = was.get(el) - el.getBoundingClientRect().top;
    if (Math.abs(dy) < 1) continue;
    el.style.transition = "none";
    el.style.transform = `translateY(${dy}px)`;
    el.getBoundingClientRect();
    el.style.transition = el.style.transform = "";
  }
}
async function keepPins() {
  if (typeof vow === "undefined") return;
  let items = [];
  try { items = JSON.parse((await vow.pins(clock().now)) || "[]"); } catch (_) { return; }
  const ids = new Set(items.map((p) => String(p.id)));
  for (const el of pinsEl.querySelectorAll(".pin:not(.going)")) {
    if (ids.has(el.dataset.id)) continue;
    if (recalling === el) outOfMind();
    el.classList.add("going");
    el.classList.remove("on");
    setTimeout(() => pinsGlide(() => { el.remove(); pinsFit(); }), FADE);
  }
  for (const p of items) {
    let el = pinsEl.querySelector(`.pin[data-id="${p.id}"]:not(.going)`);
    if (el) pinNow(el, p);
    else {
      el = pinThing(p); pinsGlide(() => pinsEl.append(el)); el.getBoundingClientRect(); el.classList.add("on");
      // one just pinned stays clear until they ask for something else, so the words that tell of it have it to show
      el.classList.toggle("fresh", pinsKnown);
      if (pinsKnown && pinPicture(p)) pinFormation(el, pinPicture(p));
    }
    if (p.stale || p.again) freshen(p, p.again, p.stale);
  }
  pinsOrder = items.map((p) => String(p.id));
  pinsInOrder();
  pinsFit();
}
// held open, a pin rises to the top of the edge with its words showing, and stays there until they drag it or another
// above it; put back, it returns to its own spot. Until they are arranged the order is the store's (oldest first)
let pinsOrder = [];
function pinsInOrder() {
  const els = [...pinsEl.querySelectorAll(".pin:not(.going)")];
  // one just held, at 0, on top; the rest where they were put, a new one last
  const at = (el) => (el.classList.contains("held") ? (el.p.place || 0) * 1000 - 500 : (el.p.spot || 900) * 1000) + Math.max(0, pinsOrder.indexOf(el.dataset.id));
  if (dragging) return;   // put in order when it is let go
  const want = [...els].sort((a, b) => at(a) - at(b));
  if (want.every((el, i) => el === els[i])) return;
  pinsGlide(() => pinsEl.prepend(...want));
}
// cues and pins are arranged by hand, open or not: pressed and moved, one lifts off the edge and follows the pointer up or
// down among the others of its kind, which glide aside as it passes; let go, it settles into its new place at once and the
// order is kept after. A press that does not move is a click, and opens it as ever
let dragging = null;
function arranges(edge, one, all, kept) {
  edge.addEventListener("pointerdown", (ev) => {
    const el = ev.target.closest(one);
    if (!el || ev.button !== 0 || ev.target.closest(".drop")) return;
    const startY = ev.clientY;
    // where on it it was taken hold of, so it stays under the hand
    const grip = startY - el.getBoundingClientRect().top;
    let moved = false, dy = 0;
    const group = () => [...edge.querySelectorAll(all)];
    const follow = (y) => {
      const natural = el.getBoundingClientRect().top - dy;
      dy = y - grip - natural;
      el.style.transform = `translateY(${dy}px)`;
    };
    const move = (e) => {
      if (!moved && Math.abs(e.clientY - startY) < 5) return;
      if (!moved) { moved = true; dragging = el; outOfMind(); el.classList.add("lifted"); el.style.transition = "none"; }
      const others = group().filter((o) => o !== el && !o.classList.contains("spill"));
      // it goes before the first other whose middle is below the hand, or after the last of them
      const before = others.find((o) => { const r = o.getBoundingClientRect(); return e.clientY < r.top + r.height / 2; });
      const next = before || (others.length ? others[others.length - 1].nextElementSibling : el.nextElementSibling);
      if (next !== el && el.nextElementSibling !== next) {
        el.style.transform = "";
        dy = 0;
        glides(edge, () => edge.insertBefore(el, next));
        el.style.transition = "none";
      }
      follow(e.clientY);
    };
    const up = () => {
      removeEventListener("pointermove", move);
      removeEventListener("pointerup", up);
      removeEventListener("pointercancel", up);
      if (!moved) return;
      // the click that ends a drag only ends it; it comes at once or not at all
      const swallow = (e) => e.stopPropagation();
      addEventListener("click", swallow, { capture: true, once: true });
      setTimeout(() => removeEventListener("click", swallow, { capture: true }), 0);
      el.classList.remove("lifted");
      el.style.transition = "";
      el.style.transform = "";
      dragging = null;
      kept(group());
    };
    addEventListener("pointermove", move);
    addEventListener("pointerup", up);
    addEventListener("pointercancel", up);
  });
  // the page's own picture dragging would take the pointer away from the one being arranged
  edge.addEventListener("dragstart", (ev) => ev.preventDefault());
}
arranges(pinsEl, ".pin.on", ".pin:not(.going)", (els) => {
  els.forEach((o, i) => { o.p.spot = i + 1; if (o.p.held) o.p.place = i + 1; });
  vow.pins_arranged(JSON.stringify(els.map((o) => Number(o.dataset.id)))).then(keepPins);   // looked at again: a look asked for before it was let go has the old order
});
arranges(cuesEl, ".at.on", ".at:not(.going)", (els) => vow.cues_arranged(JSON.stringify(els.map((o) => o.dataset.key))).then(() => keepCues()));
// a pin held: it takes a breath and rises to the top, its words forming as it arrives, and the flock meets it there
// with its picture. Put back: its words go first, then it sinks to its own place and the flock sees it settle. Both
// start in the frame they are asked for; the store keeps it after
async function holdPin(el, held) {
  outOfMind();
  el.p.held = held;
  el.p.place = 0;
  el.classList.remove("lifting", "settling");
  el.getBoundingClientRect();
  el.classList.add(held ? "lifting" : "settling");
  el.classList.toggle("held", held);
  pinMoves(el, el.matches(":hover"));
  setTimeout(() => el.classList.remove("lifting", "settling"), 1200);
  const moved = () => { pinsInOrder(); pinsFit(); };
  if (held) moved(); else setTimeout(moved, 220);
  setTimeout(() => {
    if (held && pinPicture(el.p) && !document.body.classList.contains("busy")) pinFormation(el, pinPicture(el.p));
    else notice(el, 1500);
  }, held ? 760 : 1000);
  await vow.pin_hold(Number(el.dataset.id), held);
}
// the pins always fit the window whole: where the column would run past its top or bottom, the oldest step out of
// view (they are still kept) until the rest fit, and come back when there is room
function pinsFit() {
  const all = [...pinsEl.querySelectorAll(".pin:not(.going):not(.held)")];
  all.forEach((el) => el.classList.remove("spill"));
  // the oldest go first; once they are in an order of theirs, the lowest in it, and never the newest
  for (const el of all.some((e) => e.p.spot) ? [...all.slice(0, -1).reverse(), all[all.length - 1]] : all) {
    if (pinsEl.getBoundingClientRect().height <= innerHeight - 64 || el === all[all.length - 1]) break;
    el.classList.add("spill");
  }
}
addEventListener("resize", pinsFit);
// one pin, as a cue is on the other edge: at rest only its icon; come near, a peek forms beside it (what it is, what
// it is now, and the line that says the most about it: the rain stopping at 3, who scored, who wrote), enough to
// know without opening it; clicked anywhere, it opens beside it with all it knows and its choices
function pinThing(p) {
  const el = Blocks.el("div", "pin");
  el.dataset.id = String(p.id);
  const face = Blocks.el("button", "face");
  face.type = "button";
  face.setAttribute("aria-label", `${p.what}: open`);
  const pic = Blocks.el("img", "pic");
  pic.alt = "";
  const shown = Blocks.el("img", "shown");
  shown.alt = "";
  face.append(pic, shown);
  for (const e of ["mouseenter", "mouseleave"]) el.addEventListener(e, () => pinMoves(el, e === "mouseenter"));
  const words = Blocks.el("span", "words");
  words.append(Blocks.el("span", "k", p.what), Blocks.el("span", "v", ""), Blocks.el("span", "s", ""));
  el.append(words, face);
  el.addEventListener("click", () => { if (recalling === el) outOfMind(); else pinToMind(el); });
  pinDressed(el, p);
  return el;
}
// a pin opened: what it is, what it is now, the line under it and where it comes from, then its choices. Open asks kin
// for the whole of it now (the weather in full, every score, the latest mail), as if they had asked
function pinToMind(el) {
  const p = el.p;
  markMinded(el);
  recallEl.className = "pinned";
  recallEl.classList.toggle("looking", freshening.has(p.id));
  const reads = pinReads(p), lines = p.lines || [];
  const parts = [...(el.shows ? [pinFigure(el)] : []), Blocks.el("p", "why", p.what)];
  // several things (headlines, scores) are read as themselves, the first the largest; what the edge shows is said
  // above them only when it is something else
  if (!lines.length || !lines.some((l) => l.text === reads.value)) parts.push(Blocks.el("p", "title", reads.value));
  if (reads.line) parts.push(Blocks.el("p", "facts", reads.line));
  if (lines.length) parts.push(pinLines(lines));
  if (p.link) {
    const from = Blocks.el("a", "from", new URL(p.link, location.href).hostname.replace(/^www\./, ""));
    from.href = p.link;
    from.addEventListener("click", (ev) => { ev.preventDefault(); window.open(p.link); });
    parts.push(from);
  }
  if (p.ask && p.at) parts.push(Blocks.el("p", "looked", lookedWords(p)));
  // kin could not read it: one press, and it works out a way, learning one if it has to
  if (missed.has(p.id)) {
    const way = Blocks.el("button", "way", "find a way to read it");
    way.addEventListener("click", () => { outOfMind(); if (!working()) go({ text: `You can’t read my “${p.what}” pin (${p.ask}). Find a way to, learning how if you need to, and keep it up to date.` }); });
    parts.push(way);
  }
  const nav = Blocks.el("nav", "choices");
  nav.append(
    choice("drop", `Take ${p.what} down`, () => takeDown(el)),
    ...(p.ask ? [choice("again", `Refresh ${p.what}`, () => freshen(p, true))] : []),
    p.held ? choice("rest", `Put ${p.what} back`, () => holdPin(el, false)) : choice("hold", `Keep ${p.what} open`, () => holdPin(el, true)),
    Blocks.el("span", "gap"),
    choice("open", "Open in kin", () => { outOfMind(); openPin(el); }),
    choice("shut", "Close", outOfMind));
  parts.push(nav);
  placeRecall(el, parts, "right");
}
// the things a pin is, each opening its own page
function pinLines(lines) {
  const ul = Blocks.el("ul", "lines");
  for (const l of lines) {
    const li = Blocks.el("li");
    const words = Blocks.el(l.link ? "a" : "span", "", l.text);
    if (l.link) { words.href = l.link; words.addEventListener("click", (ev) => { ev.preventDefault(); window.open(l.link); }); }
    li.append(words); ul.append(li);
  }
  return ul;
}
// when a pin was last looked up, and whether the last try came back with nothing
function lookedWords(p) {
  const [day, time] = p.at.split("T");
  const when = day === clock().now.slice(0, 10) ? time : `${new Date(p.at).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" })}, ${time}`;
  return missed.has(p.id) ? `couldn’t refresh it just now, this is from ${when}` : `as of ${when}`;
}
// opened in kin: asked for again, in full
function openPin(el) {
  const p = el.p;
  if (!working()) go({ text: p.ask ? `${p.ask}, in full` : `Show me ${p.what} in full` });
}
async function takeDown(el) {
  if (recalling === el) outOfMind();
  el.classList.remove("on");
  await wait(700);
  await vow.unpin(Number(el.dataset.id));
  keepPins();
}
// a pin's picture: the icon kin named from the set (Lucide), else none
const pinPicture = (p) => Icons.svg(p.icon || "");
// a pin's size, picture, link and countdown, and its words
function pinDressed(el, p) {
  el.p = p;
  el.dataset.size = p.size || "medium";
  el.dataset.link = p.link || "";
  el.dataset.until = p.until || "";
  el.dataset.clock = p.clock || "";
  el.dataset.svg = pinPicture(p);
  el.dataset.on = p.on || "";
  el.classList.toggle("held", !!p.held);
  pinInk(el);
  const face = pinReads(p);
  el.querySelector(".v").textContent = face.value;
  // a headline is words to read, not a figure: smaller, and over two lines
  el.classList.toggle("told", !p.clock && !p.until && face.value.length > 24);
  el.querySelector(".s").textContent = face.line;
  pinShows(el, p.picture || "");
}
// the pictures pins show, by address: { src, still, wide, high }, still the first frame of one that may move. Only
// those the pins have now are kept
const shownPics = new Map();
async function pinPic(address) {
  const src = String(await Blocks.source(address));
  if (!src.startsWith("data:image/")) return null;
  const img = new Image();
  img.src = src;
  await img.decode();
  const pic = { src, still: src, wide: img.naturalWidth, high: img.naturalHeight };
  if (!/^data:image\/(gif|webp)/.test(src)) return pic;
  const frame = document.createElement("canvas");
  frame.width = pic.wide; frame.height = pic.high;
  frame.getContext("2d").drawImage(img, 0, 0);
  return { ...pic, still: frame.toDataURL("image/png") };
}
// a pin's picture forms in its icon's place once it is here; until then, or if it cannot be had, the icon stays
async function pinShows(el, address) {
  if (el.dataset.picture === address) return;
  el.dataset.picture = address;
  el.classList.remove("showing");
  el.shows = null;
  const theirs = [...pinsEl.querySelectorAll(".pin")].map((e) => e.dataset.picture);
  for (const a of shownPics.keys()) if (!theirs.includes(a)) shownPics.delete(a);
  if (!address) return;
  if (!shownPics.has(address)) shownPics.set(address, pinPic(address).catch(() => null));
  const pic = await shownPics.get(address);
  // the reading may have moved on while it came
  if (!pic || el.dataset.picture !== address) return;
  el.shows = pic;
  pinMoves(el, el.matches(":hover"));
  el.classList.add("showing");
  if (recalling === el) pinToMind(el);
}
// at rest a picture is still; one that moves does so only while you are near it, or keep it open
function pinMoves(el, near) {
  if (!el.shows) return;
  const src = (near || el.p.held) && !stillness.matches ? el.shows.src : el.shows.still;
  const img = el.querySelector(".shown");
  if (img.src !== src) img.src = src;
}
// the picture in an opened pin, as large as its place allows, its room taken before it is drawn; a click looks closer
const SHOWN_WIDE = 300, SHOWN_HIGH = 220;
function pinFigure(el) {
  const fig = Blocks.el("figure", "shown in"), img = Blocks.el("img");
  const by = Math.min(SHOWN_WIDE / el.shows.wide, SHOWN_HIGH / el.shows.high, 1);
  img.width = Math.round(el.shows.wide * by); img.height = Math.round(el.shows.high * by);
  img.src = stillness.matches ? el.shows.still : el.shows.src;
  img.alt = pinReads(el.p).value;
  fig.append(img);
  fig.addEventListener("click", () => Look.open(fig));
  return fig;
}
// what a pin says now: a clock its time and day, where it is; a timer what is left; anything else as last looked up
function pinReads(p) {
  if (p.clock) return clockReads(p.clock);
  return { value: p.until ? left(p.until) : p.value, line: p.line || "" };
}
// a zone this Mac does not know shows no time, never a wrong one
function clockReads(zone) {
  const at = (o) => new Date().toLocaleString("en-GB", { ...o, ...(zone === "here" ? {} : { timeZone: zone }) });
  try { return { value: at({ hour: "2-digit", minute: "2-digit" }), line: at({ weekday: "long", day: "numeric", month: "long" }) }; }
  catch (_) { return { value: "no time", line: `${zone} is not a time zone` }; }
}
// a pin's or a cue's icon in the label's grey: inside an image currentColor is black, so it is drawn in the theme's grey now
// drawn on its own 24 grid, as Lucide made it, so every icon sits the same size
function inked(svg) {
  const ink = getComputedStyle(document.body).getPropertyValue("--soft").trim() || "#6f6f6d";
  return "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg.replace(/currentColor/gi, ink));
}
function pinInk(el) {
  const pic = el.querySelector(".pic"), svg = el.dataset.svg;
  if (svg) pic.src = inked(svg);
  else pic.removeAttribute("src");
  el.classList.toggle("pictured", !!svg);
}
// the theme changes (chosen, or the system's): every picture is drawn again in the new ink
const reInk = () => requestAnimationFrame(() => {
  pinsEl.querySelectorAll(".pin").forEach(pinInk);
  cuesEl.querySelectorAll(".face.pictured .pic").forEach((pic) => { pic.src = inked(pic.parentElement.dataset.svg); });
});
new MutationObserver(reInk).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
matchMedia("(prefers-color-scheme: dark)").addEventListener("change", reInk);
// a pin as it is now: what changed dissolves and forms again in place
function pinNow(el, p) {
  if (!!el.p.held !== !!p.held) { el.p.held = p.held; el.classList.toggle("held", !!p.held); pinMoves(el, el.matches(":hover")); }
  if (!dragging) { el.p.place = p.place; el.p.spot = p.spot; }
  el.p.every = p.every;
  const v = el.querySelector(".v");
  const same = p.clock ? el.dataset.clock === p.clock
    : !el.dataset.clock && (p.until ? el.dataset.until === p.until : v.textContent === p.value) && (el.p.line || "") === (p.line || "");
  // what it opens to is kept in step even when what the edge shows has not changed
  const inside = same && (JSON.stringify(el.p.lines) !== JSON.stringify(p.lines) || el.p.at !== p.at);
  if (inside) { el.p = p; if (recalling === el) pinToMind(el); }
  if (same && el.dataset.svg === pinPicture(p) && el.dataset.size === (p.size || "medium") && el.dataset.link === (p.link || "") && el.dataset.picture === (p.picture || "")) return;
  // known at once, though its words take a moment to change: whoever asks what it says now is told the new
  el.p = p;
  el.classList.add("changing");
  setTimeout(() => { pinDressed(el, p); el.classList.remove("changing"); if (recalling === el) pinToMind(el); }, 320);
}
// how long is left until a time, as a clock reads it: 24:13, or 1:02:09; past a day, in days and hours (1d 14h);
// 0:00 once it has passed
function left(until) {
  const s = Math.max(0, Math.round((new Date(until) - Date.now()) / 1000));
  const two = (n) => String(n).padStart(2, "0");
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60);
  // a day or more away it is a day and a time (Sat 15:00); hours away, hours and minutes; only the last hour ticks
  if (s >= 86400) { const t = new Date(until); return `${t.toLocaleDateString("en-GB", { weekday: "short" })} ${two(t.getHours())}:${two(t.getMinutes())}`; }
  return h ? `${h}h ${two(m)}m` : `${m}:${two(s % 60)}`;
}
// a countdown pin ticks each second; once it is up it says done, and a while after it dissolves by itself, its
// work over (kin has told them at the time)
const TIMER_RESTS = 15 * 60000;
// a clock pin keeps the time itself, read afresh each second, on the edge and where it is open
function keepClocks() {
  for (const el of pinsEl.querySelectorAll(".pin[data-clock]:not([data-clock='']):not(.changing)")) {
    const now = clockReads(el.dataset.clock), v = el.querySelector(".v");
    if (v.textContent === now.value) continue;
    v.textContent = now.value;
    el.querySelector(".s").textContent = now.line;
    if (recalling !== el) continue;
    recallEl.querySelector(".title").textContent = now.value;
    recallEl.querySelector(".facts").textContent = now.line;
  }
}
setInterval(() => {
  keepClocks();
  for (const el of pinsEl.querySelectorAll(".pin[data-until]:not([data-until=''])")) {
    const over = Date.now() - new Date(el.dataset.until);
    el.querySelector(".v").textContent = over >= 0 ? "done" : left(el.dataset.until);
    const seconds = Math.round(-over / 1000);
    if (seconds > 0 && seconds <= COUNTS_FROM) count(seconds);
    // the moment a timer ends the flock goes to it, so a glance at the screen shows it is up
    if (over >= 0 && !el.classList.contains("done")) notice(el, 4200);
    el.classList.toggle("done", over >= 0);
    if (over > TIMER_RESTS && !el.dataset.going) {
      el.dataset.going = "1";
      el.classList.remove("on");
      if (recalling === el) outOfMind();
      setTimeout(async () => { await vow.unpin(Number(el.dataset.id)); keepPins(); }, 700);
    }
  }
}, 1000);
// a pin from the world looked up again in a quiet lane of its own, steps taken one at a time like an offshoot's,
// with nothing on screen but the pin catching its breath
// when each pin was last looked up here, so one that comes back with nothing waits before it is tried again
const freshened = new Map();
// the pins whose last look came back with nothing
const missed = new Set();
// how many looks in a row each pin has had nothing from: it is left a minute, then twice as long each time, so one with
// nothing to say never asks the model all day; at most five minutes for something live, half an hour for the rest. The
// network coming back starts it afresh
const misses = new Map();
const missRests = (n, every) => Math.min(60000 * 2 ** (n - 1), 30 * 60000, Math.max(5 * 60000, every * 6000));
window.addEventListener("online", () => misses.clear());
// each pin from the world at its own pace, as kin set it (ADR 0050), while kin is in sight and has nothing of theirs in hand
function pinsKeepPace() {
  if (document.hidden || working()) return;
  for (const el of pinsEl.querySelectorAll(".pin:not(.going)")) {
    const p = el.p;
    if (!p || !p.ask || p.clock || p.until || p.on) continue;
    const last = freshened.get(p.id) || new Date(p.at).getTime() || 0;
    if (Date.now() - last >= p.every * 1000) freshen(p);
  }
}
setInterval(pinsKeepPace, 1000);
// asked for (the refresh on an open pin, or in words) it is looked up at once, however lately it was
async function freshen(p, asked, empty) {
  const tries = asked ? 0 : misses.get(p.id) || 0;
  if (freshening.has(p.id) || (tries && Date.now() - freshened.get(p.id) < missRests(tries, p.every))) return;
  freshening.add(p.id);
  freshened.set(p.id, Date.now());
  const before = clock().now;
  const el = pinsEl.querySelector(`.pin[data-id="${p.id}"]`);
  // one that keeps itself fresh does it unseen: only a new reading shows. Asked for, or with nothing yet, it breathes
  if (el && (asked || empty)) el.classList.add("looking");
  if (el && recalling === el && (asked || empty)) recallEl.classList.add("looking");
  let lane = 0;
  try {
    lane = Number(await vow.pin_fresh(p.id));
    if (lane) {
      let blocks = JSON.parse(await vow.turn(JSON.stringify({ text: p.ask, pin: p.what, away: lane, ...clock() })));
      // kin ends the lane itself (its own step limit), so the page follows it to the end
      while (blocks.length && blocks[blocks.length - 1].type === "working") {
        const l = blocks[blocks.length - 1];
        if (l.jobs && l.jobs.length) await hear(l.jobs, undefined, undefined, limitOf(l));
        if (l.doing === "wait") await wait(TURN_AT_APP);
        blocks = JSON.parse(await vow.turn(JSON.stringify({ next: true, away: lane })));
      }
    }
  } catch (_) { /* it stays as last looked up, and is tried again later */ }
  if (lane) await vow.pin_done(lane);
  if (el) el.classList.remove("looking");
  freshening.delete(p.id);
  if (el && recalling === el) recallEl.classList.remove("looking");
  misses.set(p.id, tries + 1);     // until it is seen to have come back with something
  await keepPins();
  // still as it was before this look: it says so where it is open, until one comes back
  const stands = el && el.p.at === p.at && p.at < before;
  if (stands) missed.add(p.id); else missed.delete(p.id);
  if (!stands && !(el && el.p.stale)) misses.delete(p.id);
  if (stands && recalling === el) pinToMind(el);
}
keepPins();
// an event pin reads its time from the clock: drawn again each minute
setInterval(() => { if (!document.hidden) keepPins(); }, 60000);
document.addEventListener("visibilitychange", () => { if (!document.hidden) keepPins(); });
// what kin's thought could do, said yes to in the perch, is asked as if they had typed it (ADR 0072)
async function taken() {
  if (document.hidden) return false;
  let ask = "";
  try { ask = await vow.taken_thought(); } catch (_) { ask = ""; }
  if (ask) { composing.value = ask; composing.dispatchEvent(new Event("input")); composerEl.requestSubmit(); }
  return Boolean(ask);
}
// they have come to kin, and something is on its mind: told once, only on a clear screen with nothing under way
let telling = false;
async function tellMind() {
  if (telling || document.hidden || !document.hasFocus() || withApp) return;
  telling = true;
  try {
    if (await taken()) return;
    if (!free() || stage.childElementCount || settingsOpen() || Observed.open || inFront()) return;
    const it = JSON.parse((await vow.on_my_mind()) || "null");
    if (!it) { if (!composing.value) suggest(); return; }
    forget();
    await meet(it.meets || []);
    if (!free() || stage.childElementCount) return;
    const said = await draw({ type: "say", text: it.say });
    said.classList.add("thought");
    stage.replaceChildren(said);
    aside(); wake();
    if (it.ask) { guesses = [it.ask]; which = 0; clearTimeout(musing); musing = setTimeout(muse, 1600); }
  } catch (_) { /* kin is starting */ } finally { telling = false; }
}
// the two things that met: the flock parts, half to each with its few words under it, then they fly together, and what kin
// makes of them is said where they met. A key or a press goes straight to it
const APART = 420, MEET = { part: 1500, hold: 1500, join: 1300 };
async function meet([one, other]) {
  if (!one || !other || stillness.matches) return;
  const x = innerWidth / 2, y = innerHeight * 0.4, wide = Math.min(APART, innerWidth * 0.5);
  const over = new AbortController();
  for (const e of ["keydown", "pointerdown"]) addEventListener(e, () => over.abort(), { capture: true, signal: over.signal });
  const until = (ms) => new Promise((go) => { if (over.signal.aborted) return go(); const t = setTimeout(go, ms); over.signal.addEventListener("abort", () => { clearTimeout(t); go(); }, { once: true }); });
  const names = [one, other].map((words, i) => {
    const n = Blocks.el("div", "met", words);
    Object.assign(n.style, { left: `${x + (i ? 1 : -1) * wide / 2}px`, top: `${y + 74}px` });
    document.body.append(n);
    return n;
  });
  kin.attend(null); kin.tend(null);
  kin.form(Formations.pair(x, y, wide));
  await until(MEET.part);
  for (const n of names) n.classList.add("on");
  await until(MEET.hold);
  kin.form(Formations.pair(x, y, 24));
  for (const [i, n] of names.entries()) { n.style.left = `${x + (i ? 1 : -1) * wide / 10}px`; n.classList.remove("on"); }
  await until(MEET.join);
  kin.form(null); kin.beat(0.35);
  setTimeout(() => names.forEach((n) => n.remove()), 900);
}
document.addEventListener("visibilitychange", tellMind);
addEventListener("focus", tellMind);

// work with (ADR 0054): kin and one app side by side, kin a third of the screen. The flock goes to the seam, the edge they
// share, in the frame it is asked; the windows follow (they wait until the hands are still), and if they can't, it
// comes back and kin says why. The thread says who kin is with; near it, a cross ends it. "" when all went well
// kin's side of the screen is theirs to choose in settings; the flock leans on the other
let withApp = "", lastApp = "", kinSide = "left";
const partEl = document.getElementById("part");
function besideShows(app) {
  withApp = app;
  document.body.classList.toggle("with", !!app);
  alongTop();
  document.body.classList.toggle("seam-left", !!app && kinSide === "right");
  if (!app) emblemGoes();
  partEl.setAttribute("aria-label", app ? `Done with ${app}` : "Done");
  partEl.title = partEl.getAttribute("aria-label");
  if (app) outOfMind();
  kin.lean(app ? (kinSide === "right" ? "left" : "right") : "");
  edges();
  keepGist();
  if (!app) aside();
}
async function workWith(app, page = "") {
  const was = withApp;
  if (app === was && !page) return "";
  besideShows(app);
  emblemGoes();
  let wrong = "";
  const at = performance.now(), icon = await iconOf(app);
  if (icon) formMark(icon);
  try { wrong = JSON.parse(await vow.work_with(app, page)).problem || ""; } catch (_) { wrong = `I couldn't work beside ${app}.`; }
  if (wrong && withApp === app) { letMarkGo(); besideShows(""); return wrong; }
  vowWindow.show();
  // an app that had to be opened has its icon only now
  const late = icon ? null : await iconOf(app);
  if (late) formMark(late);
  setTimeout(() => { letMarkGo(); emblem(app, icon || late); }, icon ? Math.max(900, 2600 - (performance.now() - at)) : 2400);
  vow.ready_with(app).catch(() => {});
  return "";
}
// the app's own mark, found in its icon: as the two come together the whole flock forms it in the middle, then flows to the
// seam, and a few motes stay as a small one by the thread, so it is always plain which app this is
let marked = null, small = null;
async function iconOf(app) {
  try { const i = JSON.parse((await vow.app_icon(app)) || "null"); return i && i.n ? i : null; } catch (_) { return null; }
}
function formMark(icon) {
  if (stillness.matches) return;
  marked = icon;
  stage.classList.add("behind");
  kin.form(Formations.bigMark(icon, innerWidth / 2, innerHeight * 0.42, Math.min(290, innerWidth * 0.5)));
}
addEventListener("resize", () => { if (marked) formMark(marked); });
function letMarkGo() {
  if (!marked) return;
  marked = null;
  stage.classList.remove("behind");
  kin.form(null);
}
function emblem(app, icon) {
  if (!icon || withApp !== app || small) return;
  const dots = Formations.mark(icon, 46, 57, 42, 17, true);
  if (!dots.length) return;
  small = split("resting", 46, 57, { count: Math.min(420, dots.length), scale: 0.24 });
  small.c.classList.add("emblem");
  small.p.form(dots);
  document.body.classList.add("marked");
}
function emblemGoes() {
  document.body.classList.remove("marked");
  if (small) { small.p.form(null); rejoin(small); }
  small = null;
}
// the other side, chosen in settings: at once, the windows changing places too if they are side by side now
function sideIs(side, chosen) {
  if (side === kinSide) return;
  kinSide = side;
  if (!withApp) return;
  besideShows(withApp);
  if (chosen) vow.work_with(withApp, "").catch(() => {});
}
async function workAlone() {
  besideShows("");
  try { await vow.work_alone(); vowWindow.show(); } catch (_) { /* the windows stay as they are */ }
  return "";
}
partEl.addEventListener("click", workAlone);
// opened again while side by side, kin takes its place at the seam once more; if the app has gone, it is done with
if (typeof vow !== "undefined") vow.working_with().then(async (app) => { if (!app) return vow.work_alone(); besideShows(app); emblem(app, await iconOf(app)); }).catch(() => {});
// an app they closed is done with; one out of sight for a moment (another desktop, the Dock) is not
let missing = 0;
setInterval(async () => {
  if (!withApp || document.hidden || working()) return;
  let there = withApp;
  try { there = await vow.working_with(); } catch (_) { return; }
  missing = there ? 0 : missing + 1;
  if (missing > 2 && withApp) { missing = 0; workAlone(); }
}, 5000);
// where in the app kin means to change something: the flock points across at it while kin asks, and a ripple runs from
// there once it is done
function showLevel(blocks) {
  if (!withApp) return;
  const asks = blocks.find((b) => b.type === "ask" && b.level !== undefined);
  kin.pointAcross(asks ? innerHeight * asks.level / 100 : null);
}

// asked from the perch (ADR 0033): the ask is worked here, as kin's own, with the window they were in seen; what
// kin says goes back to the perch, and the whole of it is here when they take it to kin
let perchBusy = false;
async function perchAsked() {
  if (perchBusy || working()) return;
  let asked = "";
  try { asked = await vow.perch_asked(); } catch (_) { return; }
  if (!asked) return;
  perchBusy = true;
  try {
    const a = JSON.parse(asked);
    if (a.with !== undefined) {
      const wrong = a.with ? await workWith(a.with) : await workAlone();
      if (wrong) await present([{ type: "say", text: wrong }]);
      perchBusy = false;
      return;
    }
    const window = [a.app, a.title].filter(Boolean).join(", ");
    const blocks = await go({ text: a.text, seen: a.seen, read: a.read || "", window });
    const said = blocks.filter((b) => (b.type === "say" || b.type === "setup") && b.text).map((b) => b.text).join("\n\n");
    await vow.perch_answered(said || "kin made you something; take it to kin to see it.");
  } catch (e) {
    await vow.perch_answered("Something went wrong; take it to kin to try again.");
  }
  perchBusy = false;
}
setInterval(perchAsked, 700);

// watching (ADR 0032): while they work in other apps kin's screen is quieter and the thread says what kin sees them
// doing; what is new goes into the footprints as an observation, and what they will want is pinned. Back
// in kin, the room rises to meet them, ready
let elsewhere = false;
function goneAway() {
  if (elsewhere || document.body.classList.contains("busy")) return;
  elsewhere = true;
  if (withApp) return;   // side by side, they are here still
  document.body.classList.add("away");
  kin.set("watching");
}
function cameBack() {
  if (!elsewhere) return;
  elsewhere = false;
  document.body.classList.remove("away");
  note(making);
  if (!withApp && !document.body.classList.contains("busy")) { kin.set("speaking"); setTimeout(() => { if (!document.body.classList.contains("busy")) kin.set("resting"); }, 1400); }
}
addEventListener("blur", () => setTimeout(() => { if (!document.hasFocus()) goneAway(); }, 400));
addEventListener("focus", cameBack);
function looked(m) {
  if (m.fresh) Observed.saw(kin.at());
  if (m.app) lastApp = m.app;
  if (!elsewhere || withApp) return;
  if (m.watched && !making) note(`watching · ${m.watched}${m.app ? `, in ${m.app}` : ""}`);
  if (m.pin) keepPins();
}

// something has just come together for kin: the flock feels it from within, and it waits for them, or is told now if they are here
function thought() {
  const [x, y] = kin.at();
  kin.stir(x, y, 1);
  tellMind();
}

// a click on a cue brings it to mind beside it, the way it would come back to you: the picture with soft edges, a
// person's details, a list's first lines, a subject's words, and when they kept it. No box: it forms out of blur on
// the page's own colour, with close and let go beneath; it stays until closed, Esc, or a click elsewhere
const recallEl = document.getElementById("recall");
let recalling = null;
// the one opened, cue or pin, is marked so its hover words step aside for the detail
function markMinded(at) {
  recalling = at;
  for (const el of document.querySelectorAll("#cues .at, #pins .pin")) el.classList.toggle("minded", el === at);
}
function bringToMind(at, it) {
  markMinded(at);
  // first, in kin's soft voice, why it is here: what kin wrote when they asked, or since when
  const parts = [];
  const why = whyOf(it);
  if (why) parts.push(Blocks.el("p", "why", why));
  // a page (an app, an HTML file) comes to mind as itself; a file's words as words, set as kin sets them
  recallEl.className = it.page ? "page" : it.kind === "file" ? "doc" : it.photo ? "photo" : "";
  if (it.page) {
    const view = Blocks.el("div", "view");
    view.append(Blocks.glimpse(it.page));
    parts.push(view, Blocks.el("p", "title", it.label));
    return showRecall(at, parts);
  }
  if (it.kind === "file") {
    const words = Blocks.say({ text: it.recall || "" });
    words.classList.add("words");
    parts.push(Blocks.el("p", "title", it.label), words);
    return showRecall(at, parts);
  }
  if (it.photo) {
    const img = document.createElement("img");
    img.alt = "";
    Blocks.source(`photo:${it.photo}`).then((src) => { if (src) img.src = src; });
    parts.unshift(img);
  }
  const lines = String(it.recall || "").split("\n").map((l) => l.trim()).filter(Boolean);
  const title = lines[0] && lines[0].startsWith("# ") ? lines.shift().slice(2) : it.photo ? "" : it.label;
  if (title) parts.push(Blocks.el("p", "title", title));
  const items = lines.filter((l) => l.startsWith("- ")).map((l) => l.slice(2));
  const rest = lines.filter((l) => !l.startsWith("- ") && !(items.length && l.startsWith("## ")));
  // a thing's text is its name, then what it is (soft, "sister · birthday 3 May"), then what is known of it; a
  // note is all its own words. A first line that only says the name again is not said twice
  if (rest.length && rest[0] === title) rest.shift();
  if (rest.length && it.kind !== "note") parts.push(Blocks.el("p", "facts", rest.shift()));
  if (rest.length) parts.push(Blocks.el("p", "said", rest.slice(0, 3).join(" ")));
  if (items.length) {
    const ul = document.createElement("ul");
    // what is done stays on the list, softer
    for (const x of items.slice(0, 5)) ul.append(x.endsWith(" (done)") ? Blocks.el("li", "done", x.slice(0, -7)) : Blocks.el("li", "", x));
    if (items.length > 5) ul.append(Blocks.el("li", "more", `and ${items.length - 5} more`));
    parts.push(ul);
  }
  showRecall(at, parts);
}
// its choices, thin icons that say their words as they are come near; the cross always means let go
const ICON = {
  close: '<path d="m15 18-6-6 6-6"/>',
  shut: '<path d="m9 18 6-6-6-6"/>',
  open: '<path d="M7 7h10v10"/><path d="M7 17 17 7"/>',
  drop: '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
  again: '<path d="M20 12a8 8 0 1 1-2.6-5.9L20 8.5"/><path d="M20 3.5v5h-5"/>',
  hold: '<path d="M5 3h14"/><path d="m18 13-6-6-6 6"/><path d="M12 7v14"/>',
  rest: '<path d="M19 3H5"/><path d="M12 21V7"/><path d="m6 15 6 6 6-6"/>',
};
function choice(name, words, act) {
  const b = Blocks.el("button", name);
  b.type = "button";
  b.setAttribute("aria-label", words);
  b.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON[name]}</svg>`;
  b.addEventListener("click", act);
  return b;
}
function showRecall(at, parts) {
  const nav = Blocks.el("nav", "choices");
  const it = at.it;
  nav.append(
    choice("close", "Close", outOfMind),
    choice("open", "Bring it in", () => { outOfMind(); if (it.kind === "app") openApp(Number(it.key.slice(1))); else if (!working()) go({ text: `Show me ${it.label}` }); }),
    Blocks.el("span", "gap"),
    choice("drop", `Let go of ${it.label}`, () => letGoOf(at)));
  parts.push(nav);
  placeRecall(at, parts, "left");
}
// the detail beside the one opened, cue on the left edge or pin on the right, its why level with it so the eye goes
// straight across. Its words start (or, on the right, end) where the hover words did, so opening it moves nothing the
// eye was on, and the answer dims behind it where it is
function placeRecall(at, parts, side) {
  parts.forEach((el, i) => el.style.setProperty("--i", i));
  recallEl.replaceChildren(...parts);
  recallEl.hidden = false;
  const a = at.getBoundingClientRect(), h = recallEl.offsetHeight, cs = getComputedStyle(recallEl);
  const words = at.querySelector(".words").getBoundingClientRect();
  if (side === "left") recallEl.style.left = `${Math.round(words.left - parseFloat(cs.paddingLeft))}px`;
  else recallEl.style.left = `${Math.round(words.right + parseFloat(cs.paddingRight) - recallEl.offsetWidth)}px`;
  recallEl.style.top = `${Math.max(16, Math.min(innerHeight - h - 16, a.top - 24))}px`;
  document.body.classList.add("opened");
  recallEl.getBoundingClientRect();
  recallEl.classList.add("on");
  // the flock moves off into the nearest open space, clear of these words and the answer's
  clearTimeout(noticing);
  kin.attend(null);
  aside();
}
function outOfMind() {
  if (!recalling) return;
  recalling = null;
  for (const el of document.querySelectorAll(".minded")) el.classList.remove("minded");
  recallEl.classList.remove("on");
  document.body.classList.remove("opened");
  setTimeout(() => { if (!recalling) recallEl.hidden = true; }, FADE + 200);
  clearTimeout(noticing); kin.attend(null); aside();
}
// when they kept it, said as a person would: "in mind since 9:41", "since yesterday", "since Tuesday 15 December"
function sinceWords(at) {
  const t = at ? new Date(`${at.replace(" ", "T")}Z`) : null;
  if (!t || isNaN(t)) return "";
  const day = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const days = Math.round((day(new Date()) - day(t)) / 864e5);
  if (days === 0) return `in mind since ${t.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}`;
  if (days === 1) return "in mind since yesterday";
  return `in mind since ${t.toLocaleDateString([], { weekday: "long", day: "numeric", month: "long" })}`;
}

// news of work running in the background, as kin's loop sends it: {job, saying} as an answer forms, {job, done}
// when a job is over. Meanwhile the app is free, so other work (an offshoot's step, their own question) goes on.
const news = new Map();
const waiters = new Set();
vow.on((text) => {
  let m;
  try { m = JSON.parse(text); } catch (_) { return; }
  if (m.watched !== undefined) return looked(m);
  if (m.thought) return thought();
  if (m.stopped) return void stopWork();
  if (m.voice !== undefined) return void talk(m.voice).catch(() => {});   // from the perch, which says why it did not start
  if (m.job === undefined) return;
  news.set(m.job, { ...news.get(m.job), ...m });
  for (const w of [...waiters]) w(m);
});
// with no true one of what they asked to see, or none to be had just now, kin says so and shows it flat
Space.begins((jobs, onPiece, stop) => hear(jobs, onPiece, stop, MAKING_LIMIT), async (doc, later) => {
  while (working()) await new Promise((r) => setTimeout(r, 150));     // it is still said, once kin has done what it is on
  go({ nospace: doc, later });
}, (stage) => { if (!stage) return finding.over(); if (stage === "looking") finding.begin(); finding.show(...FINDS[stage]); }, seeCame);
Look.begins(seeCame);
// kin sees what came of its answer (ADR 0097): seen is what is truly up, in words, and picture that same thing. It is held
// against what they asked for while they look at it, and what is not that is work again. Asking for something else, or
// putting it away, ends it
let asks = 0;
async function seeCame(seen, picture, stands) {
  const from = asks, over = () => asks !== from || !stands();
  const job = Number(await vow.came(seen, picture));
  if (!job) return;
  await hear([job], () => {}, over);
  const missed = await vow.came_said(job);
  if (missed && !over() && !working()) go({ missed, seen });
}
// the pictures an answer found and nobody has looked at yet, once each has come or cannot be had. Their own are theirs
const lookedAt = new WeakSet();
async function picturesCame() {
  const all = Blocks.found().filter((f) => !lookedAt.has(f)), from = asks;
  for (const f of all) lookedAt.add(f);
  if (!all.length) return;
  for (let k = 0; k < 40 && all.some((f) => f.isConnected && !f.classList.contains("in")); k++) await wait(250);
  if (asks !== from) return;
  const up = all.filter((f) => f.isConnected && f.classList.contains("in")), gone = all.length - up.length;
  const names = up.map((f, k) => `${k + 1}. ${f.querySelector("img").alt || "no name"}`).join("; ");
  await seeCame(`${up.length ? `beside kin's words, ${up.length === 1 ? "a picture" : `${up.length} pictures`}, called: ${names}` : "kin's words alone, and no picture"}${gone ? `. ${gone} more could not be had, and ${gone === 1 ? "is" : "are"} not there` : ""}`, up.length ? Blocks.sheet(up) : "", () => up.every((f) => f.isConnected));
}
// what they are to see in three dimensions is not here yet: the flock is plainly out getting it, a picture of each stage
const FINDS = { looking: ["reaching", "search"], choosing: ["reading", "look"], bringing: ["making", "make"] };
const finding = steadily((state, picture) => { kin.set(state); signals(picture); }, () => Space.gathers(), () => { if (!working()) { signals(""); kin.set("resting"); } });
// wait until every job is done (true), or stop() says to stop waiting here (false); onPiece sees each piece of
// news. A job that never ends (kin was closed meanwhile) is let go after a few minutes, and the step goes on.
// the rounds one request may take here: the Vow program ends it long before (TASK_STEPS, each step up to three of these)
const TURNS_MOST = 120;
const JOB_LIMIT = 180000, MAKING_LIMIT = 600000;   // a page kin makes takes longer to write
const limitOf = (b) => b.doing === "make" ? MAKING_LIMIT : JOB_LIMIT;
function hear(jobs, onPiece = () => {}, stop = () => false, limit = JOB_LIMIT) {
  return new Promise((resolve) => {
    const began = performance.now();
    const end = (back) => {
      waiters.delete(check); clearInterval(timer);
      if (back) jobs.forEach((j) => news.delete(j));
      resolve(back);
    };
    const check = (m) => {
      if (m && jobs.includes(m.job)) onPiece(m);
      if (jobs.every((j) => (news.get(j) || {}).done) || performance.now() - began > limit) end(true);
      else if (stop()) end(false);
    };
    const timer = setInterval(() => check(null), 1000);
    waiters.add(check);
    check(null);
  });
}

// the room an answer takes (ADR 0053): a column of words, or as much more as what is in it can use. style.css keeps it
// between the cues and the pins, in the middle of the window and off it only as far as it must be
function roomFor(nodes) {
  const wide = nodes.filter((n) => n instanceof Element).flatMap((n) => [n, ...n.querySelectorAll(".wide")]).map((n) => Number(n.dataset.room) || 0);
  centreEl.style.setProperty("--room", `${Math.max(640, ...wide)}px`);
}
// where the edges end: the cues' faces on the left, the pins on the right with the words of any held open, at their
// widest, so a new reading never moves the answer. When those words would leave an answer too little room, the pins held
// open fold to their icons while one is there (body.tight), and the answer has the room they gave up
const ANSWER_LEAST = 480;
function edges() {
  const seen = (els) => [...els].map((e) => e.getBoundingClientRect()).filter((r) => r.width);
  const left = seen(document.querySelectorAll("#cues .at.on .face")).map((r) => r.right);
  const reach = (pins) => [...document.querySelectorAll(pins)].map((e) => innerWidth - e.getBoundingClientRect().right + parseFloat(getComputedStyle(e).maxWidth));
  const margin = (ends) => Math.round(Math.max(24, ...ends) + 32);
  const seamLeft = withApp && kinSide === "right";
  if (seamLeft) left.push(104);
  const pinned = !withApp || seamLeft;
  const folded = pinned ? [...seen(document.querySelectorAll("#pins .pin.on:not(.going) .face")).map((r) => innerWidth - r.left), ...reach("#pins .pin.on.done .words")] : [104];
  const open = pinned ? [...folded, ...reach("#pins .pin.on.held .words")] : folded;
  const tight = innerWidth - margin(left) - margin(open) < ANSWER_LEAST;
  if (document.body.classList.contains("tight") !== tight) document.body.classList.toggle("tight", tight);
  document.body.style.setProperty("--edge-l", `${margin(left)}px`);
  document.body.style.setProperty("--edge-r", `${margin(tight ? folded : open)}px`);
}
addEventListener("resize", edges);
for (const e of ["cues", "pins"]) new MutationObserver(edges).observe(document.getElementById(e), { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ["class"] });
// the parts of a laid out answer glide to their places once all are here and it is plain how many there are
const partsAt = () => [...stage.querySelectorAll(".laid .part")].map((e) => e.getBoundingClientRect());
function settleParts(were) {
  stage.querySelectorAll(".laid .part").forEach((e, i) => {
    if (!were[i]) return;
    const now = e.getBoundingClientRect(), x = were[i].left - now.left, y = were[i].top - now.top;
    if (Math.abs(x) + Math.abs(y) > 1 && !stillness.matches) e.animate([{ transform: `translate(${x}px, ${y}px)` }, { transform: "none" }], { duration: 700, easing: "cubic-bezier(.3, .7, .2, 1)" });
  });
}

// an answer forming in the middle as kin says it, drawn as it will be when done; the finished one takes its place
// without a fade. Pieces can come many to a frame: the first is drawn at once, then all that has come, once a frame
let liveEl = null, toDraw = null;
const unsure = () => !!liveEl && liveEl.classList.contains("unsure");   // kin took these words back, and is putting them right
const takeBack = () => { toDraw = null; liveEl.classList.add("unsure"); };
function speakLive(text, layout) {
  Voice.stream(text);
  if (!liveEl || unsure()) return drawLive(text, layout);
  if (!toDraw) requestAnimationFrame(() => { const last = toDraw; toDraw = null; if (last && liveEl) drawLive(last.text, last.layout); });
  toDraw = { text, layout };
}
function drawLive(text, layout) {
  if (!liveEl || unsure()) {
    thinking.classList.remove("on");
    stage.classList.remove("out", "in");
    kin.set("speaking");
  } else if (liveEl.dataset.cut) return;
  // past the length a finished answer is cut at, the words stop where the cut will be and wait with …
  const short = Blocks.cut(text, layout);
  const shown = Blocks.settled(short === null ? text : short);
  if (liveEl && !unsure() && liveEl.dataset.shown === shown) return;
  const next = Blocks.forming(shown, layout);
  next.classList.add("live");
  next.dataset.shown = shown;
  if (short !== null) { next.dataset.cut = "1"; next.append(Blocks.el("span", "more", "…")); }
  roomFor([next]);
  if (liveEl) { Blocks.keep([liveEl, strip], next); liveEl.replaceWith(next); }
  else { stage.replaceChildren(next); liveEl = next; aside(); }
  liveEl = next;
}
// what they said is handed over: in the frame it is sent the words set off for the corner (echo), and the line is theirs
// again. said: all that is asked now, when they had asked for something else that kin has not turned to yet
function handOver(text, said = text) {
  if (text && spoken[spoken.length - 1] !== text) spoken.push(text);
  clearTimeout(musing);
  Corrected.clear();
  const from = composing.getBoundingClientRect();
  Caret.sent();
  composing.value = "";
  centre();
  echo(said, from);
}
function clearLive() {
  toDraw = null;
  if (liveEl) { liveEl.remove(); liveEl = null; }
}

// what kin is saying of an app on its way: said again once something else said over it goes
let making = "";
// the words under kin cross-fade from one step to the next
let told = Promise.resolve(), newest = "";
// what kin is doing now, in the thread under the gist; one note at a time, each forming as the last dissolves
function note(text) {
  newest = text;
  told = told.then(async () => {
    if (text !== newest) return;   // kin is past that already: only what it is doing now is said
    const was = noteEl.textContent.replaceAll("\u00a0", " ");   // the letters stand apart with hard spaces
    if (was === text) return;
    // a number counting up: only the figures that changed form again
    if (text && was.replace(/\d/g, "0") === text.replace(/\d/g, "0")) {
      letters(text).forEach((l, i) => { if (was[i] !== text[i]) { l.style.setProperty("--i", 0); noteEl.children[i].replaceWith(l); } });
      return;
    }
    // the same words with more after them, or another end: only the end forms again
    let same = 0;
    while (same < text.length && was[same] === text[same]) same++;
    if (same >= 12) {
      while (noteEl.children.length > same) noteEl.lastElementChild.remove();
      noteEl.append(...letters(text).slice(same).map((l, i) => { l.style.setProperty("--i", i); return l; }));
      return;
    }
    if (was) { noteEl.classList.add("go"); await wait(600); }
    noteEl.classList.remove("go");
    noteEl.classList.toggle("says", !!text);      // not :empty, which WebKit does not look at again as words come
    noteEl.replaceChildren(...letters(text));
  });
}

// a grave question (forgetting a lot): the room darkens a shade, the pins and cues step back, and the flock comes
// to the question and stays with it; any answer, or none, brings the room back as it was
let graveHeld = 0;
function grave(on) {
  if (document.body.classList.contains("grave") === on) return;
  document.body.classList.toggle("grave", on);
  clearTimeout(graveHeld);
  if (!on) { kin.attend(null); feelNow(); return; }
  kin.feel(FEELS.concerned);
  graveHeld = setTimeout(() => {
    const q = document.querySelector("form.ask");
    if (q && document.body.classList.contains("grave")) kin.attend(q.getBoundingClientRect());
  }, FADE + 200);
}
document.addEventListener("kin:later", () => grave(false));

// something kin needs before it can do what they asked, and the way straight to where it is put right (setup.vow): the
// answer itself when there is nothing else, else quietly under it
function setup(b, under = false) {
  const box = Blocks.el("div", under ? "setup also" : "say setup"), words = Blocks.el("p", null, b.text), to = Blocks.el("button", null, b.tab === "models" ? "Choose a model" : "Open Settings");
  box.dataset.need = b.need;
  to.type = "button";
  to.addEventListener("click", () => Settings.open(b.tab));
  box.append(words, to);
  return box;
}
// what was needed is there now: its words go, and a kin that has just been given a model says so. Looked at as the
// settings close, and again when a choice lands after that
for (const when of ["settings", "needs"]) addEventListener(when, () => {
  if (settingsOpen()) return;
  const met = [...stage.querySelectorAll("[data-need]:not([data-had])")].filter((e) => !Settings.lack(e.dataset.need));
  for (const e of met) e.dataset.had = "";
  if (met.some((e) => e.dataset.need === "assistant")) { First.met(); return; }
  for (const e of met) { if (e.classList.contains("also")) e.remove(); else clearAnswer(); }
});

// a newer kin is out, told once for each: on the screen when it is empty, and by the Mac when they are elsewhere. While they
// have something open it waits for another time. The cog keeps a mote, and the settings its line, until it is here
addEventListener("kin:newer", (ev) => {
  const v = ev.detail;
  if (localStorage.getItem("kin-told") === v || settingsOpen()) return;
  const empty = free() && !stage.childElementCount && !Made.front() && !Easel.on() && !Space.on() && !Look.on(), away = !document.hasFocus();
  if (!empty && !away) return;
  localStorage.setItem("kin-told", v);
  if (away) vow.say_newer(v).catch(() => {});
  if (!empty) return;
  const box = Blocks.el("div", "say setup"), words = Blocks.el("p", null, `kin ${v} is out.`), to = Blocks.el("button", null, "Update");
  to.type = "button";
  to.addEventListener("click", async () => { to.remove(); words.textContent = "Updating. I'll close and open again when it's done, knowing everything I knew."; if (!(await Settings.update())) words.textContent = "I couldn't start the update."; });
  box.append(words, to); box.classList.add("glance");
  stage.classList.add("in"); stage.replaceChildren(box); stage.getBoundingClientRect(); stage.classList.remove("in");
  aside(); wake();
});

async function draw(b) {
  grave(b.type === "ask" && !!b.grave);
  // keeping an ability kin grew is one yes: the turn hears only which one
  if (b.first) return First.hello(b);
  if (b.getting) return First.coming();
  if (b.type === "ask") return Blocks.ask(b, b.keep ? () => go({ keep: b.keep }) : b.send ? () => go({ send: b.send }) : submit);
  if (b.type === "show") {
    let doc = null;
    try { doc = JSON.parse((await vow.read_doc(b.doc)) || "null"); } catch (_) { doc = null; }
    // an app gets back what it kept last time
    if (doc && b.kind === "html") doc.kept = await vow.app_data(b.doc);
    const shown = Blocks.show(b, doc);
    if (!b.text) return shown;
    if (!shown) return Blocks.say({ type: "say", text: b.text });
    // a line said above what is shown, in kin's own voice
    const both = document.createElement("div");
    both.append(Blocks.say({ type: "say", text: b.text }), shown);
    return both;
  }
  if (b.type === "setup") return setup(b);
  if (b.type === "gathered") return Blocks.gathered(b, pickUp);
  if (b.flock) flockTo(b.flock);
  if (b.see) Voice.see(b.see);
  if (b.point) setTimeout(() => pointTo(b.point, !!b.open), 900);
  else if (b.mark) setTimeout(() => underline(b.mark), 1300);
  else if (b.gesture) setTimeout(() => gesture(b.gesture), 700);
  if (b.swatches && b.swatches.length) { const said = Blocks.say(b); said.append(swatchesOf(b.swatches)); return said; }
  return b.list ? ticks(Blocks.say(b), b.list) : Blocks.say(b);
}
// a list they keep, in front of them: a click or a press on a thing ticks it, and another takes the tick off. It is ticked
// at once and kept meanwhile; one that could not be kept goes back. The last one done, the flock is glad with them
function ticks(said, list) {
  said.classList.add("ticks");
  const all = [...said.querySelectorAll("ul > li")], isDone = (li) => li.classList.contains("done");
  const mark = (li, done) => { li.classList.toggle("done", done); li.setAttribute("aria-checked", String(done)); };
  const turn = async (li) => {
    const done = !isDone(li);
    mark(li, done);
    if (done) kin.beat(all.every(isDone) ? 1 : 0.3);
    if (!await vow.list_tick(list, li.dataset.item, done).catch(() => false)) mark(li, !done);
  };
  for (const li of all) {
    li.tabIndex = 0; li.setAttribute("role", "checkbox"); mark(li, isDone(li));
    li.addEventListener("click", (ev) => { if (!ev.target.closest("a") && getSelection().isCollapsed) turn(li); });
    li.addEventListener("keydown", (ev) => { if (ev.key === " " || ev.key === "Enter") { ev.preventDefault(); ev.stopPropagation(); turn(li); } });
  }
  return said;
}
// colours kin offers to pick from (ADR 0035): a row of soft round swatches under its words, forming one after another;
// a click is the choice, the whole room gliding to it at once, with no turn in between
function swatchesOf(colours) {
  const row = Blocks.el("div", "swatches");
  colours.forEach((c, i) => {
    const b = Blocks.el("button", "swatch");
    b.type = "button";
    b.style.setProperty("--c", c);
    b.style.setProperty("--i", i);
    b.setAttribute("aria-label", c);
    b.addEventListener("click", () => {
      for (const o of row.querySelectorAll(".swatch")) o.classList.toggle("picked", o === b);
      colourTo(c);
      vow.set_colour(c);
    });
    row.append(b);
  });
  return row;
}
// the flock's own settings and temper (ADR 0036). How visible and how big it is are the person's (by asking, or in
// the settings); its temper (pace, spread, curl, hidden away) the model sets when they ask, over the feeling, which
// still moves it. The page holds them and keeps them in Vow.
// how big they asked the flock to be; small while an app is in front (ADR 0056), so that however it turns it keeps within
// the foot of the window that apps leave for the composer
let flockSize = 1;
const inFront = () => document.body.classList.contains("app");
const onItsWay = () => document.body.classList.contains("coming");
const sized = () => kin.size(inFront() && !onItsWay() ? Math.min(flockSize, 1) * 0.28 : flockSize);
const SIZES = { small: 0.55, medium: 0.78, standard: 1, large: 1.35 };
const kinCanvas = document.getElementById("kin");
let flockNow = {}, flockKnown = false, feltNow = null;
function flockTo(change) {
  const keep = change.reset ? { opacity: flockNow.opacity, size: flockNow.size } : flockNow;
  // how visible or how big they want it is wanting to see it: it comes out of hiding
  const seen = change.size !== undefined || change.opacity > 0 ? { hide: undefined } : {};
  flockNow = Object.fromEntries(Object.entries({ ...keep, ...seen, ...change }).filter(([k, v]) => k !== "reset" && v !== undefined));
  flockShown();
  vow.set_flock(JSON.stringify(flockNow));
}
function flockShown() {
  const f = flockNow, hid = f.hide === true;
  kinCanvas.style.opacity = String((f.opacity ?? 100) / 100 * (hid ? 0.3 : 1));
  flockSize = (SIZES[f.size] || 1) * (hid ? 0.6 : 1);
  sized();
  if (feltNow) kin.feel(tempered(feltNow));
  document.dispatchEvent(new CustomEvent("flock"));
}
// a feeling's motion with the temper they asked for laid over it
function tempered(m) {
  const f = flockNow, hid = f.hide === true;
  return { ...m, pace: m.pace * (f.pace ?? 1) * (hid ? 0.6 : 1), wide: m.wide * (f.wide ?? 1), bend: m.bend * (f.bend ?? 1) };
}

// where things are (ADR 0036): asked where something is, the flock flies there and swarms round it, and the thing
// shows its peek; with open, a pin or cue is pulled open too. A place is one line here; a pin or cue is found by
// its words, so "my Reigate weather pin" finds the weather pin
const PLACES = {
  pins: () => pinsEl, cues: () => cuesEl, settings: () => document.getElementById("cog"),
  voice: () => document.getElementById("voice"), box: () => document.getElementById("composer"),
  thread: () => document.getElementById("thread"), observations: () => document.getElementById("footprints"),
  shelf: () => document.getElementById("nine"),
};
const PLACE_WORDS = { pin: "pins", pinned: "pins", cue: "cues", mind: "cues", setting: "settings", cog: "settings",
  gear: "settings", preferences: "settings", mic: "voice", microphone: "voice", audio: "voice", talk: "voice", speak: "voice",
  type: "box", write: "box", ask: "box", composer: "box", conversation: "thread", gist: "thread",
  observation: "observations", observed: "observations", noticed: "observations", footprints: "observations", footprint: "observations",
  apps: "shelf" };
const QUIET_WORDS = new Set(["my", "the", "a", "an", "is", "where", "show", "me", "pin", "pins", "cue", "cues", "of", "for", "in", "on", "that", "this", "one"]);
const wordsOf = (s) => String(s || "").toLowerCase().split(/[^a-z0-9°]+/).filter(Boolean);
function placeOf(said) {
  const want = wordsOf(said).filter((w) => !QUIET_WORDS.has(w));
  let best = null, most = 0;
  const things = [...pinsEl.querySelectorAll(".pin.on")].map((el) => ({ el, kind: "pin", text: el.p ? [el.p.what, el.p.value, el.p.line, el.p.ask].join(" ") : el.textContent }))
    .concat([...cuesEl.querySelectorAll(".at.on")].map((el) => ({ el, kind: "cue", text: el.textContent })));
  for (const t of things) {
    const has = new Set(wordsOf(t.text)), n = want.filter((w) => has.has(w)).length;
    if (n > most) { most = n; best = t; }
  }
  if (best) return best;
  for (const w of wordsOf(said)) {
    const name = PLACES[w] ? w : PLACE_WORDS[w];
    const el = name && PLACES[name]();
    if (el) return { el, kind: name };
  }
  return null;
}
async function pointTo(said, open) {
  const hit = placeOf(said);
  if (!hit) return;
  if (hit.kind === "cue") hit.el.scrollIntoView({ block: "nearest" });
  // a pin or cue is swarmed round its icon, so its words stay clear to read
  const r = (hit.el.querySelector(".face") || hit.el).getBoundingClientRect();
  if (!r.width || !r.height) return;
  hit.el.classList.add("pointed");
  kin.attend(r);
  await wait(open ? 1300 : 3000);
  if (document.body.classList.contains("busy") || inFront()) open = false;    // they have gone on to something else
  if (open && hit.kind === "pin") pinToMind(hit.el);
  if (open && hit.kind === "cue" && recalling !== hit.el) hit.el.click();
  if (open) document.body.classList.remove("opened");     // shown with kin's own words, which stay clear beside it
  await wait(open ? 900 : 0);
  hit.el.classList.remove("pointed");
  // then it goes back to open space, as after anything it showed
  if (kin.attending()) { kin.attend(null); aside(true); }
}

// kin's colour changes: the room glides to it, and once it has, the pins' icons are drawn again in the new grey
let inkNow = "default";
function colourTo(colour, hue) {
  if (Paint.to(colour, hue, inkNow)) setTimeout(reInk, 1700);
}

// a feeling (ADR 0028): how this moment feels to kin moves the flock (its tempo and shape) and tints the light, a
// little and slowly; with nothing fresh, kin's temperament, which is what it has felt most with this person. A flock
// that has known them longer has more birds in it.
const FEELS = {
  calm: { pace: 0.65, bend: 0.8, wide: 1.1, hue: "rgb(96 140 200)", amt: 3 },
  warm: { pace: 0.85, bend: 1, wide: 1.1, hue: "rgb(222 150 80)", amt: 4 },
  bright: { pace: 1.25, bend: 1.15, wide: 1, hue: "rgb(236 200 90)", amt: 4 },
  playful: { pace: 1.55, bend: 1.45, wide: 0.95, hue: "rgb(206 110 190)", amt: 3 },
  curious: { pace: 1.15, bend: 1.2, wide: 0.9, hue: "rgb(80 180 170)", amt: 3 },
  focused: { pace: 1, bend: 0.65, wide: 0.75, hue: "rgb(120 130 220)", amt: 2 },
  tender: { pace: 0.7, bend: 0.9, wide: 1.15, hue: "rgb(222 130 150)", amt: 3 },
  concerned: { pace: 0.8, bend: 0.75, wide: 0.85, hue: "rgb(130 120 170)", amt: 2 },
};
// how it takes their hand near it is kin's mood, shown and never said: curious comes to look, playful slips aside and wheels
// round, warm settles by it, concerned keeps a little back, focused hardly lifts its head
const HAND = {
  calm: { draws: -1.4, turns: 0.4, reach: 0.9, lasts: 700 },
  warm: { draws: 3.2, turns: 0, reach: 2.4, lasts: 2600 },
  bright: { draws: 1.6, turns: 3, reach: 1.8, lasts: 1200 },
  playful: { draws: -7, turns: 7, reach: 1.5, lasts: 900 },
  curious: { draws: 5, turns: 0.8, reach: 3.2, lasts: 2200 },
  focused: { draws: -0.8, turns: 0, reach: 0.6, lasts: 400 },
  tender: { draws: 2.4, turns: 0.5, reach: 2, lasts: 3000 },
  concerned: { draws: -4.5, turns: 0, reach: 2.4, lasts: 1500 },
};
let mood = "calm";
let grown = 0, felt = null, drewSubject = false;
// how kin's face shows each feeling, when it changes
const FACE = { calm: "calm", warm: "happy", bright: "happy", playful: "playful", curious: "curious", focused: "focused", tender: "calm", concerned: "concerned" };
async function feelNow() {
  let f = null;
  try { f = JSON.parse(await vow.feeling()); } catch (_) { return; }
  // a feeling that changed with this answer shows for a moment as a face of dots, in the open beside the words; never as kin opens,
  // when the feeling it opens with is only noted (it opens as its mark, the bank)
  if (felt !== null && f.now && f.now !== felt && FACE[f.now] && !drewSubject) {
    const [x, y] = kin.at(), place = stage.childElementCount ? openPlace() : { x, y };
    if (place) formation(Formations.face(FACE[f.now], place.x, place.y), 2400);
  }
  felt = f.now || felt || "";
  const word = f.now || f.often, m = FEELS[word] || FEELS.calm;
  mood = FEELS[word] ? word : "calm";
  const root = document.documentElement.style;
  root.setProperty("--mood", m.hue);
  root.setProperty("--mood-amt", `${f.now ? m.amt : m.amt / 2}%`);
  // the flock's settings come from Vow once, as kin opens; after that the page holds them (ADR 0036). Hiding is for now:
  // kin opening again is kin come back
  if (!flockKnown) { flockKnown = true; flockNow = { ...f.flock, hide: undefined }; flockShown(); }
  feltNow = m;
  kin.feel(tempered(m));
  inkNow = f.ink || "default";
  colourTo(f.colour || "default", m.hue);
  const want = Math.min(360, Math.round((f.days || 0) * 6));
  if (want > grown) { kin.grow(want - grown); grown = want; }
}
feelNow();

// picking something up from a gathering: it is held on to as a cue, where the flock greets it, and stays marked here
async function pickUp(it, el) {
  if (el.classList.contains("picked")) return;
  el.classList.add("picked");
  notice(el, 1600);
  await vow.cue(Number(String(it.key).slice(1)));
  keepCues();
  composing.focus({ preventScroll: true });
}

const WAKING = "Waking my model, up to a minute the first time";
let cold = false;
async function stir() {
  if (typeof vow !== "undefined" && await vow.stir()) cold = true;
}
// they chose the model on this Mac: it may start again with more room, then reads kin's own words
document.addEventListener("kin:waking", async () => {
  cold = true;
  for (let n = 0; n < 40; n++) {
    await wait(1500);
    if (JSON.parse(await vow.here()).state === "ready" && n > 1) break;
  }
  stir();
});
// secrets go to the keychain first; the turn only hears that they were kept
async function submit(title, values, secrets, photo) {
  stage.classList.add("out");
  kin.set("thinking");
  for (const s of secrets) {
    const kept = s.value ? await vow.keep_secret(s.name, s.value, s.host) : "";
    values[s.name] = kept ? `kept as ${kept}` : "not given";
  }
  const given = photo ? Number(await vow.put("photo", photo)) : 0;
  go(given ? { title, form: values, given: [{ id: given }] } : { title, form: values }, photo ? ["data:image/jpeg;base64," + photo] : []);
}

// the person's own time and part of the world, which kin plans by: {now: "2026-12-16T14:05", day: "Wednesday",
// where: "Europe/London, en-GB"}, so what it says and makes has their money, units and dates; and the time now in each
// place they name, by the clock and never in a model's head
function clock(said = "") {
  const d = new Date(), two = (n) => String(n).padStart(2, "0");
  return { now: `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}T${two(d.getHours())}:${two(d.getMinutes())}`,
           day: d.toLocaleDateString("en-GB", { weekday: "long" }),
           where: `${Intl.DateTimeFormat().resolvedOptions().timeZone}, ${navigator.language}${timesIn(said, d)}` };
}

// "; it is 04:10 on Saturday in New York" for each place in the words that has a clock of its own, four at most
function timesIn(said, now) {
  const words = ` ${said.toLowerCase().replace(/[^\p{L}]+/gu, " ")} `;
  return Intl.supportedValuesOf("timeZone").map((zone) => ({ zone, place: zone.split("/").pop().replaceAll("_", " ") }))
    .filter((z) => z.zone.includes("/") && words.includes(` ${z.place.toLowerCase()} `)).slice(0, 4)
    .map((z) => `; it is ${now.toLocaleTimeString("en-GB", { timeZone: z.zone, hour: "2-digit", minute: "2-digit" })} on ${now.toLocaleDateString("en-GB", { timeZone: z.zone, weekday: "long" })} in ${z.place}`).join("");
}

// kin speaks unasked on two events: the page opening (one thing worth saying, or nothing) and the time coming
// for something they asked for earlier (a reminder, a daily check). It never interrupts typing or work.
// something kin has to say that is no answer to what they asked last: it waits until kin is not busy, and what is on the
// screen stays, with this under it
async function tellBeside(text) {
  while (document.body.classList.contains("busy")) await wait(200);
  if (!stage.childElementCount) return present([{ type: "say", text }]);
  stage.append(Blocks.say({ type: "say", text }));
}
const free = () => !document.body.classList.contains("busy") && !composing.value;
// kin opens: one thing worth saying at this hour, else what is on its mind
const firstWords = () => unasked("opened").then(() => { if (!stage.childElementCount) { suggest(); setTimeout(tellMind, 6000); } });
// kin is left open for days, so the first sign of them on a new day is an opening too (ADR 0009). A day ends when most are
// asleep, not at midnight. With something of theirs in front it waits for the next sign
const DAY_ENDS = 4 * 60 * 60 * 1000;
const dayNow = () => new Date(Date.now() - DAY_ENDS).toDateString();
let openedOn = dayNow();
function newDay() {
  if (openedOn === dayNow() || !document.hasFocus() || !free() || stage.childElementCount || settingsOpen() || Observed.open || inFront() || withApp) return;
  openedOn = dayNow();
  firstWords();
}
addEventListener("focus", newDay);
for (const e of ["pointermove", "pointerdown"]) document.addEventListener(e, newDay, { passive: true });
async function unasked(event) {
  let blocks = [];
  try {
    blocks = JSON.parse(await vow.turn(JSON.stringify({ event, ...clock() })));
    while (blocks.length && blocks[blocks.length - 1].type === "working") {
      if (!free()) return;
      const l = blocks[blocks.length - 1];
      if (l.jobs && l.jobs.length && !(await hear(l.jobs, () => {}, () => !free(), limitOf(l)))) return;
      blocks = JSON.parse(await vow.turn(JSON.stringify({ next: true })));
    }
  } catch (_) { blocks = []; }
  // looked at again once they are drawn: what came up meanwhile, a question most of all, is never swept away
  const late = () => !free() || (event === "opened" && (stage.childElementCount || onItsWay() || inFront()));
  if (!blocks.length || late()) return;
  const drawn = await Promise.all(blocks.map(draw));
  if (late()) return;
  if (event === "opened") drawn[0].classList.add("glance");
  stage.classList.add("in");
  stage.replaceChildren(...drawn);
  stage.getBoundingClientRect();
  stage.classList.remove("in");
  aside();
  suggest();
  wake();
}
// What they might say next forms in the composer, faint and soft: their habits for this hour when the screen is
// empty, guesses at a follow-up after an answer. One at a time, slowly, above the line, so none ever reads as something
// they typed; Tab takes it. Nothing is asked until they ask.
const guessesEl = document.getElementById("guesses"), guessEl = document.getElementById("guess");
let guesses = [], which = 0, guessing = "", musing = 0, leaving = 0;
let suggesting = 0;
async function suggest(after = 0) {
  const mine = ++suggesting;
  let got = [];
  try {
    got = JSON.parse((await vow.next(clock().now, !stage.childElementCount)) || "[]");
    // guesses still to be thought of come behind whatever is asked meanwhile, which lets them go
    if (got.job) { await hear([got.job], () => {}, () => mine !== suggesting, 20000); got = JSON.parse(await vow.guessed(got.job)); }
  } catch (_) { got = []; }
  if (mine !== suggesting) return;
  guesses = got; which = 0;
  if (!composing.value) { clearTimeout(musing); musing = setTimeout(muse, after); }
}
function forget() { suggesting++; guesses = []; clearTimeout(musing); leave(); centre(); }
// how wide words are in the line, at the one size it has
function fits(text) {
  if (!lineFont) { const cs = getComputedStyle(composing); lineFont = `${cs.fontWeight} ${LINE_SIZE}px ${cs.fontFamily}`; }
  measure.font = lineFont;
  return measure.measureText(text).width;
}
// what is typed starts at the left edge, like kin's answer above it, with the person's caret under the next letter.
// Words that outgrow one line become a page of their own: wider, left-aligned, wrapping.
const composerEl = document.getElementById("composer");
// what is said back in the composer (a guess) stays on one line: cut at a word to fit, ending in an ellipsis
function oneLine(text) {
  const room = Math.max(120, (composing.clientWidth || innerWidth * 0.6) - 8);
  if (fits(text) <= room) return text;
  const words = text.split(" ");
  while (words.length > 1 && fits(`${words.join(" ")}…`) > room) words.pop();
  return `${words.join(" ").replace(/[\s,;:.\-–]+$/, "")}…`;
}
// at most once a frame, however many keys and events ask for it
function centre() { if (!centring) centring = requestAnimationFrame(() => { centring = 0; place(); }); }
function place() {
  const long = composerEl.classList.contains("long");
  // a message becomes long only when it reaches the edge, where centred and left-aligned are the same place, so
  // nothing moves as it starts to wrap; it stays the same size and in the same column
  const wide = composing.value.includes("\n") || fits(composing.value) > (long ? 0.8 : 0.99) * composing.clientWidth;
  composerEl.classList.toggle("long", wide);
  // only a long message grows, and it grows up the page from the bottom, where the composer lives, its last line
  // staying where the one-line message was
  if (wide) { composing.style.height = "auto"; composing.style.height = `${composing.scrollHeight}px`; }
  else if (composing.style.height) composing.style.height = "";
  composerEl.classList.toggle("sends", !!composing.value.trim() && !composing.disabled);
}
// the echo: what they just asked, small in the corner under the gist for as long as its answer is there, so an answer never
// stands without its question (ADR 0088). Sent from the line, the words themselves go there; asked any other way, they
// form there. More than two lines fade off until it is pointed at, and a press brings it back to the line to change
const echoEl = document.getElementById("echo");
const ECHO_GOES = 720, LINE_SIZE = 22, ECHO_SIZE = 13;
let echoed = "";
function echo(text, from = null) {
  if (text === echoed && !from) return;
  if (echoed) {
    const at = echoEl.getBoundingClientRect(), old = echoEl.cloneNode(true);
    old.removeAttribute("id");
    old.classList.add("old");
    Object.assign(old.style, { left: `${at.left}px`, top: `${at.top}px`, width: `${at.width}px` });
    document.body.append(old);
    old.animate([{ opacity: 0, ...(!stillness.matches && { filter: "blur(8px)", transform: "translateY(-8px)" }) }], { duration: 450, easing: "ease-in", fill: "forwards" }).finished.then(() => old.remove());
  }
  for (const a of echoEl.getAnimations()) a.cancel();
  threadMoves(() => { echoed = text; echoEl.textContent = text; echoEl.hidden = !text; echoEl.classList.remove("open"); });
  if (!text) return;
  echoEl.setAttribute("aria-label", `You asked: ${text}. Press to change it`);
  echoFits();
  if (stillness.matches) return;
  if (!from) { echoEl.animate([{ opacity: 0, filter: "blur(7px)", transform: "translateY(-5px)" }, {}], { duration: 800, easing: "cubic-bezier(.2, .7, .2, 1)" }); return; }
  const to = echoEl.getBoundingClientRect(), x = from.left - to.left, y = from.top + 8 - to.top, by = LINE_SIZE / ECHO_SIZE;
  echoEl.animate([{ transform: `translate(${x}px, ${y}px) scale(${by})`, color: "var(--ink)" },
    { transform: `translate(${x * 0.05}px, ${y * 0.72}px) scale(1.12)`, offset: 0.45 }, { transform: "none" }], { duration: ECHO_GOES, easing: "cubic-bezier(.5, 0, .1, 1)" });
  // they go under the answer that was there and up its side; it dims as they pass
  centreEl.animate([{}, { opacity: 0.16, offset: 0.2 }, { opacity: 0.16, offset: 0.7 }, {}], { duration: ECHO_GOES * 1.25, easing: "ease-in-out" });
  // and set off with the caret's knock
  echoEl.animate([{ translate: "0 0", rotate: "0deg", offset: 0.16 }, { translate: "-9px -5px", rotate: "-.7deg", offset: 0.38, easing: "ease-out" }, { translate: "0 0", rotate: "0deg" }], { duration: 480 });
}
// long: more than the one line it has while kin works, whose note is under it; over: more than the two it has after
function echoFits() {
  echoEl.classList.toggle("long", echoEl.scrollHeight > 22);
  echoEl.classList.toggle("over", echoEl.scrollHeight > 42);
}
addEventListener("resize", echoFits);
const echoOpens = (on) => { echoEl.style.setProperty("--all", `${echoEl.scrollHeight}px`); echoEl.classList.toggle("open", on); };
echoEl.addEventListener("pointerenter", () => echoOpens(true));
echoEl.addEventListener("pointerleave", () => echoOpens(false));
echoEl.addEventListener("focus", () => { if (echoEl.matches(":focus-visible")) echoOpens(true); });
echoEl.addEventListener("blur", () => echoOpens(false));
// pressed, it comes back down to the line, theirs to change; kin stops working on it. Words half written there are kept
// with what they said, for the arrows to bring back
echoEl.addEventListener("click", () => {
  const text = echoed, from = echoEl.getBoundingClientRect(), draft = composing.value.trim();
  if (draft) spoken.push(draft);
  if (upNext) upNext = null; else if (onIt) { stopOwn(); vow.stop_work(true).catch(() => {}); }
  echoed = "";
  threadMoves(() => { echoEl.hidden = true; });
  composing.value = text;
  composing.dispatchEvent(new Event("input"));
  composing.focus({ preventScroll: true });
  composing.setSelectionRange(text.length, text.length);
  if (stillness.matches) return;
  const to = composing.getBoundingClientRect();
  composing.animate([{ transformOrigin: "0 0", transform: `translate(${from.left - to.left}px, ${from.top - to.top - 6}px) scale(${ECHO_SIZE / LINE_SIZE})`, opacity: 0.5 }, { transformOrigin: "0 0", transform: "none", opacity: 1 }], { duration: 620, easing: "cubic-bezier(.3, 0, .15, 1)" });
});
// the lines of the thread glide to where a change leaves them, never jump
function threadMoves(change) {
  const all = [echoEl, noteEl], tops = () => all.map((e) => (e.textContent && !e.hidden ? e.offsetTop : null)), was = tops();
  change();
  if (stillness.matches) return;
  tops().forEach((top, i) => { if (top !== null && was[i] !== null && top !== was[i]) all[i].animate([{ translate: `0 ${was[i] - top}px` }, {}], { duration: 500, easing: "cubic-bezier(.3, .7, .2, 1)" }); });
}
// the gist: a few words at the top on what you and kin are on and how it is going, only while that is worth a title
// (ADR 0047): work of a few steps, or a subject stayed on. It reforms only when it changes, and leaves with the answer.
const gistEl = document.getElementById("gist");
// a gist reads as a sentence does: its first letter a capital, unless its first word has its own (iPhone, eBay)
const sentence = (s) => /^\p{Ll}[^\p{Lu}\s]*(\s|$)/u.test(s) ? s[0].toUpperCase() + s.slice(1) : s;
let gistNow = "";
function letters(text) {
  return [...text].map((ch, i) => {
    const s = document.createElement("span");
    s.textContent = ch === " " ? "\u00a0" : ch;
    s.style.setProperty("--i", i);
    s.style.setProperty("--dx", `${(Math.random() - 0.5) * 10}px`);
    s.style.setProperty("--dy", `${-3 - Math.random() * 7}px`);
    return s;
  });
}
// forming letters kept together a word at a time, so a title too long for its margin breaks between words
function inWords(some) {
  const out = [];
  let word = null;
  for (const l of some) {
    if (l.textContent === "\u00a0") { word = null; out.push(" "); continue; }
    if (!word) { word = Blocks.el("span", "word"); out.push(word); }
    word.append(l);
  }
  return out;
}
async function keepGist() {
  let g = "";
  try { g = Look.name() || sentence(((await vow.gist(Made.front() || Easel.on() || Space.on())) || "").trim()); } catch (_) { g = ""; }
  await showGist(g);
}
// something was opened or put away: what is open is the title, and with nothing left on screen there is none
const titled = () => (Look.on() || Made.front() || Easel.on() || Space.on() || stage.childElementCount ? keepGist() : showGist(""));
async function showGist(g) {
  if (withApp) g = `With ${withApp}`;   // side by side, the thread says who with
  if (g === gistNow) return;
  const had = gistNow;
  gistNow = g;
  if (had) { gistEl.classList.add("go"); await wait(700); }
  if (g !== gistNow) return;   // it changed again while the old words left
  // the new words go in before the old ones lose their dissolve, so the old never flash back
  threadMoves(() => gistEl.replaceChildren(...inWords(letters(g))));
  gistEl.classList.remove("go");
}
// a guess is kin's suggestion, not their words: beside it in the margin stands the Tab key's own mark, thin as kin's other
// icons, to say that key takes it; it goes with the words
function takeKey(i) {
  const s = document.createElement("span");
  s.className = "take";
  s.style.setProperty("--i", i);
  s.innerHTML = '<svg viewBox="0 0 24 24"><path d="M3 12h14"/><path d="m12 7 5 5-5 5"/><path d="M21 6v12"/></svg>';
  return s;
}
function spell(text, quick = !!composing.value) {
  clearTimeout(leaving);
  // one that finishes what they are typing, or that they asked for with an arrow, is there at once; one kin offers by
  // itself takes its time
  guessEl.className = quick ? "quick" : "";
  const words = letters(oneLine(text));
  guessEl.replaceChildren(...words, takeKey(words.length));
  guessing = text;
  guessesEl.classList.add("on");
}
// the guess goes the moment they type
const LEAVES = 150;
function leave() {
  guessing = "";
  if (!guessesEl.classList.contains("on")) return;
  guessesEl.classList.remove("on");
  guessEl.className = "flee";
  leaving = setTimeout(() => guessEl.replaceChildren(), LEAVES);
}
// with something in hand the next words are about that, which no guess made before it can know
function canGuess() { return !composing.value && guesses.length > 0 && !holding.length && !document.body.classList.contains("busy") && !document.body.classList.contains("asking"); }
async function muse() {
  clearTimeout(musing);
  if (!canGuess()) return;
  const turn = turns;
  // each guess dissolves before the next
  if (guessEl.childElementCount) { guessEl.classList.add("go"); await wait(700); }
  if (composing.value || !guesses.length || turn !== turns) return;
  spell(guesses[which++ % guesses.length]);
  Caret.tell(["tab", ...(guesses.length > 1 ? ["ideas"] : []), ...(spoken.length ? ["said"] : [])]);
  if (guesses.length > 1) musing = setTimeout(muse, 5200);
}
// Up and Down in an empty line go round the guesses, each there at once. The one they stop at stays: kin turns them no
// further by itself
let turns = 0;
function turnGuess(step) {
  if (!canGuess() || inFront() || settingsOpen()) return false;
  const at = guesses.indexOf(guessing), n = guesses.length;
  if (at >= 0 && n === 1) return false;
  clearTimeout(musing);
  turns++;
  which = at < 0 ? (step > 0 ? 0 : n - 1) : (at + step + n) % n;
  spell(guesses[which++], true);
  Caret.ideas(n, guesses.indexOf(guessing));
  beat();
  return true;
}
addEventListener("pointermove", (e) => { if (!inFront() && !document.body.classList.contains("busy")) kin.hand(e.clientX, e.clientY, HAND[mood]); }, { passive: true });
// it feels a press too, wherever it is
addEventListener("pointerdown", (e) => { if (!inFront()) kin.stir(e.clientX, e.clientY, 0.8); }, { passive: true });
composing.addEventListener("input", () => {
  if (composing.value.length === 1) stir();   // a model on this Mac gets ready as they begin
  clearTimeout(musing);
  going = false;
  if (!Corrected.own()) ripple();
  const typed = composing.value;
  centre();
  // the app they were just in is offered as they begin to ask to work with one
  const fit = lastApp && typed.length > 5 && typed.length < `work with ${lastApp}`.length && `work with ${lastApp}`.toLowerCase().startsWith(typed.toLowerCase()) ? `work with ${lastApp}` : "";
  if (fit && fit !== guessing) spell(fit);
  else if (!fit) leave();
  if (!typed) musing = setTimeout(muse, 900);
});
composing.addEventListener("keydown", (ev) => {
  if (ev.key === "ArrowLeft" && ev.repeat && held) { ev.preventDefault(); return; }   // not held long enough yet to go in
  letGo();
  // Return sends; Shift-Return starts a new line
  if (ev.key === "Enter" && !ev.shiftKey && !ev.isComposing) { ev.preventDefault(); composerEl.requestSubmit(); return; }
  if (ev.key === "Tab" && guessing && guessing.length > composing.value.length) {
    ev.preventDefault();
    Caret.used("tab");
    composing.value = guessing;
    composing.dispatchEvent(new Event("input"));
  }
  if (ev.shiftKey || ev.altKey || ev.metaKey || ev.ctrlKey) return;
  const idea = { ArrowUp: -1, ArrowDown: 1 }[ev.key];
  if (idea && turnGuess(idea)) ev.preventDefault();
  if (ev.key === "ArrowRight" && saying()) { ev.preventDefault(); if (!ev.repeat) sayAgain(1); }
  // a tap of Left is the one before, so it waits to see it is let go; held, it goes into the words to change them
  if (ev.key === "ArrowLeft" && saying()) { ev.preventDefault(); Caret.felt(); holds(true); }
  else if (ev.key === "ArrowLeft" && !composing.value && sayAgain(-1)) { ev.preventDefault(); holds(false); }
});
composing.addEventListener("keyup", (ev) => { if (ev.key === "ArrowLeft" && letGo()) sayAgain(-1); });
composing.addEventListener("blur", () => letGo());
// what they said since kin opened, brought back to say again or put right: from an empty line Left goes further back, and
// Right comes forward and ends at an empty line. It goes on while one of those stands as it was with the caret at its end;
// anywhere else in the words, or once they are changed, the arrows are the caret's own
const spoken = [], GOES_IN = 300;
let brought = 0, going = false, held = 0, taps = false;
const saying = () => going && composing.selectionStart === composing.value.length;
function holds(tap) {
  taps = tap;
  held = setTimeout(() => {
    held = 0;
    const before = composing.value.length - [...composing.value].pop().length;
    composing.setSelectionRange(before, before);
  }, GOES_IN);
}
// whether what was let go was a tap still to be answered
function letGo() { const tap = held && taps; clearTimeout(held); held = 0; return tap; }
function sayAgain(step) {
  if (!composing.value) brought = spoken.length;
  const next = brought + step;
  if (next < 0 || next > spoken.length) return false;
  brought = next;
  composing.value = spoken[brought] || "";
  composing.dispatchEvent(new Event("input"));
  composing.setSelectionRange(composing.value.length, composing.value.length);
  going = !!composing.value;
  Caret.used("said");
  return true;
}
// a held arrow moves the caret as it goes, not when the key is let go
for (const e of ["keydown", "keyup", "click", "focus", "blur"]) composing.addEventListener(e, centre);
document.addEventListener("selectionchange", centre);
Caret.start({ form: composerEl, box: composing, busy: working, said: () => (saying() ? { further: brought > 0 } : null) });
// each key is felt: a ripple goes from the caret through the flock. What kin does, and an arrow that turns something, is
// felt by the caret too
function ripple() { const [x, y] = Caret.at(); kin.stir(x, y, 0.35); }
function beat() { ripple(); Caret.felt(); }
addEventListener("resize", () => { centre(); aside(); if (settingsOpen()) overTabs(); alongTop(); if (micPart) micPart.p.to(...micAt()); });
// while the settings are open kin dashes into a small turning cog above their tabs, out of their way, and back out to
// open space when they close
function settingsOpen() { return document.getElementById("settings").classList.contains("on"); }
function overTabs() { const at = document.querySelector("#settings .tabs").getBoundingClientRect(); kin.dash(at.left + 32, at.top - 52); }
addEventListener("settings", () => {
  if (settingsOpen()) { kin.attend(null); kin.set("gear"); overTabs(); return; }    // a cog first: it needs less room than the flock did
  kin.set(document.body.classList.contains("busy") ? "thinking" : "resting");
  aside();
  kin.dash(...kin.at());
});

// what kin has noticed opens over the answer, or goes: the flock is quickly out of the way of the words there now
// an app opened straight from where it is kept: they pressed it, so nothing is asked of the model
async function openApp(id) {
  opens("opening");    // at the press, before the app is even read
  recede();    // the last answer goes: an app has the room to itself
  const gone = async () => { await present([{ type: "say", text: "I can't open that one." }]); gesture("shake"); };
  try { const none = await draw({ type: "show", kind: "html", doc: id }); if (none || Made.front() !== id) gone(); } catch (_) { gone(); }
  if (!Made.coming()) opens("");    // it was there already, or there is none
}
// one run where it stands on the shelf, only to have its picture taken
Shelf.on(openApp, async (id) => {
  const doc = JSON.parse((await vow.read_doc(id)) || "null"), data = JSON.parse(doc.body);
  const f = Blocks.app(data, id, await vow.app_data(id), await Page.libs(String(data.html)), "still");
  f.scene = Made.isScene(String(data.html));
  return f;
});
addEventListener("shelved", () => { if (Shelf.open) { Observed.close(); outOfMind(); aside(); } });
// an app opened may be a new one; closed, it goes back among the others
addEventListener("looked", titled);
addEventListener("front", () => { alongTop(); titled(); if (Made.front()) outOfMind(); Shelf.close(); Shelf.load(); if (Made.front()) Shelf.sit(Made.front()); else { Shelf.unsit(); Shelf.stir(); } });
addEventListener("observing", () => { if (Observed.open) Shelf.close(); outOfMind(); aside(); if (Observed.open) kin.dash(...kin.at()); });

let pointer = { x: -999, y: -999, at: 0 };
// where there is something to read or press, as it is seen now
function readable() {
  // of a long answer, only what is seen: the rest is out of sight under the composer
  const foot = document.getElementById("composer").getBoundingClientRect().top;
  const seen = [...document.querySelectorAll("#stage > *")].map((e) => { const r = e.getBoundingClientRect(); return { left: r.left, right: r.right, width: r.width, top: r.top, bottom: Math.min(r.bottom, foot) }; });
  // an answer still forming will want more of its column than its first words do: the flock is out of all of it from the start
  if (liveEl) for (const r of seen) { r.top = Math.min(r.top, threadEl.getBoundingClientRect().bottom); r.bottom = foot; }
  return [...seen, ...document.querySelectorAll("body.seeing #sight, #stage .media.whole img, #stage .media.wall .row, #stage .part-name, #strip, #composer, #guesses, #cog, #voice, #footprints, #nine, #held, #gist, #echo, #note, #settings.on .group, #cues .at.on, #pins .pin, #recall.on, .offshoot-word")].map((e) => (e instanceof Element ? e.getBoundingClientRect() : e)).filter((r) => r.width);
}
// how far a flock this wide and tall, its middle at x, y, is from there
const clearOf = (x, y, wide, tall, r) => Math.hypot(Math.max(r.left - x - wide, 0, x - wide - r.right), Math.max(r.top - y - tall, 0, y - tall - r.bottom));
// whether a straight flight from (x, y) to (u, v) passes over it
function crosses(x, y, u, v, r) {
  let from = 0, to = 1;
  for (const [at, by, low, high] of [[x, u - x, r.left, r.right], [y, v - y, r.top, r.bottom]]) {
    if (!by) { if (at < low || at > high) return false; continue; }
    const a = (low - at) / by, b = (high - at) / by;
    from = Math.max(from, Math.min(a, b)); to = Math.min(to, Math.max(a, b));
  }
  return from < to;
}
// where kin rests: well clear of any words (the answer, the thread, the composer, the settings) and of the pointer,
// anywhere in the window; now and then it drifts to another open place, so it feels alive, never parked
let opened = 0;     // when it looks again at whether its opening is over
function aside(drift = false) {
  if (kin.leaning()) return;     // it is at the seam, beside the app kin is working with
  if (kin.attending() || kin.forming()) return;   // it is showing something; it goes back to resting when it lets go
  if (Easel.works() || Space.gathers()) return;     // it is on what it is changing for them, or about to become something
  if (kin.sweeping()) return;    // it is carrying an answer away, and knows where it goes after
  if (kin.tending()) return;     // it is under a form's fields until the form goes
  sized();
  if (settingsOpen()) return;    // it is the cog in the corner until the settings close
  // as its mark it stands in the middle, whole, while there is nothing to read; then it goes to rest
  if (kin.opening() && !stage.childElementCount && !First.room()) { clearTimeout(opened); opened = setTimeout(aside, 1000); return kin.to(innerWidth / 2, innerHeight * 0.4); }
  if (Observed.open) return kin.to(innerWidth - Math.min(200, innerWidth / 5), innerHeight * 0.66);   // beside what it noticed, across from its own motes
  if (Shelf.open) return kin.to(innerWidth * 0.8, innerHeight - 66);   // under the apps, off all of them
  if (onItsWay()) return kin.to(innerWidth / 2, innerHeight * 0.42);   // an app on its way has nothing to see yet: kin stands where it will be
  // in the strip an app leaves free, halfway between their line and the window's edge, so off both
  if (inFront()) return kin.to((innerWidth + document.getElementById("composer").getBoundingClientRect().right) / 2, innerHeight - 60);
  const over = First.room();     // over the words of the first opening, in the middle, as large as there is room for
  if (over) { const [, tall] = kin.reach(); kin.size(Math.min(flockSize, (over - 90) * 0.5 / tall)); return kin.to(innerWidth / 2, over * 0.45); }
  const rects = readable();
  if (micPart) rects.push({ left: innerWidth - 170, right: innerWidth, top: 0, bottom: 180 });   // the mic's corner
  if (HAND[mood].draws < 0 && performance.now() - pointer.at < 2500) rects.push({ left: pointer.x - 90, right: pointer.x + 90, top: pointer.y - 90, bottom: pointer.y + 90 });
  const gap = (x, y, r) => Math.hypot(Math.max(r.left - x, 0, x - r.right), Math.max(r.top - y, 0, y - r.bottom));
  const [nx, ny] = kin.at(), m = 60;
  // the largest it can be and still have a place, all of it off the words; as the window's edge holds it in, its middle
  // is never nearer the edge than it is wide
  const [most, tallest] = kin.reach(), inside = (v, half, all) => all < 2 * (half + 12) ? all / 2 : Math.min(Math.max(v, half + 12), all - half - 12);
  let best = null, bestScore = -1e9;
  // room to move in first: squeezed between the words and the edge, it swings over them
  for (const [small, clear] of [[1, 28], [1, 6], [0.75, 6], [0.55, 6], [0.4, 6]]) {
    const wide = most * flockSize * small + 8, tall = tallest * flockSize * small + 8;
    for (let i = 0; i <= 14; i++) for (let j = 0; j <= 10; j++) {
      const x = inside(m + (innerWidth - 2 * m) * i / 14, wide, innerWidth), y = inside(m + (innerHeight - 2 * m) * j / 10, tall, innerHeight);
      const near = rects.length ? Math.min(...rects.map((r) => gap(x, y, r))) : 400;
      if (rects.some((r) => clearOf(x, y, wide, tall, r) < clear)) continue;   // no part of it on words
      const travel = Math.hypot(x - nx, y - ny);
      // open space counts most; a drift wants somewhere new, a nudge somewhere close
      // of two as open, the one it can reach without flying over what they are reading: a moment's crossing is better
      // than resting where there is little room
      const over = rects.some((r) => crosses(nx, ny, x, y, r)) ? 90 : 0;
      const score = Math.min(near, 260) - over + (drift ? 120 * Math.random() + 0.15 * Math.min(travel, 500) : -0.08 * travel);
      if (score > bestScore) { bestScore = score; best = [x, y]; }
    }
    if (best) { kin.size(flockSize * small); break; }
  }
  if (!best) {   // words fill the window: it draws in small, in the strip beside the composer
    kin.size(flockSize * 0.28);
    best = [innerWidth * 0.8, innerHeight - 46];
  }
  kin.to(best[0], best[1]);
}
// work is taken up where the flock is: it goes only as far as it needs to for what it becomes to be seen whole, off the
// thread, the edges and the line
const WORKS = 112;
function workHere() {
  sized();
  const room = WORKS * flockSize, side = getComputedStyle(document.querySelector("main")), [x, y] = kin.at();
  const within = (v, from, to) => (from > to ? (from + to) / 2 : Math.min(Math.max(v, from), to));
  kin.to(within(x, parseFloat(side.paddingLeft) + room, innerWidth - parseFloat(side.paddingRight) - room),
    within(y, threadEl.getBoundingClientRect().bottom + room, composerEl.getBoundingClientRect().top - room));
}
// an answer that grows or shrinks (a list filling in, a picture loading) moves kin off it once it settles
let reflow = 0;
new ResizeObserver(() => {
  clearTimeout(reflow);
  reflow = setTimeout(() => { if (!document.body.classList.contains("busy")) aside(); }, 300);
}).observe(stage);
// words settle after the flock has: it looks again, and moves off any it lies over
setInterval(() => {
  if (document.body.classList.contains("busy") || document.hidden || inFront()) return;
  const { x, y, wide, tall } = kin.body(), [ax, ay] = kin.at();
  if (Math.hypot(x - ax, y - ay) > 160) return;   // on its way somewhere
  if (readable().some((r) => clearOf(x, y, wide, tall, r) < 1)) aside();
}, 1500);
// now and then, while kin is not working and the pointer is still, it drifts somewhere else that is open
setInterval(() => {
  if (!document.body.classList.contains("busy") && performance.now() - pointer.at > 4000) aside(true);
}, 45000);
addEventListener("pointermove", (e) => {
  const [x, y] = kin.at();
  const was = pointer;
  pointer = { x: e.clientX, y: e.clientY, at: performance.now() };
  // the pointer coming close moves kin gently out of its way
  if (!document.body.classList.contains("busy") && Math.hypot(e.clientX - x, e.clientY - y) < 90 && performance.now() - was.at > 120) aside();
}, { passive: true });

if (typeof vow !== "undefined") {
  // the Mac's calendar, contacts and reminders the person turned on: read now and every quarter hour (ADR 0019)
  const keepUp = () => vow.mac_sync().catch(() => {});
  keepUp(); setInterval(keepUp, 15 * 60 * 1000);
  firstWords();
  setInterval(() => { if (free()) unasked("tick"); keepCues(); }, 60000);
}

// opened as a plain page, there are no doors to call
if (typeof vow === "undefined") {
  stage.replaceChildren(Blocks.say({ text: "Open kin as an app: vowc run main.vow --app" }));
  composing.disabled = true;
}

// the past recedes: Esc, or a few quiet minutes, fades the answer away and leaves the composer. Nothing is
// lost; what was made stays in the store and can be asked for again.
const RECEDE = 4 * 60 * 1000;
let idle = 0;
// while kin is still making something, in front or along the top, what it said stays: what comes of it opens over those words
function untouched() { if (Made.busy() || underWay()) idle = setTimeout(untouched, RECEDE); else recede(); }
async function recede() {
  if (!stage.childElementCount || clearing || document.body.classList.contains("busy")) return;
  echo("");
  const was = [...stage.children];     // what goes; a question asked as it fades stays
  stage.classList.add("out");
  await wait(FADE);
  stage.classList.remove("out");
  gone(was);
  aside();
}
// what was on screen is away, and the composer is theirs; an answer that came meanwhile stays
function gone(nodes) {
  for (const n of nodes) n.remove();
  if (stage.childElementCount || document.body.classList.contains("busy")) return;
  document.body.classList.remove("asking");
  titled();
  composing.focus({ preventScroll: true });
  suggest();
}
// clearing: the person sends the answer away, with the cross beside it or Esc. The flock spreads into a wing as tall
// as the words and passes over them once, the words dissolving where it passes, then lifts off into the open middle
const SWEEP = 1000;
let clearing = false;
async function clearAnswer() {
  if (!stage.childElementCount || clearing || document.body.classList.contains("busy")) return;
  if (settingsOpen() || stillness.matches) return recede();
  clearing = true;
  echo("");
  outOfMind();
  clearTimeout(forming); clearTimeout(noticing);
  const nodes = [...stage.children], all = stage.getBoundingClientRect(), seen = document.querySelector("main").getBoundingClientRect();
  const top = Math.max(all.top, seen.top), bottom = Math.min(all.bottom, seen.bottom - 100);
  stage.classList.add("swept");
  kin.set("resting");
  const swept = new Promise((over) => kin.sweep({ left: all.left, top, width: all.width, height: Math.max(0, bottom - top) }, SWEEP, [innerWidth / 2, innerHeight * 0.42], (x, way) => {
    stage.style.setProperty("--way", way > 0 ? "to right" : "to left");
    stage.style.setProperty("--front", `${way > 0 ? x - all.left : all.right - x}px`);
  }, over));
  // a window out of sight draws nothing, so the flock may never finish there
  await Promise.race([swept, wait(3 * SWEEP)]);
  gone(nodes);
  stage.classList.remove("swept");
  clearing = false;
}
document.getElementById("clear").addEventListener("click", clearAnswer);
document.getElementById("amiss").addEventListener("click", () => Made.mend());
// what is in front is left by the cross or Escape, and they are back with kin
function backToKin() { const was = inFront(); if (!Look.close() && !Easel.close() && !Space.close()) Made.close(); if (was) WayBack.known(); }
document.getElementById("shut").addEventListener("click", backToKin);
// what kin says while an app is in front stands over its foot, 54px clear of the line they type on, and the app is gone from beneath the words (--said)
new ResizeObserver(() => document.documentElement.style.setProperty("--said", `${stage.childElementCount ? stage.offsetHeight + 80 : 0}px`)).observe(stage);
// a letter typed at an app that has no use for keys is the start of something said to kin
document.addEventListener("kin:typed", (e) => {
  composing.focus({ preventScroll: true });
  composing.value += e.detail;
  composing.dispatchEvent(new Event("input", { bubbles: true }));
});
// left alone, kin loosens and fades; any sign of someone gathers it again
const LOOSEN = 8000;
let loosen = 0;
const wake = () => {
  clearTimeout(idle); idle = setTimeout(untouched, RECEDE);
  const free = () => !document.body.classList.contains("busy") && !Space.gathers();
  if (free()) kin.set("resting");
  clearTimeout(loosen); loosen = setTimeout(() => { if (free()) kin.set("idle"); }, LOOSEN);
};
wake();
for (const e of ["keydown", "pointerdown", "pointermove", "wheel"]) document.addEventListener(e, wake, { passive: true });
document.addEventListener("kin:later", recede);
// Esc while a sign-in waits gives it up: kin is told there will be no answer
// a sign-in waits for the service's answer; a click on the note (or Esc) tells kin none is coming, and the work goes on
let signing = false;
// (the app page may only talk to kin, which is busy waiting; so the browser carries the word, as it would the answer)
const giveUp = () => { if (signing) window.open("http://127.0.0.1:47321/?error=given%20up"); };
document.addEventListener("keydown", (ev) => {
  if (ev.key !== "Escape") return;
  if (Voice.live) { Voice.stop(); return; }
  giveUp();
});
document.getElementById("note").addEventListener("click", giveUp);
// an opened cue closes on Esc, or on a click anywhere but it and the cues
document.addEventListener("pointerdown", (ev) => { if (recalling && !recallEl.contains(ev.target) && !cuesEl.contains(ev.target) && !pinsEl.contains(ev.target)) outOfMind(); });
document.addEventListener("keydown", (ev) => {
  if (ev.key === "Escape" && Shelf.open) return Shelf.close();
  if (ev.key === "Escape" && Observed.open) return Observed.close();
  if (ev.key === "Escape" && recalling) return outOfMind();
  if (ev.key === "Escape" && holding.length) return release();
  if (ev.key === "Escape" && document.getElementById("settings").hidden && underWay()) return stopWork();
  if (ev.key === "Escape" && document.getElementById("settings").hidden && !composing.value) {
    // what kin said goes first, then the app in front; an Esc pressed in the app itself may be the app's own, so it never
    // closes it
    if (stage.childElementCount) clearAnswer(); else if (ev.isTrusted) backToKin();
  }
});

// typing anywhere goes to the composer, unless something else is being typed into
document.addEventListener("keydown", (ev) => {
  const t = ev.target;
  if (ev.metaKey || ev.ctrlKey || ev.altKey || ev.key.length !== 1 || composing.disabled) return;
  if (t && t.closest && t.closest("input, textarea, select, button, [contenteditable]")) return;
  if (!document.getElementById("settings").hidden) return;
  composing.focus();
});


// a key or token typed into the composer: one long word of letters and digits, or a known key prefix
const KEY_SHAPE = /^(sk-|sk_|pk_|ghp_|gho_|github_pat_|xox[abp]-|fmu1-|AKIA|AIza|ya29\.|eyJ)\S{8,}$|^(?=\S*\d)(?=\S*[a-zA-Z])[A-Za-z0-9_\-.]{32,}$/;

document.getElementById("composer").addEventListener("submit", (ev) => {
  ev.preventDefault();
  const text = composing.value.trim();
  if (!text && !holding.length) return;
  letDrawingGo();
  // a key never travels as words: it goes into the key field on screen, or nowhere
  if (KEY_SHAPE.test(text)) {
    composing.value = "";
    if (First.takes()) { First.key(text); return; }
    centre();
    const field = stage.querySelector('input[type="password"]');
    if (field) { field.value = text; field.closest("form").requestSubmit(); }
    else stage.replaceChildren(Blocks.say({ text: "That looks like a key, so it stayed here. Say what it is for and I'll ask for it safely." }));
    return;
  }
  const given = holding.filter((h) => h.id).map(({ id, made_of, name }) => ({ id, made_of, ...(name && { name }) }));
  const asked = heldEl.querySelector(".offer") && Offer.take();
  const input = { text, ...(given.length && { given }), ...(asked && { offered: asked }) };
  const pictures = holding.map((h) => h.picture).filter(Boolean);
  if (working()) {
    askNext(input, pictures);
    handOver(text, upNext.input.text);
    release();
    for (const look of [...waiters]) look(null);
    return;
  }
  handOver(text);
  release();
  go(input, pictures);
});

// Anything dropped or pasted on kin (ADR 0026): a photo, a file, a message from Mail, a card from Contacts, a link
// or some words. It is kept as what it is and held beside the composer, small and quiet, saying what it is, until the
// next words go with it. Photos are made smaller here, so what kin
// keeps is light.
const heldEl = document.getElementById("held");
let holding = [];
function release() {
  holding = [];
  Offer.over();
  heldEl.classList.remove("on");
  setTimeout(() => { if (!holding.length) { heldEl.hidden = true; heldEl.replaceChildren(); } }, FADE);
  document.body.classList.remove("holding");
}
// one more thing in the hand: what is there already stays, each with its small picture, and the words say how many
function hold(id, label, thumb, picture = "") {
  const one = { id, label, picture, made_of: "" };
  forget();
  if (!holding.length) heldEl.replaceChildren(Blocks.el("span", "name", ""));
  holding.push(one);
  thumb.classList.add("arriving");
  heldEl.querySelector(".name").before(thumb);
  thumb.getBoundingClientRect();
  thumb.classList.remove("arriving");
  heldEl.querySelector(".name").textContent = holding.length === 1 ? label : `${holding[0].label} and ${holding.length - 1} more`;
  heldEl.hidden = false;
  heldEl.getBoundingClientRect();
  heldEl.classList.add("on");
  document.body.classList.add("holding");
  composing.focus({ preventScroll: true });
  return one;
}
const HANDED_MOST = 12;
async function takeAll(files) {
  for (const f of files.slice(0, Math.max(0, HANDED_MOST - holding.length))) await take(f);
  if (files.length > HANDED_MOST) { note(`I took the first ${HANDED_MOST}.`); setTimeout(() => note(""), 2600); }
}
const TEXTY = /^(text\/(?!rtf)|application\/(json|xml|csv|x-yaml))/;
async function take(file) {
  if (file.type.startsWith("image/")) {
    const url = URL.createObjectURL(file);
    const img = new Image();
    await new Promise((ok, no) => { img.onload = ok; img.onerror = no; img.src = url; });
    const k = Math.min(1, 1600 / Math.max(img.width, img.height));
    const c = document.createElement("canvas");
    c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
    c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
    const b64 = c.toDataURL("image/jpeg", 0.85).split(",")[1];
    const id = Number(await vow.put("photo", b64));
    const thumb = document.createElement("img");
    thumb.src = url; thumb.alt = "";
    const one = hold(id, file.name || "a photo", thumb, url);
    one.name = file.name;
    // the model sees one picture at a time: what this Mac reads in each goes with them when there are several
    vow.see(b64).then(came).then((r) => { if (r) one.made_of = [...(r.lines || []), ...(r.things || []).map((t) => ({ text: t.name }))].map((l) => l.text).join("; "); }).catch(() => {});
    return one;
  }
  if (TEXTY.test(file.type) || /\.(txt|md|csv|json|tsv|log|html?|ics|vcf|eml|emlx)$/i.test(file.name)) {
    if (file.size > 2e6) return note("That file is too big for me to read yet."), setTimeout(() => note(""), 2600);
    return takeWords(file.name, await file.text());
  }
  const no = (why) => { note(why); setTimeout(() => note(""), 2600); };
  // one that is worked on in its own app: kin asks, at once, whether to edit it together there
  const offer = Offer.about(file, release);
  if (file.size > 3e7) return no("That file is too big for me to read yet.");
  if (!/\.(pdf|rtf|docx?|odt|xlsx|pptx)$/i.test(file.name)) {
    const line = await offer;
    return line ? holdOffer(file.name, line) : no("I can't read that kind of file yet.");
  }
  // a document: its words are lifted out of it on this Mac, and it is held as a file of words is
  note(`Reading ${file.name}`);
  kin.set("thinking");
  const url = await new Promise((ok) => { const r = new FileReader(); r.onload = () => ok(r.result); r.readAsDataURL(file); });
  const words = await lifted(await vow.read_dropped(file.name, url.split(",")[1] || ""));
  kin.set("resting");
  if (!words) return no(`I found no words in ${file.name}.`);
  note("");
  const one = await takeWords(file.name, words), line = await offer;
  if (line && holding.length === 1 && holding[0] === one) offered(line);
  return one;
}
// kin's question stands beside what they handed over, and goes with it
function offered(line) {
  for (const old of heldEl.querySelectorAll(".offer")) old.remove();
  line.classList.add("arriving");
  heldEl.append(line);
  line.getBoundingClientRect();
  line.classList.remove("arriving");
}
// a file kin cannot read itself, but its own app can: only the question is held
function holdOffer(name, line) {
  hold(0, name, Blocks.el("span", "doc", ""));
  offered(line);
}
async function together(o) {
  note(`Opening ${o.name}`);
  const wrong = await vow.open_together(o.app, o.folder, o.name) || await workWith(o.app);
  note("");
  present([{ type: "say", text: wrong || `${o.name} is open beside me. What shall we change?` }]);
}
// the words of a document left for the reader, "" when it has none or none come
const lifted = async (n) => ((await came(n)) || {}).words || "";
// what the reader or the seer made of what was left for it, or null; the first ever on a Mac takes it most of a minute
async function came(n) {
  for (const until = Date.now() + 90000; n && Date.now() < until;) {
    const it = await vow.see_came(n);
    if (it) return JSON.parse(it);
    await new Promise((r) => setTimeout(r, 80));
  }
  return null;
}
// words that arrive without a file (a link, a dragged passage) or a file kin can read: kept as what they are
async function takeWords(name, text) {
  if (!text.trim()) return;
  const got = JSON.parse(await vow.take(name, text));
  return hold(got.id, got.label, Blocks.el("span", "doc", ""));
}
// something held over the window: the flock comes to it and opens round it, goes with it, and closes on it as it is let go
const HANDS = 76;
function reaches(ev) {
  document.body.classList.add("dragging");
  kin.form(null); kin.tend(null); kin.set("stirring");
  kin.attend({ left: ev.clientX - HANDS, top: ev.clientY - HANDS, width: 2 * HANDS, height: 2 * HANDS, open: true });
}
function handsClose(took) {
  document.body.classList.remove("dragging");
  kin.set("resting"); kin.attend(null);
  if (took) kin.beat(0.6);
  setTimeout(aside, took ? 700 : 0);
}
document.addEventListener("dragover", (ev) => { ev.preventDefault(); reaches(ev); });
document.addEventListener("dragleave", (ev) => { if (!ev.relatedTarget) handsClose(false); });
document.addEventListener("drop", (ev) => {
  handsClose(true);
  // words dropped into the composer itself are typing, not something handed over
  if (ev.target === composing && ev.dataTransfer && !ev.dataTransfer.files.length) return;
  ev.preventDefault();
  const dt = ev.dataTransfer;
  if (!dt) return;
  if (dt.files.length) return takeAll([...dt.files]);
  const link = (dt.getData("text/uri-list") || "").split("\n").find((l) => l && !l.startsWith("#"));
  takeWords("", (link || dt.getData("text/plain") || "").trim());
});
document.addEventListener("paste", (ev) => {
  const files = [...(ev.clipboardData ? ev.clipboardData.files : [])];
  if (files.length) { ev.preventDefault(); takeAll(files); return; }
  // a key given on the first opening is taken as it lands, so it is never seen in the line
  const text = ev.clipboardData ? ev.clipboardData.getData("text").trim() : "";
  if (KEY_SHAPE.test(text) && First.takes() && !settingsOpen()) { ev.preventDefault(); First.key(text); }
});

// kin starts in the middle, and the composer waits at the bottom
centre();
aside();

// the pictures an answer brings: those for the strip leave the words for the foot of the window; those for a
// moment take the middle first, then go there too; those beside or above the words stay with them. A new answer,
// or none, takes the strip away. Once pictures have come, kin swarms round them a moment so they are noticed.
const strip = document.createElement("div");
strip.id = "strip";
document.body.append(strip);
// where the top of the line they type is, up from the foot of the window: it grows as they write, and the pictures and
// the end of the answer keep clear of it
function lineTop() { document.body.style.setProperty("--line-top", `${Math.round(innerHeight - composerEl.getBoundingClientRect().top)}px`); }
new ResizeObserver(lineTop).observe(composerEl);
addEventListener("resize", lineTop);
// an answer drawn again as it forms brings the same pictures: they are noticed once
let noticed = "";
new MutationObserver(() => {
  const rows = [...stage.querySelectorAll(".media.strip, .media.moment")];
  const moment = rows.some((r) => r.dataset.placement === "moment");
  if (rows.length) {
    strip.replaceChildren(...rows.flatMap((r) => { const figs = [...r.children]; r.remove(); return figs; }));
    strip.classList.add("on");
    document.body.classList.add("pictures");
  } else {
    strip.classList.remove("on");
    document.body.classList.remove("pictures");
    setTimeout(() => { if (!strip.classList.contains("on")) strip.replaceChildren(); }, 500);
  }
  const shown = rows.length ? strip : stage.querySelector(".media");
  const which = shown ? [...shown.querySelectorAll("[data-src]")].map((e) => e.dataset.src).join(" ") : "";
  if (shown && which !== noticed) arrived(shown, moment);
  noticed = which;
}).observe(stage, { childList: true });

// when the first picture of a view has come: a moment shows it in the middle and then lets it settle; the rest
// are noticed where they are
function arrived(view, moment) {
  const go = () => {
    const first = view.querySelector("figure.in");
    if (!first) return;
    if (moment) { Look.glance(first, () => setTimeout(() => notice(view), 500)); }
    else notice(view);
  };
  // the picture marks itself as come on its own load, after this hears it
  if (view.querySelector("figure.in")) setTimeout(go, 300);
  else view.addEventListener("load", () => setTimeout(go, 300), { capture: true, once: true });
}

// work that takes time goes off on its own: a small flock splits from kin, flies up to the top edge and works there
// in the same motions, its words beside it and a cross that stops it, while the person carries on. When its work is done it waits,
// breathing; it comes home (flies back into kin and its answer forms) when they are free and nothing else is on
// screen, or when they click it (the look: offshoots)
// an ordinary answer takes kin 5 to 15 seconds (two quick choices and a step or two on the model), so only work
// that runs past half a minute goes off; an ordinary ask stays with kin and answers in place
const AWAY_AFTER = 30000;
const offshoots = new Map();
function sprout(id, word, state) {
  const label = Blocks.el("div", "offshoot-word"), back = Blocks.el("button", "back"), stop = Blocks.el("button", "stop");
  back.type = stop.type = "button";
  back.append(Blocks.el("span", "about", ""), Blocks.el("span", "doing", ""));
  stop.append(partEl.firstElementChild.cloneNode(true));
  stop.title = "Stop this"; stop.setAttribute("aria-label", "Stop this");
  label.append(back, stop);
  document.body.append(label);
  offshootSays(label, "", word);
  back.addEventListener("click", () => home(id));
  stop.addEventListener("click", () => stopAway(id));
  // its place in the row first, then the flock that flies there
  const place = { label };
  offshoots.set(id, place);
  alongTop();
  const s = Object.assign(split(state, ...place.at, { count: 150, scale: 0.25 }), { label, blocks: null, at: place.at });
  offshoots.set(id, s);
  s.c.classList.add("along");
  setTimeout(() => label.classList.add("on"), 700);
  return s;
}
// the offshoots stand in a row along the top edge, the newest nearest the corner, from the end of the thread's words to
// the corner's cross or mic, well clear of a cross that closes what they have open, and then theirs shows only under the pointer. Where the thread leaves them no room they stand in a row under it, and where that is too
// tight for words as well each is only its flock, its words showing while the pointer is on it
const ALONG = { most: 300, words: 180, face: 60 };
function alongTop() {
  const all = [...offshoots.values()];
  document.body.classList.toggle("along", all.length > 0);
  if (!all.length) return;
  const thread = threadEl.getBoundingClientRect();
  const words = Math.max(thread.left, ...[gistEl, echoEl, noteEl].filter((e) => e.textContent).map((e) => e.getBoundingClientRect().right));
  const is = (c) => document.body.classList.contains(c), closes = inFront() || !!withApp;
  const mic = is("seeing") ? 352 : is("talking") ? 112 : 0, crosses = closes ? (inFront() && withApp ? 64 : 28) + (Made.front() ? 36 : 0) : 0;
  const end = innerWidth - (closes ? (mic || 24) + crosses + 28 : mic ? mic + (is("seeing") ? 8 : 32) : 28);
  // beside the thread with their words, else under it with them, else only their flocks, beside it if they fit
  const fit = (room, each) => room >= all.length * each;
  const beside = fit(end - words - 36, ALONG.words) || (!fit(innerWidth - 56, ALONG.words) && fit(end - words - 36, ALONG.face));
  const from = beside ? words + 36 : 28, to = beside ? end : innerWidth - 28;
  const each = (to - from) / all.length, wide = each < ALONG.words ? ALONG.face : Math.min(ALONG.most, each);
  const y = beside ? 66 : thread.bottom + 44;
  document.body.style.setProperty("--along", `${Math.round(y + 40)}px`);
  all.forEach((s, i) => {
    const left = to - (all.length - i) * wide;
    s.at = [left + 26, y];
    s.label.classList.toggle("face", wide < ALONG.words);
    s.label.classList.toggle("end", left > innerWidth / 2);
    Object.assign(s.label.style, { left: `${left}px`, top: `${y}px`, width: `${wide}px` });
    if (s.p) s.p.to(...s.at);
  });
}
// how far down the thread's words come: an answer that reaches under them starts below
new ResizeObserver(() => document.documentElement.style.setProperty("--thread", `${Math.round(threadEl.getBoundingClientRect().bottom)}px`)).observe(threadEl);
const alongAgain = new ResizeObserver(() => alongTop());   // the thread's words changed, and the room beside them
for (const e of [gistEl, echoEl, noteEl]) alongAgain.observe(e);
// one leaves the row: it flies back into kin and the rest close up
function leaves(id) {
  const s = offshoots.get(id);
  offshoots.delete(id);
  // job numbers are used again, so its old wait stops now, before it can take the news of another step's job
  for (const w of [...waiters]) w(null);
  s.label.classList.remove("on");
  s.tells?.over();
  rejoin(s);
  setTimeout(() => s.label.remove(), 1400);
  alongTop();
}
// the cross: it stops at once, and kin's own thread is told the work was not done. The page takes its steps, so it has
// stopped even if the telling fails
function stopAway(id) {
  if (!offshoots.has(id)) return;
  leaves(id);
  if (id > 0) vow.stop_away(id).catch(() => {});     // an app being put right is the page's own work
}
// an offshoot's line, set as the thread is: what it is off doing, firm in ink, and under it what it is doing now;
// each part's words dissolve and form again as they change, as the gist's do
function offshootSays(label, about, doing) {
  for (const [el, words] of [[label.querySelector(".about"), about], [label.querySelector(".doing"), doing]]) {
    if (el.dataset.words === words) continue;
    el.dataset.words = words;
    const next = () => { el.classList.remove("go"); el.replaceChildren(...letters(words)); };
    if (el.childElementCount) { el.classList.add("go"); setTimeout(next, 600); } else next();
  }
}
async function awayAbout(id) {
  try { return sentence(((await vow.away_gist(id)) || "").trim()); } catch (_) { return ""; }
}
// each thing there is to say has this long in an offshoot's line, one after another: what it is doing, the part it is at, how
// much is done, how long that has taken
const EACH_FACT = 5000;
function offshootTells(s, began, atWork) {
  let about = "", step = "", from = 0, turn = -1, said = -HOLD;
  return Object.assign(tellingOf({
    line(facts) {
      if (!facts.length) return;
      const now = performance.now();
      if (now - said < HOLD) return;   // what was only just said is read first; this is asked again each second
      if (facts[0] !== step) { step = facts[0]; from = now; turn = -1; }
      // a thing keeps its words for its whole turn, however fast the work goes
      const next = Math.floor((now - from) / EACH_FACT);
      if (next === turn) return;
      turn = next; said = now;
      offshootSays(s.label, about, sentence(facts[turn % facts.length]));
    },
    moves: steadily(async (state, picture) => {
      s.p.set(state);
      const places = picture && picture !== FIDGET ? await placesFor(picture) : null;   // its ball is a fidget already
      if (atWork()) s.p.time(began, places);
    }, atWork, () => s.p.time(null)),
    beat: () => s.p.beat(0.2),
    signin: () => "Waiting for you to sign in",
    off: began,
  }), { about(words) { about = words; } });
}
// a thing being made is named above already, and until a part of it comes the model is only thinking
const plainly = (l) => (l.text && l.doing !== "make" ? l : { ...l, text: "Thinking it through" });
async function away(id, last, asked = "") {
  const s = sprout(id, "Thinking it through", moving(last.doing)), atWork = () => offshoots.get(id) === s && !s.blocks;
  const tells = offshootTells(s, Doing.began, atWork);
  s.asked = asked;
  s.tells = tells;
  let blocks = [last];
  try {
    while (blocks.length && ["working", "signin"].includes(blocks[blocks.length - 1].type)) {
      const l = blocks[blocks.length - 1];
      tells.about(await awayAbout(id));
      tells.step(plainly(l));
      if (l.type === "signin") window.open(l.url);
      if (l.jobs && l.jobs.length) {
        const heard = (m) => { if (atWork()) tells.heard(m.doing ? plainly(m) : m); };
        for (const j of l.jobs) if (news.has(j)) heard(news.get(j));   // what was heard of it while it was still with kin
        await hear(l.jobs, heard, () => offshoots.get(id) !== s, limitOf(l));
      }
      if (l.doing === "wait") await wait(TURN_AT_APP);
      if (offshoots.get(id) !== s) return;   // it joined what they just said, and works on in the middle
      blocks = JSON.parse(await vow.turn(JSON.stringify(l.type === "signin" ? { signin: true, away: id } : { next: true, away: id })));
    }
  } catch (e) {
    blocks = broke(e);
  }
  if (offshoots.get(id) !== s) return;
  const on = () => offshoots.get(id) === s;
  for (const b of blocks.filter(makes)) {
    try {
      const data = JSON.parse(JSON.parse(await vow.read_doc(b.doc)).body);
      await Made.proves({ id: b.doc, data, build: Blocks.builds(data, b.doc), on, step: (text) => { if (on()) tells.step({ type: "working", doing: "make", text, jobs: [0] }); }, heard: (m) => { if (on()) tells.heard(m); } });
    } catch (_) { /* it is tried as it opens, then */ }
  }
  if (!on()) return;
  s.blocks = blocks;
  tells.over();
  s.p.set("waiting");
  // done, it says what it was about, and under it that it is ready: a quiet way to bring it home
  const about = await awayAbout(id);
  offshootSays(s.label, about, about ? "Ready to come back" : "Ready");
  s.label.classList.add("ready");
  homeWhenFree();
}
// an app that did not open as it should is put right by an offshoot (made.js), told as any other is: the page does that work
// itself, so its number is the app's, below nothing. `after` is what the app was waiting for before it formed over the words
// it was made for: it comes back to them
function mends(app, title, after) {
  const id = -app, s = sprout(id, "Putting it right", "making"), on = () => offshoots.get(id) === s, tells = offshootTells(s, performance.now(), on);
  if (after) s.words = stage.firstElementChild;
  s.tells = tells;
  tells.about(title);
  return {
    on,
    step: (text) => { if (on()) tells.step({ type: "working", doing: "make", text, jobs: [0] }); },
    heard: (m) => { if (on()) tells.heard(m); },
    over: () => { if (on()) leaves(id); },
    ready(words) {
      s.blocks = [{ type: "show", kind: "html", doc: app }];
      tells.over();
      s.p.set("waiting");
      offshootSays(s.label, title, words);
      s.label.classList.add("ready");
      homeWhenFree();
    },
  };
}
// what they said changed what an offshoot is doing: it flies back into kin, and the work goes on in the middle
function joined(blocks) {
  for (const b of blocks.filter((x) => x.type === "joined")) {
    if (offshoots.has(b.id)) leaves(b.id);
  }
  return blocks.filter((x) => x.type !== "joined");
}
// how long work waits before it asks again for an app that other work has in hand
const TURN_AT_APP = 2000;
// whether the words an offshoot is making something for are still the answer, with nothing of theirs in front
const still = (s) => !!s.words && stage.contains(s.words) && !Made.front();
// the words a made thing opened over form again once it has gone
addEventListener("front", async () => {
  const under = !Made.front() && stage.querySelector(":scope > .under");
  if (!under) return;
  await wait(FADE);
  if (Made.front() || !under.isConnected) return;
  stage.classList.add("in");
  under.classList.remove("under");
  stage.getBoundingClientRect();
  stage.classList.remove("in");
});
// a finished offshoot comes home by itself only into an empty, quiet screen, or to the words it was made for. An app it
// made waits for the one in front to be closed: that one may still be being put right, and would go unseen
const makes = (b) => b.type === "show" && b.kind === "html";
function homeWhenFree() {
  for (const [id, s] of offshoots) {
    if (s.blocks && free() && (still(s) || !stage.childElementCount && !(Made.front() && s.blocks.some(makes))) && !signing) { home(id); return; }
  }
}
setInterval(homeWhenFree, 2000);
async function home(id) {
  const s = offshoots.get(id);
  if (!s || !s.blocks || document.body.classList.contains("busy")) return;
  document.body.classList.add("busy");
  forget();
  leaves(id);
  echo(s.asked || "");
  const opens = still(s) && s.blocks.every(makes);
  await Promise.all([id > 0 && vow.come_home(id), wait(700)]);
  Voice.news(s.blocks.filter((b) => b.type === "say").map((b) => String(b.text || "")).join("\n\n"));
  if (!opens) return present(s.blocks);
  // what was made is tried and put right behind the words, and they give way as it forms; closed, they are there again
  Made.next(async () => {
    if (!stage.contains(s.words)) return false;   // they are past it: it waits on the shelf
    stage.classList.add("out");
    await wait(FADE);
    s.words.classList.add("under");
    stage.classList.remove("out");
    return true;
  });
  for (const b of s.blocks) await draw(b);
  document.body.classList.remove("busy");
  aside();
}

// kin moves the way the work does: out on the web it reaches, reading a light passes through it, writing,
// making, learning or using what it learned it settles into a lattice, and anything else (deciding, trying
// another way) it folds and reshapes as it thinks
// what the answer drew: formed beside its words, in the largest open place there is, so both are there at once. Words this
// few leave it the middle and step back. One they asked to see is held until they move on; one kin offered itself lets go
// after a few seconds, or sooner if they move on, and is left out when there is no open place for it. The answer carries on
// meanwhile, so nothing waits on it
const OFFERED = 7000, ITS_WORDS = 140;
async function showHeld(drawn, place = null) {
  const { held: asked } = drawn, from = asks, { what, print, missing } = await drawnFrom(drawn);
  if (missing && asked) nothingOf(missing, () => asks === from);
  if (!what || (!place && !asked)) return aside();
  const across = place ? Math.min(place.room, asked ? 520 : 320) : Math.max(160, Math.min(innerWidth * 0.6, innerHeight * 0.6, 520));
  clearTimeout(forming); clearTimeout(noticing); kin.attend(null); kin.tend(null);
  stage.classList.toggle("behind", !place);
  kin.form(await Formations.picture(what, place ? place.x : innerWidth / 2, place ? place.y : innerHeight / 2, across, print));
  await (asked ? lookedOver() : Promise.race([lookedOver(), wait(OFFERED)]));
  kin.form(null);
  stage.classList.remove("behind");
  aside();
}
// what a formation is drawn from (ADR 0074), as {what, print}: as it was given, or, for a thing given by name, what kin
// finds of it: ready at once (its emoji, its mark), else its photo with the thing itself lifted off its background; a
// scene no photo shows is made as a print (ADR 0075). When nothing can be had there is nothing to form: its name in
// letters is not it, and kin hears so, to find it another way
let drawing = 0;
async function pictureOf(thing, emoji) {
  let got = JSON.parse(await vow.picture_of(thing, emoji));
  while (got.jobs) {
    await hear(got.jobs);
    got = JSON.parse(await vow.picture_came(thing, got.emoji, [...got.came, ...got.jobs]));
  }
  return got;
}
async function drawnFrom({ formation: given, thing, scene }) {
  if (scene) {
    const what = await sketched(scene);
    if (what) return { what, print: true };
    // the thing alone is all of it as often as not (a bird in flight), and then there is nothing to say
    const turn = drawing;
    if (thing) vow.thing_leaves_out(thing, scene).catch(() => true).then((part) => { if (part && turn === drawing) note(`Only the ${thing}: the rest could not be drawn just now`); });
  }
  const own = /^photo:/.test(given || "");
  if (!own && (!thing || !/^\p{Extended_Pictographic}|^$/u.test(given || ""))) return { what: given };
  const { draw, photos, whole: ready } = own ? { draw: "", photos: [given] } : await pictureOf(thing, given || "").catch(() => ({}));
  if (draw && !(photos || []).length) return { what: draw };
  let whole = "";
  for (const at of photos || []) {
    const src = await Blocks.source(at).catch(() => "");
    if (src && ready) return { what: src };
    whole = whole || src;
    const it = src && await vow.lift(src.slice(src.indexOf(",") + 1)).then(came).catch(() => null);
    if (it && it.picture) return { what: it.picture };
  }
  // nothing stands out from it (a canyon, a view): its simple picture, else the whole of the photo
  if (draw || whole || !thing) return { what: draw || whole };
  const made = await sketched(thing);
  return made ? { what: made, print: true } : { what: "", missing: thing };
}
const nothingOf = (thing, stands) => seeCame(`kin's words alone. The flock was to become ${thing}, and no true picture of it could be had there: the flock is only itself, and nothing of ${thing} is on the screen`, "", stands);
// a print made for the flock by an image model, "" when none can be. It takes a few seconds, so the flock is seen drawing
async function sketched(scene) {
  const turn = drawing, job = await vow.sketch(scene).catch(() => 0);
  if (!job) return "";
  signals("brush");
  await hear([job], () => {}, () => turn !== drawing, SKETCH_LIMIT);
  if (turn === drawing) signals("");
  return vow.sketched(job).catch(() => "");
}
const SKETCH_LIMIT = 40000;
// a picture that is the answer: it takes the middle, and its few words stand under it as its caption, the two centred
// together in the room there is. They glide back to their own place as it lets go
const CEILING = 64, UNDER = 34;
async function showAlone(drawn) {
  letDrawingGo();
  const turn = drawing, { what, print, missing } = await drawnFrom(drawn);
  if (turn !== drawing || document.body.classList.contains("busy")) return;   // they asked something else while it was found
  if (missing) { aside(); return void nothingOf(missing, () => turn === drawing); }
  if (flockNow.hide) flockTo({ hide: false });   // asked to be something, it comes out to be seen
  clearTimeout(forming); clearTimeout(noticing); kin.attend(null); kin.tend(null);
  // asked for large, it has the window: the composer steps back until a key, as the caption stands where it was
  const large = drawn.size === "large", ceiling = large ? 28 : CEILING;
  const words = stage.getBoundingClientRect(), foot = large ? innerHeight - 28 : document.getElementById("composer").getBoundingClientRect().top - 40;
  const room = foot - ceiling - UNDER - words.height, usual = Math.min(innerWidth * 0.6, room, 560);
  const dots = await Formations.picture(what, 0, 0, Math.max(160, large ? Math.min(innerWidth * 0.85, room) : drawn.size === "small" ? usual * 0.45 : usual), print);
  if (!dots.length) return aside();
  let high = 0;
  for (const [, y] of dots) high = Math.max(high, Math.abs(y));
  const top = ceiling + (room - 2 * high) / 2, x = innerWidth / 2;
  stage.style.setProperty("--under", `${Math.round(top + 2 * high + UNDER - words.top)}px`);
  stage.classList.add("caption");
  document.body.classList.toggle("large", large);
  kin.form(dots.map(([a, b]) => [a + x, b + top + high]));
  await lookedOver();
  if (turn !== drawing) return;
  letDrawingGo();
  aside();
}
// the picture there now lets go, and whatever was still being found for it is no longer wanted
function letDrawingGo() {
  drawing++;
  outOfTime();
  if (!stage.classList.contains("caption")) return;
  stage.classList.remove("caption");
  document.body.classList.remove("large");
  kin.form(null);
}
// a rhythm (ADR 0070): the flock is a ring that opens, holds and closes in time with them, the word for each beat standing
// inside it. The answer steps back to a line above, or out of the ring's way once there has been time to read it; a key, a
// click, asking anything else (aloud, say) or its last round ends it, and the answer is there again
let outOfTime = () => {};
const RING_ACROSS = 380, SHUT = 0.5, GATHER = 1600, WORD_READ = 280, MOST_READ = 8000;
const eased = (u) => 0.5 - 0.5 * Math.cos(Math.PI * Math.min(1, Math.max(0, u)));
async function keepTime({ rhythm, rounds }) {
  const words = stage.getBoundingClientRect(), foot = document.getElementById("composer").getBoundingClientRect().top;
  const across = Math.min(RING_ACROSS, innerWidth * 0.6, foot - 120), x = innerWidth / 2, y = Math.min(innerHeight / 2, foot - across / 2 - 30);
  outOfTime();
  const over = new AbortController(), end = outOfTime = () => over.abort();
  for (const e of ["keydown", "pointerdown"]) addEventListener(e, end, { capture: true, signal: over.signal });
  const until = (ms) => new Promise((go) => { const t = setTimeout(go, ms); over.signal.addEventListener("abort", () => { clearTimeout(t); go(); }, { once: true }); });
  const behind = words.bottom > y - across / 2 - 10;
  aside();
  if (behind) await until(Math.min(MOST_READ, stage.textContent.trim().split(/\s+/).length * WORD_READ));
  if (over.signal.aborted) return;
  clearTimeout(forming); clearTimeout(noticing); kin.attend(null); kin.tend(null);
  stage.classList.toggle("behind", behind);
  const word = Blocks.el("div", "beat-word"); word.setAttribute("role", "status");
  Object.assign(word.style, { left: `${x}px`, top: `${y}px` });
  document.body.append(word);
  // how open it is at the start of each beat: opening ends open, closing ends shut, a hold stays as it was left
  const ends = { opens: 1, closes: SHUT };
  let from = rhythm.some((b) => b.flock === "opens") ? SHUT : 1, to = from, at = performance.now(), ms = 1;
  kin.form(Formations.ring(x, y, across), (now) => from + (to - from) * eased((now - at) / ms));
  // it lets go of the flock as it ends, not after: what comes next may be forming already
  over.signal.addEventListener("abort", () => {
    word.classList.remove("on"); setTimeout(() => word.remove(), 700);
    kin.form(null);
    stage.classList.remove("behind");
    aside();
  }, { once: true });
  await until(GATHER);
  for (let round = 0; round < rounds && !over.signal.aborted; round++) for (const beat of rhythm) {
    if (over.signal.aborted) break;
    from = to; to = ends[beat.flock] ?? to; at = performance.now(); ms = beat.seconds * 1000;
    word.classList.remove("on");
    setTimeout(() => { if (!over.signal.aborted) { word.textContent = beat.word; word.classList.add("on"); } }, Math.min(220, ms / 4));
    await until(ms);
  }
  end();
  if (free()) suggest(1200);
}
// the words come to rest, or have had long enough to: a place beside them is only known then
async function stillWords() {
  let was = "", same = 0;
  for (let i = 0; i < 12 && same < 3; i++) {
    const { top, height } = stage.getBoundingClientRect(), now = `${Math.round(top)} ${Math.round(height)}`;
    same = now === was ? same + 1 : 0;
    was = now;
    await wait(100);
  }
}
// the largest open square beside, over or under the words, clear of the thread, the cues, the pins and the composer:
// its middle and how wide it is, or null when none would show a picture well. Of those near enough as roomy the one the flock is
// nearest, so it never crosses the words to get to another just like it
const OPEN_ENOUGH = 180, AS_ROOMY = 0.75;
function openPlace() {
  const seen = (all) => [...document.querySelectorAll(all)].map((e) => e.getBoundingClientRect()).filter((r) => r.width && r.height);
  // the words themselves, not the column they stand in: a few of them leave most of it open
  const words = seen("#stage img, #stage video, #stage canvas, #stage svg, #stage input, #stage textarea, #stage button"), m = 36;
  for (const walk = document.createTreeWalker(stage, NodeFilter.SHOW_TEXT); walk.nextNode();) {
    const r = document.createRange(); r.selectNodeContents(walk.currentNode);
    words.push(...[...r.getClientRects()].filter((b) => b.width && b.height));
  }
  if (!words.length) return null;
  const left = Math.min(...words.map((r) => r.left)), right = Math.max(...words.map((r) => r.right));
  const top = Math.min(...words.map((r) => r.top)), foot = Math.max(...words.map((r) => r.bottom));
  const from = Math.max(m, ...seen("#cues .at, #gist").map((r) => r.right + m)), to = Math.min(innerWidth - m, ...seen("#pins .pin").map((r) => r.left - m));
  const floor = Math.min(innerHeight - 90, ...seen("#composer").map((r) => r.top - m)), ceiling = 70;
  const open = [[right + m, to, ceiling, floor], [from, left - m, ceiling, floor], [left, right, ceiling, top - m], [left, right, foot + m, floor]];
  const [x, y] = kin.at(), all = open.map(([a, b, c, d]) => ({ x: (a + b) / 2, y: Math.min(Math.max((top + foot) / 2, (c + Math.min(b - a, d - c) / 2)), d - Math.min(b - a, d - c) / 2), room: Math.min(b - a, d - c) }));
  const most = Math.max(...all.map((o) => o.room)), far = (o) => Math.hypot(o.x - x, o.y - y);
  return most >= OPEN_ENOUGH ? all.filter((o) => o.room >= most * AS_ROOMY).reduce((a, b) => far(b) < far(a) ? b : a) : null;
}
// a formation they asked to see stays until they move on: a key, a click or a touch, after it has had a few seconds
// to form and be seen, and never longer than LOOKED_MAX
const LOOKED_MIN = 4000, LOOKED_MAX = 20000;
function lookedOver() {
  return new Promise((done) => {
    const from = performance.now(), evs = ["keydown", "pointerdown", "wheel"];
    const end = () => { evs.forEach((e) => removeEventListener(e, moved, true)); clearTimeout(cap); done(); };
    // Escape lets go at once; anything else only once it has been seen
    const moved = (e) => { if (e.key === "Escape" || performance.now() - from > LOOKED_MIN) end(); };
    const cap = setTimeout(end, LOOKED_MAX);
    evs.forEach((e) => addEventListener(e, moved, true));
  });
}

// the work's motion, held a moment: a step that comes quickly after another does not reshape the flock at once, so a
// run of quick steps reads as one calm piece of work, never a flicker of shapes
const HOLD = 1400;
// shows(state, picture) is how one flock shows a step; it is asked only while that flock is at work. rests is how it
// lets the last one go
function steadily(shows, atWork, rests) {
  let held = { state: "", picture: "", at: 0, next: 0 };
  const api = {
    show(state, picture = "") {
      clearTimeout(held.next);
      const wait = held.at + HOLD - performance.now();
      if (state === held.state && picture === held.picture) return;
      if (wait <= 0) { held = { state, picture, at: performance.now(), next: 0 }; shows(state, picture); return; }
      held.next = setTimeout(() => { if (atWork()) api.show(state, picture); }, wait);
    },
    begin() { clearTimeout(held.next); held = { state: "", picture: "", at: 0, next: 0 }; api.show("thinking"); held.at = 0; },   // the first thing it does is shown at once
    again() { if (held.state) shows(held.state, held.picture); },
    over() { clearTimeout(held.next); rests(); },
  };
  return api;
}

// the signal: the whole flock becomes a picture of what kin is doing now, with a knot of motes under it for each step
// finished. In an app it is the app's own mark. Each picture's places are kept, by name. While it only thinks there is
// nothing to picture, and it fidgets
const FIDGET = "fidget";
const PICTURES = { search: "search", fetch: "globe", go: "globe", launch: "screen", fill: "pencil", press: "screen", scroll: "screen", keys: "screen", read: "page", find: "page", look: "screen", mac: "screen", folder: "folder",
  put: "pencil", save: "save", make: "hammer", paint: "brush", grow: "sprout", use: "hammer", remember: "clock", wait: "glass" };
const placesOf = new Map();
async function placesFor(picture) {
  if (!placesOf.has(picture)) {
    const inApp = picture.startsWith("app:"), icon = inApp ? await iconOf(picture.slice(4)) : null, own = icon ? Formations.signalMark(icon) : [];
    placesOf.set(picture, own.length ? own : Formations.signal(inApp ? "screen" : picture));
  }
  return placesOf.get(picture);
}
let pictured = "", fidget = null;
async function signals(picture, done = Doing.done) {
  if (picture !== pictured) fidget = null;
  pictured = picture;
  if (picture === FIDGET) { fidget ||= stillness.matches ? Fidgets.still : Fidgets.next(); kin.signal(null); return kin.think(fidget, done); }
  kin.think(null);
  if (!picture) return kin.signal(null);
  const places = await placesFor(picture);
  if (pictured !== picture) return;
  kin.signal(places, done);
}

// an app on its way, shown by the flock where the app will be: its window forms; if it fails, the window cracks and
// shakes, and it goes off with an offshoot to be put right. Once it is there the flock goes to its place
const OPENS = { opening: ["making", "window"], failed: ["waiting", "broken"] };
function opens(how) {
  const [state, picture] = OPENS[how] || ["resting", ""];
  document.body.classList.toggle("coming", !!how);
  kin.set(state);
  signals(picture);
  if (how === "failed") kin.shudder(); else kin.beat(0.2);
  aside();
}

// what kin is doing now, told three ways at once: the note's words, the flock's motion and its signal. A step is told
// the moment kin has chosen it, not when it is over; while kin makes up its mind it says what about; and a wait that
// grows says how long it has been. Quick questions are answered before any of it is needed. kin's own work and each offshoot's
// are told the same way, each by its own line (given what there is to say, most telling first) and its own flock. off: when
// work that has gone off began: its time is all it has taken, and the part it is at says enough of what it is making
function tellingOf({ line, moves, beat, signin, off = 0 }) {
  const MULLS = 700, COUNTS = 10000, EVERY = 5000, IN_APP = 4000;
  // what it is waiting for when its model has said no word yet: it is there and thinking, or has not been heard from
  const WAITS = { thinking: "Thinking it through", quiet: "Waiting for the model" };
  // what kin thinks about after a step, by what the step was
  const AFTER = { search: "Going through what I found", fetch: "Going through what I read", read: "Going through what I read", folder: "Going through what is there",
    look: "Taking in what is on screen", put: "Checking it over", save: "Checking it over", make: "Checking it over", retry: "Trying another way" };
  const ACTS = ["go", "launch", "fill", "press", "scroll", "keys"];
  let text = "", part = "", soFar = "", since = performance.now(), last = "", inApp = "", first = 0, ticks = 0;
  const seconds = (ms) => { const n = Math.floor(ms / EVERY) * EVERY / 1000; return n < 60 ? `${n} s` : `${Math.floor(n / 60)} min${n % 60 ? ` ${n % 60} s` : ""}`; };
  function tell() {
    const been = performance.now() - since;
    line([off && part ? "" : text, part, soFar, text && ACTS.includes(last) && been > IN_APP ? "I wait while you use the Mac" : "", text && off ? `${seconds(performance.now() - off)} so far` : text && been >= COUNTS ? seconds(been) : ""].filter(Boolean));
  }
  function say(words) {
    if (words !== text) { text = words; part = soFar = ""; since = performance.now(); }
    clearInterval(ticks);
    if (words) ticks = setInterval(tell, 1000);
    tell();
  }
  // a step told ahead named its app; the same step coming back is still in it
  function show(doing, app = doing === last ? inApp : "") {
    last = doing; inApp = app;
    moves.show(moving(doing), app ? `app:${app}` : PICTURES[doing] || FIDGET);
  }
  function stop() { clearTimeout(first); clearInterval(ticks); }
  const api = {
    done: 0, began: performance.now(),
    begin() {
      stop();
      api.done = 0; text = part = soFar = last = ""; since = api.began = performance.now();
      moves.begin();
      first = setTimeout(() => { if (!text) { say(cold ? WAKING : "Working out what you need"); show("think"); last = ""; } }, MULLS);
    },
    // a step as it comes back from kin: waiting on something, or done
    step(b) {
      if (b.type === "signin") { say(signin(b)); return show("wait"); }
      const waits = b.jobs && b.jobs.length, thinks = b.doing === "think" || b.doing === "retry";
      if (!waits && !thinks && b.doing !== "wait") { api.done++; beat(); moves.again(); }
      if (b.doing === "think") {
        const was = last;
        if (was) say(AFTER[was] || "Working out what is next");
        show("think");
        last = was;
        return;
      }
      say(b.text || text);
      show(b.doing, b.app);
    },
    // news while it waits: what the model has chosen to do, how much is written, or its answer forming, which needs no words
    heard(m) {
      if (m.doing) { say(m.text); show(m.doing, m.app); }
      if (m.part) { part = m.part; soFar = ""; moves.show("making", PICTURES[m.like]); }
      if (m.so_far) soFar = m.so_far;
      if (m.part || m.so_far) tell();
      if (m.waits) { const from = since; say(WAITS[m.waits]); since = from; tell(); }
      if (m.saying) { stop(); say(""); moves.show("thinking"); }
    },
    over() { stop(); text = part = soFar = ""; line([]); moves.over(); },
  };
  return api;
}
const Doing = tellingOf({
  line: (facts) => note(facts.join(" · ")),
  moves: steadily((state, picture) => { kin.set(state); signals(picture); }, () => document.body.classList.contains("busy"), () => signals("")),
  beat: () => kin.beat(0.2),
  signin: (b) => `${b.text}, or click here to stop waiting`,
});

function moving(doing) {
  if (doing === "remember") return "remembering";
  if (doing === "wait") return "waiting";
  if (["search", "fetch", "go", "launch"].includes(doing)) return "reaching";
  if (["read", "find", "look", "folder", "mac", "scroll"].includes(doing)) return "reading";
  if (["put", "make", "grow", "use", "save", "fill", "press", "keys"].includes(doing)) return "making";
  return "thinking";
}

// a form kin asks with: the flock lies in lines under what is left to fill, fullest under the one being filled, and goes to
// the button once nothing is. It gathers again when the form goes, kin starts working, or something else needs showing
function tendForm() {
  const form = stage.querySelector("form.ask");
  const quiet = !form || settingsOpen() || kin.attending() || document.body.classList.contains("busy");
  const all = quiet ? [] : [...form.querySelectorAll("label")].map((l) => l.lastElementChild).filter(Boolean);
  const seen = all.map((c) => [c, c.getBoundingClientRect()]).filter(([, r]) => r.width && r.bottom > 0 && r.top < innerHeight);
  if (!seen.length) {
    if (kin.tending() && !underlined) { kin.tend(null); aside(); }
    return;
  }
  if (kin.forming()) return;
  // what is left to do: the one being filled, those still empty, and once none is, the button that sends it
  const at = document.activeElement, on = ([c]) => c === at || c.contains(at), empty = ([c]) => c.value === "";
  const left = seen.filter((s) => on(s) || empty(s)), done = !seen.some(empty);
  const send = form.querySelector("button:not([type])");
  const lines = done && send ? [[send, send.getBoundingClientRect()]] : left;
  if (lines.length) kin.tend(lines.map(([, r]) => r), lines.findIndex(on));
}
stage.addEventListener("input", tendForm);
stage.addEventListener("focusin", tendForm);
addEventListener("settings", tendForm);
stage.addEventListener("focusout", () => setTimeout(tendForm, 0));
setInterval(tendForm, 600);

// drawing the eye: kin swarms round something on the screen for a few seconds, then goes back to resting
let noticing = 0;
// a place in the open just past the names, level with one cue: the flock turns there, beside it, so
// in a full column it never crosses the things above and below
function beside(el) {
  const a = el.getBoundingClientRect();
  // clear of the names that are showing; one at rest shows none, and kin stays by the edge, off the answer
  const showing = [...cuesEl.querySelectorAll(".at.on .words")].filter((w) => Number(getComputedStyle(w).opacity) > 0.05);
  const names = Math.max(...showing.map((w) => w.querySelector(".name").getBoundingClientRect().right), a.right);
  const box = { left: names + 52, top: a.top, width: 34, height: a.height, right: names + 86, bottom: a.bottom };
  return { getBoundingClientRect: () => box };
}
// a formation (dots from formations.js) formed for a moment, when kin is free to: never while it works, attends,
// tends a form or is the cog
let forming = 0;
function formation(points, ms, sway = null, by = null) {
  if (!points || !points.length || document.body.classList.contains("busy") || kin.attending() || kin.forming() || settingsOpen()) return;
  clearTimeout(forming);
  kin.tend(null);
  kin.form(points, by, sway);
  forming = setTimeout(() => { kin.form(null); aside(); tendForm(); }, ms);
}

// the way back: with something open in front, whatever it is, the cross is how they come back to kin. Until they have left
// that way themselves a time or two, kin shows it once they have had a look round: it flies up out of its place, closes
// round the cross in a ring, presses it twice with its whole self, and goes home. Left open and quiet, it shows it once more
const WayBack = (() => {
  const LEARNT = 2, FIRST = 7000, AGAIN = 45000, SHOWN = 5200, RING = 62, KEEPS = "kin-way-back";
  const times = () => Number(localStorage.getItem(KEEPS)) || 0, marks = document.body.classList;
  let soon = 0, left = 0;
  const then = (ms) => { clearTimeout(soon); soon = setTimeout(shows, ms); };
  const free = () => !document.hidden && !onItsWay() && !marks.contains("busy") && !settingsOpen() && !Easel.works() && !(Space.on() && (Space.building() || Space.telling())) && !kin.attending() && !kin.forming() && !stage.childElementCount;
  function shows() {
    if (!inFront() || !left) return;
    if (!free()) return then(1500);
    const a = document.getElementById("shut").getBoundingClientRect(), x = a.left + a.width / 2, y = a.top + a.height / 2, from = performance.now() + 1500;
    left--; marks.add("way-back");
    // two presses, each in and out again
    formation(Formations.ring(x, y, RING), SHOWN, null, (now) => { const u = (now - from) / 900; return u > 0 && u < 2 ? 1 - 0.42 * Math.sin((u % 1) * Math.PI) ** 2 : 1; });
    setTimeout(() => marks.remove("way-back"), SHOWN);
    then(SHOWN + AGAIN);
  }
  addEventListener("front", () => { clearTimeout(soon); marks.remove("way-back"); left = inFront() && times() < LEARNT ? 2 : 0; if (left) then(FIRST); });
  return { known: () => { if (times() < LEARNT) localStorage.setItem(KEEPS, String(times() + 1)); } };
})();

// body language: a face that nods for a yes, shakes for a no, hops at good news, tips when kin cannot tell or winks. It forms, moves
// and goes, in the open beside the words
const GESTURE_FORMS = 1500, GESTURE_MS = 1500;
const GESTURES = {
  nod: { face: "happy", sway: (u) => [0, 20 * Math.sin(u * 4 * Math.PI), 0] },
  shake: { face: "concerned", sway: (u) => [24 * Math.sin(u * 5 * Math.PI), 0, 0] },
  hop: { face: "happy", sway: (u) => [0, -46 * Math.abs(Math.sin(u * 3 * Math.PI)) * (1 - 0.5 * u), 0.12 * Math.sin(u * 6 * Math.PI)] },
  tip: { face: "curious", sway: (u) => [0, 0, 0.36 * Math.sin(u * Math.PI)] },
  wink: { face: "bright", then: "playful", ms: 3200, sway: (u) => [0, 0, 0.1 * Math.sin(u * Math.PI)] },
};
function gesture(kind) {
  const g = GESTURES[kind], place = g && openPlace();
  if (!place) return;
  const from = performance.now() + GESTURE_FORMS, ms = g.ms || GESTURE_MS;
  formation(Formations.face(g.face, place.x, place.y), GESTURE_FORMS + ms + 500, (now) => { const u = (now - from) / ms; return u > 0 && u < 1 ? g.sway(u) : [0, 0, 0]; });
  // once the face is seen, one eye shuts for a moment, and opens again
  if (g.then) for (const [face, at] of [[g.then, 0.3], [g.face, 0.7]]) setTimeout(() => { if (kin.forming()) kin.form(Formations.face(face, place.x, place.y)); }, GESTURE_FORMS + ms * at);
}

// the words of an answer that settle it: the flock lies under them a while, as a pen would, then lifts off
const UNDERLINES_MS = 6500;
let underlined = 0;
function underline(said) {
  const r = linesOf(said);
  if (!r || document.body.classList.contains("busy") || kin.attending() || kin.forming() || settingsOpen() || stage.querySelector("form.ask")) return;
  clearTimeout(underlined);
  kin.tend(r);
  underlined = setTimeout(liftOff, UNDERLINES_MS);
}
function liftOff() {
  if (!underlined) return;
  clearTimeout(underlined); underlined = 0;
  if (kin.tending()) { kin.tend(null); aside(); }
}
document.querySelector("main").addEventListener("scroll", liftOff, { passive: true });
// where some words of the answer are, a box for each line they run over; null when they are not in it, or not in view
function linesOf(said) {
  const walk = document.createTreeWalker(stage, NodeFilter.SHOW_TEXT), want = said.trim().toLowerCase();
  for (let n = walk.nextNode(); want && n; n = walk.nextNode()) {
    const i = n.data.toLowerCase().indexOf(want);
    if (i < 0) continue;
    const range = document.createRange(); range.setStart(n, i); range.setEnd(n, i + want.length);
    const seen = [...range.getClientRects()].filter((r) => r.width > 4 && r.top > 0 && r.bottom < innerHeight - 90);
    // text sits high in its line's box, so the flock lies just under the letters
    return seen.length ? seen.map((r) => ({ left: r.left, top: r.top, width: r.width, height: r.height - 3 })) : null;
  }
  return null;
}

// the last seconds of a timer, counted by the flock in the open; the pin says the rest
const COUNTS_FROM = 10;
let counting = 0;
async function count(seconds) {
  if (document.body.classList.contains("busy") || document.body.classList.contains("asking") || kin.attending() || settingsOpen() || inFront() || kin.leaning()) return;
  const place = stage.childElementCount ? openPlace() : { x: innerWidth / 2, y: innerHeight * 0.42 };
  if (!place) return;
  const dots = await Formations.picture(`"${seconds}"`, place.x, place.y, seconds > 9 ? 230 : 170);
  if (kin.forming() && !counting) return;   // it is showing something else
  clearTimeout(counting);
  kin.tend(null); kin.form(dots);
  counting = setTimeout(() => { counting = 0; kin.form(null); aside(); }, 1250);
}

// the ways to keep an answer, told by the flock too: it turns in the open beside them once they are in view, settles into making
// while one saves, and forms an arrow coming down into a tray beside it when it is in their Downloads
document.addEventListener("kin:ways", async ({ detail: { what, row } }) => {
  if (document.body.classList.contains("busy") || settingsOpen()) return;
  clearTimeout(noticing); kin.attend(null);
  if (what === "saving") return kin.set("making");
  kin.set("resting");
  aside();
  if (what === "saved") await savedMark(row);
});
// the open beside the answer, level with its ways, this far out, on the side the flock is on already: it never crosses
// the words to get there. Nothing when the window is too narrow to have an open side: the tick and the note say it
function openBy(row, out) {
  const words = stage.getBoundingClientRect(), r = row.getBoundingClientRect();
  const left = kin.at()[0] < words.left + words.width / 2;
  if ((left ? words.left : innerWidth - words.right) < out + 90) return null;
  return [left ? words.left - out : words.right + out, r.top + r.height / 2];
}
async function savedMark(row) {
  const r = row.getBoundingClientRect();
  if (!r.width || r.top > innerHeight || r.bottom < 0) return;
  const spot = openBy(row, 160);
  if (!spot) return;
  const [x, y] = spot;
  formation(await Formations.matrix(Icons.svg("download"), x, Math.min(y, innerHeight - 190), 170), 3400);
}
const waysSeen = new IntersectionObserver((seen) => {
  for (const { isIntersecting, target } of seen) {
    if (!isIntersecting) continue;
    waysSeen.unobserve(target);
    // once their words have formed, unless one is already being saved
    setTimeout(() => {
      if (!target.isConnected || target.querySelector('[data-state="saving"]')) return;
      if (target.querySelector('[data-state="saved"]')) savedMark(target); else if (!kin.attending()) {
        const spot = openBy(target, 90);
        if (!spot) return;
        const [x, y] = spot, box = { left: x - 17, right: x + 17, top: y - 17, bottom: y + 17, width: 34, height: 34 };
        notice({ getBoundingClientRect: () => box }, 3200);
      }
    }, 1400);
  }
}, { threshold: 1 });

function notice(target, ms = 4200) {
  const r = target.getBoundingClientRect();
  // a formation it is holding is not left to greet something
  if (!r.width || document.body.classList.contains("busy") || kin.forming()) return;
  clearTimeout(noticing);
  kin.attend(r);
  noticing = setTimeout(() => { kin.attend(null); aside(); }, ms);
}

// what kin makes says how it is going in the thread, and waits on the maker as any work waits (made.js)
Blocks.on(hear);
Made.on((words) => { making = words; note(words); }, (jobs, onPiece, stop) => hear(jobs, onPiece, stop, MAKING_LIMIT), () => { aside(); wake(); }, tellBeside, opens, mends, () => kin.shudder());
// what an app uses of kin's is asked for as making asks (lend.js); kin doing something for it is a request like any other,
// in the words they said yes to, and its answer goes back to the app
Lend.on(Made.allow, hear, async (words) => (await go({ text: words })).filter((b) => b.type === "say").map((b) => b.text).join("\n"));
