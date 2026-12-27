// Observations (ADR 0045): what kin noticed them doing, laid out by time when the footprints are pressed, and put away
// by pressing them again. Many lines read as a few stretches; any line, any stretch or all of it can be forgotten.
"use strict";

const Observed = (() => {
  const steps = document.getElementById("footprints"), room = document.getElementById("observations"), col = room.firstElementChild;
  const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
  const CROSS = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12"/></svg>';
  const HOUR = 3600e3, KEPT = 48 * HOUR, SECOND_THOUGHT = 6000;
  const FEW = 3;   // a stretch of fewer lines than this is a small thing, told with the others of its part of the day
  const calm = matchMedia("(prefers-reduced-motion: reduce)");

  let rows = [];        // [{key, name, apps, since, til, lines: [{id, at, app, doing}], small}], latest first
  let open = false, sure = false, undo = null, undoing = 0, changed = 0;
  const unfolded = new Set();

  // ---- the times they are told by ----
  const time = (s) => new Date(s.replace(" ", "T"));
  const hm = (s) => s.slice(11, 16);
  function partOf(s) {
    const t = time(s), h = t.getHours(), day = new Date(t).setHours(0, 0, 0, 0), ago = Math.round((new Date().setHours(0, 0, 0, 0) - day) / 864e5);
    const part = h < 5 ? "night" : h < 12 ? "morning" : h < 18 ? "afternoon" : "evening";
    if (ago === 0) return part === "night" ? "In the night" : `This ${part}`;
    return `${ago === 1 ? "Yesterday" : t.toLocaleDateString("en-GB", { weekday: "long" })} ${part}`;
  }
  const span = (r) => hm(r.since) === hm(r.til) ? hm(r.til) : `${hm(r.since)} to ${hm(r.til)}`;

  // the stretches as they are shown: a small one stands alone only when it is the latest, or the only one of its part
  // of the day
  function told(all) {
    const out = [], parts = new Map();
    all.forEach((r, i) => {
      const part = partOf(r.til);
      if (i > 0 && r.lines.length < FEW) {
        if (!parts.has(part)) { const at = { part, few: [] }; parts.set(part, at); out.push(at); }
        parts.get(part).few.push(r);
      } else out.push(r);
    });
    const shown = out.map((o) => !o.few ? o : o.few.length === 1 ? o.few[0] : {
      key: `few ${o.part}`, name: "A few other things", few: true, apps: "", since: o.few.map((r) => r.since).sort()[0], til: o.few[0].til,
      lines: o.few.flatMap((r) => r.lines).sort((a, b) => b.at.localeCompare(a.at)) });
    // the small things come last in their part of the day
    const order = [...new Set(all.map((r) => partOf(r.til)))];
    return shown.map((r, i) => ({ r, i })).sort((a, b) => order.indexOf(partOf(a.r.til)) - order.indexOf(partOf(b.r.til)) || !!a.r.few - !!b.r.few || a.i - b.i).map((o) => o.r);
  }

  // near the footprints: the latest stretch, and how long ago
  const latest = document.querySelector("#noticed small");
  function ago(s) {
    const m = Math.round((Date.now() - time(s)) / 60e3);
    return m < 2 ? "just now" : m < 60 ? `${m} minutes ago` : m < 90 ? "an hour ago" : m < 1440 ? `${Math.round(m / 60)} hours ago` : partOf(s).toLowerCase();
  }
  const near = () => { latest.textContent = rows.length ? `${rows[0].name}, ${ago(rows[0].til)}` : "Nothing in the last two days"; };
  for (const e of ["pointerenter", "focus"]) steps.addEventListener(e, near);

  // ---- hearing them from the store ----
  async function load() {
    if (typeof vow === "undefined") return;
    const asked = changed;
    let got;
    try { got = JSON.parse(await vow.observations()); } catch (_) { return; }
    if (asked !== changed) return;   // something was forgotten meanwhile: this is from before
    rows = got.map((r) => ({ key: `${r.name} ${r.since}`, name: r.name, apps: r.apps, since: r.since, til: r.til, lines: JSON.parse(r.lines) }));
    if (open) lay(false);
  }

  // forgotten in the frame it is asked, the store after; for a few seconds it can be put back
  let work = Promise.resolve();
  function forget(ids, leaving) {
    const gone = new Set(ids), before = rows;
    rows = rows.map((r) => ({ ...r, lines: r.lines.filter((l) => !gone.has(l.id)) })).filter((r) => r.lines.length);
    changed++; sure = false;
    for (const n of leaving) n.classList.add("going");
    for (const g of groups) if (leaving.includes(g.el)) g.gone = true;
    const mine = undo = { before, were: null };
    clearTimeout(undoing);
    undoing = setTimeout(() => { if (undo === mine) { undo = null; lay(false); } }, SECOND_THOUGHT);
    sub();
    setTimeout(() => { if (open) lay(false); }, 520);
    work = work.then(async () => {
      try { mine.were = await vow.forget_observations(JSON.stringify(ids)); }
      catch (_) { undo = null; rows = before; changed++; lay(false); sub("I couldn't forget that."); }
    });
  }
  function putBack() {
    const u = undo;
    undo = null; clearTimeout(undoing); rows = u.before; changed++; lay(false);
    work = work.then(async () => { if (u.were) await vow.put_back_observations(u.were); await load(); }).catch(() => {});
  }

  // ---- laying them out ----
  function sub(text) {
    const s = col.querySelector(".sub");
    if (!s) return;
    if (undo) {
      const b = el("button", "", "Put it back"); b.type = "button"; b.addEventListener("click", putBack);
      s.replaceChildren("Forgotten. ", b);
    } else s.textContent = text || (rows.length ? "Each one goes by itself after 48 hours. Take away anything you like." : "");
  }
  function cross(what, act) {
    const b = el("button", "x"); b.type = "button"; b.innerHTML = CROSS; b.title = "Forget this"; b.setAttribute("aria-label", `Forget: ${what}`);
    b.addEventListener("click", act);
    return b;
  }
  function stretch(r) {
    const n = el("div", "stretch"), inner = el("div"), row = el("div", "row"), head = el("button", "t", r.name);
    head.type = "button";
    const left = KEPT - (Date.now() - time(r.til));
    const apps = r.few ? `${r.lines.length} things` : r.apps.split(",").slice(0, 3).join(", ");
    head.append(el("small", "", `${apps}, ${span(r)}${left < 8 * HOUR ? `, goes in ${left < 1.5 * HOUR ? "an hour" : `${Math.round(left / HOUR)} hours`}` : ""}`));
    n.style.setProperty("--a", (1 - 0.45 * Math.max(0, Math.min(1, 1 - left / KEPT))).toFixed(2));
    n.classList.toggle("unfolded", unfolded.has(r.key));
    head.setAttribute("aria-expanded", String(unfolded.has(r.key)));
    head.addEventListener("click", () => {
      const on = n.classList.toggle("unfolded");
      on ? unfolded.add(r.key) : unfolded.delete(r.key);
      head.setAttribute("aria-expanded", String(on));
    });
    row.append(head, cross(r.name, () => forget(r.lines.map((l) => l.id), [n])));
    const lines = el("div", "lines"), within = el("div");
    for (const l of r.lines) {
      const ln = el("div", "line");
      ln.append(el("time", "", hm(l.at)), el("span", "", l.doing), cross(l.doing, () => forget([l.id], [r.lines.length === 1 ? n : ln])));
      within.append(ln);
    }
    lines.append(within); inner.append(row, lines); n.append(inner);
    return n;
  }
  // `forming`: they come out of blur one after another, as they are opened; else they are only brought up to date
  function lay(forming) {
    const top = room.scrollTop, seen = told(rows), had = new Map(groups.map((g) => [g.key, g]));
    let i = 0, part = "";
    const put = (n) => { if (forming) { n.classList.add("form"); n.style.setProperty("--i", Math.min(i++, 24)); } col.append(n); return n; };
    col.replaceChildren();
    put(el("p", "head", rows.length ? "What I've noticed you doing, over the last two days." : "I haven't noticed anything in the last two days."));
    put(el("p", "sub")); sub();
    const next = [];
    for (const r of seen) {
      if (partOf(r.til) !== part) put(el("h2", "", part = partOf(r.til)));
      const n = put(stretch(r)), g = had.get(r.key) || { key: r.key, motes: [] };
      had.delete(r.key);
      Object.assign(g, { el: n, head: n.querySelector(".t"), many: 6 + Math.min(34, r.lines.length), age: Math.max(0, Math.min(1, (Date.now() - time(r.til)) / KEPT)), gone: false });
      next.push(g);
    }
    for (const g of had.values()) if (g.motes.length) { g.gone = true; next.push(g); }
    groups = next;
    if (rows.length) put(ending());
    room.scrollTop = top;
    fly();
  }
  function ending() {
    const e = el("div", "end"), b = (text, act, cls) => { const n = el("button", cls || "", text); n.type = "button"; n.addEventListener("click", act); return n; };
    room.classList.toggle("sure", sure);
    if (!sure) { e.append(b("Forget all of them", () => { sure = true; e.replaceWith(ending()); })); return e; }
    const no = b("Keep them", () => { sure = false; e.replaceWith(ending()); });
    e.append(el("p", "", "Forget everything I've noticed?"), b("Yes, forget", () => forget(rows.flatMap((r) => r.lines.map((l) => l.id)), [...col.querySelectorAll(".stretch, h2")]), "go"), no);
    return e;
  }

  // ---- the motes: they live unseen in the footprints; opened, some come out to each stretch, more for a longer one ----
  const canvas = document.getElementById("motes"), pen = canvas.getContext("2d");
  let groups = [], loose = [], flying = 0, last = 0, openedAt = 0, W = 0, H = 0;
  const home = () => { const b = steps.getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2]; };
  const mote = (x, y) => ({ x, y, o: 0, a: Math.random() * 6.283, r: Math.sqrt(Math.random()), z: Math.random() - Math.random(),
    lag: 0.085 + Math.random() * 0.095, size: 0.6 + Math.random() * 0.6, w: 0.6 + Math.random() * 0.8 });
  function fly() { if (!flying) { last = 0; flying = requestAnimationFrame(step); } }
  function step(ms) {
    flying = 0;
    const d = Math.min(2, devicePixelRatio || 1);
    if (W !== innerWidth || H !== innerHeight || canvas.width !== W * d) { W = innerWidth; H = innerHeight; canvas.width = W * d; canvas.height = H * d; }
    pen.setTransform(d, 0, 0, d, 0, 0); pen.clearRect(0, 0, W, H);
    pen.fillStyle = getComputedStyle(canvas).color;
    // moved by the clock, not by the frame, so it is as quick on a slow screen
    const frames = last ? Math.min(12, (ms - last) / 16.7) : 1, still = calm.matches, t = still ? 0 : ms / 1000;
    const ease = (k) => still ? 1 : 1 - Math.pow(1 - k, frames);
    last = ms;
    const [hx, hy] = home();
    let alive = false;
    const move = (m, x, y, o, k) => {
      m.x += (x - m.x) * ease(k); m.y += (y - m.y) * ease(k); m.o += (o - m.o) * ease(0.07);
      if (m.o < 0.01) return;
      alive = true;
      pen.globalAlpha = m.o; pen.beginPath(); pen.arc(m.x, m.y, m.size, 0, 7); pen.fill();
    };
    // (measured before anything is drawn, so the page is laid out once a frame)
    const boxes = groups.map((g) => g.gone || !open ? null : g.head.getBoundingClientRect());
    groups.forEach((g, i) => {
      const b = boxes[i];
      if (g.gone || !open) {
        for (const m of g.motes) g.gone ? move(m, m.x + Math.cos(m.a) * 14, m.y - 8 + Math.sin(m.a) * 10, 0, 0.08) : move(m, hx, hy, Math.hypot(m.x - hx, m.y - hy) < 14 ? 0 : m.o, m.lag);
        g.motes = g.motes.filter((m) => m.o >= 0.01);
        return;
      }
      const x0 = b.left - 42, y0 = b.top + 14, seen = Math.max(0, Math.min(1, (b.top - 60) / 60, (H - 120 - b.top) / 70));
      if (!seen) { g.motes = []; return; }
      // as they are opened they come from the footprints; scrolled to later, they are already there
      while (g.motes.length < g.many) g.motes.push(ms - openedAt < 900 ? mote(hx, hy) : mote(x0, y0));
      if (g.y !== undefined && g.motes.length) for (const m of g.motes) m.y += y0 - g.y;
      g.y = y0;
      const R = 6 + Math.sqrt(g.many) * 1.6;
      for (const m of g.motes) {
        // a leaning sheet that wheels, as the flock does
        const a = m.a + t * 0.16 * m.w, q = Math.cos(a) * m.r, s = Math.sin(a) * m.r;
        move(m, x0 + R * (q * 0.98 + s * 0.22), y0 + R * (s * 0.5 - q * 0.3 + m.z * 0.16), (1 - g.age * 0.7) * (1 - m.r * 0.3) * seen, m.lag);
      }
    });
    for (const m of loose) move(m, hx, hy, Math.hypot(m.x - hx, m.y - hy) < 10 ? 0 : 0.9, m.lag * 0.7);
    loose = loose.filter((m) => m.o >= 0.01 || ms - m.born < 300);
    pen.globalAlpha = 1;
    if (!open) { for (const g of groups) g.y = undefined; groups = groups.filter((g) => g.motes.length); }
    if (open || alive || loose.length) flying = requestAnimationFrame(step);
    else canvas.width = canvas.height = 1;   // all home: no window of pixels is held on to for nothing
  }

  // the footprints take a step
  let stirred = 0;
  function stir() {
    steps.classList.remove("stir"); void steps.getBoundingClientRect(); steps.classList.add("stir");
    clearTimeout(stirred); stirred = setTimeout(() => steps.classList.remove("stir"), 1400);
  }
  // kin has just noticed something: a few motes go from the flock into the footprints, and they step
  function saw([x, y]) {
    load();
    if (calm.matches) return stir();
    const born = performance.now();
    for (let i = 0; i < 7; i++) loose.push({ ...mote(x + (Math.random() - 0.5) * 60, y + (Math.random() - 0.5) * 60), born });
    fly();
    setTimeout(stir, 1000);
  }

  function show(on) {
    if (on === open) return;
    open = on; sure = false; undo = null; clearTimeout(undoing);
    steps.setAttribute("aria-expanded", String(on));
    document.body.classList.toggle("observing", on);
    if (on) { openedAt = performance.now(); unfolded.clear(); room.scrollTop = 0; lay(true); load(); }
    fly();
    dispatchEvent(new Event("observing"));
  }
  steps.addEventListener("click", () => { stir(); show(!open); });
  room.addEventListener("click", (ev) => { if (ev.target === room) show(false); });
  addEventListener("settings", () => { if (document.getElementById("settings").classList.contains("on")) show(false); });
  load();

  return { get open() { return open; }, close: () => show(false), saw };
})();
