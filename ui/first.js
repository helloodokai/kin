// The first opening (ADR 0083): kin with no model yet. It says it needs one and gives the two ways to have it: the model
// this Mac can run, or a key, pasted straight into the line at any time and never shown, said or kept as words. kin tells
// whose it is by its shape, tries it, says what it can do now, and gives a few things to begin with.
"use strict";

const First = (() => {
  const el = Blocks.el, wait = (ms) => new Promise((r) => setTimeout(r, ms));
  // the ones who give a key for a model, the one that does most first, and what each brings
  const GIVES = [["openai", "Thinks, makes pictures and talks"], ["google", "Thinks and makes pictures"], ["anthropic", "Thinks, with Claude"], ["ollama-cloud", "Thinks, and searches the web"], ["subq", "Thinks, and makes quick choices"]];
  const who = (id) => Settings.providers.find((p) => p.id === id);
  // whose key this is, by its shape: "" when it could be anyone's
  const SHAPES = [["anthropic", /^sk-ant-/], ["openai", /^sk-/], ["google", /^AIza/], ["ollama-cloud", /^[0-9a-f]{32}\.[\w-]{8,}$/]];
  const owner = (key) => (SHAPES.find(([, shape]) => shape.test(key)) || [""])[0];
  const CAN = [
    ["", "message-circle", "Think", "Answer, look things up, make you apps", ""],
    ["pictures", "image", "Make pictures", "From words, or from your photos", "Needs an OpenAI or Google key"],
    ["live", "mic", "Talk out loud", "Press the mic and speak", "Needs an OpenAI key"],
  ];
  const READ = 4600;   // what it can do is read before the things to try come
  let turn = 0;        // a newer step ends whatever an older one was still doing
  let getting = false, thinks = false, n = 0;

  // words form one after another, and whatever comes with them just after
  const words = (tag, text, cls) => { const e = el(tag, cls); e.append(...text.split(/(?<= )/).map((w) => { const s = el("span", "w", w); s.style.setProperty("--i", n++); return s; })); return e; };
  const later = (e, by = 6) => { n += by; e.classList.add("w"); e.style.setProperty("--i", n); return e; };
  function press(cls, text, does, go) {
    const b = el("button", cls); b.type = "button";
    if (does) b.append(el("span", "t", text), el("span", "d", does)); else b.textContent = text;
    b.addEventListener("click", go);
    return b;
  }
  const get = (p) => press("quiet", "Get a key", "", () => window.open(p.from));
  // one step of it, as a node for the stage; needs while it still asks for a model, and hint in the empty line
  function step(hint, needs, make) {
    n = 0;
    const box = el("div", "first");
    if (needs) box.dataset.need = "assistant";
    composing.placeholder = hint;
    box.append(...make());
    return box;
  }
  async function show(hint, needs, make) {
    const mine = turn;
    forget();
    if (stage.childElementCount) { stage.classList.add("out"); await wait(420); }
    if (mine !== turn) return false;
    document.body.classList.remove("busy");
    stage.replaceChildren(step(hint, needs, make));
    stage.classList.remove("out");
    aside(); wake();
    return true;
  }
  const on = () => !!stage.querySelector(".first") && !stage.classList.contains("out");
  // the line's hint goes with the step it belongs to
  new MutationObserver(() => { if (!stage.querySelector(".first")) composing.placeholder = ""; }).observe(stage, { childList: true });

  const keys = () => { const g = el("div", "whose"); for (const [id, does] of GIVES) { const p = who(id); if (p.from) g.append(later(el("span", "t", p.name), 3), later(el("span", "d", does), 0), later(get(p), 0)); } return g; };
  const KEPT = "No key yet? OpenAI's does the most. I keep it in this Mac's keychain.";
  function hello(b) {
    turn++; thinks = false;
    const said = b.said ? [words("h1", b.said)] : [];
    if (!b.mac) return step("paste your key here", true, () => [...said, words(b.said ? "p" : "h1", `${b.text} Paste a key below and I'll work out whose it is.`, "sub"), keys(), later(el("p", "d foot", KEPT))]);
    return step("or paste a key here", true, () => {
      const two = el("div", "two");
      two.append(later(press("", "Use this Mac", `Free, and what you say stays here. It gets ${b.mac}, ${b.size}.`, mac), 10),
        later(press("", "Use a key", "From OpenAI, Google, Anthropic or Ollama. Paste it and go.", which)));
      return [...said, words(b.said ? "p" : "h1", `${b.text} Where shall it come from?`, "sub"), two];
    });
  }
  function which() {
    turn++;
    return show("paste your key here", true, () => [words("h1", "Paste it below. I'll work out whose it is."), keys(), later(el("p", "d foot", KEPT))]);
  }

  // ---- a key ----
  function key(text, from = owner(text)) {
    turn++;
    if (from) return tried(text, from);
    return show("", !thinks, () => {
      const all = el("div", "try");
      for (const [id] of GIVES) all.append(later(press("", who(id).name, "", () => { turn++; tried(text, id); }), 3));
      return [words("h1", "Whose key is that?"), all];
    });
  }
  async function tried(text, id) {
    const mine = turn, p = who(id);
    // hidden from its first frame: dots in the line, which rise into the flock as it is tried
    forget();
    composing.value = "•".repeat(18); composing.disabled = true;
    kin.set("thinking"); kin.beat(0.5);
    const asked = vow[thinks ? "set_model_key" : "first_key"](p.key, text).catch(() => "{}");
    await show("", false, () => [words("h1", owner(text) === id ? `That's ${/^[AEIOU]/.test(p.name) ? "an" : "a"} ${p.name} key. Trying it.` : `Trying it with ${p.name}.`)]);
    const [got] = await Promise.all([asked, wait(900)]), r = JSON.parse(got);
    await composing.animate([{ opacity: 0, filter: "blur(8px)", transform: "translateY(-8px)" }], 600).finished;
    composing.value = ""; composing.disabled = false; composing.focus({ preventScroll: true }); centre();
    kin.set("resting");
    if (mine !== turn) return;
    if (!r.kept || r.said) {
      await show("paste it again here", !r.kept && !thinks, () => {
        const said = [words("h1", r.said || "I couldn't keep that key."), words("p", r.kept ? "I've kept it, for when that's put right. Or paste another below." : "I haven't kept it. Paste it again, or another.", "sub")];
        return p.from ? [...said, later(press("quiet foot", `Get a key from ${p.name}`, "", () => window.open(p.from)))] : said;
      });
      return;
    }
    await Settings.load();
    ready(r.short === "Connected" ? `${p.name} said yes. I'm ready.` : "I've kept it. I'm ready.");
  }

  // ---- this Mac ----
  async function mac() {
    turn++;
    if (await vow.get_here().catch(() => false)) { coming(true); return; }
    show("or paste a key here", false, () => [words("h1", "I couldn't start that."), later(press("quiet foot", "Try again", "", mac))]);
  }
  const waiting = () => [words("h1", "This happens only once."), Object.assign(later(el("p", "sub going")), { id: "going" }), later(el("p", "d foot", "It comes by itself, even if you close me, and I'll say when I'm ready."))];
  // it is on its way: how far it has got, in the middle while they wait there, else in the thread. Asked for by the stage
  // as kin opens, it gives the node
  function coming(now = false) {
    turn++;
    if (now) return void show("or paste a key here", false, waiting).then(follow);
    setTimeout(follow);     // once it is on the stage
    return step("or paste a key here", false, waiting);
  }
  async function follow() {
    if (getting) return;
    getting = true;
    let h = {};
    // up answers at once with the last it knew, so a failure from before is let pass while it begins
    for (let t = 0; getting; t++) {
      try { h = JSON.parse(await vow.here()); } catch (_) { h = {}; }
      if (h.state === "ready" || h.has && t > 4 || ["failed", "not_installed", "none"].includes(h.state) && t > 4) break;
      const at = document.getElementById("going");
      if (at) at.textContent = h.going || "Getting my model"; else if (free() && !on()) note(h.going || "Getting my model");
      if (free()) kin.set("reaching");
      await wait(1500);
    }
    while (getting && !free()) await wait(1000);   // never over what they are typing
    note("");
    if (!getting) return;    // a key came first
    getting = false; turn++; kin.set("resting");
    if (h.state !== "ready") { show("or paste a key here", false, () => [words("h1", h.trouble || "My model didn't come."), later(press("quiet foot", "Try again", "", mac))]); return; }
    await Settings.load();
    ready("I'm ready, and I live on this Mac.", "What you say to me stays here.");
    stir();
  }

  // ---- ready ----
  async function ready(title, and = "") {
    const mine = ++turn;
    getting = false; thinks = true; kin.beat(1);
    const lacks = CAN.filter(([need]) => need && Settings.lack(need));
    const after = [and, lacks.length ? "The rest can wait. I'll ask when you want it." : and ? "" : "That does everything."].filter(Boolean).join(" ");
    if (!await show("", false, () => {
      const all = el("ul", "can");
      for (const c of CAN) {
        const [, icon, what, does, needs] = c, no = lacks.includes(c), one = later(el("li", no ? "no" : ""), 5);
        one.innerHTML = Icons.svg(icon);   // a fixed icon
        one.append(el("span", "t", what), el("span", "d", no ? needs : does));
        all.append(one);
      }
      return [words("h1", title), all, later(el("p", "d foot", after), 8)];
    })) return;
    let some = [];
    try { some = JSON.parse(await vow.next(clock().now, true)); } catch (_) { some = []; }
    await wait(READ);
    if (mine !== turn || !on() || !free() || settingsOpen()) return;
    if (!Array.isArray(some) || !some.length) return void suggest();
    show("or ask me anything", false, () => {
      const all = el("div", "try");
      for (const ask of some) all.append(later(press("", ask, "", () => { turn++; go({ text: ask }); }), 4));
      return [words("h1", "What shall we do first?"), all];
    });
  }

  return {
    hello, coming, key,
    // whether a key typed or pasted now is for this
    takes: () => on() || !!Settings.lack("assistant"),
    // the settings gave it a model meanwhile: one still on its way to this Mac is waited for
    async met() {
      const h = JSON.parse(await vow.here());
      if (h.going) coming(true); else ready(`I'm ready. I'm thinking with ${Settings.model}.`);
    },
    // how much room there is over its words for the flock, 0 when it is not there or there is too little
    room() { const b = on() && stage.querySelector(".first").getBoundingClientRect(); return b && b.top >= 150 ? b.top : 0; },
  };
})();
