// Lending (ADR 0059): an app kin made uses what kin can use (the microphone, the camera, a site, the model, a
// notification, kin itself) once the person has said yes. The app calls what any web page would (page.js, borrow); the
// ask comes here, and what it uses is handed into its sealed frame a piece at a time. The yes is kept per app and thing.
const Lend = (() => {
  const wants = {
    microphone: "use the microphone", camera: "use the camera", notices: "send you notifications", model: "ask the model I think with", models: "use any of your models, on your keys", search: "search the web", paint: "have pictures painted, on your key",
    clipboard: "read what you copy", location: "know where you are", screen: "see your screen", calendar: "read your Calendar",
    contacts: "read your Contacts", reminders: "read your Reminders", mac: "see how your Mac is doing",
  };
  const PIECE_MOST = 30000000, WORDS_MOST = 600;
  let allow = async () => false, hear = async () => {}, act = async () => "", line = Promise.resolve(), open = 0, using = 0, put = 0;
  const asked = new Map();     // app and thing: the answer, or the question still on screen. A no holds while the app is open

  // one question at a time, and one for each thing however often it is asked for. It goes with the app that asked it: nobody is asked for one they have closed
  function question(app, title, submit) {
    open++; put++;
    // never over kin's own work or a question of its own
    const free = async () => { while (["busy", "asking"].some((c) => document.body.classList.contains(c))) await new Promise((r) => setTimeout(r, 120)); };
    const answer = line.then(free).then(() => !app.gone() && allow({ title, submit, gone: app.gone }));
    line = answer.catch(() => {}).finally(() => { open--; });
    return answer;
  }
  async function may(app, what) {
    if (await vow.lent(app.id, what)) return true;
    const key = `${app.id} ${what}`;
    if (!asked.has(key)) asked.set(key, question(app, `${app.title} wants to ${wants[what] || `reach ${what}, and could send there what you put in it`}. Shall I let it?`, "Yes, let it")
      .then(async (yes) => { if (yes) { await vow.lend(app.id, what); asked.delete(key); } return yes; }));
    return asked.get(key);
  }
  const refused = (what) => ({ no: `The person did not want this page to ${wants[what] || `reach ${what}`}` });

  // the microphone, in pieces as it is heard, until the page lets go or is gone. Each gives back how it is let go
  async function sound(how, send) {
    const heard = await navigator.mediaDevices.getUserMedia({ audio: how });
    const ctx = new AudioContext();
    const over = () => { for (const t of heard.getTracks()) t.stop(); ctx.close().catch(() => {}); };
    try {
      await ctx.audioWorklet.addModule("ear.js");
      const ear = new AudioWorkletNode(ctx, "ear"), quiet = new GainNode(ctx, { gain: 0 });
      ear.port.onmessage = (e) => { if (!send({ sound: e.data, rate: ctx.sampleRate }, [e.data.buffer])) over(); };
      ctx.createMediaStreamSource(heard).connect(ear).connect(quiet).connect(ctx.destination);
      await ctx.resume();
    } catch (e) { over(); throw e; }
    return over;
  }
  async function sight(_how, send) {
    if (!await vow.eyes(true)) throw new Error("This Mac gave no camera: there is none, or it is not allowed in its settings");
    const view = document.createElement("canvas");
    view.width = view.height = 0;
    let on = true;
    const stop = vowCamera.preview(view), over = () => { if (on) { on = false; stop(); vow.eyes(false); } };
    (async () => {
      while (on) {
        await new Promise((r) => setTimeout(r, 33));
        if (!on || !view.width) continue;
        const frame = await createImageBitmap(view);
        if (!send({ frame }, [frame])) over();
      }
    })();
    return over;
  }

  // the screen, a picture at a time for as long as it is wanted, each once the last has been drawn
  async function screen(app, send) {
    let on = true;
    const picture = async () => {
      const shot = await vow.app_screen(app.id);
      return shot && createImageBitmap(new Blob([Uint8Array.from(atob(shot), (c) => c.charCodeAt(0))]));
    };
    const first = await picture();
    if (!first) throw new Error("This Mac does not let me see the screen: it is allowed in its settings, under Screen Recording");
    const over = () => { on = false; };
    (async () => {
      for (let frame = first; on; frame = await picture()) {
        if (frame && !send({ frame }, [frame])) over();
        await new Promise((r) => setTimeout(r, 300));
      }
    })();
    return over;
  }

  // the Mac's times are kept as "2026-12-24 09:30" in UTC, which a page would read as its own time
  const timed = (thing) => Object.fromEntries(Object.entries(thing).map(([k, v]) => [k, /^\d{4}-\d\d-\d\d \d\d:\d\d$/.test(v) ? `${v.replace(" ", "T")}:00Z` : v]));

  // a picture read by the Mac's own eye (kin-see). It never leaves the Mac, so nobody is asked
  async function see(picture) {
    const n = await vow.see(picture);
    return n ? reading(n) : { no: "There is no picture to look at" };
  }
  async function reading(n) {
    // the first ever on a Mac takes most of a minute, as macOS gets ready
    for (const until = Date.now() + 90000; Date.now() < until;) {
      const came = await vow.see_came(n);
      if (came) { const value = JSON.parse(came); return value.problem ? { no: value.problem } : { value }; }
      await new Promise((r) => setTimeout(r, 60));
    }
    return { no: "This Mac took too long to look" };
  }

  async function web(app, m, asks = true) {
    const url = new URL(m.url).href, headers = (Array.isArray(m.headers) ? m.headers : []).map(([k, v]) => `${k}: ${v}`);
    for (let again = false; ; again = true) {
      const r = JSON.parse(await vow.app_web(app.id, String(m.method), url, headers, String(m.body || "")));
      if (r.problem) return { no: r.problem };
      if (r.job) {
        await hear([r.job]);
        const came = JSON.parse(await vow.app_web_came(r.job));
        return came.status ? came : { no: `No answer from ${new URL(url).host}` };
      }
      // nobody is asked about a copy out of sight: its maker hears why, and they are asked when they open the app
      if (!asks) return { no: `Nobody has been asked yet whether this page may reach ${r.host}, so it cannot be while the page is tried. They are asked when they open it: that is no fault, but no check can rest on it` };
      if (again || !await may(app, r.host)) return refused(r.host);
    }
  }

  // what a copy only being tried gets: nothing is used, sent or asked, but reading a site, as the page cannot be known to
  // work without what is there
  const pretend = {
    model: "Some words.", models: ["the model kin thinks with"], search: "1. A page about it, https://example.com: some words on what was asked.", paint: "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='64' height='64'%3E%3Crect width='64' height='64' fill='%23789'/%3E%3C/svg%3E", notices: true, kin: "Done.", clipboard: "Some words they copied", location: { lat: 38.7223, lon: -9.1393, meters: 40 },
    calendar: [{ id: "1", title: "Lunch with Sam", start: "2026-05-14T12:30:00Z", end: "2026-05-14T13:30:00Z", all_day: false, location: "", notes: "", calendar: "Home", repeats: false }],
    contacts: [{ id: "1", name: "Sam Winter", emails: ["sam@example.com"], phones: ["555 0100"], org: "" }],
    reminders: [{ id: "1", title: "Water the plants", due: "2026-05-14T18:00:00Z", done: false, notes: "", list: "Home" }], open: true,
    mac: { mac: { model: "Mac15,3", chip: "Apple M3", macos: "27.0.1 (Build 26A434)", on_for_minutes: 1500, heat: "normal", low_power_mode: false, dark: true },
      battery: { percent: 82, plugged_in: false, charging: false, minutes_left: 310 }, disks: [{ name: "Macintosh HD", free_gb: 212.4, total_gb: 494.4 }],
      memory: { used_gb: 11.2, total_gb: 16, pressure: "normal", swap_gb: 0 }, processor_percent: 14,
      busiest: { by_processor: [{ name: "Safari", percent: 6.2 }, { name: "Mail", percent: 1.1 }], by_memory: [{ name: "Safari", memory_gb: 2.1 }, { name: "Mail", memory_gb: 0.4 }] },
      network: { online: true, by: "Wi-Fi", wifi_on: true, wifi_signal: "strong", wifi_mbps: 866 }, sound: { output: "MacBook Speakers", volume_percent: 40, muted: false },
      screens: ["Built-in Display, 1512 by 982"], open_apps: ["Finder", "Safari", "Mail"] },
  };

  // one page's asks, answered by number. m.lend is what it wants
  function serve(f, app, trial) {
    const held = new Map();
    app.gone = () => !f.isConnected || !!f.closest(".going");
    const send = (n, body, moved = []) => {
      if (!f.isConnected || !f.contentWindow) return false;
      f.contentWindow.postMessage({ lent: n, ...body }, "*", moved);
      return true;
    };
    // something of kin's begun for the page: waited for, a piece at a time where it comes so, and let go with the page
    async function came(begun, read, piece = () => {}) {
      const { job, problem } = JSON.parse(begun);
      if (problem) return { no: problem };
      await hear([job], (p) => { if (p.piece) piece(p.piece); }, app.gone);
      const r = JSON.parse(await read(job));
      return r.problem ? { no: r.problem } : { value: r.text };
    }
    async function give(m) {
      const what = m.lend;
      if (what === "web") return trial && m.method !== "GET" ? { status: 200, body: btoa("{}") } : web(app, m, trial !== "still" && !f.closest(".off"));   // one sitting for its picture, or being put right out of sight, never asks
      if (what === "see") return see(String(m.picture || ""));
      if (trial && what === "embed") return { value: m.texts.map((t) => Array.from({ length: 16 }, (_, i) => Math.sin(i + 1 + [...t].reduce((n, c) => n * 31 + c.charCodeAt(0) | 0, 7)))) };
      if (trial) return what in pretend ? { value: pretend[what], pretend: true } : { value: true, pretend: true };
      if (what === "microphone" || what === "camera" || what === "screen") {
        if (!await may(app, what)) return refused(what);
        held.set(m.n, () => {});
        const over = await ({ camera: sight, microphone: sound, screen: (_, to) => screen(app, to) })[what](m.how, (piece, moved) => held.has(m.n) && send(m.n, piece, moved));
        // let go of while it was being got
        if (!held.has(m.n)) { over(); return { no: "It was let go" }; }
        using++;
        held.set(m.n, () => { using--; over(); });
        return { value: true };
      }
      const words = String(m.words || "").trim();
      if (what === "mac") {
        if (!await may(app, what)) return refused(what);
        const n = await vow.app_mac(app.id);
        return n ? reading(n) : { no: "This Mac gave no reading of itself" };
      }
      if (["clipboard", "location", "calendar", "contacts", "reminders"].includes(what)) {
        if (!await may(app, what)) return refused(what);
        const value = JSON.parse(await vow.app_reads(app.id, what, String(m.from || ""), String(m.to || "")));
        return value && value.problem ? { no: value.problem } : { value: Array.isArray(value) ? value.map(timed) : value };
      }
      // a link they pressed, in their browser: the address goes to that site, so it is the same yes as reaching it
      if (what === "open") {
        const to = new URL(m.url);
        if (!/^https?:$/.test(to.protocol)) return { no: "Only a site can be opened" };
        if (!await may(app, to.hostname)) return refused(to.hostname);
        window.open(to.href, "_blank");
        return { value: true };
      }
      // a yes to any of their models is one to the model kin thinks with
      if (what === "model" || what === "embed") {
        const which = what === "model" && m.ask.model ? "models" : "model";
        if (!(await vow.lent(app.id, "models")) && !await may(app, which)) return refused(which);
        if (what === "embed") { const r = JSON.parse(await vow.app_embed(app.id, JSON.stringify(m.texts))); return r.problem ? { no: r.problem } : { value: r.vectors }; }
        return came(await vow.app_chat(app.id, JSON.stringify(m.ask)), (job) => vow.app_said(job), (piece) => send(m.n, { piece }));
      }
      if (what === "models") {
        if (!await may(app, what)) return refused(what);
        const by = JSON.parse(await vow.models());
        return { value: Object.keys(by).flatMap((p) => (Array.isArray(by[p]) ? by[p].map((name) => `${p}:${name}`) : [])) };
      }
      if (what === "search") return await may(app, what) ? came(await vow.app_search(app.id, words), (job) => vow.app_found(job)) : refused(what);
      if (what === "paint") {
        if (!await may(app, what)) return refused(what);
        return came(await vow.app_paint(app.id, words), async (job) => { const picture = await vow.sketched(job); return JSON.stringify(picture ? { text: picture } : { problem: "No picture came back" }); });
      }
      if (what === "notices") return await may(app, what) ? { value: await vow.app_notice(app.id, words) } : refused(what);
      if (what === "kin") {
        // kin doing something is asked each time, with the very words, and those words are all it is given
        if (!words || words.length > WORDS_MOST) return { no: `Ask kin in 1 to ${WORDS_MOST} characters` };
        if (!await question(app, `${app.title} asks me to: “${words}” Shall I?`, "Yes, do it")) return { no: "The person did not want kin to do that" };
        return { value: await act(words) };
      }
      return { no: `There is no ${what} to use` };
    }
    return (m) => {
      if (typeof m.unlend === "number") { const over = held.get(m.unlend); held.delete(m.unlend); return over && over(); }
      if (typeof m.lend !== "string" || typeof m.n !== "number" || String(m.body || m.picture || (m.ask && JSON.stringify(m.ask)) || "").length > PIECE_MOST) return;
      give(m).catch((e) => ({ no: e && e.message ? e.message : String(e) })).then((r) => send(m.n, r));
    };
  }

  return {
    serve,
    // whether an app is seeing or hearing them now
    using: () => using > 0,
    // an app closed: what it was refused may be asked for again when it is next open
    closed: (id) => { for (const k of asked.keys()) if (k.startsWith(`${id} `)) asked.delete(k); },
    // whether a question of an app's is waiting for them, and how many there have been
    asking: () => open > 0,
    asked: () => put,
    // once no question of an app's is on screen: whether there was one
    settled: async () => { const was = open > 0; while (open) await line; return was; },
    on: (questions, jobs, doing) => { allow = questions; hear = jobs; act = doing; },
  };
})();
