// Lending (ADR 0059): an app kin made uses what kin can use (the microphone, the camera, a site, the model, a
// notification, kin itself) once the person has said yes. The app calls what any web page would (page.js, borrow); the
// ask comes here, and what it uses is handed into its sealed frame a piece at a time. The yes is kept per app and thing.
const Lend = (() => {
  const wants = {
    microphone: "use the microphone", camera: "use the camera", notices: "send you notifications", model: "ask the model I think with",
  };
  const PIECE_MOST = 30000000, WORDS_MOST = 600;
  let allow = async () => false, hear = async () => {}, act = async () => "", line = Promise.resolve(), open = 0, using = 0;
  const asked = new Map();     // app and thing: the answer, or the question still on screen. A no holds while the app is open

  // one question at a time, and one for each thing however often it is asked for
  function question(title, submit) {
    open++;
    // never over kin's own work or a question of its own
    const free = async () => { while (["busy", "asking"].some((c) => document.body.classList.contains(c))) await new Promise((r) => setTimeout(r, 120)); };
    const answer = line.then(free).then(() => allow({ title, submit }));
    line = answer.catch(() => {}).finally(() => { open--; });
    return answer;
  }
  async function may(app, what) {
    if (await vow.lent(app.id, what)) return true;
    const key = `${app.id} ${what}`;
    if (!asked.has(key)) asked.set(key, question(`${app.title} wants to ${wants[what] || `reach ${what}, and could send there what you put in it`}. Shall I let it?`, "Yes, let it")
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
      await ctx.audioWorklet.addModule("mic.js");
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
      if (again || !asks || !await may(app, r.host)) return refused(r.host);
    }
  }

  // what a copy only being tried gets: nothing is used, sent or asked, but reading a site, as the page cannot be known to
  // work without what is there
  const pretend = { model: "Some words.", notices: true, kin: "Done." };

  // one page's asks, answered by number. m.lend is what it wants
  function serve(f, app, trial) {
    const held = new Map();
    const send = (n, body, moved = []) => {
      if (!f.isConnected || !f.contentWindow) return false;
      f.contentWindow.postMessage({ lent: n, ...body }, "*", moved);
      return true;
    };
    async function give(m) {
      const what = m.lend;
      if (what === "web") return trial && m.method !== "GET" ? { status: 200, body: btoa("{}") } : web(app, m, trial !== "still");   // one only sitting for its picture never asks
      if (trial) return what in pretend ? { value: pretend[what] } : { value: true, pretend: true };
      if (what === "microphone" || what === "camera") {
        if (!await may(app, what)) return refused(what);
        held.set(m.n, () => {});
        const over = await (what === "camera" ? sight : sound)(m.how, (piece, moved) => held.has(m.n) && send(m.n, piece, moved));
        // let go of while it was being got
        if (!held.has(m.n)) { over(); return { no: "It was let go" }; }
        using++;
        held.set(m.n, () => { using--; over(); });
        return { value: true };
      }
      const words = String(m.words || "").trim();
      if (what === "model") {
        if (!await may(app, what)) return refused(what);
        const job = await vow.app_think(app.id, words);
        if (!job) return { no: "Nothing was asked, or it was too long" };
        await hear([job]);
        return { value: await vow.app_thought(job) };
      }
      if (what === "notices") return await may(app, what) ? { value: await vow.app_notice(app.id, words) } : refused(what);
      if (what === "kin") {
        // kin doing something is asked each time, with the very words, and those words are all it is given
        if (!words || words.length > WORDS_MOST) return { no: `Ask kin in 1 to ${WORDS_MOST} characters` };
        if (!await question(`${app.title} asks me to: “${words}” Shall I?`, "Yes, do it")) return { no: "The person did not want kin to do that" };
        return { value: await act(words) };
      }
      return { no: `There is no ${what} to use` };
    }
    return (m) => {
      if (typeof m.unlend === "number") { const over = held.get(m.unlend); held.delete(m.unlend); return over && over(); }
      if (typeof m.lend !== "string" || typeof m.n !== "number" || String(m.body || "").length > PIECE_MOST) return;
      give(m).catch((e) => ({ no: e && e.message ? e.message : String(e) })).then((r) => send(m.n, r));
    };
  }

  return {
    serve,
    // whether an app is seeing or hearing them now
    using: () => using > 0,
    // an app closed: what it was refused may be asked for again when it is next open
    closed: (id) => { for (const k of asked.keys()) if (k.startsWith(`${id} `)) asked.delete(k); },
    // once no question of an app's is on screen: whether there was one
    settled: async () => { const was = open > 0; while (open) await line; return was; },
    on: (questions, jobs, doing) => { allow = questions; hear = jobs; act = doing; },
  };
})();
