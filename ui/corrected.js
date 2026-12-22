// A slip is put right when they pause (ADR 0049). Two seconds after the last key, macOS's own checker reads the line on
// this Mac; what is plainly a slip changes where it stands, the old word dissolving off it, and an undo forms after the
// last letter. Taken back, those words are theirs, and kin never changes them again.
"use strict";
const Corrected = (() => {
  const PAUSE = 2000;
  const box = document.getElementById("compose"), form = document.getElementById("composer");
  const over = document.createElement("div");
  over.id = "corrected";
  box.after(over);
  // what kin changed and has not been taken back: [{at, was, now}], in the order they stand
  let fixes = [], text = "", timer = 0, asked = 0, own = false;

  // a change of theirs moves what stands after it, and any correction they wrote over is no longer kin's to undo
  function followed(next) {
    const max = Math.min(text.length, next.length);
    let a = 0, b = 0;
    while (a < max && text[a] === next[a]) a++;
    while (b < max - a && text[text.length - 1 - b] === next[next.length - 1 - b]) b++;
    const end = text.length - b, by = next.length - text.length, left = [];
    for (const f of fixes) {
      if (f.at + f.now.length <= a) left.push(f);
      else if (f.at >= end) left.push({ ...f, at: f.at + by });
    }
    const undone = fixes.filter((f) => !left.some((l) => l.was === f.was && l.now === f.now));
    fixes = left;
    return undone;
  }
  // every change is made as if typed, so the Mac's own undo still steps back through it
  function put(changes, from, to) {
    const caret = box.selectionStart;
    let moved = 0;
    own = true;
    for (const f of [...changes].sort((x, y) => y.at - x.at)) {
      box.setSelectionRange(f.at, f.at + f[from].length);
      document.execCommand("insertText", false, f[to]);
      if (f.at + f[from].length <= caret) moved += f[to].length - f[from].length;
    }
    box.setSelectionRange(caret + moved, caret + moved);
    own = false;
    text = box.value;
  }
  const can = () => document.activeElement === box && !form.classList.contains("sent") && box.selectionStart === box.selectionEnd;

  async function look() {
    const was = box.value, n = ++asked;
    // a key is never looked at, not even here
    if (!was.trim() || !can() || KEY_SHAPE.test(was.trim())) return;
    let got = [];
    try { got = JSON.parse(await vow.corrected(was)); } catch (_) { return; }
    // they went on meanwhile: the next pause looks again
    if (n !== asked || box.value !== was || !got.length || !can()) return;
    put(got, "was", "now");
    let by = 0;
    const fresh = got.map((g) => { const f = { at: g.at + by, was: g.was, now: g.now }; by += g.now.length - g.was.length; return f; });
    fixes = fixes.map((f) => ({ ...f, at: f.at + got.reduce((s, g) => s + (g.at < f.at ? g.now.length - g.was.length : 0), 0) }));
    fixes = [...fixes, ...fresh].sort((x, y) => x.at - y.at);
    draw(fresh.map((f) => ({ at: f.at, length: f.now.length, gone: f.was })), true);
    centre();
  }

  // the line again, unseen, laid exactly over their words: it carries the old words as they leave, and the undo
  function draw(changed = [], forming = false) {
    const nodes = [];
    let at = 0;
    for (const c of changed) {
      nodes.push(text.slice(at, c.at));
      const word = document.createElement("b"), gone = document.createElement("i");
      gone.textContent = c.gone;
      word.append(gone, text.slice(c.at, c.at + c.length));
      nodes.push(word);
      at = c.at + c.length;
    }
    nodes.push(text.slice(at));
    if (fixes.length) nodes.push(undoMark(forming));
    over.replaceChildren(...(changed.length || fixes.length ? nodes : []));
    follow();
  }
  function undoMark(forming) {
    const b = document.createElement("button");
    b.type = "button"; b.tabIndex = -1;
    if (forming) b.className = "forming";
    b.title = b.ariaLabel = `Undo: back to ${fixes.map((f) => `“${f.was}”`).join(", ")}`;
    b.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5 4 9l4 4"/><path d="M4 9h10a5.5 5.5 0 0 1 0 11h-3"/></svg>undo';
    b.addEventListener("pointerdown", (ev) => ev.preventDefault());   // the caret stays in their words
    b.addEventListener("click", undo);
    return b;
  }
  function follow() { over.style.transform = box.scrollTop ? `translateY(${-box.scrollTop}px)` : ""; }

  function undo() {
    if (!fixes.length) return;
    const back = fixes;
    box.focus({ preventScroll: true });
    put(back, "now", "was");
    fixes = [];
    let by = 0;
    draw(back.map((f) => { const c = { at: f.at + by, length: f.was.length, gone: f.now }; by += f.was.length - f.now.length; return c; }));
    theirs(back);
    centre();
  }
  function theirs(words) { vow.keep_words(JSON.stringify(words.map((f) => f.was))).catch(() => {}); }

  box.addEventListener("scroll", follow, { passive: true });
  box.addEventListener("input", (ev) => {
    if (own) return;
    const undone = followed(box.value);
    text = box.value;
    // taken back with the Mac's own undo: those words are theirs too
    if (ev.inputType === "historyUndo" && undone.length) theirs(undone);
    if (over.childElementCount || fixes.length) draw();
    clearTimeout(timer); asked++;
    if (text && !ev.isComposing) timer = setTimeout(look, PAUSE);
  });

  return {
    own: () => own,
    standing: () => fixes.length > 0,
    // the words were sent or cleared
    clear() { clearTimeout(timer); asked++; fixes = []; text = ""; over.replaceChildren(); },
  };
})();
