// How an app kin made is known to work (ADR 0086): what runs in its frame to see what happens as it is used, and to try
// its own checks as a person would. Each is a function whose text goes into the sealed frame (page.js, blocks.js).
const Proof = (() => {
  // what the page did and what came of it, kept as it goes, so that when they say it is not working kin can be told. It
  // stays in the frame until then. What they type is told by its length alone
  function witness() {
    const began = performance.now(), seen = [], waiting = new Set(), contexts = [];
    const brief = (v, most = 160) => {
      let t;
      try { t = v instanceof Error ? `${v.name}: ${v.message}` : typeof v === "string" ? v : JSON.stringify(v); } catch (_) { /* one that holds itself */ }
      return String(t === undefined ? v : t).replace(/\s+/g, " ").slice(0, most);
    };
    const note = (what) => { seen.push(`${((performance.now() - began) / 1000).toFixed(1)}s ${what}`); if (seen.length > 90) seen.shift(); };
    const called = (e) => e === document.body || e === document.documentElement ? "the page, on nothing to press" : `<${e.tagName.toLowerCase()}${e.id ? `#${e.id}` : ""}> "${brief(e.getAttribute("aria-label") || e.placeholder || e.innerText || "", 50)}"`;
    const part = (e) => (e.closest && e.closest("button, a, input, textarea, select, label, canvas, [role=button], [onclick]")) || e;

    addEventListener("error", (e) => note(`error: ${brief(e.message, 300)}${e.lineno ? ` (line ${e.lineno})` : ""}`));
    addEventListener("unhandledrejection", (e) => note(`error nobody caught: ${brief(e.reason, 300)}`));
    for (const k of ["log", "info", "warn", "error"]) { const was = console[k]; console[k] = function (...a) { note(`console.${k}: ${a.map((v) => brief(v)).join(" ").slice(0, 300)}`); return was.apply(console, a); }; }

    // a press, and whether anything it shows, keeps or asks for was different soon after
    const stands = () => JSON.stringify([document.body.innerText, window.kin && window.kin.data, [...document.querySelectorAll("input, textarea, select")].map((e) => [e.value, e.checked])]);
    let clicked = null;
    addEventListener("click", (e) => { clicked = part(e.target); }, true);
    addEventListener("pointerdown", (e) => {
      if (!e.isTrusted) return;
      const on = part(e.target), was = stands(), had = waiting.size, name = called(on), off = on.disabled;
      clicked = null;
      note(`they pressed ${name}${off ? ", which is off" : ""} at ${Math.round(e.clientX)}, ${Math.round(e.clientY)}`);
      setTimeout(() => note(`after pressing ${name}: ${clicked ? "" : "no click came, and "}${stands() !== was ? "its words, fields or data changed" : waiting.size > had ? "it is waiting for something" : `none of its words, fields or data changed${document.querySelector("canvas") ? " (drawings are not compared)" : ""}`}`), 700);
    }, true);
    let field = null, letters = 0;
    const typed = () => { if (field) note(`they typed ${letters} character${letters === 1 ? "" : "s"} in ${called(field)}`); field = null; letters = 0; };
    addEventListener("keydown", (e) => {
      if (!e.isTrusted) return;
      const into = e.target.matches && e.target.matches("input, textarea, [contenteditable]");
      if (into && e.key.length === 1 && !e.metaKey && !e.ctrlKey) { if (field !== e.target) typed(); field = e.target; letters++; return; }
      typed();
      note(`they pressed the key ${e.metaKey ? "cmd+" : ""}${e.ctrlKey ? "ctrl+" : ""}${e.key === " " ? "Space" : e.key}`);
    }, true);
    addEventListener("focusout", typed, true);
    // a page that stands still answers nothing meanwhile
    let last = performance.now();
    setInterval(() => { const gap = performance.now() - last; last = performance.now(); if (gap > 1200 && !document.hidden) note(`the page stood still for ${(gap / 1000).toFixed(1)}s`); }, 250);

    // each thing it asks of kin or the web, and how that went
    const watch = (o, k, name) => {
      const does = o[k];
      if (typeof does !== "function") return;
      o[k] = function (...a) {
        const it = { what: `${name}(${a.map((v) => brief(v, 90)).join(", ").slice(0, 200)})`, at: performance.now() }, took = () => `after ${((performance.now() - it.at) / 1000).toFixed(1)}s`;
        waiting.add(it);
        const r = does.apply(this, a);
        Promise.resolve(r).then(
          (v) => { waiting.delete(it); note(`${it.what} gave ${v instanceof Response ? `status ${v.status}` : brief(v)} ${took()}`); },
          (x) => { waiting.delete(it); note(`${it.what} failed ${took()}: ${brief(x)}`); });
        return r;
      };
    };
    window.__watch = () => {
      for (const k of ["things", "keep", "fetched", "library", "use", "notify", "think", "agent", "models", "search", "paint", "embed", "ask", "see", "calendar", "contacts", "reminders", "mac"]) watch(window.kin, k, `kin.${k}`);
      watch(window, "fetch", "fetch");
      for (const k of ["getUserMedia", "getDisplayMedia"]) watch(navigator.mediaDevices, k, k);
    };

    // sound: every context, whether it runs, and how loud what reaches its end is
    const connect = AudioNode.prototype.connect, Ctx = window.AudioContext, ends = new WeakMap();
    AudioNode.prototype.connect = function (to, ...a) {
      const r = connect.call(this, to, ...a);
      if (to instanceof AudioDestinationNode && to.context instanceof Ctx) {
        if (!ends.has(to.context)) { ends.set(to.context, new AnalyserNode(to.context, { fftSize: 2048 })); contexts.push(to.context); }
        connect.call(this, ends.get(to.context), typeof a[0] === "number" ? a[0] : 0);
      }
      return r;
    };
    const loud = (c) => { const d = new Float32Array(2048); ends.get(c).getFloatTimeDomainData(d); return d.reduce((m, v) => Math.max(m, Math.abs(v)), 0); };
    window.__loud = () => Math.max(0, ...contexts.filter((c) => c.state === "running").map(loud), ...[...document.querySelectorAll("audio, video")].map((m) => (m.paused || m.ended || !m.currentTime ? 0 : 1)));

    // the controls as they stand: which are off, and which something lies over
    const controls = () => [...document.querySelectorAll("button, a[href], input, textarea, select, [role=button]")].filter((e) => e.checkVisibility()).slice(0, 40).map((e) => {
      const r = e.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2, top = document.elementFromPoint(x, y);
      return called(e) + (e.disabled ? " off" : "") + (!top ? " out of the window" : e.contains(top) || (top.closest("label") && top.closest("label").control === e) ? "" : ` under ${called(top)}`);
    });
    addEventListener("message", (e) => {
      if (e.source !== parent || !e.data || !e.data.witness) return;
      typed();
      const now = performance.now(), list = (title, l) => (l.length ? `${title}\n${l.join("\n")}\n` : "");
      let told = `Open for ${Math.round((now - began) / 1000)}s in a window ${innerWidth} by ${innerHeight}.\n`;
      try {
        told += list("What happened, in seconds since it opened:", seen)
          + list("Asked for, and still waiting:", [...waiting].map((w) => `${w.what}, for ${((now - w.at) / 1000).toFixed(1)}s`))
          + list("Sound:", [...contexts.map((c) => `an audio context is ${c.state}, ${loud(c) > .0005 ? "and sound reaches the speakers" : "and it is silent"}`), ...[...document.querySelectorAll("audio, video")].map((m) => `${called(m)} is ${m.paused ? "paused" : "playing"} at ${m.currentTime.toFixed(1)}s of ${m.duration}${m.error ? `, error: ${m.error.message}` : ""}`)])
          + list("Its controls:", controls())
          + list("Its words now:", [(document.body.innerText || "").trim().slice(0, 1800)].filter(Boolean))
          + list("What it keeps (kin.data):", [brief(window.kin.data, 1800)]);
      } catch (x) { told += `(The rest could not be told: ${brief(x)})`; }
      parent.postMessage({ witnessed: e.data.witness, told }, "*");
    });
  }

  // the page's own checks of what it is for, kin.check(what it does, how that is seen), run only in the copy nobody sees.
  // t does what a person would, held as long as a finger holds it, and only where a person could
  function checks() {
    const all = [], wait = (ms) => new Promise((r) => setTimeout(r, ms));
    window.kin.check = (name, does) => { if (all.length < 12 && typeof does === "function") all.push([String(name), does]); };
    const PRESSED = "button, a, input, textarea, select, label, summary, canvas, [role], [onclick], [tabindex]";
    const names = (e) => [e.getAttribute("aria-label"), e.title, e.placeholder, e.innerText, e.id, e.type === "submit" || e.type === "button" ? e.value : ""].map((n) => String(n || "").trim().toLowerCase()).filter(Boolean);
    const shown = (e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && e.checkVisibility({ visibilityProperty: true }); };
    const at = (what) => {
      if (typeof what === "function") return what();
      if (what instanceof Element) return what;
      const words = String(what).trim(), low = words.toLowerCase(), all = [...document.querySelectorAll(PRESSED)].filter(shown);
      const labelled = [...document.querySelectorAll("label")].filter((l) => l.control && l.innerText.trim().toLowerCase() === low).map((l) => l.control);
      let chosen = [];
      try { chosen = [...document.querySelectorAll(words)].filter(shown); } catch (_) { /* words, and no selector */ }
      const named = all.filter((e) => names(e).includes(low) && !(e.tagName === "LABEL" && e.control));
      const several = named.filter((e) => !named.some((o) => o !== e && o.contains(e)));
      twins = several.length;
      // words that are no control's (a card, a row) are the innermost thing that says just them
      const plain = () => [...document.body.querySelectorAll("*")].filter((e) => !/^(SCRIPT|STYLE|OPTION)$/.test(e.tagName) && shown(e) && e.innerText && e.innerText.trim().toLowerCase() === low).pop();
      return labelled[0] || several[0] || chosen[0] || plain() || all.find((e) => names(e).some((n) => n.includes(low)));
    };
    let twins = 0;       // how many went by the name last looked for: the first is used, and that is said
    const told = (e) => `<${e.tagName.toLowerCase()}${e.id ? `#${e.id}` : ""}>`;
    const until = async (is, what = "what was waited for", ms = 3000) => {
      let why = "";
      for (const end = performance.now() + Math.min(ms, 5000); ; await wait(50)) {
        try { const v = await is(); if (v) return v; why = ""; } catch (x) { why = ` (${x.message})`; }
        if (performance.now() > end) throw new Error(`never so: ${what}${why}`);
      }
    };
    const says = (what) => (what instanceof Element ? told(what) : typeof what === "function" ? "what it looked for" : `"${what}"`);
    const find = async (what) => {
      if (what instanceof Element && !what.isConnected) throw new Error(`the ${told(what)} the check had found is no longer on the page, which has written that part again: find it afresh, by its words, a selector or a function`);
      twins = 0;
      const e = await until(() => at(what), `${says(what)} is on the page to use`, 2000);
      if (twins > 1 && did.length) did[did.length - 1] += ` (the first of ${twins} of that name)`;
      if (!(e instanceof Element)) throw new Error(`${says(what)} is no part of the page`);
      return e;
    };
    // what the page says, with what its fields hold
    const reads = () => { const fields = [...document.querySelectorAll("input, textarea, select")].filter(shown).slice(0, 20).map((e) => `${names(e)[0] || e.type}: ${/^(checkbox|radio)$/.test(e.type) ? e.checked : e.value}`);
      return `${(document.body.innerText || "nothing").replace(/\s+/g, " ").trim().slice(0, 500)}${fields.length ? `; its fields: ${fields.join(", ").slice(0, 300)}` : ""}`; };
    // where a person would put the mouse, and what is really there
    const place = async (what) => {
      const e = await find(what);
      if (e.disabled) throw new Error(`${says(what)} is off, so it cannot be pressed`);
      e.scrollIntoView({ block: "nearest", inline: "nearest" });
      const r = e.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2, top = document.elementFromPoint(x, y);
      if (!top) throw new Error(`${told(e)} is outside the window, at ${Math.round(x)}, ${Math.round(y)}`);
      const label = top.closest("label");
      if (!e.contains(top) && !(label && label.control === e)) throw new Error(`${told(e)} cannot be pressed: ${told(top)} lies over it`);
      return { e: top, x, y };
    };
    const point = (e, kind, x, y, down) => {
      const o = { clientX: x, clientY: y, bubbles: true, cancelable: true, composed: true, view: window, pointerId: 1, isPrimary: true, pointerType: "mouse", button: kind === "move" ? -1 : 0, buttons: down ? 1 : 0 };
      return e.dispatchEvent(new PointerEvent(`pointer${kind}`, o)) & e.dispatchEvent(new MouseEvent(`mouse${kind}`, { ...o, button: 0 }));
    };
    const key = (e, name, more) => {
      const o = { key: name, code: name === " " ? "Space" : /^[a-z]$/i.test(name) ? `Key${name.toUpperCase()}` : /^\d$/.test(name) ? `Digit${name}` : name, bubbles: true, cancelable: true, composed: true, ...more };
      // the number some pages still ask for, which an event made by hand has not got
      const number = { Enter: 13, Escape: 27, Backspace: 8, Tab: 9, Delete: 46, ArrowLeft: 37, ArrowUp: 38, ArrowRight: 39, ArrowDown: 40 }[name] || name.toUpperCase().charCodeAt(0);
      const send = (kind) => { const ev = new KeyboardEvent(kind, o); for (const k of ["keyCode", "which"]) Object.defineProperty(ev, k, { value: number }); return e.dispatchEvent(ev); };
      const goes = send("keydown") && (name.length > 1 && name !== "Enter" || send("keypress"));
      return () => { send("keyup"); return goes; };
    };
    const put = (e, v) => { Object.getOwnPropertyDescriptor(Object.getPrototypeOf(e), "value").set.call(e, v); };
    // what has the keys: a copy nobody sees may not be given them by the browser, so what was last used is remembered
    const did = [];
    let holds = null;
    const hold = (e) => {
      const was = holds, tells = (to, ...kinds) => { for (const [k, bubbles] of kinds) to.dispatchEvent(new FocusEvent(k, { bubbles, composed: true })); };
      if (was === e) return;
      holds = e;
      if (e) e.focus();
      if (e && document.activeElement === e && document.hasFocus()) return;
      // so nor does it say that one field was left for another
      if (was && was.isConnected) tells(was, ["blur", false], ["focusout", true]);
      if (e && e.isConnected) tells(e, ["focus", false], ["focusin", true]);
    };
    const keyed = () => { const a = document.activeElement; return a && a !== document.body ? a : holds && holds.isConnected ? holds : document.body; };
    const t = {
      async press(what) {
        if (/^(Enter|Escape|Esc|Tab|Space|Arrow(Left|Right|Up|Down))$/.test(what) && !at(what)) return t.key(what);
        did.push(`pressed ${says(what)}`);
        const { e, x, y } = await place(what), under = [];
        for (let n = e; n; n = n.parentElement) under.push(n);
        point(e, "move", x, y); point(e, "down", x, y, true);
        hold(e.closest("input, textarea, select, button, a[href], [tabindex], [contenteditable]"));
        await wait(90);
        const up = document.elementFromPoint(x, y) || e;
        point(up, "up", x, y);
        const both = under.find((n) => n.isConnected && n.contains(up));
        if (both && !both.closest(":disabled")) both.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, composed: true, view: window, detail: 1, clientX: x, clientY: y }));
        await wait(60);
      },
      async type(what, words) {
        did.push(`typed "${String(words).slice(0, 40)}" in ${says(what)}`);
        const { e: top } = await place(what), e = (await find(what)).matches("input, textarea, select, [contenteditable]") ? await find(what) : top;
        hold(e);
        if (e.isContentEditable) { getSelection().selectAllChildren(e); document.execCommand("insertText", false, String(words)); return wait(60); }
        if (e.tagName === "SELECT") {
          const o = [...e.options].find((o) => [o.value, o.text.trim()].includes(String(words)));
          if (!o) throw new Error(`"${what}" has no choice "${words}"`);
          put(e, o.value);
        } else if (e.tagName === "TEXTAREA" || /^(text|search|email|url|tel|password|number)$/.test(e.type)) {
          put(e, "");
          for (const c of String(words)) {
            if (!e.isConnected) throw new Error(`the page wrote ${says(what)} again while it was typed in, so a person would lose their place after a letter`);
            const up = key(e, c); if (up()) { put(e, e.value + c); e.dispatchEvent(new InputEvent("input", { data: c, inputType: "insertText", bubbles: true })); }
          }
          // a number half written is none: it goes in whole
          if (e.type === "number") put(e, String(words));
        } else put(e, String(words));
        e.dispatchEvent(new Event("input", { bubbles: true })); e.dispatchEvent(new Event("change", { bubbles: true }));
        await wait(60);
      },
      // "Enter", "z", or with others held: "Meta+z", "Shift+Enter"
      async key(which, more = {}) {
        did.push(`pressed the key ${which}`);
        const parts = String(which).split(/\+(?=.)/), name = ((k) => ({ Space: " ", Esc: "Escape", Return: "Enter" }[k] || k))(parts.pop());
        const held = (k) => /^(meta|cmd|command|mod)$/i.test(k) ? "metaKey" : /^(ctrl|control)$/i.test(k) ? "ctrlKey" : /^(alt|option)$/i.test(k) ? "altKey" : "shiftKey";
        more = { ...Object.fromEntries(parts.map((k) => [held(k), true])), ...more };
        const e = keyed(), up = key(e, name, more);
        await wait(60);
        if (up()) {
          if (name === "Enter" && e.tagName === "INPUT" && e.form) e.form.requestSubmit();
          if ((name === "Enter" || name === " ") && e.tagName === "BUTTON") e.click();
        }
        await wait(60);
      },
      // to: another part of the page, or [x, y] from where it is
      async drag(what, to) {
        did.push(`dragged ${says(what)}`);
        const a = await place(what), b = Array.isArray(to) ? { x: a.x + to[0], y: a.y + to[1] } : await place(to), lifts = a.e.closest("[draggable=true]"), on = (x, y) => document.elementFromPoint(x, y) || a.e;
        point(a.e, "move", a.x, a.y); point(a.e, "down", a.x, a.y, true);
        const data = lifts && new DataTransfer(), carry = (e, k, x, y) => e.dispatchEvent(new DragEvent(k, { bubbles: true, cancelable: true, composed: true, dataTransfer: data, clientX: x, clientY: y }));
        if (lifts) carry(lifts, "dragstart", a.x, a.y);
        for (let i = 1; i <= 12; i++) {
          const x = a.x + (b.x - a.x) * i / 12, y = a.y + (b.y - a.y) * i / 12;
          if (!lifts) point(on(x, y), "move", x, y, true); else { if (i === 1 || i === 12) carry(on(x, y), "dragenter", x, y); carry(on(x, y), "dragover", x, y); }
          await wait(16);
        }
        if (lifts) { carry(on(b.x, b.y), "drop", b.x, b.y); carry(lifts, "dragend", b.x, b.y); } else point(on(b.x, b.y), "up", b.x, b.y);
        await wait(60);
      },
      until,
      sees: (words, ms) => until(() => document.body.innerText.toLowerCase().includes(String(words).toLowerCase()), `the page says "${words}"`, ms),
      hears: (ms) => until(() => window.__loud() > .0005, "sound is heard", ms),
    };
    // one of them by its number, in a copy of its own. Without one, only how many there are
    window.__prove = async (n, fails) => {
      if (all[n]) {
        const [name, does] = all[n];
        try { await Promise.race([does(t), wait(8000).then(() => { throw new Error("it took over 8 seconds"); })]); }
        catch (x) { fails(`check "${name}" failed: ${x && x.message ? x.message : x}.${did.length ? ` It had ${did.slice(-6).join(", ")}.` : ""} The page then said: ${reads()}`); }
      }
      return all.length;
    };
  }
  const text = (f) => `(${f})();`;
  return { witness: text(witness), checks: text(checks) };
})();
