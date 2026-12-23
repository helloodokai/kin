// The shelf (ADR 0060): the apps kin has made for them, behind nine motes in the middle of the top edge. Pressed, they come
// down, newest first, each a picture of itself; one pressed opens at once, with no turn in between; the motes put them back.
"use strict";

const Shelf = (() => {
  const icon = document.getElementById("nine"), room = document.getElementById("shelf"), col = room.firstElementChild;
  const el = Blocks.el;
  const CROSS = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12"/></svg>';
  const SECOND_THOUGHT = 6000;
  const SITS = 3, SETTLES = 2600;    // how many have their picture taken at once, and how long each runs first
  const WINDOW = 1200, SHEET = 680;  // how wide one runs for its picture: a scene has a window, a sheet an answer
  const SIDE = 480, TALL = 300;      // a picture as it is kept
  let apps = [];         // [{id, title}], newest first
  const pictures = new Map();        // app id: its picture (a JPEG, base64), or "" for none yet
  const stale = new Set();           // the ones used since theirs was taken
  const wanting = (id) => pictures.get(id) === "" || stale.has(id);
  let open = false, opening = () => {}, running = async () => null, work = Promise.resolve(), asked = 0;

  // with nothing made yet there is no icon
  const some = () => icon.classList.toggle("some", apps.length > 0);
  async function load() {
    if (typeof vow === "undefined") return;
    const mine = ++asked;
    let got;
    try { got = JSON.parse(await vow.apps()); } catch (_) { return; }
    if (mine !== asked) return;     // something was let go meanwhile: this is from before
    const same = got.length === apps.length && got.every((a, i) => a.id === apps[i].id && a.title === apps[i].title);
    apps = got;
    some();
    if (!same) lay();
    // each one's picture is had before it is wanted, so the shelf opens with them
    for (const a of got) if (!pictures.has(a.id)) { const p = await vow.app_picture(a.id).catch(() => ""); if (!pictures.has(a.id)) { pictures.set(a.id, p); if (p) paint(a.id); } }
  }
  const tile = (id) => col.querySelector(`[data-app="${id}"] .pic`);
  function paint(id) {
    const pic = tile(id), p = pictures.get(id);
    if (!pic || !p) return;
    const img = new Image();
    img.alt = "";
    img.src = `data:image/jpeg;base64,${p}`;
    pic.replaceChildren(img);
  }

  function one(app, i) {
    const r = el("div", "one"), name = el("button", "name"), x = el("button", "x");
    r.dataset.app = app.id;
    r.style.setProperty("--i", Math.min(i, 16));
    name.type = x.type = "button";
    name.title = app.title;
    name.append(el("span", "pic"), el("span", "said", app.title));
    name.addEventListener("click", () => { show(false); opening(app.id); });
    x.innerHTML = CROSS;
    x.setAttribute("aria-label", `Let go of ${app.title}`);
    x.addEventListener("click", () => letGo(app, r));
    r.append(name, x);
    return r;
  }
  function lay() { col.replaceChildren(...apps.map(one)); for (const a of apps) paint(a.id); }

  // ---- their pictures ----
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  // parts of the window as it looks now, each kept as the picture of an app: [[id, {left, top, width, height}], ...]
  async function take(parts, wide) {
    const shot = await vow.seen_now(Math.round(wide)).catch(() => "");
    if (!shot) return false;
    const whole = new Image();
    whole.src = `data:image/jpeg;base64,${shot}`;
    await whole.decode();
    const k = whole.width / innerWidth;
    for (const [id, at] of parts) {
      const c = Object.assign(document.createElement("canvas"), { width: SIDE, height: TALL }), pen = c.getContext("2d");
      pen.imageSmoothingQuality = "high";
      pen.drawImage(whole, at.left * k, at.top * k, at.width * k, at.height * k, 0, 0, SIDE, TALL);
      const p = c.toDataURL("image/jpeg", .82).split(",")[1];
      pictures.set(id, p);
      stale.delete(id);
      paint(id);
      vow.picture_app(id, p);
    }
    return true;
  }
  // a scene open in front, once it has settled: the middle of it, clear of kin's own line and words. Never while it sees
  // or hears them, nor with anything of kin's over it. A sheet is small in the window: its picture is taken on the shelf,
  // the next time that is opened, with what they have put in it since
  let watching = 0;
  async function sit(id) {
    const mine = ++watching;
    if (!document.body.classList.contains("scene")) return stale.add(id);
    for (const after of [4000, 24000]) {
      await wait(after);
      while (Made.busy() && mine === watching) await wait(500);
      const clear = () => mine === watching && Made.front() === id && !document.hidden && !Lend.using() && !document.getElementById("stage").childElementCount && !document.body.classList.contains("busy");
      if (!clear()) { if (mine !== watching) return; continue; }
      const high = Math.min(innerHeight - 180, innerWidth * TALL / SIDE), side = high * SIDE / TALL;
      await take([[id, { left: (innerWidth - side) / 2, top: 64, width: side, height: high }]], 1600).catch(() => {});
    }
  }
  // the ones that want a picture run in their own places on the open shelf, a few at a time, and are taken as they are.
  // They keep, send and ask for nothing (blocks.js, a trial copy)
  let sitting = false;
  async function sitThem() {
    if (sitting) return;
    sitting = true;
    const tried = new Set();
    try {
      await wait(900);
      while (open) {
        const seen = (r) => r.top > 100 && r.bottom < innerHeight - 184;
        const next = apps.filter((a) => wanting(a.id) && !tried.has(a.id) && tile(a.id) && seen(tile(a.id).getBoundingClientRect())).slice(0, SITS);
        if (!next.length) { await wait(500); continue; }
        const frames = await Promise.all(next.map(async (a) => {
          tried.add(a.id);
          const pic = tile(a.id), f = await running(a.id).catch(() => null);
          if (!f || !open || !pic.isConnected) return null;
          const wide = f.scene ? WINDOW : SHEET;
          pic.style.setProperty("--wide", `${wide}px`);
          pic.style.setProperty("--small", pic.offsetWidth / wide);
          pic.replaceChildren(f);
          await Promise.race([f.ready, wait(4000)]);
          return f;
        }));
        await wait(SETTLES);
        // scrolled meanwhile, each is where it is now, or waits for the next time
        const parts = next.map((a, i) => [a.id, frames[i] && frames[i].isConnected && tile(a.id) ? tile(a.id).getBoundingClientRect() : null]).filter(([, r]) => r && seen(r));
        if (open && parts.length && !(await take(parts, innerWidth * devicePixelRatio).catch(() => false))) return;
        // one that could not run is not run again until the shelf is next opened
        next.forEach((a, i) => { if (!frames[i]) return; frames[i].remove(); if (wanting(a.id)) { tried.delete(a.id); paint(a.id); } });
      }
    } finally { sitting = false; }
  }

  // gone in the frame it is asked, the store after; for a few seconds its place offers it back
  function letGo(app, r) {
    asked++;
    const at = apps.indexOf(app);
    apps = apps.filter((a) => a !== app);
    const dropped = work = work.then(() => vow.drop(app.id)).catch(() => false);
    const back = el("button", "name back", `Put ${app.title} back`);
    back.type = "button";
    r.replaceChildren(back);
    back.focus({ preventScroll: true });
    const restored = () => { apps.splice(Math.min(at, apps.length), 0, app); r.replaceWith(one(app, 0)); paint(app.id); some(); };
    const over = setTimeout(() => { r.classList.add("going"); setTimeout(() => { r.remove(); some(); if (!apps.length) show(false); }, 400); }, SECOND_THOUGHT);
    back.addEventListener("click", () => {
      clearTimeout(over);
      restored();
      work = work.then(() => vow.undo(app.id)).catch(() => {});
    });
    // it could not be let go: it is there again
    dropped.then((ok) => { if (!ok) { clearTimeout(over); if (r.isConnected && !apps.includes(app)) restored(); } });
  }

  // the motes settle, as an app goes back among them
  let stirred = 0;
  function stir() {
    icon.classList.remove("stir"); void icon.getBoundingClientRect(); icon.classList.add("stir");
    clearTimeout(stirred); stirred = setTimeout(() => icon.classList.remove("stir"), 900);
  }

  function show(on) {
    if (on === open) return;
    open = on;
    icon.setAttribute("aria-expanded", String(on));
    room.inert = !on;
    document.body.classList.toggle("shelved", on);
    if (on) { room.scrollTop = 0; lay(); void room.offsetWidth; load(); sitThem(); }
    dispatchEvent(new Event("shelved"));
  }
  icon.addEventListener("click", () => { stir(); show(!open); });
  room.addEventListener("click", (ev) => { if (ev.target === room || ev.target === col) show(false); });
  // the arrows move among them, across and by the row
  room.addEventListener("keydown", (ev) => {
    const names = [...col.querySelectorAll(".name")], across = getComputedStyle(col).gridTemplateColumns.split(" ").filter((w) => parseFloat(w) > 0).length;
    const by = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: across, ArrowUp: -across }[ev.key];
    if (!by) return;
    const next = names[Math.max(0, names.indexOf(document.activeElement) + by)];
    if (next) next.focus();
    ev.preventDefault();
  });
  addEventListener("settings", () => { if (document.getElementById("settings").classList.contains("on")) show(false); });
  load();

  return { get open() { return open; }, close: () => show(false), on: (how, run) => { opening = how; running = run; }, load, stir, sit, unsit: () => { watching++; } };
})();
