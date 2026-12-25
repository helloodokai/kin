// What kin makes, as it runs (ADR 0056). A page is run out of sight first: what goes wrong in it goes back to the
// maker, and it forms once it runs. Then kin looks at a picture of it and the maker makes it better, once, while the
// person already has it. A scene (something to look at or play in) has the whole window, edge to edge, beneath the thread, the
// composer and the edges, and the room takes on its shade; a sheet (something to work with) sits in the answer.
const Made = (() => {
  const FIRST = 1100, SECOND = 2600;   // when the page is asked how it goes, and when it is looked at
  const REPAIRS = 3, LOOKS = 3;        // times it is put right, and looked over, at most
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const BREAKS = 1900;                 // how long a page that failed is shown to have, before it is put right
  const TOLD = 7000;                   // how long that something is still wrong stays said
  const layer = document.getElementById("scene");
  let say = () => {}, hear = async () => {}, formed = () => {}, tell = () => {}, goes = () => {}, mine = 0, making = 0;

  // a question an app brings: whether kin may get what it needs, or let it use something. true on a yes
  function allow({ title, submit, gone = () => false }) {
    return new Promise((resolve) => {
      const form = Blocks.ask({ title, submit, fields: [] }, () => done(true));
      const look = setInterval(() => { if (!form.isConnected || gone()) done(false); }, 100);
      const done = (yes) => { clearInterval(look); document.removeEventListener("kin:later", no, true); form.remove(); document.body.classList.remove("asking"); resolve(yes); };
      const no = (e) => { e.stopImmediatePropagation(); done(false); };
      document.addEventListener("kin:later", no, true);
      document.getElementById("stage").replaceChildren(form);
      document.body.classList.add("asking");
    });
  }

  // a scene's words stand on its own picture, not on the room: its ink is what reads there, whatever kin's colour is
  function dress(f, shade) {
    if (!shade || !f.scene) return;
    f.contentWindow.postMessage({ dress: Paint.palette(shade) }, "*");
    if (seen() && !f.classList.contains("unseen")) Paint.under(shade);     // it changed as they had it: kin's own ink goes with it
  }

  // how a page says it goes: {wrong, blank, shade, picture}; one that cannot answer has stopped
  function look(f, picture, use = false) {
    return new Promise((resolve) => {
      const n = ++mine;
      const end = (r) => { removeEventListener("message", on); clearTimeout(late); resolve(r); };
      const on = (ev) => { if (ev.source === f.contentWindow && ev.data && ev.data.looked === n) { dress(f, ev.data.shade); end(ev.data); } };
      const late = setTimeout(() => end({ wrong: ["the page stopped answering: something in it never ends, or is far too slow"] }), use ? 14000 : picture ? 9000 : 5000);
      addEventListener("message", on);
      f.contentWindow.postMessage({ look: n, picture, use }, "*");
    });
  }

  // a scene goes from day to night, or its picture turns dark: looked at every few seconds, so the room goes with it
  async function follows(f) {
    while (f.isConnected) { await new Promise((r) => setTimeout(r, 4000)); if (f.isConnected && !document.hidden) await look(f); }
  }

  const libraries = (names) => allow({ title: `To make this I need ${names.join(names.length > 2 ? ", " : " and ")}, from npm, where people share code. It runs sealed off: it can use nothing you have not said yes to. Shall I get it?`, submit: "Yes, get it" });

  // one made thing in its place: run, put right, shown, looked at, made better. `at` is the element that stands for it
  // in the answer; when that goes, so does the thing
  const shown = new Map();     // each app's page as it was last in front of them
  async function run(...a) { making++; try { await make(...a); } finally { making--; a[0].goes("", 0); formed(); } }
  async function make(at, host, data, id, build) {
    while (document.body.classList.contains("busy")) await wait(60);   // kin finishes what it is saying first
    const here = () => at.isConnected;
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
    // one they have had in front of them as it is now comes straight back. Any other is
    // tried first in a copy that keeps nothing, everything in it pressed and filled; then the one they get, untouched
    const start = async (html, ms) => {
      if (data.looked === false && shown.get(id) !== html) {
        const t = await open(html, FIRST, true);
        const went = here() ? await look(t, false, true) : { wrong: [] };
        t.remove();
        if (went.wrong.length) return { f: await open(html, 0, false), html, ...went };
      }
      const f = await open(html, ms, false);
      return { f, html, ...(here() ? await look(f, false) : { wrong: [] }) };
    };
    const better = async (html, wrong, picture) => {
      let job = 0;
      try { job = await vow.make_better(id, html, wrong, picture); } catch (_) { return ""; }
      if (!job) return "";
      await hear([job], () => {}, () => !here());
      return vow.made_better(job).catch(() => "");
    };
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

    // a library it needs from npm is got on the person's yes, once; without it, the page is written again to do without
    const agreed = new Set();
    const ready = async (html) => {
      const missing = [];
      for (const n of Page.named(html)) if (!(await vow.library(n))) missing.push(n);
      if (!missing.length || !here()) return "";
      // a yes is to the package: another file of the same one is not asked about again
      const pack = (n) => n.split("/").slice(0, n[0] === "@" ? 2 : 1).join("/").replace(/(.)@.*$/, "$1");
      const fresh = missing.filter((n) => !agreed.has(pack(n)));
      if (fresh.length && !(await libraries(fresh))) return `The person did not want ${missing.join(" or ")}: do the same without.`;
      for (const n of fresh) agreed.add(pack(n));
      const wrong = [];
      for (const n of missing) {
        say(`Getting ${n}`);
        const job = await vow.library_get(n);
        if (job) await hear([job], () => {}, () => !here());
        const why = job ? await vow.library_keep(n, job) : `npm has no ${n}`;
        const files = why && await vow.library_files(n);
        if (files) await hear([files], () => {}, () => !here());
        if (why) wrong.push((files && await vow.library_holds(n, files)) || why);
      }
      return wrong.length ? `${wrong.join("; ")}: use another, or do without.` : "";
    };
    const first = String(data.html), ids = Array.isArray(data.data) ? data.data : [];
    const without = await ready(first);
    // a page that never reads what it was given has made its figures up
    const unread = ids.length && !/kin\s*\.\s*fetched/.test(first) ? "The page never reads the data it was given (await kin.fetched(id)): every real figure in it must come from there." : "";
    // one that never asks what day it is, with today written into it, is wrong from tomorrow
    const day = new Date(), iso = `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, "0")}-${String(day.getDate()).padStart(2, "0")}`, month = day.toLocaleDateString("en", { month: "short" });
    const dated = !/\bnew\s+Date\s*\(\s*\)|\bDate\.now\b/.test(first) && new RegExp(`${iso}|\\b${day.getDate()} ${month}|\\b${month}[a-z]* ${day.getDate()}\\b`).test(first) ? "Today's date is written into the page, so it is wrong when they open it tomorrow: work out today, and any week or month round it, from new Date() each time it opens." : "";
    if (!here()) return;
    // how its opening goes, shown by the flock while there is nothing of it to see yet: "opening", "failed", "fixing",
    // then "" once it has formed or been given up
    say(data.looked === false ? "Trying it out" : `Opening ${data.title || "it"}`);
    at.goes("opening", 0);
    let now = await start(first, FIRST);
    if (without) now.wrong.unshift(without);
    if (unread) now.wrong.unshift(unread);
    if (dated) now.wrong.unshift(dated);
    // a fault that comes back after it was put right is said to have, so the same cure is not tried again
    const heard = new Set(), fault = (w) => w.replace(/[\d.]+/g, "").slice(0, 60);
    for (let i = 0; i < REPAIRS && now.wrong.length && here(); i++) {
      say("It didn't open properly");
      at.goes("failed", i);
      const seenToFail = wait(BREAKS).then(() => { if (here()) { say("Putting it right"); at.goes("fixing", i); } });
      const again = now.wrong.some((w) => heard.has(fault(w)));
      now.wrong.forEach((w) => heard.add(fault(w)));
      const html = await better(now.html, now.wrong.join("\n") + (again ? "\nIt reported this before, and what you changed then did not cure it: take another way, the simplest that is sure to work, or do without that part." : ""), "");
      await seenToFail;
      if (!html || !here()) break;
      const still = await ready(html);
      if (!here()) break;
      say("Trying it again");
      at.goes("opening", i + 1);
      const next = await start(html, FIRST);
      if (still) next.wrong.unshift(still);
      now.f.remove();
      now = next;
      if (!now.wrong.length) vow.keep_better(id, now.html, false);
    }
    say("");
    if (!here()) return now.f.remove();
    // nothing in it can be seen, whatever was tried: they are told, and never handed an empty window
    if (now.blank) {
      now.f.remove();
      at.goes("failed", REPAIRS);
      await wait(BREAKS);
      if (!here()) return;
      at.fails();
      return tell(await vow.came_blank(id));
    }
    await form(now);
    at.goes("", 0);
    // it opened, and what is wrong with it could not be cured: said, so a part that does nothing is no surprise
    if (now.wrong.length) { say("Something in it still isn't right"); await wait(TOLD); if (here()) say(""); return; }
    if (data.looked !== false || !now.f.contentWindow) return;
    await wait(SECOND - FIRST);
    // once they have pressed or typed in it, it is theirs, and nothing changes under their hands, now or
    // when it is opened again
    let theirs = false;
    const used = (ev) => { if (ev.source === now.f.contentWindow && ev.data && ev.data.used) theirs = true; };
    addEventListener("message", used);
    for (let i = 0; i < LOOKS && here() && !theirs; i++) {
      const seen = await look(now.f, true);
      if (!here()) break;
      say("Looking it over");
      // the window as they see it, words and all, where it can be had; else the page's own drawings
      const whole = seen.wrong.length ? "" : await vow.seen_now(1280).catch(() => "");
      if (!here()) break;
      const html = await better(now.html, seen.wrong.join("\n"), seen.wrong.length ? "" : whole || seen.picture);
      if (!html || !here()) break;     // nothing left to put right
      const without = await ready(html);
      if (!here()) break;
      let next = await start(html, SECOND);
      if (without) next.wrong.unshift(without);
      if (next.wrong.length && here()) {
        const right = await better(html, next.wrong.join("\n"), "");
        next.f.remove();
        if (!right || !here()) break;
        next = await start(right, SECOND);
      }
      // the better one takes its place only when it runs and shows something
      if (!here() || theirs || next.wrong.length) { next.f.remove(); break; }
      // and a scene, only when it is the better of the two to look at
      if (next.f.scene && !seen.wrong.length && !(await gained(seen.picture, (await look(next.f, true)).picture)) || !here() || theirs) { next.f.remove(); break; }
      await form(next);
      const was = now;
      was.f.classList.add("unseen");
      now = next;
      vow.keep_better(id, now.html, false);
      await wait(1400);
      was.f.remove();
    }
    say("");
    removeEventListener("message", used);
    if (here()) vow.keep_better(id, now.html, true);
  }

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
    if (!me.waits && !document.body.classList.contains("busy")) goes("opening", 0);    // at once, before anything of it is had
    leave(was);
    const forms = async () => {
      if (!me.waits) return;
      const wanted = await me.waits();
      me.waits = null;
      if (front !== me) return;
      if (wanted) shape(); else close();
    };
    run({ get isConnected() { return front === me; }, forms, fails: close, goes: (how, tries) => { if (front !== me || !how && !me.goes) return; me.goes = how; if (!me.waits) goes(how, tries); } }, host, data, id, build);
  }
  function close() {
    if (!front) return false;
    const was = front;
    leave(was);
    front = null;
    say("");
    if (was.goes) goes("", 0);
    shape();
    return true;
  }
  return { open, close, next, allow, front: () => seen() ? front.id : 0, isScene, coming: () => !!seen() && !!front.goes, busy: () => making > 0, on: (words, jobs, up, told, going) => { say = words; hear = jobs; formed = up; tell = told; goes = going; } };
})();
