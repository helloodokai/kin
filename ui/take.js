// Taking a picture or a link out of kin: the other button on one brings its ways under it, copy, save, copy its link,
// open it, as the rest of the screen steps back (ADR 0085). The window's own menu offers the same and can do little of
// it, so it stays only where it works: where they type, and on words they have chosen.
const Take = (() => {
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };
  const web = (url) => /^https?:\/\//.test(url || "") ? url : "";
  let room = null;

  function close() {
    if (!room) return;
    const was = room;
    room = null;
    was.classList.remove("on");
    setTimeout(() => was.remove(), 300);
  }

  // the picture as a PNG, the one kind every app takes from the clipboard
  async function png(src) {
    const img = new Image();
    img.src = src;
    await img.decode();
    const c = document.createElement("canvas");
    c.width = img.naturalWidth; c.height = img.naturalHeight;
    c.getContext("2d").drawImage(img, 0, 0);
    return new Promise((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error("no picture"))), "image/png"));
  }
  const kindOf = (src) => (/^data:image\/(\w+)/.exec(src) || [])[1].replace("jpeg", "jpg");
  const named = (words) => words.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-|-$/g, "").slice(0, 60) || "picture";

  // each way: its icon, its words, what it does, and what is said once it is done or when it cannot be
  const waysFor = ({ src, words, url }) => [
    src && ["copy", "Copy picture", () => navigator.clipboard.write([new ClipboardItem({ "image/png": png(src) })]), "Copied", "Couldn't copy it"],
    src && ["download", "Save", async () => { if (!await vow.save_picture(`${named(words)}.${kindOf(src)}`, src)) throw new Error("not saved"); }, "In your Downloads", "Couldn't save it"],
    url && ["link", "Copy link", () => navigator.clipboard.writeText(url), "Copied", "Couldn't copy it"],
    url && ["globe", "Open", () => window.open(url)],
  ].filter(Boolean);

  // it: the picture (src, with the words said of it) or the link (url), or a picture with where it is from; at: its place
  // on the screen, which it keeps unless there is no room under it for its ways
  function show(it, at) {
    close();
    const mine = room = el("div"), row = el("div", "ways"), note = el("p", "note");
    mine.id = "take";
    note.setAttribute("role", "status");
    waysFor(it).forEach(([icon, name, does, done, missed], i) => {
      const b = el("button", "way"), mark = el("i");
      b.type = "button";
      b.style.setProperty("--i", i);
      const now = (state) => { b.dataset.state = state; mark.innerHTML = Icons.svg(state === "saved" ? "check" : icon); };   // a fixed icon
      now("");
      b.append(mark, el("span", null, name));
      b.addEventListener("click", async () => {
        if (b.dataset.state) return;
        if (!done) { does(); return close(); }
        now("saving");
        try { await does(); now("saved"); note.textContent = done; setTimeout(() => { if (room === mine) close(); }, 1100); }
        catch (_) { now(""); note.textContent = missed; }
      });
      row.append(b);
    });
    const thing = it.src ? el("img") : el("p", "where", it.url.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, ""));
    if (it.src) { thing.src = it.src; thing.alt = it.words; thing.style.width = `${at.width}px`; thing.style.height = `${at.height}px`; }
    mine.append(thing, row, note);
    document.body.append(mine);
    const inside = (v, size, all) => Math.max(24, Math.min(v, all - size - 24)), wide = row.offsetWidth, mid = at.left + at.width / 2;
    const top = Math.max(24, Math.min(at.top, innerHeight - thing.offsetHeight - 110));
    thing.style.left = `${it.src ? at.left : inside(mid - thing.offsetWidth / 2, thing.offsetWidth, innerWidth)}px`;
    thing.style.top = `${top}px`;
    row.style.left = `${inside(mid - wide / 2, wide, innerWidth)}px`;
    row.style.top = `${top + thing.offsetHeight + 18}px`;
    note.style.left = `${inside(mid - 80, 160, innerWidth)}px`;
    note.style.top = `${top + thing.offsetHeight + 54}px`;
    // the line keeps its place in what they are typing; a press anywhere else puts this away
    mine.addEventListener("mousedown", (ev) => ev.preventDefault());
    mine.addEventListener("click", (ev) => { if (!row.contains(ev.target)) close(); });
    mine.getBoundingClientRect();
    mine.classList.add("on");
  }

  // whether they had chosen words before the press: the window itself chooses the word under the other button
  let chosen = false;
  addEventListener("pointerdown", () => { chosen = !getSelection().isCollapsed; }, true);
  document.addEventListener("contextmenu", (ev) => {
    if (ev.defaultPrevented || ev.target.closest("input, textarea, [contenteditable]") || (chosen && !getSelection().isCollapsed)) return;
    ev.preventDefault();
    if (!getSelection().isCollapsed) getSelection().removeAllRanges();
    if (room && room.contains(ev.target)) return close();
    const img = ev.target.closest("img") || ev.target.closest("figure")?.querySelector("img"), a = ev.target.closest("a[href]");
    const from = web(ev.target.closest("[data-src]")?.dataset.src) || web(a?.href);
    // a drawn icon is kin's own, not a picture to keep
    if (img && /^data:image\/(?!svg)/.test(img.src)) show({ src: img.src, words: img.alt, url: from }, img.getBoundingClientRect());
    else if (from) {
      const line = [...(a || ev.target).getClientRects()].find((r) => ev.clientY >= r.top && ev.clientY <= r.bottom) || (a || ev.target).getBoundingClientRect();
      show({ src: "", words: "", url: from }, line);
    }
  });
  addEventListener("keydown", (ev) => {
    if (!room || ["Tab", "Enter", " ", "Shift", "Meta", "Control", "Alt"].includes(ev.key)) return;
    if (ev.key === "Escape") { ev.stopImmediatePropagation(); ev.preventDefault(); }
    close();
  }, true);
  addEventListener("resize", close);

  return { show, close };
})();
