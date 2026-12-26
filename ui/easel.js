// The easel (ADR 0082): one photo or plain text file of theirs, kept in view while they ask for changes to it. Every change
// is a version, small in the row at its foot; one pressed comes back, and what they ask next carries on from there. Save
// (or Cmd S) writes the one in view to their Downloads. While kin works the one in view stays, dimmed, and the new one comes in over it from where the flock is.
"use strict";

const Easel = (() => {
  const el = Blocks.el, wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const room = document.getElementById("easel"), sheet = room.querySelector(".sheet"), foot = room.querySelector(".foot");
  const says = foot.querySelector(".says"), row = foot.querySelector(".versions"), save = foot.querySelector(".save");
  const LINE = 200;          // the longest thing kin says that stands in the foot; more is an answer over it
  const HOLD = 220;          // pressed this long, it is held
  const TOP = 92, UNDER = 116, FOOT = 74;
  let id = 0, it = null, ratio = 1.5;
  const pictures = new Map();   // photo id: its data address
  const picture = async (n) => { if (!pictures.has(n)) pictures.set(n, await Blocks.source(`photo:${n}`)); return pictures.get(n); };
  const now = () => it.versions[it.at];
  const isPhoto = () => it.of === "photo";

  async function img(v, cls = "") {
    const m = document.createElement("img");
    m.className = cls; m.alt = it.name; m.draggable = false;
    m.src = await picture(v.photo);
    await m.decode().catch(() => {});
    return m;
  }
  // words one at a time, each forming a little after the one before
  const formed = (text, cls = "w") => text.split(/(?<=\s)/).map((w, i) => { const s = el("span", cls, w); s.style.setProperty("--i", Math.min(i, 60)); return s; });
  function say(text) { says.replaceChildren(...formed(text)); }

  // a file as it reads: prose in paragraphs, everything else line by line as it is written
  const prose = () => /\.(txt|md|markdown|text)$/i.test(it.name);
  const parts = (text) => text.replace(/\r\n/g, "\n").replace(/\n+$/, "").split(prose() ? /\n{2,}/ : "\n");
  function part(text, isNew) {
    const head = prose() && /^(#{1,6})\s+(.+)$/.exec(text);
    const p = el("p", head ? "head" : "");
    if (!isNew) { p.textContent = head ? head[2] : text; return p; }
    const u = el("span", "new");
    u.append(...formed(head ? head[2] : text));
    p.append(u);
    return p;
  }
  function pages(was) {
    sheet.classList.toggle("lines", !prose());
    const had = was === undefined ? null : new Map();
    if (had) for (const t of parts(was)) had.set(t, (had.get(t) || 0) + 1);
    return parts(now().text).map((t) => {
      if (!had) return part(t, false);
      const n = had.get(t) || 0;
      had.set(t, n - 1);
      return part(t, n < 1 && !!t.trim());
    });
  }

  // as large as there is room for, with its foot under it
  function fit() {
    if (!it) return;
    const high = innerHeight - TOP - UNDER - FOOT, wide = innerWidth - 2 * Math.min(120, innerWidth * 0.06);
    room.style.setProperty("--w", `${Math.round(isPhoto() ? Math.min(wide, high * ratio) : Math.min(prose() ? 620 : 860, innerWidth * 0.84))}px`);
    room.style.setProperty("--h", `${Math.round(high)}px`);
  }
  async function thumbs() {
    if (it.versions.length < 2) return row.replaceChildren();
    const had = row.childElementCount;
    const made = await Promise.all(it.versions.map(async (v, i) => {
      const b = el("button", isPhoto() ? "" : "page");
      b.type = "button";
      b.setAttribute("aria-current", String(i === it.at));
      b.setAttribute("aria-label", i ? `Version ${i + 1}: ${v.ask}` : "The one you gave me");
      b.title = i ? v.ask : "The one you gave me";
      if (isPhoto()) b.append(await img(v));
      else for (const t of parts(v.text).filter((x) => x.trim()).slice(0, 7)) { const l = el("i"); l.style.width = `${Math.min(100, 24 + t.length % 76)}%`; b.append(l); }
      if (i < had) b.classList.add("there");
      b.addEventListener("click", () => pick(i));
      return b;
    }));
    row.replaceChildren(...made);
    row.scrollLeft = row.scrollWidth;
  }
  const marks = () => [...row.children].forEach((b, i) => b.setAttribute("aria-current", String(i === it.at)));

  // the version in view, to their Downloads. The one they gave, alone, is theirs already
  function saving(state) {
    save.dataset.state = state;
    save.firstChild.innerHTML = Icons.svg(state === "saved" ? "check" : "download");   // a fixed icon
    save.lastChild.textContent = { saving: "Saving", saved: "Saved" }[state] || "Save";
    save.hidden = !it || it.versions.length < 2;
  }
  async function keep() {
    if (!it || save.hidden || save.dataset.state) return;
    const mine = it, at = it.at;
    saving("saving");
    let called = "";
    try { called = await vow.easel_save(id, at); } catch (_) { called = ""; }
    if (it !== mine || it.at !== at) return;   // another is in view by now
    saving(called ? "saved" : "");
    say(called ? `In your Downloads as ${called}.` : "I couldn't write that to your Downloads.");
  }
  save.addEventListener("click", keep);
  addEventListener("keydown", (ev) => {
    if (!it || ev.key.toLowerCase() !== "s" || !ev.metaKey || ev.shiftKey || ev.altKey || ev.ctrlKey) return;
    ev.preventDefault();
    keep();
  });

  async function pick(i) {
    if (room.classList.contains("busy") || i === it.at) return;
    it.at = i;
    saving("");
    marks();
    vow.easel_pick(id, i);
    say(i ? now().says || now().ask : "The one you gave me.");
    const mine = it;
    if (isPhoto()) {
      const m = await img(now(), "over");
      if (it !== mine || it.at !== i) return;
      sheet.append(m); m.getBoundingClientRect(); m.classList.add("on");
      await wait(460);
      if (it === mine && it.at === i) { m.className = ""; sheet.replaceChildren(m); }
    } else sheet.replaceChildren(...pages());
  }

  // up: a new one forms; the one already there takes its new version in place
  async function show(b) {
    const same = id === b.doc && it, was = same ? now() : null;
    const added = same && b.easel.versions.length >= it.versions.length && b.easel.at === b.easel.versions.length - 1 && JSON.stringify(b.easel.versions[b.easel.at]) !== JSON.stringify(was);
    const first = !same && b.easel.versions.length > 1 && b.easel.at === b.easel.versions.length - 1;
    id = b.doc; it = b.easel;
    room.classList.toggle("photo", isPhoto());
    if (!same) {
      // changed as it went up: the one they gave is seen first, then what became of it
      const start = first ? it.versions[0] : now();
      if (isPhoto()) { const m = await img(start); ratio = m.naturalWidth / m.naturalHeight || 1.5; sheet.replaceChildren(m); }
      else { const at = it.at; it.at = it.versions.indexOf(start); sheet.replaceChildren(...pages()); it.at = at; }
      row.replaceChildren(); says.replaceChildren();
      Made.close();
      document.body.classList.add("app", "easel");
      room.inert = false;
      fit();
      sheet.scrollTop = 0;
      dispatchEvent(new Event("front"));
      if (first) { working(); await wait(1100); }
    }
    if (added || first) await comes(first ? it.versions[0] : was);
    else if (same && JSON.stringify(now()) !== JSON.stringify(was)) sheet.replaceChildren(...(isPhoto() ? [await img(now())] : pages()));
    rest();
    if (added || !same || JSON.stringify(now()) !== JSON.stringify(was)) saving("");
    if (b.text) say(b.text);
    thumbs();
  }
  async function comes(was) {
    if (isPhoto()) {
      const m = await img(now(), "come"), r = sheet.getBoundingClientRect(), [x, y] = kin.at();
      const near = (v) => Math.min(100, Math.max(0, v * 100));
      m.style.setProperty("--x", `${near((x - r.left) / r.width)}%`);
      m.style.setProperty("--y", `${near((y - r.top) / r.height)}%`);
      const other = m.naturalWidth / m.naturalHeight;
      sheet.append(m);
      kin.beat(0.6);
      if (Math.abs(other - ratio) > 0.02) { ratio = other; fit(); }
      await wait(1500);
      m.className = "";
      sheet.replaceChildren(m);
      return;
    }
    const next = pages(was.text), kept = new Set(parts(now().text));
    parts(was.text).forEach((t, i) => { if (!kept.has(t) && sheet.children[i]) sheet.children[i].classList.add("out"); });
    kin.beat(0.6);
    await wait(520);
    const at = sheet.scrollTop;
    sheet.replaceChildren(...next);
    sheet.scrollTop = at;
    const changed = sheet.querySelector(".new");
    if (changed) { const r = changed.getBoundingClientRect(), s = sheet.getBoundingClientRect(); if (r.bottom > s.bottom || r.top < s.top) changed.scrollIntoView({ block: "center", behavior: "smooth" }); }
  }

  // kin is changing it: what is there stays, dimmed, with the flock on it
  function working() {
    if (!it) return;
    room.classList.add("busy");
    says.replaceChildren();
    const r = sheet.getBoundingClientRect();
    if (isPhoto()) { kin.size(0.9); kin.to(r.left + r.width / 2, r.top + r.height / 2); }
    else { kin.size(0.4); kin.to(Math.max(70, r.left - 110), r.top + Math.min(r.height, innerHeight * 0.5) / 2); }
  }
  function rest() { room.classList.remove("busy"); }
  // the words kin says stand at its foot when they are a line; false when they are more than that
  function hears(blocks) {
    if (!it || !blocks.length) return false;
    const plain = (b) => b.type === "say" && !b.swatches && !b.layout && String(b.text || "").length <= LINE && !/\n|!\[|\]\(/.test(String(b.text || "").trim());
    if (!blocks.every(plain)) return false;
    say(blocks.map((b) => String(b.text || "").trim()).join(" "));
    return true;
  }
  function close() {
    if (!it) return false;
    id = 0; it = null;
    rest();
    room.inert = true;
    document.body.classList.remove("easel");
    if (!Made.front()) document.body.classList.remove("app");
    dispatchEvent(new Event("front"));
    return true;
  }
  // an app opened over it: it goes, and the app has the window
  addEventListener("front", () => { if (it && Made.front()) close(); });
  addEventListener("resize", fit);

  // held, the photo shows the one before for as long as it is held: a click, or the other button, is not holding it
  const ENDS = ["pointerup", "pointercancel", "blur"];
  sheet.addEventListener("pointerdown", async (ev) => {
    if (!it || !isPhoto() || !it.at || ev.button !== 0 || ev.ctrlKey || room.classList.contains("busy")) return;
    let held = true;
    const up = () => { held = false; ENDS.forEach((e) => removeEventListener(e, up)); room.dispatchEvent(new Event("letgo")); };
    ENDS.forEach((e) => addEventListener(e, up));
    await wait(HOLD);
    if (!held || !it) return;
    const m = await img(it.versions[it.at - 1], "over before");
    if (!held) return;
    sheet.append(m); m.getBoundingClientRect(); m.classList.add("on");
    const said = [...says.childNodes];
    says.textContent = "The one before";
    room.addEventListener("letgo", () => { m.classList.remove("on"); if (says.textContent === "The one before") says.replaceChildren(...said); setTimeout(() => m.remove(), 200); }, { once: true });
  });

  // the window's own menu offers to download a picture and cannot: Save is brought to them instead
  sheet.addEventListener("contextmenu", (ev) => { if (!isPhoto()) return; ev.preventDefault(); if (!save.hidden) save.focus({ focusVisible: true }); });

  return { show, working, works: () => !!it && room.classList.contains("busy"), rest, hears, close, on: () => id };
})();

// A file that is worked on in its own app (Word, Pages, a spreadsheet): as they hand it over kin asks, beside it, whether to
// edit it together there. A press on Yes opens it in that app and puts the two side by side; asked in words, kin hears of it
const Offer = (() => {
  let now = null;
  const called = (app) => app.replace(/^(Microsoft|Adobe) /, "").replace(/ \d{4}$/, "");
  async function about(file, after) {
    if (/\.pdf$/i.test(file.name)) return null;
    let found = null;
    try { found = JSON.parse((await vow.app_for(file.name, file.size)) || "null"); } catch (_) { found = null; }
    if (!found) return null;
    const line = Blocks.el("span", "offer"), yes = Blocks.el("button", "", "Yes");
    yes.type = "button";
    yes.addEventListener("click", () => { after(); together(found); });
    line.append(`Want to edit this together in ${called(found.app)}?`, yes);
    now = found;
    return line;
  }
  return { about, take: () => { const o = now; now = null; return o; }, over: () => { now = null; } };
})();
