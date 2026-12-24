// The cog: which provider (with its address and key), model, thinking and decision model kin runs on, web search, the Mac's stores kin may
// read, what kin can reach, keys, theme, and your memory: export, import, forgetting.
"use strict";

const Settings = (() => {
  const cog = document.getElementById("cog");
  const panel = document.getElementById("settings");
  const set = (id, text) => { document.getElementById(id).textContent = text; };

  function applyTheme(theme) {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem("kin-theme", theme);
    for (const b of panel.querySelectorAll(".themes button")) b.setAttribute("aria-pressed", String(b.dataset.theme === theme));
  }

  // what kin runs on, and what the settings would change it to
  const DEFAULTS = { openai: "gpt-6.2-sol", anthropic: "claude-sonnet-5-5", "ollama-cloud": "glm-5.3-flash", up: "best" };
  const KEYS = [["openai", "OpenAI", "for its models, making pictures, and matching by meaning"], ["anthropic", "Anthropic", "for Claude"],
    ["ollama", "Ollama", "for web search and Ollama's cloud models"], ["subq", "SubQ", "for quick choices"], ["typesafe", "TypeSafe", "for quick choices"],
    ["google", "Google", "for making pictures with Nano Banana"], ["firecrawl", "Firecrawl", "for web search, and reading pages that need a browser"]];
  let now = {}, want = {}, lists = null, have = {}, addresses = {}, moved = false, here = null;
  // the key each model provider's calls carry, by the keys' names above; Ollama on this Mac needs none
  const MODEL_KEY = { openai: "openai", anthropic: "anthropic", "ollama-cloud": "ollama" };
  // quick choices: the makers with one model for them, the key each needs, and whose model a choice is ("" is kin's own)
  const DECIDERS = { subq: "subq-snap-1.3", typesafe: "jev-latest" };
  const DECIDE_KEY = { subq: "subq", typesafe: "typesafe", "ollama-cloud": "decide" };
  const decider = (d) => !d ? "" : d.startsWith("subq-") ? "subq" : d.startsWith("jev-") ? "typesafe" : provider(d);
  const $ = (id) => document.getElementById(id);
  const press = (id, v) => { for (const b of $(id).querySelectorAll("button")) b.setAttribute("aria-pressed", String(b.dataset.v === v || b.dataset.p === v)); };
  const provider = (name) => name.startsWith("up/") ? "up" : name.startsWith("anthropic:") || name.startsWith("claude") ? "anthropic" : name.startsWith("ollama:") ? "ollama"
    : name.startsWith("ollama-cloud:") ? "ollama-cloud" : "openai";

  // stay: keep the provider and model they are looking at (after a key is saved or removed), rather than going back
  // to the one kin runs on now
  async function load(stay = false) {
    if (typeof vow === "undefined") return;
    const s = JSON.parse(await vow.settings());
    now = { provider: provider(s.name || "openai:"), model: provider(s.name || "openai:") === "up" ? "best" : s.model, thinking: s.thinking, decide: s.decide, quick: decider(s.decide) };
    if (!stay) want = { ...now };
    press("s-side", s.side); sideIs(s.side);
    press("s-search", s.search); set("s-search-label", s.search_label);
    press("s-embed", s.embed || "auto");
    press("s-paint", s.paint || "auto"); set("s-paint-label", s.paint_label || "");
    for (const b of $("s-mac").querySelectorAll("button")) b.setAttribute("aria-pressed", String(!!(s.mac && s.mac[b.dataset.v])));
    have = s.keys; addresses = s.addresses || {};
    keys();
    reach();
    applyTheme(s.theme);
    set("s-version", s.version || "");
    voices(s.voices || [{ name: "kin", from: "" }], s.voice || "kin");
    show();
    if (want.provider === "up") lookHere();
    lists = JSON.parse(await vow.models());
    show();
  }

  // the model on this Mac (ADR 0057): there, on its way, or what getting it would mean; looked at while it is chosen here
  let looking = 0;
  async function lookHere() {
    clearTimeout(looking);
    try { here = JSON.parse(await vow.here()); } catch (_) { here = { state: "none" }; }
    if (want.provider !== "up" || !panel.classList.contains("on")) return;
    show();
    if (here.going) looking = setTimeout(lookHere, 1500);
  }
  function hereRow() {
    const row = document.createElement("div"), b = document.createElement("b"), note = document.createElement("span");
    row.className = "row";
    if (!here) { note.textContent = "Looking…"; row.append(note); return row; }
    b.textContent = here.name;
    if (here.going) note.textContent = here.going;
    else if (here.has) note.textContent = "chosen for this Mac; no key, and what you say stays here";
    else if (here.no) { b.textContent = ""; note.textContent = { none: "This kin came without up, which gets the model.", small: "The best model this Mac can run is too small for kin." }[here.no] || here.no; }
    else note.textContent = here.trouble || "the best this Mac can run; free, and what you say stays here";
    row.append(b, note);
    if (!here.going && !here.has && !here.no) {
      const get = document.createElement("button"); get.className = "quiet"; get.textContent = `Get it, ${here.size}`;
      get.addEventListener("click", async () => {
        here = { ...here, going: "Getting my model", trouble: "" }; show();
        if (!(await vow.get_here())) { here = { ...here, going: "", trouble: "couldn't start that; try again" }; show(); return; }
        now = { ...now, provider: "up", model: "best" }; want = { ...want, provider: "up", model: "best" };
        looking = setTimeout(lookHere, 1500);
      });
      row.append(get);
    }
    return row;
  }

  // updates: a press checks GitHub for a newer kin; when there is one the button offers it, and a second press
  // installs it in the background (kin closes and opens again, knowing all it knew)
  const updateSaid = (text) => { $("s-update-said").hidden = !text; $("s-update-said").textContent = text; };
  $("s-update").addEventListener("click", async () => {
    const b = $("s-update");
    if (b.dataset.latest) {
      b.disabled = true;
      updateSaid(await vow.install_update().catch(() => false)
        ? "Updating. I'll close and open again when it's done, knowing everything I knew."
        : "I couldn't start the update.");
      return;
    }
    b.disabled = true; updateSaid("Checking…");
    let u;
    try { u = JSON.parse(await vow.check_update()); } catch (_) { u = { error: "I couldn't reach GitHub" }; }
    b.disabled = false;
    if (u.error) { updateSaid(u.error); return; }
    if (!u.newer) { updateSaid("This is the latest version."); return; }
    b.dataset.latest = u.latest; b.textContent = `Update to ${u.latest}`; b.classList.add("go");
    updateSaid(`kin ${u.latest} is out.`);
  });

  // Odokai's site opens in the browser, as every link does
  $("odokai").addEventListener("click", (ev) => { ev.preventDefault(); window.open("https://odok.ai"); });

  function show() {
    press("s-providers", want.provider); press("s-thinking", want.thinking);
    $("s-thinking-t").hidden = $("s-thinking").hidden = want.provider === "anthropic";
    // OpenAI's models think little at low and refuse none, so there is no off to offer
    document.querySelector('#s-thinking [data-v="off"]').hidden = want.provider === "openai";
    // dated snapshots (gpt-4o-2024-08-06) left out; newest names first
    const names = want.provider === "up" ? (here && here.has ? ["best"] : []) : lists ? lists[want.provider].filter((n) => !/-\d{4}-\d{2}-\d{2}$|-\d{8}$/.test(n) || n === want.model) : [want.model].filter(Boolean);
    $("s-models").parentElement.hidden = $("s-models").parentElement.previousElementSibling.hidden = want.provider === "up";
    want.model = offer($("s-models"), names, want.model, want.provider === "ollama" ? "Ollama isn't running, or has no models" : "Add its key below to see its models");
    quick();
    provider_();
    const changed = want.provider !== now.provider || want.model !== now.model || want.thinking !== now.thinking || want.decide !== now.decide;
    $("s-switch").hidden = !((changed && want.model) || moved);
  }

  // names in a menu, with the one wanted chosen, or why there are none; gives the one that is
  function offer(sel, names, wanted, none) {
    const all = names.length ? [...new Set([wanted, ...names].filter(Boolean))].sort().reverse() : [];
    const option = (value, text) => { const o = document.createElement("option"); o.value = value; o.textContent = text; return o; };
    sel.replaceChildren(...(all.length ? all.map((n) => option(n, n)) : [option("", none)]));
    sel.value = all.includes(wanted) ? wanted : (all[0] || "");
    return sel.value;
  }

  // quick choices: whose decision model makes them, which one, and its key while that is missing
  function quick() {
    const p = want.quick, menu = p !== "" && !DECIDERS[p];
    press("s-decide", p);
    $("s-decide-model").hidden = !menu;
    if (menu) {
      const chosen = decider(want.decide) === p ? want.decide.slice(p.length + 1) : "";
      const name = offer($("s-decide-models"), lists ? lists.decide[p] : [chosen].filter(Boolean), chosen,
        p === "ollama" ? "No decision model in Ollama here yet: try clef-flash" : "Ollama's cloud isn't answering");
      want.decide = name ? `${p}:${name}` : "";
    } else want.decide = DECIDERS[p] || "";
    const k = DECIDE_KEY[p];
    $("s-decide-key").replaceChildren(...(k && !have[k] ? [keyRow(k, "Key", "needed; the main model makes them until then")] : []));
  }

  // the voices kin speaks in, by kin's names for them, those with an accent under where it is from; the next voice call is in the one chosen
  function voices(all, chosen) {
    const sel = $("s-voice"), option = ({ name }) => { const o = document.createElement("option"); o.value = o.textContent = name; return o; };
    const accent = ([from, some]) => { const g = document.createElement("optgroup"); g.label = from; g.append(...some.map(option)); return g; };
    const by = Map.groupBy(all, (v) => v.from), plain = by.get("") || [];
    by.delete("");
    sel.replaceChildren(...plain.map(option), ...[...by].map(accent));
    sel.value = chosen;
  }
  $("s-voice").addEventListener("change", (e) => { if (typeof vow !== "undefined") vow.set_voice(e.target.value); });

  // each ability, sign-in and learned key, with what it may do; Remove turns it off for good
  async function reach() {
    const all = JSON.parse(await vow.reach());
    const empty = document.createElement("span"); empty.className = "note"; empty.textContent = "Nothing yet. When kin learns to use a service, it shows here.";
    $("s-reach").replaceChildren(...(all.length ? all.map((r) => {
      const row = document.createElement("div"), b = document.createElement("b"), note = document.createElement("span");
      row.className = "row"; b.textContent = r.what; note.textContent = r.may;
      const off = document.createElement("button"); off.className = "quiet"; off.textContent = "Remove";
      off.addEventListener("click", async () => { row.classList.add("going"); if (await vow.turn_off(r.id)) reach(); else row.classList.remove("going"); });
      row.append(b, note, off);
      return row;
    }) : [empty]));
  }

  // under the provider: where it answers (its own address unless another is typed) and the key its calls carry
  function provider_() {
    if (want.provider === "up") { $("s-provider").replaceChildren(hereRow()); return; }
    const p = want.provider, e = addresses[p] || { url: "", own: "" };
    const row = document.createElement("div"), b = document.createElement("b"), input = document.createElement("input");
    row.className = "row"; b.textContent = "Address";
    input.type = "url"; input.value = e.url; input.placeholder = e.own; input.spellcheck = false; input.autocomplete = "off";
    input.setAttribute("aria-label", `Where ${want.provider === "ollama" ? "Ollama on this Mac" : document.querySelector(`#s-providers [data-p="${p}"]`).textContent} answers`); input.setAttribute("data-gramm", "false");
    const said = document.createElement("span"); said.className = "note";
    const save = async () => {
      if (input.value.trim() === e.url) return;
      if (!(await vow.set_address(p, input.value))) { said.textContent = "That isn't an http or https address."; return; }
      moved = true; said.textContent = ""; addresses = JSON.parse(await vow.settings()).addresses; show();
    };
    input.addEventListener("keydown", (ev) => { if (ev.key === "Enter") { ev.preventDefault(); save(); } if (ev.key === "Escape") { ev.stopPropagation(); input.value = e.url; } });
    input.addEventListener("change", save);
    row.append(b, input);
    const k = MODEL_KEY[p];
    const key = k ? keyRow(k, "Key", have[k] ? "saved" : "needed for its models") : Object.assign(document.createElement("div"), { className: "row note", textContent: "No key: Ollama on this Mac needs none." });
    $("s-provider").replaceChildren(row, said, key);
  }

  // a key's row: what it is for, and Add, Replace or Remove; the key itself goes straight to the keychain. Pasted,
  // it is kept with Save or Return, says so, and the settings stay where they were
  let saved = "";
  function keyRow(p, label, why) {
      const row = document.createElement("div"), b = document.createElement("b"), note = document.createElement("span");
      row.className = "row"; b.textContent = label;
      note.textContent = saved === p ? "Saved" : have[p] && why !== "saved" ? `saved, ${why}` : why;
      const act = document.createElement("button"); act.className = "quiet"; act.textContent = have[p] ? "Replace" : "Add";
      act.addEventListener("click", () => {
        if (row.nextElementSibling && row.nextElementSibling.classList.contains("paste")) return;
        const paste = document.createElement("div"), input = document.createElement("input"), keep = document.createElement("button");
        paste.className = "row paste";
        input.type = "password"; input.placeholder = `Paste the ${p === "decide" ? "Ollama" : KEYS.find((x) => x[0] === p)[1]} key`; input.autocomplete = "off";
        input.spellcheck = false; input.setAttribute("data-gramm", "false");
        keep.className = "quiet"; keep.textContent = "Save";
        const save = async () => {
          if (!input.value.trim()) return;
          keep.disabled = true; note.textContent = "Saving…";
          if (await vow.set_model_key(p, input.value)) { saved = p; await load(true); return; }
          keep.disabled = false; note.textContent = "Couldn't save that key; try again";
        };
        input.addEventListener("keydown", (ev) => {
          if (ev.key === "Escape") { ev.stopPropagation(); paste.remove(); }
          if (ev.key === "Enter") { ev.preventDefault(); ev.stopPropagation(); save(); }
        });
        keep.addEventListener("click", save);
        paste.append(input, keep);
        row.after(paste); input.focus();
      });
      row.append(b, note, act);
      if (have[p]) {
        const drop = document.createElement("button"); drop.className = "quiet"; drop.textContent = "Remove";
        drop.addEventListener("click", async () => { row.classList.add("going"); if (await vow.drop_model_key(p)) { saved = ""; load(true); } else row.classList.remove("going"); });
        row.append(drop);
      }
      return row;
  }
  function keys() { $("s-keys").replaceChildren(...KEYS.map(([p, label, why]) => keyRow(p, label, why))); }

  for (const b of $("s-providers").querySelectorAll("button")) b.addEventListener("click", () => {
    const from = want.provider;
    want.provider = b.dataset.p;
    want.model = want.provider === now.provider ? now.model : DEFAULTS[want.provider] || "";
    // a model on this Mac answers in seconds without thinking, in a minute with it
    if (want.provider !== from && [want.provider, from].includes("up")) want.thinking = want.provider === "up" && now.provider !== "up" ? "off" : now.thinking;
    show();
    if (want.provider === "up") lookHere();
  });
  $("s-models").addEventListener("change", (ev) => { want.model = ev.target.value; show(); });
  for (const b of $("s-thinking").querySelectorAll("button")) b.addEventListener("click", () => { want.thinking = b.dataset.v; show(); });
  for (const b of $("s-decide").querySelectorAll("button")) b.addEventListener("click", () => { want.quick = b.dataset.v; show(); });
  $("s-decide-models").addEventListener("change", (ev) => { want.decide = `${want.quick}:${ev.target.value}`; show(); });
  for (const b of $("s-side").querySelectorAll("button")) b.addEventListener("click", () => { press("s-side", b.dataset.v); vow.set_side(b.dataset.v); sideIs(b.dataset.v, true); });
  for (const b of $("s-search").querySelectorAll("button")) b.addEventListener("click", async () => { press("s-search", b.dataset.v); await vow.set_search(b.dataset.v); load(); });
  for (const b of $("s-paint").querySelectorAll("button")) b.addEventListener("click", async () => { press("s-paint", b.dataset.v); await vow.set_paint(b.dataset.v); load(true); });
  for (const b of $("s-embed").querySelectorAll("button")) b.addEventListener("click", async () => { press("s-embed", b.dataset.v); await vow.set_embed(b.dataset.v); load(true); });
  // the Mac asks the person itself the first time kin reads one; if they say no there, kin says where to allow it
  const MAC_PANE = { calendar: "Calendars", contacts: "Contacts", reminders: "Reminders" };
  for (const b of $("s-mac").querySelectorAll("button")) b.addEventListener("click", async () => {
    const on = b.getAttribute("aria-pressed") !== "true";
    b.setAttribute("aria-pressed", String(on));
    if (!(await vow.set_mac(b.dataset.v, on))) { b.setAttribute("aria-pressed", String(!on)); return; }
    if (!on) return;
    set("s-mac-note", "Reading…");
    const r = JSON.parse(await vow.mac_sync());
    const no = r.refused.filter((x) => x === b.dataset.v);
    set("s-mac-note", no.length ? `The Mac said no. Allow kin in System Settings, Privacy & Security, ${MAC_PANE[no[0]]}.`
                                : "kin reads these and keeps up with them; it never changes them.");
  });
  // a new model, thinking or classifier is kept as settings close, and kin goes on with it from the next call
  async function switchModel() {
    if ($("s-switch").hidden || typeof vow === "undefined") return;
    $("s-switch").hidden = true;
    const changed = want.provider !== now.provider || want.model !== now.model || want.thinking !== now.thinking || want.decide !== now.decide;
    if (!changed || !want.model) return;
    await vow.set_model(`${want.provider}:${want.model}`, want.thinking, want.decide);
    if (want.provider === "up") document.dispatchEvent(new Event("kin:waking"));
  }
  // everything kin has, as files in Downloads; and an export's kin.json taken back in
  const memoryNote = (text) => { $("s-memory-note").hidden = !text; set("s-memory-note", text); };
  $("s-export").addEventListener("click", async () => {
    memoryNote("Exporting…");
    const dir = await vow.export_all();
    memoryNote(dir ? `Saved in your Downloads as “${dir.replace("Downloads/", "")}”.` : "kin could not write to your Downloads.");
  });
  $("s-import").addEventListener("click", () => $("s-import-file").click());
  $("s-import-file").addEventListener("change", async (ev) => {
    const f = ev.target.files[0];
    ev.target.value = "";
    if (!f) return;
    memoryNote("Bringing it in…");
    const n = await vow.import_all(await f.text());
    memoryNote(n < 0 ? "That isn't a kin export: choose the kin.json inside one." : n === 0 ? "kin already had all of it." : `Brought in ${n} ${n === 1 ? "thing" : "things"}.`);
  });
  // forgetting everything asks once more, then the page starts afresh
  const showId = (id, on) => { $(id).hidden = !on; };
  $("s-forget-ask").addEventListener("click", () => { showId("s-forget", false); showId("s-forget-sure", true); });
  $("s-forget-no").addEventListener("click", () => { showId("s-forget", true); showId("s-forget-sure", false); });
  $("s-forget-go").addEventListener("click", async () => { $("s-forget-go").disabled = true; if (await vow.forget_everything()) location.reload(); else $("s-forget-go").disabled = false; });

  function toggle(open) {
    cog.setAttribute("aria-expanded", String(open));
    // kin becomes the cog in the corner while they are open, and flows back out after (kin.js)
    queueMicrotask(() => dispatchEvent(new Event("settings")));
    if (open) { panel.classList.remove("more"); $("s-more-show").setAttribute("aria-expanded", "false"); panel.hidden = false; panel.getBoundingClientRect(); panel.classList.add("on"); load(); }
    else {
      switchModel();
      panel.classList.remove("on");
      setTimeout(() => { if (!panel.classList.contains("on")) panel.hidden = true; }, 420);
      const composing = document.getElementById("compose");
      if (!composing.disabled && !document.body.classList.contains("asking")) composing.focus();
    }
  }

  // the rest of the settings open in place, under what you'd change most days
  $("s-more-show").addEventListener("click", () => { panel.classList.add("more"); $("s-more-show").setAttribute("aria-expanded", "true"); });
  cog.addEventListener("click", () => toggle(cog.getAttribute("aria-expanded") !== "true"));
  document.addEventListener("keydown", (ev) => { if (ev.key === "Escape" && cog.getAttribute("aria-expanded") === "true") toggle(false); });
  for (const b of panel.querySelectorAll(".themes button")) {
    b.addEventListener("click", () => {
      // choosing a theme gives kin's colour back to it (ADR 0035)
      applyTheme(b.dataset.theme); inkNow = "default"; Paint.to("default");
      if (typeof vow !== "undefined") { vow.set_theme(b.dataset.theme); vow.set_colour("default"); }
    });
  }
  applyTheme(document.documentElement.dataset.theme);

  // the flock (ADR 0036): how much of it shows and how big it is, the same as asking kin for it
  const flockShows = () => {
    $("s-flock-o").value = String(flockNow.opacity ?? 100);
    press("s-flock-size", flockNow.size || "standard");
  };
  $("s-flock-o").addEventListener("input", () => flockTo({ opacity: Number($("s-flock-o").value) }));
  for (const b of $("s-flock-size").querySelectorAll("button")) b.addEventListener("click", () => flockTo({ size: b.dataset.v }));
  document.addEventListener("flock", flockShows);
  load();
  return { load };
})();
