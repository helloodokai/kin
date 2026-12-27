// Draws blocks (say, ask, show) with its own elements. Model and fetched text only ever go in as text (ADR 0002).
"use strict";

const Blocks = (() => {
  const el = (tag, cls, text) => {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text !== undefined && text !== null) e.textContent = String(text);
    if (tag === "input" || tag === "textarea") quiet(e);
    return e;
  };
  // no writing helpers (Writing Tools, autocorrect, Grammarly) hover over kin's fields
  function quiet(e) {
    for (const [k, v] of [["spellcheck", "false"], ["autocorrect", "off"], ["autocapitalize", "off"], ["writingsuggestions", "false"],
      ["data-gramm", "false"], ["data-gramm_editor", "false"], ["data-enable-grammarly", "false"]]) e.setAttribute(k, v);
  }

  // model text, with the little markdown models write anyway: paragraphs, "- " lists, "#" headings (drawn as a
  // quiet bold line), "> " writing set apart (a message for them to send, someone's words), [text](url), bare addresses, **bold** (which may hold a link), *a title*, `code` and ``` blocks
  // (set quietly in a monospace, never with their fences). Everything still goes in
  // as text nodes; links show their words (or just the site) and open outside.
  // with a layout (ADR 0053) its parts, each under its own heading, are laid out side by side, their pictures in them
  function rich(cls, text, layout) {
    const box = el("div", cls);
    let s = String(text || "").trim();
    // steps written in one run ("...once: 1. Open ... 2. Open ...") become a list of their own
    if (/(^|\s)1\.\s/.test(s) && /\s2\.\s/.test(s)) s = s.replace(/(^|[.:!?)])\s+(\d{1,2})\.\s+(?=\S)/g, "$1\n$2. ");
    let para = [], list = null;
    const endPara = () => { if (para.length) { const q = el("p"); inline(q, para.join("\n")); box.append(q); para = []; } };
    let gallery = null;
    // a markdown table (rows of | cells | under a | --- | line) is drawn as a table, like a table block
    let rows = [];
    const endTable = () => {
      if (rows.length > 1 && /^[\s|:-]+$/.test(rows[1])) {
        const cells = (r) => r.trim().replace(/^\||\|$/g, "").split("|").map((c) => c.trim().replace(/\*\*|__|`/g, ""));
        box.append(table({ columns: cells(rows[0]), rows: rows.slice(2).map(cells) }));
      } else para.push(...rows);
      rows = [];
    };
    let code = null, quoted = null;
    const endQuote = () => { if (quoted) { const q = el("blockquote"); q.append(...rich("", quoted.join("\n").trimEnd()).children); box.append(q); quoted = null; } };
    for (const line of s.split("\n")) {
      const apart = !code && line.match(/^\s*>\s?(.*)$/);
      if (apart) { endPara(); if (rows.length) endTable(); list = null; gallery = null; (quoted ||= []).push(apart[1]); continue; }
      if (quoted && !line.trim()) { quoted.push(""); continue; }   // its paragraphs written apart are still one piece of writing
      endQuote();
      if (/^\s*```/.test(line)) {
        if (code) { code = null; continue; }
        endPara(); if (rows.length) endTable(); list = null;
        code = el("pre", "code"); box.append(code);
        continue;
      }
      if (code) { code.textContent += (code.textContent ? "\n" : "") + line; continue; }
      if (/^\s*\|.*\|\s*$/.test(line)) { if (!rows.length) { endPara(); list = null; } rows.push(line); continue; }
      if (rows.length) endTable();
      // a line of nothing but pictures joins the pictures around it: they sit together, as one view
      const pics = picturesOnly(line);
      if (pics) {
        endPara(); list = null;
        // a film with no placement given leads: they asked to watch it
        const inPart = layout && box.querySelector(".head");
        const placement = inPart ? "part" : PLACEMENTS.includes(pics[0][2]) ? pics[0][2] : filmOf(pics[0][1]) ? "lead" : "strip";
        if (!gallery) {
          gallery = el("div", `media ${placement}`); gallery.dataset.placement = placement;
          // a leading picture goes above everything; one beside the words takes its own column
          if (placement === "lead") box.prepend(gallery); else box.append(gallery);
          if (placement === "margin") box.classList.add("beside");
        }
        for (const [alt, url] of pics) gallery.append(filmOf(url) ? film(alt, url) : figure(alt, url));
        continue;
      }
      if (line.trim()) gallery = null;
      const item = line.match(/^\s*(?:[-*•]|\d+[.)])\s+(.*)$/);
      const head = line.match(/^\s*(#{1,6})\s+(.*)$/);
      if (item) {
        endPara();
        if (!list) { list = el(/^\s*\d/.test(line) ? "ol" : "ul"); box.append(list); }
        // a ticked item ("Eggs (done)", "[x] Eggs") looks ticked, struck through and faded, not written so
        const ticked = item[1].match(/^\[[xX]\]\s+(.*)$/) || item[1].match(/^(.*?)\s*\((?:done|ticked)\)$/i);
        const li = el("li", ticked ? "done" : null), words = ticked ? ticked[1] : item[1].replace(/^\[ \]\s+/, ""); li.dataset.item = words; inline(li, words); list.append(li);
        continue;
      }
      list = null;
      if (head) { endPara(); const h = el("p", "head"); h.dataset.level = head[1].length; inline(h, head[2]); box.append(h); }
      else if (!line.trim()) endPara();
      else para.push(line);
    }
    if (rows.length) endTable();
    endPara();
    endQuote();
    if (s.replace(PIC, "").trim().length > 160 || s.replace(PIC, "").trim().includes("\n")) box.classList.add("long");
    if (layout) lay(box, layout); else if (askedToSee(box)) wall(box.querySelector(".media"));
    return box;
  }

  // two pictures or more with next to nothing said are what was asked for, not something beside the words: they are laid
  // out large, whatever way was chosen for them
  const FEW_WORDS = 140;
  function askedToSee(box) {
    const views = box.querySelectorAll(".media"), said = [...box.children].filter((c) => !c.classList.contains("media"));
    return views.length === 1 && views[0].matches(".strip, .moment") && views[0].children.length > 1 && !views[0].querySelector(".film")
      && said.every((c) => c.matches("p:not(.head)")) && said.reduce((n, c) => n + c.textContent.length, 0) <= FEW_WORDS;
  }
  // a wall: rows the same width, each picture whole, as large as the room allows
  const ROW_MOST = 4;
  function wall(view) {
    const figs = [...view.children], rows = Math.ceil(figs.length / ROW_MOST), each = Math.ceil(figs.length / rows);
    figs.forEach((f, i) => f.style.setProperty("--i", i));
    view.className = "media wall";
    view.dataset.placement = "wall";
    for (let i = 0; i < figs.length; i += each) { const row = el("div", "row"); row.append(...figs.slice(i, i + each)); view.append(row); }
    hang(view);
  }
  // how tall a wall is for its width, by the pictures that have come (one still on its way is taken for a photo's shape)
  function hang(view) {
    const wide = (row) => [...row.children].reduce((n, f) => n + (parseFloat(f.style.flex) || 1.5), 0);
    view.style.setProperty("--tall", [...view.children].filter((r) => r.children.length).reduce((n, r) => n + 1 / wide(r), 0));
  }

  // the parts of an answer, each a heading and what is under it, put in the layout kin chose (ADR 0053): two or three
  // level side by side, a board, or a main part with the rest beside it. What comes before the first stays above them.
  const LAYOUTS = { two: 860, three: 1080, board: 0, main: 1000 };
  function lay(box, layout) {
    if (!(layout in LAYOUTS)) return;
    const heads = [...box.children].filter((c) => c.classList.contains("head"));
    // a title over all of them is not a part: the parts are the headings of the level that comes more than once
    const level = heads.length > 1 && heads[0].dataset.level < heads[1].dataset.level ? heads[1].dataset.level : heads[0]?.dataset.level;
    const first = heads.find((h) => h.dataset.level === level);
    if (!first) return;
    const parts = el("div", "parts");
    let part = null;
    for (const c of [...box.children].slice([...box.children].indexOf(first))) {
      if (c.classList.contains("head") && c.dataset.level === level) { part = el("section", "part"); parts.append(part); c.classList.add("name"); }
      part.append(c);
    }
    box.classList.add("laid", layout);
    roomy(box, LAYOUTS[layout] || parts.childElementCount * 330);
    if (layout === "main") { const rest = el("div", "rest"); rest.append(...[...parts.children].slice(1)); if (rest.childElementCount) parts.append(rest); }
    box.append(parts);
    // where every part is alike, a line more under the last (where it all came from, a closing word) is about them all
    const each = [...parts.children].map((p) => p.childElementCount), last = parts.lastElementChild;
    if (layout !== "main" && each.length > 2 && each.slice(0, -1).every((n) => n === each[0]) && each[each.length - 1] === each[0] + 1 && last.lastElementChild.tagName === "P") {
      last.lastElementChild.classList.add("foot");
      box.append(last.lastElementChild);
    }
  }
  // something that is easier to take in wider than a column of words: how much room it can use, in pixels. kin.js gives
  // it that, or all there is between the cues and the pins
  function roomy(box, px) { box.classList.add("wide"); box.dataset.room = px; return box; }

  // An answer still forming is drawn as it will be when done. Only what is still being written waits: a table
  // until its second row says it is one, a link or picture until its address closes, and a ** or * that has not
  // closed yet shows its words plain.
  function settled(text) {
    const s = String(text || "");
    const nl = s.lastIndexOf("\n");
    const done = s.slice(0, nl + 1).split("\n");
    // one table row alone may not be a table yet
    let k = done.length - 2;
    while (k >= 0 && /^\s*\|.*\|\s*$/.test(done[k])) k--;
    if (done.length - 2 - k === 1) done.splice(k + 1, 1);
    return done.join("\n") + tail(s.slice(nl + 1));
  }
  function tail(line) {
    if (/^\s*\|/.test(line) || /^\s*(#+|[-*•>]|\d+[.)])?\s*$/.test(line)) return "";
    let t = line;
    // a * at the very end may be the first half of a ** still coming
    if (/\*$/.test(t) && !/(^|[^*])\*\*$/.test(t)) t = t.replace(/\*+$/, "");
    const open = t.lastIndexOf("[");
    if (open >= 0 && !/^\[[^\]]*\]\((?:[^\s()]|\([^\s()]*\))*\)/.test(t.slice(open))) t = t.slice(0, t[open - 1] === "!" ? open - 1 : open);
    if ((t.match(/\*\*/g) || []).length % 2) { const i = t.lastIndexOf("**"); t = t.slice(0, i) + t.slice(i + 2); }
    const opens = [...t.matchAll(/(?<![\w*])\*(?![\s*])/g)].filter((m) => !/^\s*$/.test(t.slice(0, m.index)));
    const i = opens.length ? opens[opens.length - 1].index : -1;
    if (i >= 0 && !t.slice(i + 1).includes("*")) t = t.slice(0, i) + t.slice(i + 1);
    return t;
  }
  const forming = (text, layout) => {
    const box = rich("say", text, layout);
    if (box.classList.contains("board")) box.dataset.room = 1e5;   // how many are to come is not known yet: they start in their places
    return box;
  };
  // the pictures already showing (in the words or the strip) move into a new drawing of the same words, so they
  // never load or fade twice
  function keep(froms, into) {
    const key = (e) => `${e.tagName} ${e.dataset.src}`;
    const old = new Map();
    for (const from of froms) for (const e of from.querySelectorAll("[data-src]")) if (!old.has(key(e))) old.set(key(e), e);
    for (const e of into.querySelectorAll("[data-src]")) {
      const o = old.get(key(e));
      if (!o) continue;
      e.dataset.kept = "1"; old.delete(key(e));
      // a whole picture moves with its names
      const was = o.closest(".media.whole"), now = e.closest(".media.whole");
      if (was && now) now.replaceWith(was); else e.replaceWith(o);
    }
  }

  // an address may hold brackets of its own, as Wikimedia's do: "...S1_(51179795259).jpg"
  const URL = "(?:photo:\\d+|https?:\\/\\/(?:[^\\s()]|\\([^\\s()]*\\))+)";   // photo:ID is a photo the person gave kin
  // ![what it shows](address "placement"): the placement, if any, says how the pictures sit (see PLACEMENTS)
  const PIC = new RegExp(`!\\[([^\\]]*)\\]\\((${URL})(?:\\s+"(\\w+)")?\\)`, "g");
  function picturesOnly(line) {
    if (!line.trim() || line.replace(PIC, "").trim()) return null;
    return [...line.matchAll(PIC)].map((m) => [m[1], m[2], m[3]]);
  }
  // an address that is a picture file itself, not a page about one ("/wiki/File:Owl.jpg")
  const isPicture = (url) => /^[^?#]*\.(?:jpe?g|png|webp|gif|avif)(?:[?#][^\s]*)?[.,;:]*$/i.test(url) && !/\/[^/]*:[^/]*$/.test(url.replace(/[?#].*$/, "").replace(/[.,;:]*$/, ""));
  // the placements, how pictures sit: strip (small, apart, at the foot), moment (the middle for a moment, then the strip),
  // margin (beside the words), lead (wide, above the words), whole (the picture is the answer, large in the middle).
  // Several that are the whole answer are laid out as a wall by kin itself (askedToSee)
  const PLACEMENTS = ["strip", "moment", "margin", "lead", "whole"];

  // the names of a painted picture's parts (ADR 0068), in two straight columns beside it, a hairline from each to its
  // part, coming one after another. The first time, kin's model finds the parts; a model that cannot see leaves them under it
  let hear = async () => {};
  // a thing painted by itself comes with empty room about it: what it truly fills, as shares of the whole, and whether
  // a place on it is the thing or the room. "" for a picture with no room about it
  const GRID = 160;
  function filled(img) {
    const c = document.createElement("canvas"), w = GRID, h = Math.max(1, Math.round(GRID * img.naturalHeight / Math.max(1, img.naturalWidth)));
    c.width = w; c.height = h;
    const x = c.getContext("2d", { willReadFrequently: true });
    x.drawImage(img, 0, 0, w, h);
    const px = x.getImageData(0, 0, w, h).data, on = (i, j) => px[(j * w + i) * 4 + 3] > 90;
    let l = w, t = h, r = -1, b = -1;
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (on(i, j)) { l = Math.min(l, i); r = Math.max(r, i); t = Math.min(t, j); b = Math.max(b, j); }
    if (r < l || (r - l + 1) * (b - t + 1) > w * h * .97) return null;
    // the nearest place on the thing to one that missed it
    const onto = (u, v) => {
      let best = [u, v], near = Infinity;
      for (let j = t; j <= b; j++) for (let i = l; i <= r; i++) if (on(i, j)) { const d = ((i + .5) / w - u) ** 2 + (((j + .5) / h - v) * h / w) ** 2; if (d < near) { near = d; best = [(i + .5) / w, (j + .5) / h]; } }
      return near < .0002 ? [u, v] : best;
    };
    return { l: Math.max(0, l - 1) / w, t: Math.max(0, t - 1) / h, r: Math.min(w, r + 2) / w, b: Math.min(h, b + 2) / h, onto };
  }
  // the picture cut to what it fills, so the thing itself is as large as the room allows
  function trimmed(img) {
    const f = filled(img);
    if (!f) return null;
    const c = document.createElement("canvas"), W = img.naturalWidth, H = img.naturalHeight;
    c.width = Math.round((f.r - f.l) * W); c.height = Math.round((f.b - f.t) * H);
    c.getContext("2d").drawImage(img, -f.l * W, -f.t * H);
    return { src: c.toDataURL("image/png"), f };
  }
  const COLUMN = 190, APART = 14;
  async function named(row, fig) {
    const id = Number((fig.dataset.src.match(/^photo:(\d+)$/) || [])[1]), kept = id && typeof vow !== "undefined" ? JSON.parse((await vow.picture_names(id)) || "null") : null;
    // an answer drawn again moves its row, out of the page for that moment
    const here = async () => row.isConnected || (await new Promise((r) => setTimeout(r, 400)), row.isConnected);
    if (!kept || !(await here())) return;
    row.classList.add("names");
    let places = kept.places;
    if (!places.length) {
      const job = await vow.point_out(id);
      if (job) { await hear([job], () => {}, () => !row.isConnected); places = JSON.parse((await vow.pointed_out(id, job)) || "[]"); }
    }
    if (!(await here())) return;
    if (!places.length) { row.append(el("p", "parts", kept.names.join(" · "))); return; }
    const img = fig.querySelector("img"), NS = "http://www.w3.org/2000/svg", svg = document.createElementNS(NS, "svg");
    svg.setAttribute("aria-hidden", "true");
    const cut = fig.cut, labels = places.map((q, i) => {
      const [u, v] = cut ? cut.onto(q.x / 1000, q.y / 1000) : [q.x / 1000, q.y / 1000], p = cut ? { x: (u - cut.l) / (cut.r - cut.l), y: (v - cut.t) / (cut.b - cut.t) } : { x: u, y: v };
      const word = el("span", "part-name", q.name[0].toUpperCase() + q.name.slice(1)), g = document.createElementNS(NS, "g");
      for (const c of ["under", "line"]) { const l = document.createElementNS(NS, "polyline"); l.setAttribute("class", c); l.setAttribute("pathLength", "1"); g.append(l); }
      const dot = document.createElementNS(NS, "circle"); dot.setAttribute("r", "3"); g.append(dot);
      for (const e of [word, g]) e.style.setProperty("--i", i);
      word.addEventListener("pointerenter", () => { row.classList.add("one"); g.classList.add("on"); word.classList.add("on"); });
      word.addEventListener("pointerleave", () => { row.classList.remove("one"); g.classList.remove("on"); word.classList.remove("on"); });
      svg.append(g); row.append(word);
      return { p, word, g, dot };
    });
    row.append(svg);
    const lay = () => {
      const all = row.getBoundingClientRect(), pic = img.getBoundingClientRect();
      if (!pic.width) return;
      const left = pic.left - all.left, top = pic.top - all.top, narrow = left < COLUMN - 40;
      row.classList.toggle("narrow", narrow);
      if (narrow) return;
      svg.setAttribute("viewBox", `0 0 ${all.width} ${all.height}`);
      const at = labels.map((l) => ({ ...l, x: left + l.p.x * pic.width, y: top + l.p.y * pic.height })).sort((a, b) => a.x - b.x), half = Math.ceil(at.length / 2);
      // each side takes the parts nearer to it, never many more than the other
      let split = at.filter((l) => l.p.x < .5).length;
      split = Math.max(half - 1, Math.min(half + (at.length % 2 ? 0 : 1), split));
      for (const [side, mine] of [["left", at.slice(0, split)], ["right", at.slice(split)]]) {
        mine.sort((a, b) => a.y - b.y);
        const tall = mine.map((l) => l.word.offsetHeight);
        let y = 0;
        mine.forEach((l, i) => { l.top = Math.max(l.y - tall[i] / 2, y); y = l.top + tall[i] + APART; });
        let foot = all.height;
        for (let i = mine.length - 1; i >= 0; i--) { mine[i].top = Math.min(mine[i].top, foot - tall[i]); foot = mine[i].top - APART; }
        mine.forEach((l, i) => {
          const from = side === "left" ? Math.min(l.word.offsetWidth, COLUMN) + 10 : all.width - COLUMN - 10, mid = l.top + tall[i] / 2, way = side === "left" ? 1 : -1;
          l.word.style.cssText += `;top:${l.top}px;left:${side === "left" ? 0 : all.width - COLUMN}px`;
          const bend = from + way * Math.max(0, Math.abs(l.x - from) - Math.abs(l.y - mid));
          for (const p of l.g.querySelectorAll("polyline")) p.setAttribute("points", `${from},${mid} ${bend},${mid} ${l.x},${l.y}`);
          l.dot.setAttribute("cx", l.x); l.dot.setAttribute("cy", l.y);
        });
      }
    };
    lay(); new ResizeObserver(lay).observe(row);
    requestAnimationFrame(() => row.classList.add("told"));
  }

  function inline(parent, s) {
    const re = new RegExp(`!\\[([^\\]]*)\\]\\((${URL})\\)|\\[([^\\]]+)\\]\\((${URL})\\)|(https?:\\/\\/[^\\s)\\]]+)|\\*\\*(.+?)\\*\\*|\\x60([^\\x60\\n]+)\\x60|(?<![\\w*])\\*(?![\\s*])([^*\\n]+?)(?<!\\s)\\*(?![\\w*])`, "g");
    let at = 0, m;
    while ((m = re.exec(s))) {
      parent.append(s.slice(at, m.index));
      if (m[2] !== undefined) parent.append(filmOf(m[2]) ? link(m[1] || site(m[2]), m[2]) : picture(m[1], m[2]));
      else if (m[6] !== undefined) { const b = el("strong"); inline(b, m[6]); parent.append(b); }
      else if (m[7] !== undefined) parent.append(el("code", "", m[7]));
      else if (m[8] !== undefined) { const i = el("em"); inline(i, m[8]); parent.append(i); }
      else if (isPicture(m[4] || m[5])) {
        // the address of a picture file, written as a link or bare, is the picture
        const [, url, after] = /^(.*?)([.,;:]*)$/.exec(m[4] || m[5]);
        if (m[3]) parent.append(m[3]);
        parent.append(picture(m[3] || "", url), after);
      }
      else {
        // an address written out, as a link's own words or bare, is said by its site; the sentence's stop after it is not part of it
        const [, url, after] = m[4] ? [, m[4], ""] : /^(.*?)([.,;:!?]*)$/.exec(m[5]);
        parent.append(link(m[3] && !/^https?:\/\//.test(m[3]) ? m[3] : site(url), url), after);
      }
      at = re.lastIndex;
    }
    parent.append(s.slice(at));
  }

  // a picture an answer brings: a thumbnail for the strip apart from the words (kin.js moves it there). A click
  // looks closer.
  function figure(alt, url) {
    const fig = el("figure", "pic"), img = el("img");
    fig.dataset.src = url;
    img.alt = alt;
    fig.append(img);
    if (alt) fig.append(el("figcaption", null, alt));
    img.addEventListener("load", () => {
      const row = fig.closest(".media.whole"), cut = row && !fig.cut && trimmed(img);
      if (cut) { fig.cut = cut.f; img.src = cut.src; return; }      // it loads again, cut to the thing itself
      if (row && row.parentElement && row.parentElement.textContent.length > 260) row.classList.add("told-long");
      if (row) named(row, fig).catch(() => { /* a picture without its names is still the picture */ });
      fig.style.flex = `${img.naturalWidth / Math.max(1, img.naturalHeight)} 1 0`;
      if (fig.closest(".wall")) hang(fig.closest(".wall"));
      fig.classList.add("in");
    });
    // one that cannot be had quietly leaves the strip
    const instead = () => { const row = fig.parentElement; fig.remove(); if (row && !row.children.length) row.classList.remove("on"); if (row && row.closest(".wall")) hang(row.closest(".wall")); };
    // fetched a moment later, unless a picture already showing took its place (keep)
    queueMicrotask(() => {
      if (fig.dataset.kept) return;
      if (typeof vow !== "undefined") source(url).then((src) => { if (String(src).startsWith("data:image/")) img.src = src; else instead(); }).catch(instead);
      else img.src = url;
    });
    fig.addEventListener("click", () => Look.open(fig));
    return fig;
  }

  // those of an answer that kin found somewhere, not one of theirs
  const found = () => [...document.querySelectorAll("#stage figure.pic:not(.film), #strip figure.pic:not(.film)")].filter((f) => !/^photo:/.test(f.dataset.src || ""));
  // these, small and side by side in their order, as one picture for kin to look at
  function sheet(figs) {
    const across = Math.min(3, figs.length), side = 420, c = document.createElement("canvas"), x = c.getContext("2d");
    c.width = across * side; c.height = Math.ceil(figs.length / across) * side; x.fillStyle = "#777"; x.fillRect(0, 0, c.width, c.height);
    figs.forEach((f, k) => { const p = f.querySelector("img"), by = Math.min(side / p.naturalWidth, side / p.naturalHeight), w = p.naturalWidth * by, h = p.naturalHeight * by; x.drawImage(p, k % across * side + (side - w) / 2, Math.floor(k / across) * side + (side - h) / 2, w, h); });
    return c.toDataURL("image/jpeg", 0.85).split(",")[1];
  }

  // a picture in the middle of a sentence: kin fetches it (the page may only load from kin), and it fades in when it comes
  function picture(alt, url) {
    const img = el("img", "pic");
    img.dataset.src = url;
    img.alt = alt; img.title = alt;
    // one that cannot be had becomes a link to it, so it is still a click away
    const instead = () => img.replaceWith(link(alt || site(url), url));
    queueMicrotask(() => {
      if (img.dataset.kept) return;
      if (typeof vow !== "undefined") source(url).then((src) => { if (String(src).startsWith("data:image/")) img.src = src; else instead(); }).catch(instead);
      else img.src = url;
    });
    img.addEventListener("load", () => img.classList.add("in"));
    return img;
  }

  // where a picture comes from: photo:ID is a photo the person gave kin, kept in its store; anything else kin fetches.
  // An answer is drawn again and again as it is said, so each address is asked for once and that answer shared; one
  // that could not be had is asked for anew a minute later
  const asked = new Map();
  function source(url) {
    if (!asked.has(url)) {
      const got = sourced(url);
      asked.set(url, got);
      got.catch(() => "").then((src) => setTimeout(() => asked.delete(url), src ? 5000 : 60000));
    }
    return asked.get(url);
  }
  // it comes while kin does other things
  async function fetched(url, whole) {
    const job = await vow.image_ask(url, whole);
    if (!job) return "";
    await hear([job]);
    return vow.image_came(job);
  }
  async function sourced(url) {
    const id = (String(url).match(/^photo:(\d+)$/) || [])[1];
    if (id) {
      const doc = JSON.parse((await vow.read_doc(Number(id))) || "null");
      return doc && doc.kind === "photo" ? `data:image/${/^iVBO/.test(doc.body) ? "png" : /^UklG/.test(doc.body) ? "webp" : "jpeg"};base64,${doc.body}` : "";
    }
    // a site asked too much at once says so: asked again a little later each time, then let go
    for (const wait of [2, 5, 10, 0]) {
      let src = await fetched(url, false);
      if (src === "whole") src = await fetched(url, true);
      if (src !== "later") return src === "whole" ? "" : src;
      if (wait) await new Promise((r) => setTimeout(r, wait * 1000));
    }
    return "";
  }

  const site = (url) => { try { return new window.URL(url).hostname.replace(/^www\./, ""); } catch (_) { return url; } };

  // a link opens outside, except a link to a film, which kin plays itself
  function link(words, url) {
    const a = el("a", null, words);
    a.href = url;
    a.title = url;
    a.addEventListener("click", (ev) => { ev.preventDefault(); if (filmOf(url)) watch(words, url); else window.open(url); });
    return a;
  }

  // Films: a YouTube or Vimeo address, or a video file (.mp4, .webm, .mov). An answer shows a film as its still,
  // sitting where pictures sit; a click watches it. kin's page cannot hold the film itself (it loads nothing from
  // the web and frames nothing), so kin's player plays it over the window, in the place the page steps back for it
  // (film.m). This only says which addresses are films; kin's film_of says it again before anything plays.
  function filmOf(url) {
    let u;
    try { u = new window.URL(url); } catch (_) { return null; }
    if (u.protocol !== "https:") return null;
    const host = u.hostname.replace(/^(www|m)\./, ""), yt = /^[\w-]{11}$/;
    if (/^(youtube\.com|youtube-nocookie\.com|music\.youtube\.com)$/.test(host)) {
      const id = u.pathname === "/watch" ? u.searchParams.get("v") : (u.pathname.match(/^\/(?:shorts|embed|live)\/([^/]+)$/) || [])[1];
      return yt.test(id || "") ? { kind: "youtube", id } : null;
    }
    if (host === "youtu.be") { const id = u.pathname.slice(1); return yt.test(id) ? { kind: "youtube", id } : null; }
    const vimeo = host === "vimeo.com" ? u.pathname.match(/^\/(\d+)$/) : host === "player.vimeo.com" ? u.pathname.match(/^\/video\/(\d+)$/) : null;
    if (vimeo) return { kind: "vimeo", id: vimeo[1] };
    return /\.(mp4|webm|mov|m4v)$/i.test(u.pathname) ? { kind: "file" } : null;
  }
  const PLAY = '<span class="play" aria-hidden="true"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9.5 7.2v9.6l7.6-4.8z" fill="currentColor"/></svg></span>';

  // a film's still, as a data: address, "" when it has none; it comes while kin does other things
  async function stillOf(url) {
    const film = JSON.parse(await vow.film_ask(url));
    if (film.job) { await hear([film.job]); film.at = await vow.film_came(film.job); }
    return film.at ? source(film.at) : "";
  }

  // a film in an answer: its still (a file has none, so a quiet frame), a plain play mark, its caption; a click watches
  function film(alt, url) {
    const fig = el("figure", "pic film"), img = el("img");
    fig.dataset.src = url;
    img.alt = alt;
    fig.append(img);
    fig.insertAdjacentHTML("beforeend", PLAY);       // a fixed icon, never model text
    if (alt) fig.append(el("figcaption", null, alt));
    fig.style.flex = `${16 / 9} 1 0`;
    const bare = () => { img.remove(); fig.classList.add("bare", "in"); };
    img.addEventListener("load", () => fig.classList.add("in"));
    queueMicrotask(() => {
      if (fig.dataset.kept) return;
      if (typeof vow !== "undefined") stillOf(url).then((src) => { if (src) img.src = src; else bare(); }).catch(bare);
      else bare();
    });
    fig.addEventListener("click", () => watch(alt, url, img.src));
    return fig;
  }

  // watching: the film alone in the middle, the rest stepped back, like looking closer. The page holds its still
  // in the film's place and kin's player forms over it. Esc, a click off the film, or the cross ends it; both
  // dissolve together. The place is the window less these margins, as large as fits at 16:9: film.m works it out
  // the same way, so the two agree as the window changes.
  const AT = { top: 64, side: 40, bottom: 88 }, RATIO = 16 / 9;
  let watching = null;
  function place(frame) {
    const W = innerWidth, H = innerHeight;
    const w = Math.max(160, Math.min(W - 2 * AT.side, (H - AT.top - AT.bottom) * RATIO)), h = w / RATIO;
    Object.assign(frame.style, { left: `${Math.round((W - w) / 2)}px`, top: `${Math.round(AT.top + (H - AT.top - AT.bottom - h) / 2)}px`,
      width: `${Math.round(w)}px`, height: `${Math.round(h)}px` });
  }
  function watch(alt, url, still) {
    if (watching === url) return;
    Look.close();
    let view = document.getElementById("watch");
    if (!view) {
      view = el("div"); view.id = "watch"; document.body.append(view);
      view.addEventListener("click", (ev) => { if (!ev.target.closest(".frame")) unwatch(); });
      addEventListener("resize", () => { const f = view.querySelector(".frame"); if (f) place(f); });
    }
    const frame = el("div", "frame"), shut = el("button", "shut");
    shut.type = "button";
    shut.setAttribute("aria-label", "Stop watching");
    shut.title = "Stop watching (Esc)";
    shut.insertAdjacentHTML("beforeend", '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12"/></svg>');
    shut.addEventListener("click", unwatch);
    if (still) { const img = el("img"); img.src = still; img.alt = ""; frame.append(img); }
    frame.append(shut);
    if (alt) frame.append(el("p", null, alt));
    place(frame);
    view.replaceChildren(frame);
    watching = url;
    document.body.classList.add("watching");
    requestAnimationFrame(() => view.classList.add("on"));
    // the player is asked for once the page has stepped back, so it forms over the still, not over the answer
    setTimeout(() => { if (watching === url && typeof vow !== "undefined") vow.film_play(url, AT.top, AT.side, AT.bottom); }, 450);
    // kept as watched, so "what was I watching last night" has an answer (ADR 0027)
    if (typeof vow !== "undefined" && vow.watched) vow.watched(url, alt || site(url));
  }
  function unwatch() {
    if (!watching) return;
    watching = null;
    if (typeof vow !== "undefined") vow.film_stop();
    document.body.classList.remove("watching");
    document.getElementById("watch")?.classList.remove("on");
  }
  window.addEventListener("keydown", (ev) => {
    if (watching && ev.key === "Escape") { ev.stopImmediatePropagation(); ev.preventDefault(); unwatch(); }
  }, true);

  // A long answer shows its start, cut at a paragraph, and ends in …, which opens the rest where it is; under it, and under a document (one that opens
  // with a # title), are the ways to keep the whole of it (ADR 0042).
  const LONG = 2400, LAID = 6000;   // laid out, there is room for more before it is cut
  function say(b) {
    const text = String(b.text || "").trim();
    const title = (text.match(/^#\s+(.+)$/m) || [])[1];
    const short = shortened(text, b.layout ? LAID : LONG);
    const whole = () => toCopy(rich("say", text, b.layout));
    if (!short && !b.save && !b.saved && !/^#\s/.test(text)) return whole();
    const box = short ? rich("say", short, b.layout) : whole();
    box.classList.add("long");
    if (short) box.append(theRest(box, whole));
    box.append(ways(title || "kin", text, b));
    return box;
  }
  // the … a long answer ends in: a press, and the rest comes in under what they have read, which stays where it is
  function theRest(box, whole) {
    const more = el("button", "more", "…");
    more.type = "button";
    more.title = "Read the rest";
    more.ariaLabel = "Read the rest";
    more.addEventListener("click", () => {
      const read = [...box.children].indexOf(more), all = [...whole().children], rest = all.slice(read), last = more.previousElementSibling;
      // one it stopped in the middle of (a list, a message) is whole again
      if (last && last.textContent !== all[read - 1].textContent) last.replaceWith(all[read - 1]);
      for (const part of rest) part.classList.add("after");
      more.replaceWith(...rest);
    });
    return more;
  }
  // writing set apart is mostly theirs to use elsewhere, a message to send: under it is a way to copy it as it reads, without
  // its marks. A line or two of someone's words is only to read
  const TO_USE = 100;
  function toCopy(box) {
    for (const quote of box.querySelectorAll("blockquote")) {
      if (quote.textContent.length < TO_USE) continue;
      const b = el("button", "way"), mark = el("i"), word = el("span", null, "Copy");
      const now = (state) => { b.dataset.state = state; word.textContent = state ? "Copied" : "Copy"; mark.innerHTML = Icons.svg(state ? "check" : "copy"); };   // a fixed icon
      b.type = "button";
      b.append(mark, word);
      now("");
      b.addEventListener("click", () => {
        const words = [...quote.children].filter((c) => c !== b).map((c) => c.innerText.trim()).join("\n\n"), put = (ev) => { ev.preventDefault(); ev.clipboardData.setData("text/plain", words); };
        document.addEventListener("copy", put, { once: true });
        const done = document.execCommand("copy");
        document.removeEventListener("copy", put);
        if (!done) return;
        now("saved");
        setTimeout(() => now(""), 4000);
      });
      quote.append(b);
    }
    return box;
  }
  // the ways to keep an answer, each a picture and a word: a click saves the whole of it in their Downloads and opens
  // it. The one saved says so where it is. The page hears each (kin:ways), so the flock can tell it too
  const WAYS_TO_KEEP = [
    ["PDF", "file-text", async (title, text) => printed(await vow.print_pdf(slug(title), await printable(title, text)))],
    ["Markdown", "hash", (title, text) => vow.save_words(`${slug(title)}.md`, text)],
    ["Text", "align-left", (title, text) => vow.save_words(`${slug(title)}.txt`, text)],
  ];
  function ways(title, text, { save, saved }) {
    const row = el("div", "ways"), note = el("span", "note");
    note.setAttribute("role", "status");
    const tell = (what) => document.dispatchEvent(new CustomEvent("kin:ways", { detail: { what, row } }));
    WAYS_TO_KEEP.forEach(([name, icon, keep], i) => {
      const b = el("button", "way"), mark = el("i");
      b.type = "button";
      b.style.setProperty("--i", i);
      b.title = `Save it to your Downloads as ${name}`;
      b.append(mark, el("span", null, name));
      const now = (state) => { b.dataset.state = state; mark.innerHTML = Icons.svg(state === "saved" ? "check" : icon); };   // a fixed icon
      const go = async () => {
        if (b.dataset.state) return;
        now("saving"); note.textContent = "Saving";
        tell("saving");
        let ok = false;
        try { ok = !!(await keep(title, text)); } catch (_) { ok = false; }
        now(ok ? "saved" : "");
        note.textContent = ok ? "In your Downloads" : `Couldn't save it as ${name}`;
        tell(ok ? "saved" : "missed");
      };
      b.addEventListener("click", go);
      now(saved === name ? "saved" : "");
      row.append(b);
      if (save === name) queueMicrotask(go);   // asked for as a file already
    });
    if (saved) note.textContent = "In your Downloads";
    row.append(note);
    return row;
  }
  // whether the PDF being printed came: asked for up to a minute
  async function printed(base) {
    for (let t = 0; base && t < 120; t++) {
      const came = await vow.pdf_came(base);
      if (came) return came === "yes";
      await new Promise((r) => setTimeout(r, 500));
    }
    return false;
  }
  // the whole text as a page of its own for print: drawn the way kin draws it, kept out of sight while its
  // pictures come (each given up on after 15 seconds), then written out with them inside it
  async function printable(title, text) {
    const box = rich("say", text);
    const away = el("div");
    away.style.cssText = "position:fixed;left:-10000px;top:0;width:640px;visibility:hidden";
    away.append(box);
    document.body.append(away);
    const settled = () => [...box.querySelectorAll("img")].every((i) => i.src && i.complete);
    for (let t = 0; t < 150 && !settled(); t++) await new Promise((r) => setTimeout(r, 100));
    box.querySelectorAll("img").forEach((i) => { if (!i.src || !i.complete || !i.naturalWidth) (i.closest("figure") || i).remove(); });
    away.remove();
    const esc = (s) => s.replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[c]);
    return `<!doctype html><html><head><meta charset="utf-8"><title>${esc(title.replace(/[*_`]/g, ""))}</title><style>${PRINT}</style></head><body>${box.innerHTML}</body></html>`;
  }
  const PRINT = "body{font:11.5pt/1.55 -apple-system,'Helvetica Neue',sans-serif;color:#1d1d1f;margin:0}"
    + "p,ul,ol,table{margin:0 0 .8em}.head{font-weight:600;font-size:12.5pt;margin:1.2em 0 .3em}.head[data-level='1']{font-size:22pt;line-height:1.2;margin:0 0 .6em}.head[data-level='2']{font-size:15pt;margin:1.4em 0 .4em}img{max-width:100%;height:auto}img.pic{display:block;margin:.6em 0}"
    + ".media{display:flex;gap:8px;flex-wrap:wrap;margin:0 0 1em}figure{margin:0;flex:1 1 200px}figure img{width:100%;display:block;border-radius:4px}"
    + "figcaption{font-size:9pt;color:#6e6e73;margin-top:.3em}table{border-collapse:collapse}td,th{border-bottom:1px solid #ddd;padding:.3em .6em;text-align:left}"
    + "blockquote{margin:0 0 .8em;padding-left:1.4em}a{color:inherit}.head,figure,img,tr{break-inside:avoid}.head{break-after:avoid}button{display:none}";

  // the text up to the last paragraph break before limit (a line break, then a sentence end, if none), or null
  // when it all fits
  function shortened(text, limit) {
    if (text.length <= limit) return null;
    const head = text.slice(0, limit);
    for (const end of ["\n\n", "\n", ". "]) {
      const i = head.lastIndexOf(end);
      if (i > limit / 2) return head.slice(0, i + (end === ". " ? 1 : 0)).trimEnd();
    }
    return head.trimEnd();
  }
  const slug = (s) => s.toLowerCase().replace(/[*_`]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60) || "kin";

  const ARROW = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h13M13 6l6 6-6 6"/></svg>';

  // A photo field is a round window: the camera when the app has one (the person sees it before anything is
  // taken), otherwise a place to drop or paste a picture. snap() gives the JPEG's base64, or "".
  let closeEyes = () => {};
  function eye() {
    const box = el("div", "eye");
    const view = el("canvas");
    view.width = 480; view.height = 480;
    let dropped = "", live = false, stop = () => {};
    box.append(view, el("span", "hint", "Drop or paste a photo"));
    const show = (src) => {
      const img = new Image();
      img.onload = () => {
        const k = Math.max(view.width / img.width, view.height / img.height), g = view.getContext("2d");
        g.drawImage(img, (view.width - img.width * k) / 2, (view.height - img.height * k) / 2, img.width * k, img.height * k);
        box.classList.add("seen");
      };
      img.src = src;
    };
    box.addEventListener("drop", (ev) => {
      const f = ev.dataTransfer && ev.dataTransfer.files[0];
      if (!f || !f.type.startsWith("image/")) return;
      ev.preventDefault(); ev.stopPropagation();
      const r = new FileReader();
      r.onload = () => { dropped = String(r.result); show(dropped); };
      r.readAsDataURL(f);
    });
    if (typeof vowCamera !== "undefined" && typeof vow !== "undefined" && vow.eyes) {
      vow.eyes(true).then((ok) => {
        if (!ok) return;
        live = true;
        box.classList.add("live", "seen");
        stop = vowCamera.preview(view, { mirror: true });
      });
    }
    closeEyes = () => { stop(); if (live) vow.eyes(false); live = false; };
    const snap = async () => {
      if (!live && !dropped) return "";
      const out = document.createElement("canvas");
      out.width = view.width; out.height = view.height;
      out.getContext("2d").drawImage(view, 0, 0);
      closeEyes();
      return out.toDataURL("image/jpeg", 0.85).split(",")[1];
    };
    return { box, snap };
  }
  function stopEyes() { closeEyes(); closeEyes = () => {}; }

  // onSubmit(title, values, secrets, photo): secrets are [{name, value, host}] to keep before the turn goes on;
  // photo is a JPEG's base64 when the form had a photo field, else ""
  function ask(b, onSubmit) {
    const form = el("form", "ask");
    // a short title is a heading; a long one (often steps with links) is read like an answer
    if (b.title) form.append(b.title.length > 90 || b.title.includes("](") ? rich("say", b.title) : el("h2", null, b.title));
    // what goes, word for word (a draft to type, a note to send), under the question
    if (b.text && !(b.fields || []).length) form.append(el("p", "draft", b.text));
    const inputs = [];
    for (const f of b.fields || []) {
      const label = el("label");
      label.append(el("span", null, f.label || f.name));
      let input;
      if (f.kind === "photo") {
        const e = eye();
        label.append(e.box);
        form.append(label);
        inputs.push({ f, input: null, snap: e.snap });
        continue;
      }
      if (f.kind === "long") {
        input = el("textarea");
        input.rows = 3;
        const grow = () => { input.style.height = "auto"; input.style.height = input.scrollHeight + "px"; };
        input.addEventListener("input", grow);
      }
      else if (f.kind === "choice") {
        input = el("select");
        for (const c of f.choices || []) input.append(el("option", null, c));
      } else {
        input = el("input");
        input.type = { number: "number", date: "date", secret: "password" }[f.kind] || "text";
      }
      input.name = f.name;
      label.append(input);
      form.append(label);
      const entry = { f, input };
      inputs.push(entry);
      // choosing "Other" turns the choice into a line to type the answer, in the same form
      if (f.kind === "choice") input.addEventListener("change", () => {
        if (!/^other\b/i.test(entry.input.value)) return;
        const typed = el("input");
        typed.type = "text";
        typed.name = f.name;
        typed.placeholder = "Which?";
        entry.input.replaceWith(typed);
        entry.input = typed;
        typed.focus();
      });
    }
    const go = el("button");
    go.append(el("span", null, b.submit || "Done"));
    go.insertAdjacentHTML("beforeend", ARROW);       // a fixed icon, never model text
    // a way out: the question goes away and the line is back (Esc does the same)
    const later = el("button", "later", b.later || "Not now");
    later.type = "button";
    later.addEventListener("click", () => document.dispatchEvent(new Event("kin:later")));
    const foot = el("div", "foot");
    foot.append(go, later);
    form.append(foot);
    // Cmd/Ctrl-Return sends the form from a long field, as Return does from a short one
    form.addEventListener("keydown", (ev) => {
      if (ev.key === "Enter" && (ev.metaKey || ev.ctrlKey)) { ev.preventDefault(); form.requestSubmit(); }
    });
    form.addEventListener("submit", async (ev) => {
      ev.preventDefault();
      const values = {}, secrets = [];
      let photo = "";
      for (const { f, input, snap } of inputs) {
        if (snap) { photo = await snap(); values[f.name] = photo ? "the photo they took" : "no photo"; }
        else if (f.kind === "secret") secrets.push({ name: f.name, value: input.value, host: f.host || "" });
        else values[f.name] = input.value;
      }
      onSubmit(b.title || "", values, secrets, photo);
    });
    setTimeout(() => { const first = form.querySelector("input, textarea, select"); if (first) first.focus(); }, 0);
    return form;
  }

  // how an app's page is run: each it goes through starts from what the app keeps now; a copy being tried begins with
  // nothing kept, as its checks do not know what they have put in theirs
  const builds = (data, id) => async (html, trial) => app({ ...data, html }, id, trial ? "{}" : await vow.app_data(id), await Page.libs(html), trial);

  // doc is the stored document {id, kind, body}
  function show(b, doc) {
    const wrap = el("div", "show");
    let body = doc && doc.body !== undefined ? doc.body : "";
    let data = null;
    try { data = JSON.parse(body); } catch (_) { data = null; }
    if (b.kind === "html" && data && data.html) {
      Made.open(data, doc.id, builds(data, doc.id));
      return null;     // it stands in front, and is no part of the answer
    }
    else if (b.kind === "table" && data) wrap.append(table(data));
    else if (b.kind === "chart" && data) wrap.append(Chart.draw(data));
    else if (b.kind === "link" && /^https?:\/\//.test(String(body).trim())) {
      wrap.append(link(site(String(body).trim()), String(body).trim()));
    } else wrap.append(rich("say", typeof data === "string" ? data : body));
    return wrap;
  }

  // An app the model made runs in a frame with an opaque origin: it cannot reach the doors, this page, the
  // network or storage (ADR 0006). It gets the theme's colours and tells this page only its height.
  // a page kin did not write runs in Vow's sealed frame: any script of its own, no network, none of kin's doors, no way
  // out but a word to this page (Vow v0.63). It is given the page once it is there; f.ready is when that has loaded
  function sealed(f, html) {
    f.setAttribute("sandbox", "allow-scripts");
    f.src = "/_vow/sealed";
    f.ready = new Promise((done) => f.addEventListener("load", () => {
      f.addEventListener("load", done, { once: true });
      f.contentWindow.postMessage(html, "*");
    }, { once: true }));
  }
  // It may keep its own data: kin.data is what it kept last time and kin.save(object) keeps it again, through
  // this page, as JSON of at most 200 kB. It shares the person's things with the rest of kin (ADR 0022):
  // await kin.things("list") gives [{id, ...thing}], and await kin.keep("list", thing, id) keeps one (id to change
  // one), checked and recorded by kin, giving {id} or {problem}. await kin.fetched(id) is what kin fetched for it, whole; await kin.library(name) is a file of data from npm it named; await kin.use(name, input) runs an ability of kin's that never goes online. kin.file(name, text) gives the person a file: kin
  // saves it in their Downloads and opens it. A download link the app makes (a[download] to a blob or data address)
  // goes the same way, since the frame itself can't download. What it uses of kin's (the microphone, a site...) is lent on
  // the person's yes (lend.js). Nothing else crosses.
  const safe = (json) => json.replace(/</g, "\\u003c").replace(/\u2028/g, "\\u2028").replace(/\u2029/g, "\\u2029");
  function app(data, id, kept, libs, trial = false) {
    const f = el("iframe", "app");
    f.title = String(data.title || "app");
    const given = (Array.isArray(data.data) ? data.data : []).map(Number);
    // a scene has the window, so no height of its own to tell
    const fills = Made.isScene(String(data.html));
    const css = getComputedStyle(document.documentElement);
    const vars = ["--bg", "--ink", "--soft", "--line", "--accent"].map((v) => `${v}:${css.getPropertyValue(v).trim()}!important`).join(";");
    sealed(f, `<!doctype html><html><head><meta charset="utf-8">`
      + `<style>:root{${vars};color-scheme:${css.colorScheme || "light"}!important}html,body{margin:0;background:transparent;color:var(--ink);`
      + `font:300 17px/1.55 system-ui,-apple-system,sans-serif}button{font:inherit;color:var(--accent);background:none;border:0;cursor:pointer}canvas{display:block;max-width:100%}html.sheet,html.sheet body{background:transparent!important}html.sheet body,html.sheet body>:is(main,div,section,form):not(:has(~ :not(script,style,template))):not(body>:not(script,style,template,link,meta,title)~*){margin-inline:auto!important}</style><script>${Page.probe}${trial ? Page.hush : ""}${Proof.witness}${Page.open}<\/script>${libs}`
      + `<script>new ResizeObserver(()=>parent.postMessage({height:document.documentElement.scrollHeight},"*")).observe(document.documentElement);`
      + `(()=>{let n=0;const waits={};addEventListener("message",(e)=>{if(e.source!==parent||!e.data||!waits[e.data.answer])return;`
      + `const w=waits[e.data.answer];delete waits[e.data.answer];w(e.data.value)});`
      + `const ask=(m)=>new Promise((r)=>{waits[++n]=r;parent.postMessage({...m,ask:n},"*")}),missing=(m)=>{console.error(m);return Promise.reject(new Error(m))},told=(f,r)=>{if(!r||!r.problem)return r;console.error("kin."+f+": "+r.problem)};`
      + `window.kin={data:${safe(kept)},save(o){this.data=o;parent.postMessage({save:JSON.stringify(o)},"*")},`
      + `things:(kind)=>ask({things:String(kind)}).then((r)=>told("things",r)||[]),fetched:(id)=>${JSON.stringify(given)}.includes(Number(id))?ask({fetched:Number(id)}):missing("no data #"+id+" was given to this page; it has: ${given.map((n) => "#" + n).join(", ") || "none"}. Files on npm it can name in its uses"),library:async(name)=>{const l={d3:window.d3,three:window.THREE,...window.__libs},k=String(name).replace(/(.)@.*$/,"$1");if(l[name]||l[k])return l[name]||l[k];const t=(window.__files||{})[name];if(t===undefined)return missing(name+" is not here: name it in the page's uses");const s=decodeURIComponent(t);return /json$/i.test(name)?JSON.parse(s):s},use:(name,input)=>ask({use:String(name),input:JSON.stringify(input||{})}).then((r)=>String(r).startsWith("failed: a page cannot use")?missing("kin.use: there is no ability called "+name+" for a page. kin.search, kin.think and kin.agent need none"):r),keep:(kind,thing,id)=>ask({keep:{kind:String(kind),thing:JSON.stringify(thing),id:Number(id)||0}}).then((r)=>{told("keep",r);return r}),`
      + `file(name,what){const send=(text)=>parent.postMessage({file:{name:String(name),text}},"*");`
      + `if(what instanceof HTMLCanvasElement)return send(what.toDataURL());if(what instanceof ArrayBuffer||ArrayBuffer.isView(what))what=new Blob([what]);`
      + `if(!(what instanceof Blob))return send(String(what));const r=new FileReader();r.onload=()=>send(r.result);r.readAsDataURL(what)}}})();${Page.lands}${Page.borrow}${Page.kit}${Proof.checks}__watch();`
      + `addEventListener("click",(e)=>{const a=e.target.closest&&e.target.closest("a[download]");if(!a||!/^(blob|data):/.test(a.href))return;`
      + `e.preventDefault();fetch(a.href).then((r)=>r.blob()).then((b)=>kin.file(a.getAttribute("download")||"kin.txt",b))},true);${Page.called}<\/script>`
      + `</head><body>${Page.opened(String(data.html))}</body></html>`);
    const lend = Lend.serve(f, { id, title: f.title }, trial);
    window.addEventListener("message", (ev) => {
      if (ev.source !== f.contentWindow || !ev.data) return;
      if (id && (ev.data.lend || ev.data.unlend)) return lend(ev.data);
      if (typeof ev.data.height === "number" && !fills) f.style.height = Math.min(Math.max(ev.data.height, 120), 2400) + "px";
      // a copy only being tried keeps nothing and writes no file
      if (trial && (ev.data.save || ev.data.file || ev.data.here || ev.data.escape)) return;
      if (trial && ev.data.keep) {
        const { kind, thing, id: which } = ev.data.keep;
        return vow.app_could_keep(id, kind, thing, which).then((r) => f.contentWindow.postMessage({ answer: ev.data.ask, value: JSON.parse(r) }, "*"));
      }
      if (typeof ev.data.save === "string" && ev.data.save.length <= 200000 && id) vow.app_save(id, ev.data.save);
      // the person's things, asked for by the app: read, or kept through kin's checks; answered by number
      const reply = (value) => f.contentWindow.postMessage({ answer: ev.data.ask, value }, "*");
      if (typeof ev.data.ask === "number" && id && typeof ev.data.things === "string") vow.app_things(id, ev.data.things).then((t) => reply(JSON.parse(t)));
      if (typeof ev.data.ask === "number" && id && typeof ev.data.fetched === "number") vow.app_fetched(id, ev.data.fetched).then(reply);
      if (typeof ev.data.ask === "number" && id && typeof ev.data.use === "string" && typeof ev.data.input === "string") vow.app_use(id, ev.data.use, ev.data.input).then(reply);
      // busy in the app is busy with kin
      if (ev.data.here) { const r = f.getBoundingClientRect(); document.dispatchEvent(new PointerEvent("pointermove", { clientX: r.left + ev.data.here[0], clientY: r.top + ev.data.here[1], bubbles: true })); }
      if (typeof ev.data.typed === "string" && ev.data.typed.length === 1) document.dispatchEvent(new CustomEvent("kin:typed", { detail: ev.data.typed }));
      if (ev.data.escape) document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
      const k = ev.data.keep;
      if (typeof ev.data.ask === "number" && id && k && typeof k.kind === "string" && typeof k.thing === "string" && k.thing.length <= 200000) {
        vow.app_keep(id, k.kind, k.thing, k.id || 0).then((r) => reply(JSON.parse(r)));
      }
      const t = ev.data.take;
      if (t && Array.isArray(t.at) && t.at.every(Number.isFinite)) {
        const r = f.getBoundingClientRect(), src = /^data:image\/png;base64,/.test(t.src) ? t.src : "", url = /^https?:\/\//.test(t.url) ? String(t.url) : "";
        if (src || url) Take.show({ src, words: String(t.words || ""), url }, new DOMRect(r.left + t.at[0], r.top + t.at[1], t.at[2], t.at[3]));
      }
      const file = ev.data.file;
      if (file && typeof file.name === "string" && typeof file.text === "string" && file.text.length <= 30000000) vow.save_file(file.name, file.text);
    });
    return f;
  }

  // a glimpse of a page as it comes to mind: drawn at full width and shown small, untouchable, in the same closed
  // frame an app runs in but with nothing of kin's to reach (its kin calls answer emptily), so it looks as it is
  function glimpse(html, width = 820) {
    const f = el("iframe", "glimpse");
    f.setAttribute("aria-hidden", "true");
    f.tabIndex = -1;
    const css = getComputedStyle(document.documentElement);
    const vars = ["--bg", "--ink", "--soft", "--line", "--accent"].map((v) => `${v}:${css.getPropertyValue(v).trim()}`).join(";");
    sealed(f, `<!doctype html><html><head><meta charset="utf-8">`
      + `<style>:root{${vars};color-scheme:${css.colorScheme || "light"}}html,body{margin:0;background:transparent;color:var(--ink);`
      + `font:300 17px/1.55 system-ui,-apple-system,sans-serif;width:${width}px;overflow:hidden}</style>`
      + `<script>window.kin={data:{},save(){},things:async()=>[],keep:async()=>({}),fetched:async()=>"",library:async()=>null,use:async()=>"",file(){},notify:async()=>false,think:async()=>"",agent:async()=>"",models:async()=>[],search:async()=>"",paint:async()=>"",embed:async()=>[],check(){},ask:async()=>"",see:async()=>({lines:[],things:[],faces:[],people:[],animals:[],codes:[]}),calendar:async()=>[],contacts:async()=>[],reminders:async()=>[]};${Page.kit}`
      + `addEventListener("DOMContentLoaded",()=>new ResizeObserver(()=>parent.postMessage({glimpse:Math.ceil(document.body.getBoundingClientRect().height)},"*")).observe(document.body))<\/script>`
      + `</head><body>${String(html)}</body></html>`);
    // it says how tall it is, so it takes only the room it needs
    const sized = (ev) => {
      if (!f.isConnected && f.dataset.seen) return removeEventListener("message", sized);
      if (ev.source !== f.contentWindow || typeof (ev.data && ev.data.glimpse) !== "number") return;
      f.dataset.seen = "1";
      f.style.height = `${Math.min(Math.max(ev.data.glimpse, 80), 1200)}px`;
    };
    addEventListener("message", sized);
    return f;
  }

  // a gathering (ADR 0027): the past laid out to pick up, newest first. Pages are glimpses, files
  // their words, photos and films their pictures. Each forms in turn; a touch on one is pick(item, its element).
  function gathered(b, pick) {
    const box = el("div", "gathered");
    const items = b.items || [];
    if (!items.length) {
      box.append(el("p", "none", `No ${b.what} from then.`));
      return box;
    }
    const things = el("div", "things");
    roomy(box, items.length * 256);
    items.forEach((it, i) => {
      const one = el("div", `got ${it.kind}`);
      one.tabIndex = 0;
      one.setAttribute("role", "button");
      one.style.transitionDelay = `${Math.min(i, 12) * 70}ms`;
      const face = el("div", "face");
      if (it.page) face.append(glimpse(it.page));
      else if (it.photo) { const img = el("img"); img.alt = ""; source(`photo:${it.photo}`).then((src) => { if (src) img.src = src; }); face.append(img); }
      else if (it.url) {
        const img = el("img"); img.alt = "";
        if (typeof vow !== "undefined") stillOf(it.url).then((src) => { if (src) img.src = src; });
        face.append(img);
        face.insertAdjacentHTML("beforeend", PLAY);
        face.querySelector("svg")?.addEventListener("click", (ev) => { ev.stopPropagation(); watch(it.label, it.url, img.src); });
      } else face.append(say({ text: it.text || "" }));
      one.append(face, el("p", "label", it.label), el("p", "when", whenWords(it.at)));
      things.append(one);
      const go = () => pick(it, one);
      one.addEventListener("click", go);
      one.addEventListener("keydown", (ev) => { if (ev.key === "Enter") go(); });
    });
    box.append(things);
    requestAnimationFrame(() => requestAnimationFrame(() => box.classList.add("in")));
    return box;
  }
  // when something was, as a person says it: "9:40", "yesterday at 21:10", "Tuesday 15 December"
  function whenWords(at) {
    const t = at ? new Date(String(at).replace(" ", "T") + (String(at).length > 16 ? "Z" : "")) : null;
    if (!t || isNaN(t)) return "";
    const day = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
    const days = Math.round((day(new Date()) - day(t)) / 864e5);
    const time = t.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
    if (days === 0) return time;
    if (days === 1) return `yesterday at ${time}`;
    return t.toLocaleDateString([], { weekday: "long", day: "numeric", month: "long" });
  }

  // {columns, rows} or a list of objects
  function table(data) {
    let columns = data.columns, rows = data.rows;
    if (Array.isArray(data) && data.length && typeof data[0] === "object") {
      columns = Object.keys(data[0]);
      rows = data.map((r) => columns.map((c) => r[c]));
    }
    rows = (rows || []).map((r) => (Array.isArray(r) ? r : [r]));
    // a column of numbers lines up on the right, and so does one of money, degrees or parts of a hundred
    const isNum = (v) => /^[-−+]?\p{Sc}?\s?[\d,]+(\.\d+)?\s?(%|°[CF]?|\p{Sc})?$/u.test(String(v).trim());
    const gap = (v) => /^([-–—]|n\/?a)?$/i.test(String(v ?? "").trim());
    const numeric = (columns || []).map((_, i) => rows.some((r) => !gap(r[i])) && rows.every((r) => gap(r[i]) || isNum(r[i])));
    const t = el("table"), head = el("tr");
    (columns || []).forEach((c, i) => head.append(el("th", numeric[i] ? "num" : null, c)));
    t.append(head);
    for (const r of rows) {
      const tr = el("tr");
      for (const [i, v] of r.entries()) {
        const td = el("td", numeric[i] ? "num" : null);
        if (/^https?:\/\/\S+$/.test(String(v))) td.append(link(site(v), String(v)));
        else td.textContent = v === null || v === undefined ? "" : number(v);
        tr.append(td);
      }
      t.append(tr);
    }
    return head.childElementCount > 5 ? roomy(t, head.childElementCount * 130) : t;
  }

  // a big plain number gets its thousands marked (143,394,458); years, ids and small numbers stay as they are
  const number = (v) => /^-?\d{5,}(\.\d+)?$/.test(String(v).trim()) ? Number(v).toLocaleString() : String(v);

  // a live answer stops growing where the finished one will be cut, with … after it
  const cut = (text, layout) => shortened(String(text || "").trim(), layout ? LAID : LONG);
  return { on: (jobs) => { hear = jobs; }, say, app, builds, ask, show, table, glimpse, gathered, el, stopEyes, watch, unwatch, cut, settled, forming, keep, source, found, sheet };
})();
