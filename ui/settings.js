// The settings: five tabs, one at a time. Providers (whose models kin may use, with the key each needs), models (which
// does what, only of the providers that are there), how kin looks, what it may reach, and its memory; above them all, which kin this is and whether a newer one is out.
// Every change is used at once. What kin still needs for something (setup.vow) is said where it is set, and here for
// the page to say when they ask for that thing.
"use strict";

const Settings = (() => {
  const $ = (id) => document.getElementById(id);
  const cog = $("cog"), panel = $("settings");
  const set = (id, text) => { $(id).textContent = text; };
  const make = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };
  const press = (id, v) => { for (const b of $(id).querySelectorAll("button")) b.setAttribute("aria-pressed", String(b.dataset.v === v)); };
  const inApp = typeof vow !== "undefined";

  // whose models kin can use: what each gives it, and where it hands out a key. key is the key's name in Vow, model
  // the prefix of its models' names; at is whether it can answer at another address
  const PROVIDERS = [
    { id: "openai", name: "OpenAI", gives: "Main model, images, live, matching by meaning", key: "openai", at: true, from: "https://platform.openai.com/api-keys" },
    { id: "anthropic", name: "Anthropic", gives: "Main model", key: "anthropic", at: true, from: "https://platform.claude.com/settings/keys" },
    { id: "google", name: "Google", gives: "Main model, images, matching by meaning", key: "google", at: true, from: "https://aistudio.google.com/apikey" },
    { id: "ollama-cloud", mark: "ollama", name: "Ollama Cloud", gives: "Main model, classification, web search", key: "ollama", at: true, from: "https://ollama.com/settings/keys" },
    { id: "subq", name: "SubQuadratic", gives: "Main model, classification", key: "subq", at: true },
    { id: "typesafe", name: "TypeSafe", gives: "Classification", key: "typesafe" },
    { id: "firecrawl", name: "Firecrawl", gives: "Web search, and pages that need a browser", key: "firecrawl", from: "https://www.firecrawl.dev/app/api-keys" },
    { id: "up", name: "Up", gives: "Main model, matching by meaning" },
    { id: "ollama", name: "Ollama", gives: "Main model, classification, matching by meaning", at: true },
  ];
  const named = (id) => PROVIDERS.find((p) => p.id === id).name;
  const providerOf = (model) => { if (/^up[:/]/.test(model)) return "up"; const p = PROVIDERS.find((x) => model.startsWith(`${x.id}:`)); return p ? p.id : model.startsWith("claude") ? "anthropic" : "openai"; };
  const LACKS = { models: ["assistant", "pictures", "quick", "live"] };

  let now = null, lists = null, here = null, open = "", said = {};
  let needs = {};

  let pressed = 0;   // how often a line of what kin knows was forgotten or brought back
  async function load() {
    if (!inApp) return;
    const from = pressed;
    now = JSON.parse(await vow.settings());
    needs = now.needs;
    show();
    dispatchEvent(new Event("needs"));
    // what its model can be asked for is learned once by itself, and looked at again whenever the settings open
    const open = panel.classList.contains("on");
    if (open || !now.thinks_known) levels();
    if (!open) return;
    reach();
    known(from);
    lookHere();
    if (performance.now() - looked > 3600000) lookNewer();
    checkKeys();
    lists = await offered();
    show();
  }
  // what a service is asked is heard of while kin does everything else, and not waited for past this
  const SERVICE_LIMIT = 15000;
  const heard = (jobs) => hear(jobs, undefined, undefined, SERVICE_LIMIT);
  // the models each provider that is there offers: {provider: names, decide}
  async function offered() {
    const jobs = JSON.parse(await vow.models_ask());
    await heard(jobs);
    return JSON.parse(await vow.models_came(JSON.stringify(jobs)));
  }
  async function standingOf(p) {
    const r = JSON.parse(await vow.key_ask(p.key));
    if (!r.job) return r;
    await heard([r.job]);
    return JSON.parse(await vow.key_came(r.job));
  }
  async function levels() {
    const job = await vow.levels_ask().catch(() => 0);
    if (job && await heard([job]).then(() => vow.levels_came(job)).catch(() => false)) { now = JSON.parse(await vow.settings()); models(); }
  }
  function show() {
    providers(); models(); looks();
    for (const b of $("s-mac").querySelectorAll("button")) b.setAttribute("aria-pressed", String(!!now.mac[b.dataset.v]));
    if (!latest && !$("s-version").textContent) set("s-version", `kin ${now.version}`);
    for (const t of tabs) t.classList.toggle("lacks", (LACKS[t.dataset.tab] || []).some((n) => needs[n].text) || (t.dataset.tab === "providers" && Object.values(stood).some((s) => s.said)));
  }

  // ---- the tabs ----
  const tabs = [...panel.querySelectorAll("[role=tab]")];
  function go(tab) {
    for (const t of tabs) {
      const on = t.dataset.tab === tab;
      t.setAttribute("aria-selected", String(on)); t.tabIndex = on ? 0 : -1;
      $(`s-${t.dataset.tab}`).hidden = !on;
    }
    panel.querySelector(".sheet").scrollTop = 0;
  }
  tabs.forEach((t, i) => {
    t.addEventListener("click", () => go(t.dataset.tab));
    t.addEventListener("keydown", (ev) => {
      const step = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[ev.key];
      if (!step) return;
      ev.preventDefault();
      const next = tabs[(i + step + tabs.length) % tabs.length];
      go(next.dataset.tab); next.focus();
    });
  });

  // ---- providers ----
  const mark = (id) => $("marks").content.querySelector(`[data-p="${id}"]`).firstElementChild.cloneNode(true);
  const isThere = (p) => p.key ? now.keys[p.key] : p.id === "up" ? !!(here && here.has) : !!(lists && (lists.ollama.length || lists.decide.ollama.length));
  // every key that is kept is tried as the settings open, so a provider says Connected only when it answered; what was
  // found stands for ten minutes, unless they ask again
  const stood = {};
  const STANDS_MS = 600000;
  const fails = (p) => !!(stood[p.id] && stood[p.id].said);
  async function checkKeys() {
    const unsure = PROVIDERS.filter((x) => x.key && now.keys[x.key] && !(stood[x.id] && performance.now() - stood[x.id].at < STANDS_MS));
    await Promise.all(unsure.map(async (p) => {
      const r = await standingOf(p).catch(() => ({}));
      if (r.short) stood[p.id] = { ...r, at: performance.now() };
      show();
    }));
  }
  function stands(p) {
    if (p.id === "up") return !here ? "" : here.going ? "On its way" : here.has ? "Connected" : here.no ? "Not for this Mac" : "Get a model";
    if (p.id === "ollama") return !lists ? "" : isThere(p) ? "Connected" : "Not running";
    return !isThere(p) ? "Add a key" : stood[p.id] ? stood[p.id].short : "Checking";
  }
  function providers() {
    if (panel.contains(document.activeElement) && document.activeElement.matches(".inside input")) return;   // never under their typing
    $("s-keyed").replaceChildren(...PROVIDERS.filter((p) => p.key).map(provider));
    $("s-local").replaceChildren(...PROVIDERS.filter((p) => !p.key).map(provider));
  }
  function provider(p) {
    const box = make("div", `provider${fails(p) ? " wrong" : isThere(p) && stands(p) !== "Checking" ? " there" : ""}`), b = make("button"), what = make("div", "what"), on = open === p.id;
    b.type = "button"; b.setAttribute("aria-expanded", String(on)); b.dataset.p = p.id;
    what.append(make("b", "", p.name), make("span", "", p.gives));
    b.append(mark(p.mark || p.id), what, make("span", "stands", stands(p)));
    b.addEventListener("click", () => { open = on ? "" : p.id; said = {}; providers(); const i = $("settings").querySelector(".inside input"); if (i) i.focus(); });
    box.append(b);
    if (on) box.append(p.id === "up" ? insideUp() : inside(p));
    return box;
  }
  const line = (...parts) => { const l = make("div", "line"); l.append(...parts); return l; };
  const quiet = (text, press) => { const b = make("button", "quiet", text); b.type = "button"; b.addEventListener("click", press); return b; };
  function field(type, label, value, keep) {
    const i = make("input");
    i.type = type; i.placeholder = label; i.value = value; i.autocomplete = "off"; i.spellcheck = false;
    i.setAttribute("aria-label", label); i.setAttribute("data-gramm", "false");
    i.addEventListener("keydown", (ev) => {
      if (ev.key === "Enter") { ev.preventDefault(); keep(); }
      if (ev.key === "Escape") { ev.stopPropagation(); open = ""; i.blur(); providers(); }
    });
    return i;
  }
  // a provider, opened: its key (saved, or a line to paste one into), and quietly its address
  function inside(p) {
    const box = make("div", "inside"), note = make("p", `note${said.wrong ? " wrong" : ""}`, said.text);
    const ways = p.from && !now.keys[p.key] ? [quiet("Get a key", () => window.open(p.from))] : [];
    note.setAttribute("role", "status");
    if (p.key && now.keys[p.key] && !said.replacing) {
      if (fails(p)) { note.textContent = stood[p.id].said; note.classList.add("wrong"); ways.push(quiet("Try it again", () => { delete stood[p.id]; said = {}; providers(); checkKeys(); })); }
      box.append(line(make("span", "", "Its key is in this Mac's keychain."), quiet("Replace", () => { said = { replacing: true }; providers(); box.isConnected || panel.querySelector(".inside input").focus(); }),
        quiet("Remove", async () => {
          box.style.opacity = ".3";
          if (!(await vow.drop_model_key(p.key))) { box.style.opacity = ""; return; }
          delete stood[p.id]; said = {}; load();
        })), note);
    } else if (p.key) {
      const save = make("button", "do", "Save");
      const keep = async () => {
        if (!i.value.trim() || save.disabled) return;
        save.disabled = i.disabled = true; note.className = "note"; note.textContent = `Trying it with ${p.name}`;
        const r = JSON.parse(await vow.set_model_key(p.key, i.value).catch(() => "{}"));
        if (r.kept) stood[p.id] = { ...r, at: performance.now() };
        said = r.kept ? { text: r.said ? "" : "Saved." } : { text: r.said || "I couldn't save that. Try again.", wrong: true, replacing: true };
        i.blur(); await load();
      };
      const i = field("password", `Paste your ${p.name} key`, "", keep);
      save.type = "button"; save.addEventListener("click", keep);
      box.append(line(i, save), note);
    } else {
      box.append(make("p", "note", isThere(p) ? "Running on this Mac. What you say to its models stays here." : "Open Ollama on this Mac and its models appear here."));
    }
    if (p.at) {
      const at = now.addresses[p.id], moved = make("p", "note");
      const keep = async () => {
        if (i.value.trim() === at.url) return;
        if (!(await vow.set_address(p.id, i.value))) { moved.textContent = "That isn't an http or https address."; return; }
        delete stood[p.id]; moved.textContent = i.value.trim() ? "Saved. I ask there from now on." : "Back to its own address."; load();
      };
      const i = field("url", at.own, at.url, keep);
      i.setAttribute("aria-label", `Where ${p.name} answers`); i.addEventListener("change", keep);
      const more = quiet("Use another address", () => { more.remove(); box.append(line(i), moved); i.focus(); });
      if (at.url) box.append(line(i), moved); else ways.push(more);
    }
    if (ways.length) { const l = make("div", "ways-in"); l.append(...ways); box.append(l); }
    return box;
  }
  // the model up keeps on this Mac (ADR 0057): there, on its way, or what getting it would mean
  function insideUp() {
    const box = make("div", "inside");
    if (!here) { box.append(make("p", "note", "Looking")); return box; }
    const why = here.going || (here.has ? "Chosen for this Mac. What you say to it stays here." : { none: "This kin came without Up, which gets the model.", small: "The best model this Mac can run is too small for me." }[here.no]
      || here.no || here.trouble || "The best this Mac can run. It's free, and what you say to it stays here.");
    const name = make("span", "", here.no ? "" : here.name);
    const get = quiet(`Get it, ${here.size}`, async () => {
      here = { ...here, going: "Getting my model", trouble: "" }; providers();
      if (!(await vow.get_here())) { here = { ...here, going: "", trouble: "I couldn't start that. Try again." }; providers(); return; }
      load();
    });
    get.className = "do";
    box.append(here.going || here.has || here.no ? line(name) : line(name, get), make("p", "note", why));
    return box;
  }
  let looking = 0;
  async function lookHere() {
    clearTimeout(looking);
    try { here = JSON.parse(await vow.here()); } catch (_) { here = { no: "none" }; }
    if (!panel.classList.contains("on")) return;
    show();
    if (here.going) looking = setTimeout(lookHere, 1500);
  }

  // ---- models: each menu holds only what is there, by whose it is ----
  const option = (value, text, off) => { const o = make("option", "", text); o.value = value; o.disabled = !!off; return o; };
  // dated snapshots (gpt-4o-2024-08-06) are left out; newest names first
  const tidy = (names) => names.filter((n) => !/-\d{4}-\d{2}-\d{2}$|-\d{8}$/.test(n)).sort().reverse();
  const groups = (all) => all.filter(([, some]) => some.length).map(([label, some]) => { const g = make("optgroup"); g.label = label; g.append(...some.map(([v, t]) => option(v, t))); return g; });
  function menu(sel, parts, value, none) {
    sel.replaceChildren(...parts);
    const has = value && [...sel.options].some((o) => o.value === value);
    if (!has) sel.prepend(option(value || "", value ? value.slice(value.indexOf(":") + 1) : none, !value));
    sel.value = value || "";
  }
  // a menu they can type in, for a list that gets long: it opens in place, every word typed narrows it (by a model's name
  // or whose it is), and leaving it without choosing puts back what was there
  function pick(id, choose) {
    const box = $(id), list = $(`${id}-list`);
    let all = [], value = "", none = "", at = 0;
    const isOpen = () => !list.hidden, shown = () => [...list.querySelectorAll("[role=option]")];
    const rest = () => { const o = all.flatMap(([, some]) => some).find(([v]) => v === value); box.value = o ? o[1] : value.slice(value.indexOf(":") + 1); box.placeholder = none; };
    function point(i) {
      const some = shown();
      at = Math.max(0, Math.min(i, some.length - 1));
      some.forEach((o, k) => o.classList.toggle("at", k === at));
      if (some[at]) { box.setAttribute("aria-activedescendant", some[at].id); if (at) some[at].scrollIntoView({ block: "nearest" }); else list.scrollTop = 0; } else box.removeAttribute("aria-activedescendant");
    }
    function draw(typed) {
      const words = typed.toLowerCase().split(/\s+/).filter(Boolean);
      let n = 0;
      const parts = all.map(([label, some]) => [label, some.filter(([, t]) => words.every((w) => `${label} ${t}`.toLowerCase().includes(w)))]).filter(([, some]) => some.length).map(([label, some]) => {
        const g = make("div"), name = make("i", "", label);
        g.setAttribute("role", "group"); g.setAttribute("aria-label", label); name.setAttribute("aria-hidden", "true");
        g.append(name, ...some.map(([v, t]) => { const o = make("div", "", t); o.id = `${id}-${n++}`; o.dataset.v = v; o.setAttribute("role", "option"); o.setAttribute("aria-selected", String(v === value)); return o; }));
        return g;
      });
      list.replaceChildren(...(parts.length ? parts : [make("p", "note", all.length ? "No model by that name." : "Looking")]));
      point(typed ? 0 : shown().findIndex((o) => o.dataset.v === value));
    }
    const typed = () => (box.dataset.typed ? box.value : "");
    function close() { list.hidden = true; delete box.dataset.typed; box.setAttribute("aria-expanded", "false"); box.removeAttribute("aria-activedescendant"); rest(); }
    function open() { if (isOpen()) return; list.hidden = false; box.setAttribute("aria-expanded", "true"); box.select(); draw(""); }
    function take(o) { if (!o) return; const v = o.dataset.v, other = v !== value; value = v; close(); if (other) choose(v); }
    box.addEventListener("click", open);
    box.addEventListener("input", () => { box.dataset.typed = "yes"; open(); draw(box.value); });
    box.addEventListener("blur", close);
    box.addEventListener("keydown", (ev) => {
      if (ev.isComposing) return;
      const step = { ArrowDown: 1, ArrowUp: -1 }[ev.key];
      if (step) { ev.preventDefault(); if (isOpen()) point(at + step); else open(); }
      else if (ev.key === "Enter") { ev.preventDefault(); if (isOpen()) take(shown()[at]); else open(); }
      else if (ev.key === "Escape" && isOpen()) { ev.stopPropagation(); close(); }
    });
    list.addEventListener("mousedown", (ev) => ev.preventDefault());    // the box keeps the keys while they press in the list
    list.addEventListener("click", (ev) => take(ev.target.closest("[role=option]")));
    return (parts, chosen, empty) => {
      const same = JSON.stringify([parts, chosen]) === JSON.stringify([all, value]);
      all = parts; value = chosen; none = empty;
      if (!isOpen()) rest(); else if (!same) { const i = at, o = shown()[i]; draw(typed()); if (o && shown()[i] && shown()[i].dataset.v === o.dataset.v) point(i); }    // never under their typing
    };
  }
  // a row whose thing can't be done yet says what it needs, and goes there
  function lacking(row, need, empty) {
    const l = needs[need], sel = $(row).querySelector("select, .pick"), old = $(row).querySelector(".needs");
    if (old) old.remove();
    sel.hidden = !!l.text && empty;
    $(row).querySelector(".what span").textContent = l.text && !(need === "assistant" && !empty) ? l.text.replace(/ in Settings, under \w+/, "") : $(row).dataset.what;
    if (sel.hidden) $(row).querySelector(".how").append(Object.assign(quiet("Open Providers", () => go("providers")), { className: "do needs" }));
  }
  for (const id of ["r-main", "r-quick", "r-pictures", "r-live"]) $(id).dataset.what = $(id).querySelector(".what span").textContent;

  function models() {
    const k = now.keys, l = lists || { decide: {} };
    const from = (id) => tidy(l[id] || []).map((n) => [`${id}:${n}`, n]);
    const main = [["On this Mac", [...(here && here.has ? [["up:best", here.name]] : []), ...from("ollama")]], ...["openai", "anthropic", "google", "ollama-cloud", "subq"].map((id) => [named(id), from(id)])].filter(([, some]) => some.length);
    const mine = needs.assistant.text ? "" : providerOf(now.name) === "up" ? "up:best" : now.name;
    mainIs(main, mine, "Choose one");
    lacking("r-main", "assistant", !main.length);
    const by = providerOf(now.name);
    // only the levels this model has (ADR 0084); one, or none, is nothing to choose
    $("r-thinking").hidden = !!needs.assistant.text || now.thinks.length < 2;
    for (const b of $("s-thinking").querySelectorAll("button")) b.hidden = !now.thinks.includes(b.dataset.v);
    press("s-thinking", now.thinking);

    const decide = (id) => (l.decide[id] || []).map((n) => [`${id}:${n}`, n]);
    menu($("s-decide"), [...groups([["SubQuadratic", k.subq ? [["subq-snap-1.3", "SubQ Snap 1.3"]] : []], ["TypeSafe", k.typesafe ? [["jev-latest", "Jev"]] : []],
      ["Ollama Cloud", k.ollama ? decide("ollama-cloud") : []], ["Ollama on this Mac", decide("ollama")]]), option("main", "The main model (slower)")], now.decide, "Choose one");
    lacking("r-quick", "quick", false);

    const paints = [...(k.google ? [["google", "Google, Nano Banana 3"]] : []), ...(k.openai ? [["openai", "OpenAI, GPT Image"]] : [])];
    menu($("s-paint"), [option("auto", "Automatic"), ...paints.map(([v, t]) => option(v, t)), option("off", "Off")], now.paint, "");
    lacking("r-pictures", "pictures", !paints.length);

    voices(now.voices, now.voice);
    lacking("r-live", "live", true);

    set("s-embed-label", `How I find what you said before that fits now. Now: ${now.embed_label}.`);
    set("s-search-label", needs.assistant.text ? "How I look things up." : `Now: ${now.search_label}.`);
    menu($("s-search"), [option("auto", "Automatic"), ...(k.firecrawl ? [option("firecrawl", "Firecrawl")] : []), ...(k.ollama ? [option("ollama", "Ollama")] : []), ...(["openai", "anthropic"].includes(by) ? [option("model", "The main model's own")] : []), option("off", "Off")], now.search, "");
    menu($("s-embed"), [option("auto", "Automatic"), ...(k.openai ? [option("openai", "OpenAI")] : []), ...(k.google ? [option("google", "Google")] : []), ...(by === "up" ? [option("up", "Up")] : []), option("mac", "Ollama on this Mac"), option("off", "Off")],
      now.embed === "up" && by !== "up" ? "auto" : now.embed, "");   // up matches only while it is the main model
  }
  // the voices kin speaks in, by kin's names for them, those with an accent under where it is from
  function voices(all, chosen) {
    const by = Map.groupBy(all, (v) => v.from), plain = by.get("") || [];
    by.delete("");
    $("s-voice").replaceChildren(...plain.map((v) => option(v.name, v.name)), ...groups([...by].map(([from, some]) => [from, some.map((v) => [v.name, v.name])])));
    $("s-voice").value = chosen;
  }
  // what they chose shows at once; kin uses it from its next call, and it goes back if that failed
  async function change(more, keep) {
    const was = now;
    now = { ...now, ...more }; models();
    if (await keep().catch(() => false)) load(); else { now = was; models(); }
  }
  const mainIs = pick("s-main", (name) => {
    const p = providerOf(name), from = providerOf(now.name);
    // to or from a model on this Mac, which rarely thinks, it goes by what the new one usually does
    const here = (by) => ["up", "ollama"].includes(by), thinking = here(p) === here(from) ? now.thinking : "";
    needs = { ...needs, assistant: { ...needs.assistant, text: "" } };
    change({ name, thinking }, async () => { const ok = await vow.set_model(name, thinking); if (ok && p === "up") document.dispatchEvent(new Event("kin:waking")); return ok; });
  });
  for (const b of $("s-thinking").querySelectorAll("button")) b.addEventListener("click", () => change({ thinking: b.dataset.v }, () => vow.set_model(now.name, b.dataset.v)));
  $("s-decide").addEventListener("change", (ev) => { const v = ev.target.value; change({ decide: v }, () => vow.set_decide(v)); });
  $("s-paint").addEventListener("change", (ev) => { const v = ev.target.value; change({ paint: v }, () => vow.set_paint(v)); });
  $("s-search").addEventListener("change", (ev) => { const v = ev.target.value; change({ search: v }, () => vow.set_search(v)); });
  $("s-embed").addEventListener("change", (ev) => { const v = ev.target.value; change({ embed: v }, () => vow.set_embed(v)); });
  $("s-voice").addEventListener("change", (ev) => { const v = ev.target.value; change({ voice: v }, () => vow.set_voice(v)); });

  // ---- how kin looks ----
  function applyTheme(theme) {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem("kin-theme", theme);
    for (const b of panel.querySelectorAll(".themes button")) b.setAttribute("aria-pressed", String(b.dataset.theme === theme));
  }
  function looks() { applyTheme(now.theme); press("s-side", now.side); sideIs(now.side); }
  for (const b of panel.querySelectorAll(".themes button")) b.addEventListener("click", () => {
    // choosing a theme gives kin's colour back to it (ADR 0035)
    applyTheme(b.dataset.theme); inkNow = "default"; Paint.to("default");
    if (now) now.theme = b.dataset.theme;
    if (inApp) { vow.set_theme(b.dataset.theme); vow.set_colour("default"); }
  });
  applyTheme(document.documentElement.dataset.theme);
  for (const b of $("s-side").querySelectorAll("button")) b.addEventListener("click", () => { press("s-side", b.dataset.v); now.side = b.dataset.v; vow.set_side(b.dataset.v); sideIs(b.dataset.v, true); });
  // the flock (ADR 0036): how much of it shows and how big it is, the same as asking kin for it
  const flockShows = () => {
    $("s-flock-o").value = String(flockNow.opacity ?? 100);
    press("s-flock-size", flockNow.size || "standard");
  };
  $("s-flock-o").addEventListener("input", () => flockTo({ opacity: Number($("s-flock-o").value) }));
  for (const b of $("s-flock-size").querySelectorAll("button")) b.addEventListener("click", () => flockTo({ size: b.dataset.v }));
  document.addEventListener("flock", flockShows);

  // ---- what kin may reach ----
  // each ability, sign-in and learned key, with what it may do; Remove turns it off for good
  async function reach() {
    const all = JSON.parse(await vow.reach());
    $("s-reach").replaceChildren(...(all.length ? all.map((r) => {
      const row = make("div", "row"), what = make("div", "what"), how = make("div", "how");
      what.append(make("b", "", r.what), make("span", "", r.may));
      how.append(quiet("Remove", async () => { row.classList.add("going"); if (await vow.turn_off(r.id)) reach(); else row.classList.remove("going"); }));
      row.append(what, how);
      return row;
    }) : [make("p", "note", "Nothing yet. When I learn to use a service, it shows here.")]));
  }
  // the Mac asks the person itself the first time kin reads one; if they say no there, kin says where to allow it
  const MAC_PANE = { calendar: "Calendars", contacts: "Contacts", reminders: "Reminders" };
  for (const b of $("s-mac").querySelectorAll("button")) b.addEventListener("click", async () => {
    const on = b.getAttribute("aria-pressed") !== "true";
    b.setAttribute("aria-pressed", String(on));
    if (!(await vow.set_mac(b.dataset.v, on))) { b.setAttribute("aria-pressed", String(!on)); return; }
    now.mac[b.dataset.v] = on;
    if (!on) return;
    set("s-mac-note", "Reading");
    const r = JSON.parse(await vow.mac_sync());
    set("s-mac-note", r.refused.includes(b.dataset.v) ? `The Mac said no. Allow kin in System Settings, Privacy & Security, ${MAC_PANE[b.dataset.v]}.`
      : "I read these and keep up with them, and never change them.");
  });

  // ---- memory: what they asked kin always to do, and what it knows about them, a line each, forgotten with one press ----
  const SHOWN = 8;   // as many as are read at a glance; the rest on a press
  const all = new Set();   // the lists opened whole
  const HOW = { told: "You told me", seen: "I saw it in your things", guessed: "My guess" };
  const day = (on) => /^\d{4}-\d\d-\d\d$/.test(on) ? `, ${new Date(`${on}T12:00`).toLocaleDateString("en-GB", { day: "numeric", month: "long", ...(on.slice(0, 4) === String(new Date().getFullYear()) ? {} : { year: "numeric" }) })}` : "";
  // `from`: how many lines had been pressed when this reading began. One pressed since keeps its way back
  async function known(from) {
    const facts = JSON.parse(await vow.known_facts());
    if (from !== pressed) return;
    list("s-rules", facts.filter((f) => f.rule), "Nothing yet. Say “from now on, when I ask for the time, give me the date too”, and I’ll keep to it.");
    list("s-facts", facts.filter((f) => !f.rule), "Nothing yet. Tell me something to remember, and it shows here.");
  }
  function list(id, facts, none) {
    const some = all.has(id) || facts.length <= SHOWN + 1 ? facts : facts.slice(0, SHOWN);
    $(id).replaceChildren(...(facts.length ? some.map(fact) : [make("p", "note", none)]));
    if (some.length < facts.length) $(id).append(quiet(`Show all ${facts.length}`, () => { all.add(id); list(id, facts, none); }));
  }
  // forgotten, its line stays where it was with the way back, until they look at the settings again
  function fact(f) {
    const row = make("div", "row"), what = make("div", "what"), how = make("div", "how");
    const says = make("span", "", `${HOW[f.from] || HOW.told}${day(f.on)}`);
    const button = quiet("Forget", () => turn(!row.classList.contains("gone")));
    const shows = (gone) => {
      row.classList.toggle("gone", gone);
      button.textContent = gone ? "Undo" : "Forget";
      button.setAttribute("aria-label", `${button.textContent}: ${f.fact}`);
      says.textContent = gone ? "Forgotten" : `${HOW[f.from] || HOW.told}${day(f.on)}`;
    };
    const turn = async (gone) => {
      pressed++;
      shows(gone);
      button.disabled = true;
      const done = await (gone ? vow.forget_fact(f.id) : vow.undo(f.id)).catch(() => false);
      button.disabled = false;
      if (!done) { shows(!gone); says.textContent = gone ? "I couldn’t forget that just now." : "I couldn’t bring that back."; }
    };
    what.append(make("b", "", f.fact), says);
    how.append(button);
    row.append(what, how);
    shows(false);
    return row;
  }

  // ---- memory: everything kin has, as files in Downloads; and an export's kin.json taken back in ----
  $("s-export").addEventListener("click", async () => {
    set("s-memory-note", "Exporting");
    const dir = await vow.export_all();
    set("s-memory-note", dir ? `Saved in your Downloads as “${dir.replace("Downloads/", "")}”.` : "I couldn't write to your Downloads.");
  });
  $("s-import").addEventListener("click", () => $("s-import-file").click());
  $("s-import-file").addEventListener("change", async (ev) => {
    const f = ev.target.files[0];
    ev.target.value = "";
    if (!f) return;
    set("s-memory-note", "Bringing it in");
    const n = await vow.import_all(await f.text());
    set("s-memory-note", n < 0 ? "That isn't a kin export: choose the kin.json inside one." : n === 0 ? "I already had all of it." : `Brought in ${n} ${n === 1 ? "thing" : "things"}.`);
  });
  // forgetting everything asks once more, then the page starts afresh
  const sure = (on) => { $("s-forget").hidden = on; $("s-forget-sure").hidden = !on; };
  $("s-forget-ask").addEventListener("click", () => sure(true));
  $("s-forget-no").addEventListener("click", () => sure(false));
  $("s-forget-go").addEventListener("click", async () => { $("s-forget-go").disabled = true; if (await vow.forget_everything()) location.reload(); else $("s-forget-go").disabled = false; });

  // ---- which kin this is, and a newer one: looked for by itself a minute after kin opens and every six hours, when
  // settings open, and on a press. One that is out is told once (kin.js), and offered here and by a mote on the cog
  // until it is here; a press installs it in the background (kin closes and opens again, knowing all it knew) ----
  let latest = "";
  let looked = -Infinity;
  async function lookNewer() {
    let u;
    looked = performance.now();
    try { const job = await vow.update_ask(); await heard([job]); u = JSON.parse(await vow.update_came(job)); } catch (_) { u = { error: "I couldn't reach GitHub" }; }
    if (!u.newer) return u;
    const fresh = latest !== u.latest;
    latest = u.latest;
    cog.classList.add("newer"); cog.title = `kin ${latest} is out`;
    set("s-version", `kin ${latest} is out`); set("s-update", "Update"); $("s-update").classList.add("go"); $("s-update").disabled = false;
    if (fresh) dispatchEvent(new CustomEvent("kin:newer", { detail: latest }));
    return u;
  }
  async function update() {
    const b = $("s-update");
    b.disabled = true; set("s-version", "Updating. I'll close and open again, knowing everything I knew");
    if (await vow.install_update().catch(() => false)) { b.textContent = ""; return true; }
    set("s-version", "I couldn't start the update"); b.disabled = false; return false;
  }
  $("s-update").addEventListener("click", async () => {
    if (latest) { update(); return; }
    const b = $("s-update");
    b.disabled = true; b.textContent = "Checking";
    const u = await lookNewer();
    if (u.newer) return;
    b.disabled = false; b.textContent = u.error ? "Try again" : "Check again";
    set("s-version", u.error || `kin ${now.version} is the latest`);
  });
  if (inApp) { setTimeout(lookNewer, 60000); setInterval(lookNewer, 6 * 3600000); }
  // Odokai's site opens in the browser, as every link does
  $("odokai").addEventListener("click", (ev) => { ev.preventDefault(); window.open("https://odok.ai"); });

  // ---- open and closed ----
  const isOpen = () => cog.getAttribute("aria-expanded") === "true";
  function toggle(on, tab = "") {
    cog.setAttribute("aria-expanded", String(on));
    // kin becomes the cog in the corner while they are open, and flows back out after (kin.js)
    queueMicrotask(() => dispatchEvent(new Event("settings")));
    if (on) {
      open = ""; said = {}; sure(false);
      go(tab || "providers");
      panel.hidden = false; panel.getBoundingClientRect(); panel.classList.add("on");
      load();
    } else {
      panel.classList.remove("on");
      setTimeout(() => { if (!panel.classList.contains("on")) panel.hidden = true; }, 420);
      const composing = $("compose");
      if (!composing.disabled && !document.body.classList.contains("asking")) composing.focus();
    }
  }
  cog.addEventListener("click", () => toggle(!isOpen()));
  document.addEventListener("keydown", (ev) => { if (ev.key === "Escape" && isOpen()) toggle(false); });

  load();
  return {
    load,
    // straight to a tab, from where kin says what it needs
    open: (tab) => toggle(true, tab),
    // what kin still needs for something (assistant, pictures, quick, live), as a block to show; null when nothing
    lack: (need) => needs[need] && needs[need].text ? needs[need] : null,
    update,
    get model() { return now && now.model; },
    providers: PROVIDERS,
    offered,
  };
})();
