// Looking closer (ADR 0095): a picture of the answer's or of a pin's, opened large. It is what they are talking about while
// it is open, as a space or an app is: kin sees it, what it says is said under it a line at a time, and as each place
// is found in the picture they are taken nearer to it and the rest is dimmed. A click, Esc or the cross puts it away; the
// arrow keys go to the pictures beside it.
const Look = (() => {
  const WIDEST = 1280, MOST = 0.5, NEAREST = 5, STEP = 1.6;      // MOST: a place that takes up more of the picture than this is all of it
  const view = document.getElementById("look"), frame = view.querySelector(".frame"), near = view.querySelector(".near"), veil = view.querySelector(".veil"), says = view.querySelector(".says");
  let fig = null, lands = null, passing = false, under = 0, turnNo = 0, next = 0, at = { x: 0.5, y: 0.5, z: 1 };
  const others = () => Made.front() || Easel.on() || Space.on();
  const on = () => !!fig && !passing, img = () => near.querySelector("img");
  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

  function open(from, moment) {
    if (!from.classList.contains("in") || from.classList.contains("film")) return;
    const was = from.querySelector("img"), pic = Blocks.el("img"), fresh = !on();
    pic.src = was.src; pic.alt = was.alt; if (from.dataset.src) pic.dataset.src = from.dataset.src;
    if (img()) img().remove();
    near.prepend(pic); hush(); whole();
    if (fresh) under = others();
    fig = from; passing = moment; view.inert = false;
    document.body.classList.add("looking"); if (!moment) document.body.classList.add("app");
    requestAnimationFrame(() => view.classList.add("on"));
    if (!moment) dispatchEvent(new Event(fresh ? "front" : "looked"));
  }
  function close() {
    if (!fig) return false;
    const told = on();
    fig = null; passing = false; hush(); view.inert = true; view.classList.remove("on"); document.body.classList.remove("looking");
    if (!told) return true;
    if (!others()) document.body.classList.remove("app");
    dispatchEvent(new Event("front"));
    return true;
  }

  // ---- nearer to a place in it, the rest dimmed ----
  function goes() {
    const x = clamp(0.5 - at.x * at.z, 1 - at.z, 0), y = clamp(0.5 - at.y * at.z, 1 - at.z, 0);
    near.style.transform = `translate(${x * 100}%, ${y * 100}%) scale(${at.z})`;
  }
  function whole() { at = { x: 0.5, y: 0.5, z: 1 }; veil.classList.remove("on"); goes(); }
  function lights(box) {
    const [l, t, r, b] = (Array.isArray(box) ? box : []).map((v) => clamp(Number(v) / 1000, 0, 1));
    if (!(r > l) || !(b > t)) return;
    if ((r - l) * (b - t) > MOST) return whole();
    at = { x: (l + r) / 2, y: (t + b) / 2, z: clamp(0.5 / Math.max(r - l, b - t), 1.15, 2.4) };
    for (const [name, v] of [["--x", at.x], ["--y", at.y], ["--w", Math.max(0.05, (r - l) * 0.95)], ["--h", Math.max(0.05, (b - t) * 0.95)]]) veil.style.setProperty(name, `${v * 100}%`);
    veil.classList.add("on"); goes();
  }
  function moved(how) {
    if (how === "whole") return whole();
    at.z = clamp(at.z * (how === "closer" ? STEP : 1 / STEP), 1, NEAREST);
    if (at.z === 1) whole(); else goes();
  }

  // ---- what is said of it ----
  function hush() { turnNo++; clearTimeout(next); says.replaceChildren(); }
  // it as kin is shown it: no larger than it can make out
  function shot() {
    const pic = img(), by = Math.min(1, WIDEST / Math.max(pic.naturalWidth, pic.naturalHeight)), c = document.createElement("canvas");
    c.width = Math.round(pic.naturalWidth * by); c.height = Math.round(pic.naturalHeight * by);
    const x = c.getContext("2d"); x.fillStyle = "#fff"; x.fillRect(0, 0, c.width, c.height); x.drawImage(pic, 0, 0, c.width, c.height);
    return c.toDataURL("image/jpeg", 0.88).split(",")[1];
  }
  // what goes with what they ask: what it shows, and it, as one of theirs by its number or as it is seen
  function told() {
    if (!on()) return null;
    const kept = /^photo:(\d+)$/.exec(img().dataset.src || "");
    return { name: img().alt, photo: kept ? Number(kept[1]) : 0, picture: kept ? "" : shot() };
  }
  // what is truly up, in words, for kin to go by (ADR 0097)
  const seen = (lost = false) => `a picture opened large: ${img().alt || "it has no name"}. ${veil.classList.contains("on") ? "One place in it is brought nearer and lit" : "All of it is in view, and no place in it is lit"}${lost ? ". Where in it the last words were about was looked for and not found" : ""}`;
  function answer(text) {
    hush();
    const mark = turnNo, stop = () => turnNo !== mark, lines = Lines.of(text), boxes = [];
    let k = -1;
    const say = () => {
      if (stop() || k + 1 >= lines.length) return;
      k++; Lines.form(says, lines[k]); if (boxes[k]) lights(boxes[k]);
      next = setTimeout(say, Lines.lasts(lines[k]) * 1000);
    };
    say();
    return Lines.find(lines, (asked) => vow.picture_point(img().alt, asked, shot()), (l) => { const n = Number(l.n) - 1; if (!l.box) return; boxes[n] = l.box; if (n === k) lights(l.box); }, stop)
      .then(() => { if (!stop() && !boxes.some(Boolean)) lands(seen(true), shot(), on); });
  }
  function hears(blocks) {
    if (!on() || !blocks.length) return false;
    const how = blocks.find((b) => b.move);
    if (how) { moved(how.move); return true; }
    if (Lines.elsewhere(blocks) || !blocks.every(Lines.spoken)) { close(); return false; }
    answer(blocks.map((b) => String(b.text || "").trim()).join(" ")).catch((e) => console.warn("a place in a picture was not found:", String(e && e.message || e)));
    return true;
  }

  // shown for a moment as it comes, then back to its place, unless they have made it theirs: a press on it keeps it open
  const glance = (from, then) => { if (on()) return; open(from, true); setTimeout(() => { if (fig === from && passing) close(); then(); }, 2600); };
  view.addEventListener("click", () => { if (passing) open(fig); else close(); });
  // whatever else is opened takes its place
  addEventListener("front", () => { if (on() && others() !== under) close(); });
  const typing = () => { const c = document.activeElement; return !!c && !!("value" in c ? c.value : c.isContentEditable ? c.textContent : "").trim(); };
  addEventListener("keydown", (ev) => {
    if (!fig || typing()) return;
    const by = { ArrowRight: 1, ArrowLeft: -1 }[ev.key], row = fig.closest(".wall") || fig.parentElement, all = by && row ? [...row.querySelectorAll("figure.in:not(.film)")] : [], beside = all[all.indexOf(fig) + by];
    if (ev.key === "Escape") { ev.stopImmediatePropagation(); ev.preventDefault(); close(); }
    else if (beside) { ev.preventDefault(); open(beside, passing); }
  }, true);
  return { open: (from) => open(from), glance, close, on, told, hears, seen, begins: (came) => { lands = came; }, asked: () => { if (on()) { turnNo++; clearTimeout(next); } }, name: () => (on() ? img().alt : "") };
})();
