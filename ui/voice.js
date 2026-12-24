// kin's voice (voice.vow, ADR 0077): a live conversation, spoken both ways at once. GPT-Live is the ears and the
// voice: it listens while it speaks, so it can be talked over, and it keeps talking while kin works.
// It answers nothing about the person itself. When they ask for something it delegates, and that is kin's own turn:
// the same record, the same asking first, the same answer on screen. Anything that goes out still waits for a yes on
// screen; the voice cannot give it.
// The microphone goes up as 24 kHz PCM from an AudioWorklet (mic.js), the reply plays as it comes, and the web view's
// echo cancellation keeps the one out of the other. The connection is the Vow program's: the key never comes here.
"use strict";
const Voice = (() => {
  const QUIET = 60000;        // nobody has spoken and kin is not working: the call ends, for it is paid by the minute
  const DOZES = 45000;        // and before it does, it is seen to doze off, so a word can keep it
  const RECENT = 1800000;     // talked again within half an hour, it goes on from where they were
  const KEPT = 24;            // lines of the talk it is told when it does
  const MOST = 1500;          // characters in one piece handed to the voice (the model takes 500 tokens)
  const LULL = 350, LATE = 1500;   // their words come in pieces: whole once none has come for a moment, or late anyway

  let ws = null, ctx = null, mic = null, started = false, next = 0, count = 0;
  let theirs = "", heardAt = 0, spokeAt = 0, busyAt = 0, watch = 0, shown = "off";
  let talk = [], endedAt = 0;
  const listeners = new Set();
  const tell = (state) => { if (state === shown) return; shown = state; for (const f of listeners) f(state); };
  const pause = (ms) => new Promise((r) => setTimeout(r, ms));

  const send = (o) => { if (ws && ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify({ event_id: `kin_${++count}`, ...o })); };
  // words for the voice: to say aloud, in its own way, or only to know
  const append = (how, id, words) => { for (const content of pieces(words)) send({ type: `session.${how}.append`, delegation_id: id, content }); };
  function pieces(words) {
    const out = [];
    for (let rest = words.trim(); rest;) {
      const end = rest.length <= MOST ? rest.length : rest.lastIndexOf(". ", MOST - 1) + 1 || rest.lastIndexOf(" ", MOST) || MOST;
      out.push(rest.slice(0, end).trim());
      rest = rest.slice(end).trim();
    }
    return out;
  }
  // what is worth saying aloud of some written words: no pictures, no marks
  const aloud = (t) => t.replace(/!\[[^\]]*\]\([^)]*\)/g, "").replace(/\[([^\]]*)\]\([^)]*\)/g, "$1").replace(/[*_#`>]/g, "").replace(/\s+/g, " ").trim();

  // the talk so far, a line for each time one of them speaks, or asks for something
  function line(who, words) {
    const last = talk[talk.length - 1];
    if (last && last.who === who && (who === "assistant" || theirs)) last.text += words;
    else talk = [...talk, { who, text: words }].slice(-KEPT);
  }

  // What they asked kin for, in hand: the newest is the one they are waiting on. An older one is still finished by kin,
  // but the voice is only told of it, for they have moved on.
  let newest = null, inHand = null;
  async function delegated(id) {
    const turn = { id, upTo: 0 };
    newest = turn;
    const from = Date.now();
    while (Date.now() - from < LATE && (!theirs.trim() || Date.now() - heardAt < LULL)) await pause(50);
    if (newest !== turn || !ws) return;     // more was asked while the words came: they are all in that one
    const request = theirs.trim();
    theirs = "";
    if (!request) return append("commentary", id, "Ask them to say it once more: their words did not come through.");
    try {
      finish(turn, (await Voice.ask(request, () => { inHand = turn; })) || []);
    } catch (e) {
      append(newest === turn ? "commentary" : "thinking", id, `That did not work: ${String(e && e.message || e)}`);
    } finally {
      if (inHand === turn) inHand = null;
      if (newest === turn) newest = null;
      busyAt = Date.now();
    }
  }
  // kin's answer is handed over as it forms, a whole sentence at a time, not after it is finished
  function stream(text) {
    if (!inHand || inHand !== newest) return;
    const rest = text.slice(inHand.upTo);
    let end = -1;
    for (const m of rest.matchAll(/[.!?…:]\s|\n/g)) end = m.index;
    if (end < 0) return;
    const words = aloud(rest.slice(0, end + 1));
    inHand.upTo += end + 1;
    if (words) append("commentary", inHand.id, words);
  }
  function finish(turn, blocks) {
    const how = newest === turn ? "commentary" : "thinking";
    // none at all: the work went off on its own and will come back to the screen when it is done
    if (!blocks.length) return append(how, turn.id, "This will take a little while. It goes on by itself, and the answer will come when it is ready.");
    const said = aloud(blocks.filter((b) => b.type === "say").map((b) => String(b.text || "")).join("\n\n").slice(turn.upTo));
    const seen = blocks.map((b) => b.type).filter((t) => t !== "say");
    if (said) append(how, turn.id, said);
    if (seen.length) append(said || turn.upTo ? "thinking" : how, turn.id, `On their screen now: ${seen.join(", ")}.`);
  }

  // a piece of the reply, played straight after the one before it. It comes without a break, silence and all, so
  // whether the voice is speaking is in how loud it is
  const base64 = (buf) => {
    const b = new Uint8Array(buf);
    let out = "";
    for (let i = 0; i < b.length; i += 0x8000) out += String.fromCharCode(...b.subarray(i, i + 0x8000));
    return btoa(out);
  };
  function play(b64) {
    const raw = atob(b64), n = raw.length >> 1;
    if (!n) return;
    const buf = ctx.createBuffer(1, n, 24000), ch = buf.getChannelData(0);
    let loud = 0;
    for (let i = 0; i < n; i++) { ch[i] = ((raw.charCodeAt(2 * i) | raw.charCodeAt(2 * i + 1) << 8) << 16 >> 16) / 0x8000; loud += ch[i] * ch[i]; }
    const src = new AudioBufferSourceNode(ctx, { buffer: buf });
    src.connect(ctx.destination);
    if (next < ctx.currentTime) next = ctx.currentTime + 0.06;   // a little in hand, so a late piece leaves no gap
    src.start(next);
    next += buf.duration;
    if (Math.sqrt(loud / n) > 0.008) spokeAt = Date.now() + (next - ctx.currentTime) * 1000;
  }

  // who is speaking, a few times a second: they, the voice, both at once, or nobody for a while
  function look() {
    const now = Date.now(), hears = now - heardAt < 700, speaks = now - spokeAt < 350;
    const quiet = newest || inHand ? 0 : now - Math.max(heardAt, spokeAt, busyAt);
    if (quiet > QUIET) return stop();
    tell(hears && speaks ? "both" : hears ? "hearing" : speaks ? "speaking" : quiet > DOZES ? "dozing" : "listening");
  }

  function heard(ev) {
    let m;
    try { m = JSON.parse(ev.data); } catch (_) { return; }
    if (m.type === "session.output_audio.delta") play(m.delta);
    else if (m.type === "session.input_transcript.delta") { line("user", m.delta); theirs += m.delta; heardAt = Date.now(); }
    else if (m.type === "session.output_transcript.delta") line("assistant", m.delta);
    else if (m.type === "session.delegation.created") delegated(m.delegation.id);
    else if (m.type === "session.closed") stop();
    else if (m.type === "error") console.warn("voice:", m.error && m.error.message);
  }

  async function start() {
    if (ws || shown !== "off") return;
    tell("starting");
    try {
      const got = JSON.parse(await vow.voice_session());
      if (!got.session) throw new Error(got.error === "no_key" ? "Add an OpenAI key in Settings to talk with kin." : got.error);
      const before = Date.now() - endedAt < RECENT ? talk : talk = [];
      ctx = new AudioContext();
      // the microphone is on from the press, and what they say before the call is up goes with it
      let early = [];
      mic = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
      await ctx.audioWorklet.addModule("mic.js");
      const pcm = new AudioWorkletNode(ctx, "mic"), quiet = new GainNode(ctx, { gain: 0 });
      const up = (audio) => send({ type: "session.input_audio.append", audio });
      pcm.port.onmessage = (e) => { const audio = base64(e.data); if (started) up(audio); else early.push(audio); };
      ctx.createMediaStreamSource(mic).connect(pcm).connect(quiet).connect(ctx.destination);
      await ctx.resume();
      const socket = await Voice.dial();
      if (shown === "off") { socket.close(); return; }      // they ended it before it began
      ws = socket;
      await new Promise((ok, no) => {
        const why = () => no(new Error("I couldn't reach OpenAI to start the voice. Check the connection and try again."));
        ws.onerror = ws.onclose = why;
        ws.onmessage = (ev) => {
          const m = JSON.parse(ev.data);
          if (m.type === "session.started") ok();
          else if (m.type === "error") no(new Error(m.error && m.error.message || "OpenAI would not start the voice."));
        };
        const input = before.map((l) => ({ type: "message", role: l.who, content: [{ type: l.who === "user" ? "input_text" : "output_text", text: l.text.trim() }] }));
        const begin = () => send({ type: "session.start", session: { ...got.session, input } });
        if (ws.readyState === WebSocket.OPEN) begin(); else ws.onopen = begin;
      });
      ws.onmessage = heard;
      ws.onclose = () => stop();
      ws.onerror = null;
      theirs = "";
      heardAt = spokeAt = 0;
      busyAt = Date.now();
      started = true;
      for (const audio of early) up(audio);
      early = [];
      watch = setInterval(look, 120);
      look();
    } catch (e) {
      stop();
      throw e;
    }
  }

  function stop() {
    const was = ws;
    clearInterval(watch);
    if (started) endedAt = Date.now();
    if (was) {
      was.onmessage = was.onclose = was.onerror = null;
      send({ type: "session.close" });       // said, so the minutes stop here
      setTimeout(() => { try { was.close(); } catch (_) {} }, 1500);
    }
    ws = newest = inHand = null;
    started = false;
    next = 0;
    if (mic) for (const t of mic.getTracks()) t.stop();
    if (ctx) { try { ctx.close(); } catch (_) {} }
    ctx = mic = null;
    tell("off");
  }

  return {
    start, stop,
    get live() { return shown !== "off"; },
    on(f) { listeners.add(f); },
    // set by kin.js: runs one of kin's turns and resolves to the blocks it showed; it calls back when kin takes it up,
    // which is later when the turn before has to give way first
    ask: async () => [],
    // the connection, opened by the Vow program with the person's key
    dial: async () => { throw new Error("I can't start the voice in this version."); },
    // kin.js gives the words of its answer as they form
    stream,
    // work that went off by itself has come home: the voice says so, if they are still talking
    news(words) { if (started) append("commentary", null, aloud(words)); },
  };
})();
