// The shelf (ADR 0060): the apps kin has made for them, kept behind one icon in the middle of the top edge. Pressed, their
// names come down from it, newest first; a name opens its app at once, with no turn in between; pressed again, they go back.
"use strict";

const Shelf = (() => {
  const icon = document.getElementById("shapes"), room = document.getElementById("shelf"), col = room.firstElementChild;
  const el = Blocks.el;
  const CROSS = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12"/></svg>';
  const SECOND_THOUGHT = 6000;
  let apps = [];         // [{id, title, at}], newest first
  let open = false, opening = () => {}, work = Promise.resolve(), asked = 0;

  // the day it was made, which also tells two of one name apart
  function made(at) {
    const t = new Date(at.replace(" ", "T") + "Z"), days = Math.round((new Date().setHours(0, 0, 0, 0) - new Date(t).setHours(0, 0, 0, 0)) / 864e5);
    return days <= 0 ? "today" : days === 1 ? "yesterday" : t.toLocaleDateString("en-GB", { day: "numeric", month: "long", ...(t.getFullYear() === new Date().getFullYear() ? {} : { year: "numeric" }) });
  }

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
  }

  function row(app, i) {
    const r = el("div", "row"), name = el("button", "name"), x = el("button", "x");
    r.style.setProperty("--i", Math.min(i, 14));
    name.type = x.type = "button";
    name.append(el("span", "", app.title), el("small", "", made(app.at)));
    name.addEventListener("click", () => { show(false); opening(app.id); });
    x.innerHTML = CROSS;
    x.setAttribute("aria-label", `Let go of ${app.title}`);
    x.addEventListener("click", () => letGo(app, r));
    r.append(name, x);
    return r;
  }
  function lay() { col.replaceChildren(...apps.map(row)); }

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
    const restored = () => { apps.splice(Math.min(at, apps.length), 0, app); r.replaceWith(row(app, 0)); some(); };
    const over = setTimeout(() => { r.classList.add("going"); setTimeout(() => { r.remove(); some(); if (!apps.length) show(false); }, 400); }, SECOND_THOUGHT);
    back.addEventListener("click", () => {
      clearTimeout(over);
      restored();
      work = work.then(() => vow.undo(app.id)).catch(() => {});
    });
    // it could not be let go: it is there again
    dropped.then((ok) => { if (!ok) { clearTimeout(over); if (r.isConnected && !apps.includes(app)) restored(); } });
  }

  // the shapes settle, as an app goes back among them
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
    if (on) { room.scrollTop = 0; lay(); load(); }
    dispatchEvent(new Event("shelved"));
  }
  icon.addEventListener("click", () => { stir(); show(!open); });
  room.addEventListener("click", (ev) => { if (ev.target === room || ev.target === col) show(false); });
  // up and down move through the names
  room.addEventListener("keydown", (ev) => {
    if (ev.key !== "ArrowDown" && ev.key !== "ArrowUp") return;
    const names = [...col.querySelectorAll(".name")], next = names.indexOf(document.activeElement) + (ev.key === "ArrowDown" ? 1 : -1);
    if (names[next]) names[next].focus();
    ev.preventDefault();
  });
  addEventListener("settings", () => { if (document.getElementById("settings").classList.contains("on")) show(false); });
  load();

  return { get open() { return open; }, close: () => show(false), on: (how) => { opening = how; }, load, stir };
})();
