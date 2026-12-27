// What kin makes, as it runs (ADR 0056). A page is run out of sight first: what goes wrong in it goes back to the
// maker, and it forms once it runs. Then kin looks at a picture of it and the maker makes it better, once, while the
// person already has it. A scene (something to look at or play in) has the whole window, edge to edge, beneath the thread, the
// composer and the edges, and the room takes on its shade; a sheet (something to work with) sits in the answer.
const Made = (() => {
  const FIRST = 1100, SECOND = 2600;   // when the page is asked how it goes, and when it is looked at
  const SOON = 250;                    // when a check of its own begins: what a check looks for, it waits for
  const REPAIRS = 3, LOOKS = 3;        // times it is put right, and looked over, at most
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const COPIES = 3;                    // how many copies are tried at once; a scene has the window, so one
  const BREAKS = 1900;                 // how long a page that failed is shown to have, before it is put right
  const TOLD = 7000;                   // how long that something is still wrong stays said
  const layer = document.getElementById("scene");
  let say = () => {}, hear = async () => {}, formed = () => {}, tell = () => {}, goes = () => {}, sends = null, shudder = () => {}, mine = 0, making = 0;

  // a question about an app, over it: what they filled in, or null when they would rather not
  function asks({ title, submit, fields = [], gone = () => false }) {
    return new Promise((resolve) => {
      const form = Blocks.ask({ title, submit, fields }, (_, values) => done(values));
      const look = setInterval(() => { if (!form.isConnected || gone()) done(null); }, 100);
      const done = (values) => { clearInterval(look); document.removeEventListener("kin:later", no, true); form.remove(); document.body.classList.remove("asking"); resolve(values); };
      const no = (e) => { e.stopImmediatePropagation(); done(null); };
      document.addEventListener("kin:later", no, true);
      document.getElementById("stage").replaceChildren(form);
      document.body.classList.add("asking");
      form.querySelector("input, textarea")?.focus();
    });
  }
  // whether kin may get what an app needs, or let it use something
  const allow = async (question) => !!(await asks(question));

  // a scene's words stand on its own picture, not on the room: its ink is what reads there, whatever kin's colour is
  function dress(f, shade) {
    if (!shade || !f.scene) return;
    f.contentWindow.postMessage({ dress: Paint.palette(shade) }, "*");
    if (seen() && !f.classList.contains("unseen")) Paint.under(shade);     // it changed as they had it: kin's own ink goes with it
  }

  // how a page says it goes: {wrong, blank, shade, picture, checks}; one that cannot answer has stopped. A copy being tried
  // has everything in it used, or proves one of its checks (its number)
  function look(f, picture, { use = false, prove = -1 } = {}) {
    return new Promise((resolve) => {
      const n = ++mine;
      const end = (r) => { removeEventListener("message", on); clearTimeout(late); resolve(r); };
      const on = (ev) => {
        if (ev.source !== f.contentWindow || !ev.data) return;
        if (ev.data.looked === n) { dress(f, ev.data.shade); end(ev.data); }
      };
      const most = use || prove >= 0 ? 14000 : picture ? 9000 : 5000;
      // while they are reading a question of its, it waits as they do
      const tooLong = () => { if (Lend.asking()) late = setTimeout(tooLong, most); else end({ wrong: ["the page stopped answering: something in it never ends, or is far too slow"] }); };
      let late = setTimeout(tooLong, most);
      addEventListener("message", on);
      f.contentWindow.postMessage({ look: n, picture, use, prove }, "*");
    });
  }

  // what a page saw of its own use (proof.js), in words; one that cannot answer has stopped
  function witnessed(f) {
    return new Promise((resolve) => {
      const n = ++mine;
      const end = (told) => { removeEventListener("message", on); clearTimeout(late); resolve(told); };
      const on = (ev) => { if (ev.source === f.contentWindow && ev.data && ev.data.witnessed === n) end(String(ev.data.told)); };
      const late = setTimeout(() => end("The page does not answer at all: something in it never ends."), 3000);
      addEventListener("message", on);
      f.contentWindow.postMessage({ witness: n }, "*");
    });
  }

  // a scene goes from day to night, or its picture turns dark: looked at every few seconds, so the room goes with it
  async function follows(f) {
    while (f.isConnected) { await new Promise((r) => setTimeout(r, 4000)); if (f.isConnected && !document.hidden) await look(f); }
  }

  const libraries = (names) => allow({ title: `To make this I need ${names.join(names.length > 2 ? ", " : " and ")}, from npm, where people share code. It runs sealed off: it can use nothing you have not said yes to. Shall I get it?`, submit: "Yes, get it" });

  // it runs, and only its checks say no
  const unproven = (one) => one.wrong.every((w) => /^check /.test(w));
  const drop = (one) => { if (one.f) one.f.remove(); };

  // where an app's page is run, tried and put right: in `host`, for as long as `here`, saying how it goes. The app in front
  // has one, and so has each that is being put right out of the way
  function workshop({ here, host, id, build, words, heard = () => {}, asking = true }) {
    const open = async (html, ms, trial) => {
      const f = await build(html, trial);
      f.classList.add("unseen");
      f.scene = isScene(html);
      host.append(f);
      await Promise.race([f.ready, wait(4000)]);
      await wait(ms);
      // it is asking for something to use: how it goes is seen once they have answered
      if (await Lend.settled()) await wait(Math.max(ms, FIRST));
      return f;
    };
    // a page tried in copies that keep nothing: each of its checks in one of its own, and one with everything in it pressed
    // and filled. What went wrong in any of them, and whether nothing could be seen in one
    const tried = async (html) => {
      const copy = async (how) => {
        const f = await open(html, how.use || isScene(html) ? FIRST : SOON, true), put = Lend.asked(), went = here() ? await look(f, false, how) : { wrong: [] };
        await Lend.settled();     // a question goes with the page that asked it, so it stays until they have answered
        f.remove();
        return Lend.asked() > put && here() ? copy(how) : went;      // it stopped to ask them something: now it is answered, it is tried through
      };
      const all = [await copy({ prove: 0 })], rest = [{ use: true }, ...Array.from({ length: Math.max(0, (all[0].checks || 1) - 1) }, (_, i) => ({ prove: i + 1 }))];
      const together = isScene(html) ? 1 : COPIES;
      const through = async () => { while (rest.length && here() && !all.some((r) => r.blank || r.checks === undefined)) all.push(await copy(rest.shift())); };
      await Promise.all(Array.from({ length: together }, through));
      return { wrong: [...new Set(all.flatMap((r) => r.wrong))], blank: all.some((r) => r.blank) };
    };
    // a page run as they will get it, untouched; a new one is tried first
    const start = async (html, ms, isNew = true) => {
      const { wrong, blank } = isNew ? await tried(html) : { wrong: [], blank: false };
      const f = await open(html, wrong.length ? FIRST : ms, false), went = here() ? await look(f, false) : { wrong: [] };
      return { f, html, ...went, blank: blank || went.blank, wrong: wrong.length ? wrong : went.wrong };
    };
    const written = async (job) => {
      if (!job) return "";
      await hear([job], heard, () => !here());
      return vow.made_better(job).catch(() => "");
    };
    const better = async (html, wrong, picture) => written(await vow.make_better(id, html, wrong, picture).catch(() => 0));

    // a library it needs from npm is got on the person's yes, once; without it, the page is written again to do without
    const agreed = new Set();
    const ready = async (html) => {
      const missing = [];
      for (const n of Page.named(html)) if (!(await vow.library(n))) missing.push(n);
      if (!missing.length || !here()) return "";
      // a yes is to the package: another file of the same one is not asked about again
      const pack = (n) => n.split("/").slice(0, n[0] === "@" ? 2 : 1).join("/").replace(/(.)@.*$/, "$1");
      const fresh = missing.filter((n) => !agreed.has(pack(n)));
      if (fresh.length && !asking) return `The person cannot be asked about ${fresh.join(" or ")} now: do the same without.`;
      if (fresh.length && !(await libraries(fresh))) return `The person did not want ${missing.join(" or ")}: do the same without.`;
      for (const n of fresh) agreed.add(pack(n));
      const wrong = [];
      for (const n of missing) {
        words(`Getting ${n}`);
        const job = await vow.library_get(n);
        if (job) await hear([job], () => {}, () => !here());
        const why = job ? await vow.library_keep(n, job) : `npm has no ${n}`;
        const files = why && await vow.library_files(n);
        if (files) await hear([files], () => {}, () => !here());
        if (why) wrong.push((files && await vow.library_holds(n, files)) || why);
      }
      return wrong.length ? `${wrong.join("; ")}: use another, or do without.` : "";
    };
    // put right for as long as something is wrong with it, a few times at most, each tried again. A fault that comes back is
    // said to have, so the same cure is not tried again
    const cured = async (one) => {
      const known = new Set(), fault = (w) => w.replace(/[\d.]+/g, "").slice(0, 60);
      for (let i = 0; i < REPAIRS && one.wrong.length && here(); i++) {
        // what it does not do yet, in the words of the check that says so
        const [, what] = /^check "([^"]+)"/.exec(one.wrong.find((w) => /^check /.test(w)) || "") || [];
        words(what ? `Not right yet: ${what}` : "Putting it right");
        const again = one.wrong.some((w) => known.has(fault(w)));
        const html = await better(one.html, one.wrong.join("\n") + (again ? "\nIt reported this before, and what you changed then did not cure it: take another way, the simplest that is sure to work, or do without that part." : ""), "");
        if (!here()) break;
        if (!html) continue;      // the model stalled, or gave no whole page: asked again
        one.wrong.forEach((w) => known.add(fault(w)));
        const still = await ready(html);
        if (!here()) break;
        words("Trying it again");
        const next = await start(html, FIRST);
        if (still) next.wrong.unshift(still);
        // one with more wrong with it than the last is no better: the maker goes on from the best there has been
        if (next.wrong.length > one.wrong.length && !one.blank) { drop(next); continue; }
        drop(one);
        one = next;
      }
      return one;
    };
    return { start, tried, ready, better, cured, written };
  }

  // something said about an app for a while, unless something else is said
  let saying = "";
  const tells = (words) => { saying = words; say(words); };
  const brief = (words) => { tells(words); setTimeout(() => { if (saying === words) tells(""); }, TOLD); };

  // an app that did not open as it should, or that they say is not working, is put right by an offshoot while they carry on
  // (ADR 0087): out of sight, a few tries at most, and what comes of it is kept as looked over, so opening it again never
  // begins this again. `one` is the page and what is wrong with it; or `asked` writes the first cure, from what they said
  const repairs = new Set(), unseen = new Set();     // apps being put right, and those put right that nobody has looked over yet
  const outOfSight = (html) => {
    const host = document.createElement("div");
    host.className = isScene(html) ? "off" : "sheet off";
    layer.append(host);
    return host;
  };
  // an app an offshoot has just made is tried, and put right if it needs it, before the offshoot says it is ready: it opens
  // the moment they want it. One that reaches a site, or needs a library, is tried as it opens, when they can be asked
  async function proves({ id, data, build, on, step, heard }) {
    const html = String(data.html);
    if (data.looked !== false || repairs.has(id) || /\bfetch\s*\(|XMLHttpRequest/.test(html)) return;
    for (const n of Page.named(html)) if (!(await vow.library(n))) return;
    repairs.add(id);
    const host = outOfSight(html);
    try {
      const shop = workshop({ here: on, host, id, build, words: step, heard, asking: false });
      step("Trying it out");
      const one = await shop.start(html, FIRST);
      one.wrong.unshift(...faults(html, data).filter(Boolean));
      const now = await shop.cured(one);
      if (!on() || now.blank) return;
      await vow.keep_better(id, now.html, true);
      unseen.add(id);
    } finally { host.remove(); repairs.delete(id); }
  }
  async function repair({ id, title, build, one, asked, after }) {
    if (repairs.has(id)) return brief(`I'm still putting ${title} right`);
    repairs.add(id);
    const off = sends(id, title, after), host = outOfSight(one.html);
    try {
      const shop = workshop({ here: off.on, host, id, build, words: off.step, heard: off.heard, asking: false });
      let now = one;
      if (asked) {
        const html = await asked(shop, off.step);
        if (!off.on()) return;
        if (!html) { off.over(); return brief(`I couldn't find what is wrong with ${title}`); }
        const without = await shop.ready(html);
        off.step("Trying it out");
        now = await shop.start(html, SECOND);
        if (without) now.wrong.unshift(without);
      }
      now = await shop.cured(now);
      if (!off.on()) return;
      if (now.blank) { off.over(); return tell(await vow.came_blank(id)); }
      // the one they have stays when what they said is wrong could not be cured
      if (asked && now.wrong.length) { off.over(); return brief(`I couldn't put ${title} right, so it is as it was`); }
      await vow.keep_better(id, now.html, true);
      if (!asked && !now.wrong.length) unseen.add(id);
      if (asked && front && front.id === id && front.swap) { off.over(); await front.swap(now.html); return brief(`${title} should work now`); }
      off.ready(now.wrong.length ? "Opens, but something in it still isn't right" : "Ready to open");
    } finally { host.remove(); repairs.delete(id); }
  }

  // one made thing in front: run, shown, looked at, made better. `at` stands for it; when that goes, so does the thing
  const shown = new Map();     // each app's page as it was last in front of them
  async function run(...a) { making++; try { await make(...a); } finally { making--; a[0].goes(""); formed(); } }
  async function make(at, host, data, id, build) {
    while (document.body.classList.contains("busy")) await wait(60);   // kin finishes what it is saying first
    const here = () => at.isConnected, title = data.title || "it";
    const { start, tried, ready, better } = workshop({ here, host, id, build, words: tells });
    // whether a scene changed is better than it was, from a picture of each, the later one below
    const gained = async (was, is) => {
      if (!was || !is) return true;
      try {
        const [a, b] = await Promise.all([was, is].map(async (p) => { const i = new Image(); i.src = p.startsWith("data:") ? p : `data:image/jpeg;base64,${p}`; await i.decode(); return i; }));
        const c = Object.assign(document.createElement("canvas"), { width: a.width, height: a.height + b.height + 12 }), x = c.getContext("2d");
        x.fillStyle = "#fff"; x.fillRect(0, 0, c.width, c.height); x.drawImage(a, 0, 0); x.drawImage(b, 0, a.height + 12);
        const job = await vow.choose_better(id, c.toDataURL("image/jpeg", .85).split(",")[1]);
        if (!job) return true;
        await hear([job], () => {}, () => !here());
        return await vow.later_better(job);
      } catch (_) { return true; }     // no judge to be had: it ran and it shows something
    };
    const form = async (one) => { await at.forms(); if (!here()) return; shown.set(id, one.html); one.f.classList.remove("unseen"); if (!document.getElementById("compose").value) one.f.focus({ preventScroll: true }); if (one.f.scene && one.shade) Paint.under(one.shade); if (one.f.scene) follows(one.f); setTimeout(formed, 500); };
    let now;
    const takes = async (next) => {
      const was = now;
      await form(next);
      was.f.classList.add("unseen");
      now = next;
      setTimeout(() => was.f.remove(), 1400);
    };

    // one they have had in front of them as it is now, or that is being put right, comes straight back; any other is new
    const first = String(data.html), isNew = data.looked === false && shown.get(id) !== first && !repairs.has(id);
    const wrong = [await ready(first), ...(isNew ? faults(first, data) : [])].filter(Boolean);
    if (!here()) return;
    // how its opening goes, shown by the flock while there is nothing of it to see yet: "opening", then "failed", or "" once
    // it has formed
    tells(isNew ? `Trying ${title} out` : `Opening ${title}`);
    at.goes("opening");
    now = await start(first, FIRST, isNew);
    now.wrong.unshift(...wrong);
    if (!here()) return drop(now);
    // it did not open as it should: they see that, are told, and have their screen back while it is put right
    if (now.blank || isNew && now.wrong.length) {
      drop(now);
      at.goes("failed");
      tells(unproven(now) ? `${title} opens, but doesn't do all it should yet` : `${title} didn't open properly`);
      await wait(BREAKS);
      if (!here()) return;
      const after = at.fails();
      brief("I'm putting it right, so carry on");
      repair({ id, title, build, one: now, after });
      return;
    }
    await form(now);
    at.goes("");
    tells("");
    at.swaps(async (html) => { const next = await start(html, SECOND, false); if (here()) await takes(next); else drop(next); });
    // they say it is not working (ADR 0086): what it saw of its own use and the window as it stands are had first, then what
    // they would say of it, then a fresh copy is tried; the maker has all of it. The one they have stays in their hands
    let theirs = false, telling = false;
    at.mends(async () => {
      if (telling) return;
      if (repairs.has(id)) return brief(`I'm already putting ${title} right`);
      telling = theirs = true;
      shudder();
      const html = now.html, told = witnessed(now.f), picture = await Promise.race([vow.seen_now(1280).catch(() => ""), wait(900).then(() => "")]);
      const said = await asks({ title: "What isn't working?", submit: "Put it right", fields: [{ name: "what", label: "Say what you expected, if you like", kind: "text" }], gone: () => !here() });
      telling = false;
      if (!said) return;
      const report = await told;
      repair({ id, title, build, one: { html, wrong: [] }, asked: async (shop, words) => {
        words("Finding what is wrong");
        const { wrong: found } = await shop.tried(html);
        words("Putting it right");
        return shop.written(await vow.make_right(id, html, said.what || "", `As they used it:\n${report}\n\nA fresh copy, tried just now: ${found.length ? `\n${found.join("\n")}` : "it opened with no error, and passed whatever checks it has, so they do not cover what is wrong."}`, picture).catch(() => 0));
      } });
    });
    // it opened before and does now, with something wrong in it: they are told, and it is theirs to say so
    if (now.wrong.length) return brief(`Something in ${title} isn't right. The wrench has me fix it`);
    if (!unseen.delete(id) && !isNew) return;
    // it opens as it should, so opening it again tries nothing
    if (isNew) vow.keep_better(id, first, true);
    await wait(SECOND - FIRST);
    // once they have pressed or typed in it, it is theirs, and nothing changes under their hands, now or
    // when it is opened again
    const used = (ev) => { if (ev.source === now.f.contentWindow && ev.data && ev.data.used) theirs = true; };
    addEventListener("message", used);
    for (let i = 0; i < LOOKS && here() && !theirs; i++) {
      const seen = await look(now.f, true), unproved = i ? "" : seen.unread ? "The page's checks could not be read, so they were left out: write them again, each complete." : uncheckedYet(first);
      if (!here() || theirs) break;
      tells("Looking it over");
      const amiss = [...seen.wrong, unproved].filter(Boolean).join("\n");
      // the window as they see it, words and all, where it can be had; else the page's own drawings
      const whole = amiss ? "" : await vow.seen_now(1280).catch(() => "");
      if (!here() || theirs) break;
      const html = await better(now.html, amiss, amiss ? "" : whole || seen.picture);
      if (!html || !here() || theirs) break;     // nothing left to put right
      const without = await ready(html);
      if (!here()) break;
      let next = await start(html, SECOND);
      if (without) next.wrong.unshift(without);
      if (next.wrong.length && here() && !theirs) {
        const right = await better(html, next.wrong.join("\n"), "");
        drop(next);
        if (!right || !here()) break;
        next = await start(right, SECOND);
      }
      // the better one takes its place only when it runs and shows something
      if (!here() || theirs || next.wrong.length) { drop(next); break; }
      // and a scene, only when it is the better of the two to look at
      if (next.f.scene && !amiss && !(await gained(seen.picture, (await look(next.f, true)).picture)) || !here() || theirs) { drop(next); break; }
      await takes(next);
      vow.keep_better(id, now.html, true);
      await wait(1400);
    }
    removeEventListener("message", used);
    if (saying === "Looking it over") tells("");
  }
  // what is wrong with a new page as it is written, before it is run
  function faults(html, data) {
    const ids = Array.isArray(data.data) ? data.data : [];
    // a page that never reads what it was given has made its figures up
    const unread = ids.length && !/kin\s*\.\s*fetched/.test(html) ? "The page never reads the data it was given (await kin.fetched(id)): every real figure in it must come from there." : "";
    // one that never asks what day it is, with today written into it, is wrong from tomorrow
    const day = new Date(), iso = `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, "0")}-${String(day.getDate()).padStart(2, "0")}`, month = day.toLocaleDateString("en", { month: "short" });
    const dated = !/\bnew\s+Date\s*\(\s*\)|\bDate\.now\b/.test(html) && new RegExp(`${iso}|\\b${day.getDate()} ${month}|\\b${month}[a-z]* ${day.getDate()}\\b`).test(html) ? "Today's date is written into the page, so it is wrong when they open it tomorrow: work out today, and any week or month round it, from new Date() each time it opens." : "";
    return [unread, dated];
  }
  // one with something to use has to say how it is known to work. That is no reason to keep it from them: it is asked for as
  // the page is looked over
  const uncheckedYet = (html) => !/kin\s*\.\s*check\s*\(/.test(html) && /<(button|input|select|textarea)\b|addEventListener\s*\(\s*["'`](key|pointer|mouse|click|touch)|\.on(click|key|pointer|mouse)/i.test(html)
    ? "The page has no checks, so nobody knows whether it does its job: add a kin.check for each thing it is for." : "";

  // the app in front: one at a time, over everything of kin's but the line they type into. It is no part of the answer, so
  // nothing kin says takes its place; it goes when they close it, or for another. Opened again as it is, it stays put
  let front = null;
  // what the next app opened waits for before it is seen: until then it is not in front, and what is there stays
  let gives = null;
  const next = (way) => { gives = way; };
  const seen = () => front && !front.waits;
  const isScene = (html) => /<html[^>]*\bclass\s*=\s*["']?[^"'>]*\bscene\b/i.test(html);
  const shape = () => {
    document.body.classList.toggle("app", !!seen());
    document.body.classList.toggle("scene", !!seen() && front.scene);
    if (!seen() || !front.scene) Paint.under("");
    formed();
    dispatchEvent(new Event("front"));
  };
  function leave(one) {
    if (!one) return;
    Lend.closed(one.id);
    one.host.classList.add("going");
    setTimeout(() => one.host.remove(), 900);
  }
  function open(data, id, build) {
    const html = String(data.html), scene = isScene(html);
    if (front && front.id === id && front.html === html) return;
    const host = document.createElement("div"), was = front;
    if (!scene) host.className = "sheet";
    layer.append(host);
    const me = front = { id, html, host, scene, waits: gives, goes: "opening" };
    gives = null;
    shape();
    if (!me.waits && !document.body.classList.contains("busy")) goes("opening");    // at once, before anything of it is had
    leave(was);
    const forms = async () => {
      if (!me.waits) return;
      const wanted = await me.waits();
      me.waits = null;
      if (front !== me) return;
      if (wanted) shape(); else close();
    };
    run({ get isConnected() { return front === me; }, forms, fails: () => { const after = me.waits; close(); return after; }, mends: (how) => { me.mend = how; }, swaps: (how) => { me.swap = async (html) => { me.html = html; await how(html); }; }, goes: (how) => { if (front !== me || !how && !me.goes) return; me.goes = how; if (!me.waits) goes(how); } }, host, data, id, build);
  }
  function close() {
    if (!front) return false;
    const was = front;
    leave(was);
    front = null;
    tells("");
    if (was.goes) goes("");
    shape();
    return true;
  }
  return { open, close, next, proves, allow, mend: () => { if (seen() && front.mend) front.mend(); }, front: () => seen() ? front.id : 0, isScene, coming: () => !!seen() && !!front.goes, busy: () => making > 0, on: (words, jobs, up, told, going, off, shakes) => { say = words; hear = jobs; formed = up; tell = told; goes = going; sends = off; shudder = shakes; } };
})();
