// kin's voice (voice.vow, ADR 0023): a live conversation, spoken both ways as it happens, that can be talked over.
// One WebSocket to OpenAI Realtime (an app's page has no WebRTC): the microphone goes up as 24 kHz PCM from an
// AudioWorklet (mic.js), the reply comes back as PCM and plays at once, and the web view's echo cancellation keeps
// the reply out of the microphone. When they talk over it, what was still to play stops.
// The Realtime model is only the ears and the voice. Everything about the person goes through ask_kin, which is
// kin's own turn: the same record, the same asking first, the same answer on screen. Anything that goes out still
// waits for a yes on screen; the voice cannot give it.
"use strict";
const Voice = (() => {
  let ws = null, ctx = null, mic = null, next = 0, playing = [];
  const listeners = new Set();
  const tell = (state) => { for (const f of listeners) f(state); };

  // what kin's turn gave, as the voice should say it: the words, and what else waits on screen
  function spoken(blocks) {
    const said = blocks.filter((b) => b.type === "say").map((b) => String(b.text || "")).join("\n\n");
    const shown = blocks.filter((b) => b.type !== "say").map((b) => b.type);
    // none at all: the work went off on its own and will come back to the screen when it is done
    if (!blocks.length) return JSON.stringify({ said: "", status: "this is going on in the background; the answer will show on screen when it is ready. Tell them so in a few words. Do not ask again." });
    return JSON.stringify({ said: said.slice(0, 4000), on_screen: shown });
  }

  // one request is worked on once: while a turn is in hand, or the same words went off to work on their own a
  // little while ago, asking again starts nothing new
  let asking = false, sentAway = "", sentAt = 0;
  const same = (a, b) => a.trim().toLowerCase() === b.trim().toLowerCase();
  // kin's answer is said as it forms, a sentence at a time, not after it is finished: each whole sentence goes
  // to the voice as soon as kin has written it (said word for word, outside the conversation), one after another
  // what is worth saying aloud of some written words: no pictures, no marks
  const aloud = (t) => t.replace(/!\[[^\]]*\]\([^)]*\)/g, "").replace(/\[([^\]]*)\]\([^)]*\)/g, "$1").replace(/[*_#`>]/g, "").replace(/\s+/g, " ").trim();
  let live = null;            // the answer being said: how much of it is said, and what waits to be said
  const SAY = (words) => `Say this aloud exactly as written, in your own voice, adding and leaving out nothing:\n${words}`;
  function sayNext() {
    if (!live || live.saying || !live.waiting.length || !ws || ws.readyState !== WebSocket.OPEN) return;
    live.saying = true;
    ws.send(JSON.stringify({ type: "response.create", response: {
      conversation: "none", input: [], output_modalities: ["audio"], metadata: { kin: "answer" }, instructions: SAY(live.waiting.shift()),
    } }));
  }
  // the words so far of kin's answer (all of them, each time): the new whole sentences are said
  function stream(text) {
    if (!live || live.hushed) return;
    const rest = text.slice(live.upTo);
    let end = -1;
    for (const m of rest.matchAll(/[.!?…:]\s|\n/g)) end = m.index;
    if (end < 0) return;
    const upTo = live.upTo + end + 1, words = aloud(text.slice(live.upTo, upTo));
    live.upTo = upTo;
    if (words) { live.waiting.push(words); sayNext(); }
  }
  // the answer is finished: whatever was not said yet is said now
  function finishSaying(said) {
    if (!live || live.hushed) return false;
    const started = live.upTo > 0, rest = aloud(said.slice(live.upTo));
    if (started && rest) { live.waiting.push(rest); sayNext(); }
    return started;
  }

  async function answer(call) {
    let request = "";
    try { request = JSON.parse(call.arguments || "{}").request || ""; } catch (_) {}
    let output, alreadySaid = false;
    if (asking || (sentAway && same(request, sentAway) && Date.now() - sentAt < 180000)) {
      output = JSON.stringify({ said: "", status: "this is already being worked on; the answer will show on screen. Do not ask again." });
    } else try {
      asking = true;
      live = { upTo: 0, waiting: [], saying: false, hushed: false };
      const blocks = request ? (await Voice.ask(request)) || [] : [];
      if (!blocks.length && request) { sentAway = request; sentAt = Date.now(); }
      output = spoken(blocks);
      alreadySaid = finishSaying(JSON.parse(output).said || "");
    }
    catch (e) { output = JSON.stringify({ said: "", problem: String(e && e.message || e) }); }
    finally { asking = false; }
    if (!ws || ws.readyState !== WebSocket.OPEN) return;
    // already said aloud as it formed: the voice is told what kin said, and says nothing more of its own
    if (alreadySaid) output = JSON.stringify({ ...JSON.parse(output), already_said_aloud: true });
    ws.send(JSON.stringify({ type: "conversation.item.create", item: { type: "function_call_output", call_id: call.call_id, output } }));
    if (!alreadySaid) { live = null; ws.send(JSON.stringify({ type: "response.create" })); }
  }

  const base64 = (buf) => {
    const b = new Uint8Array(buf);
    let out = "";
    for (let i = 0; i < b.length; i += 0x8000) out += String.fromCharCode(...b.subarray(i, i + 0x8000));
    return btoa(out);
  };

  // a piece of the reply, played straight after the one before it
  function play(b64) {
    const raw = atob(b64), n = raw.length >> 1;
    const buf = ctx.createBuffer(1, n, 24000), ch = buf.getChannelData(0);
    for (let i = 0; i < n; i++) ch[i] = ((raw.charCodeAt(2 * i) | raw.charCodeAt(2 * i + 1) << 8) << 16 >> 16) / 0x8000;
    const src = new AudioBufferSourceNode(ctx, { buffer: buf });
    src.connect(ctx.destination);
    next = Math.max(next, ctx.currentTime);
    src.start(next);
    next += buf.duration;
    if (!playing.length) tell("speaking");
    playing.push(src);
    src.onended = () => {
      playing.splice(playing.indexOf(src), 1);
      if (!playing.length && ws) tell("listening");
    };
  }
  // they started talking: what was still to play stops
  function hush() {
    for (const src of playing) { src.onended = null; try { src.stop(); } catch (_) {} }
    playing = [];
    next = 0;
  }

  function heard(ev) {
    let m;
    try { m = JSON.parse(ev.data); } catch (_) { return; }
    if (m.type === "response.output_audio.delta") play(m.delta);
    else if (m.type === "input_audio_buffer.speech_started") { hush(); if (live) { live.hushed = true; live.waiting = []; } tell("hearing"); }
    else if (m.type === "response.done" && m.response && m.response.metadata && m.response.metadata.kin === "answer") {
      if (live) { live.saying = false; sayNext(); if (!asking && !live.waiting.length && !live.saying) live = null; }
    }
    else if (m.type === "input_audio_buffer.speech_stopped") tell("listening");
    else if (m.type === "response.function_call_arguments.done" && m.name === "ask_kin") answer(m);
    else if (m.type === "error") console.warn("voice:", m.error && m.error.message);
  }

  async function start() {
    if (ws) return;
    tell("starting");
    try {
      const got = JSON.parse(await vow.voice_key());
      if (!got.key) throw new Error(got.error === "no_key" ? "Add an OpenAI key in Settings to talk with kin." : got.error);
      ws = new WebSocket("wss://api.openai.com/v1/realtime?model=gpt-realtime-2.1", ["realtime", `openai-insecure-api-key.${got.key}`]);
      await new Promise((ok, no) => {
        ws.onopen = ok;
        ws.onerror = () => no(new Error("I couldn't reach OpenAI to start the voice. Check the connection and try again."));
      });
      ws.onmessage = heard;
      ws.onclose = () => stop();
      ctx = new AudioContext();
      mic = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
      await ctx.audioWorklet.addModule("mic.js");
      const pcm = new AudioWorkletNode(ctx, "mic"), quiet = new GainNode(ctx, { gain: 0 });
      pcm.port.onmessage = (e) => { if (ws && ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify({ type: "input_audio_buffer.append", audio: base64(e.data) })); };
      ctx.createMediaStreamSource(mic).connect(pcm).connect(quiet).connect(ctx.destination);
      await ctx.resume();
      tell("listening");
    } catch (e) {
      stop();
      throw e;
    }
  }

  function stop() {
    const was = ws;
    ws = null;
    hush();
    if (mic) for (const t of mic.getTracks()) t.stop();
    if (ctx) { try { ctx.close(); } catch (_) {} }
    if (was && was.readyState < WebSocket.CLOSING) { try { was.close(); } catch (_) {} }
    ctx = mic = null;
    tell("off");
  }

  return {
    start, stop,
    get live() { return !!ws; },
    on(f) { listeners.add(f); },
    // set by kin.js: runs one of kin's turns and resolves to the blocks it showed
    ask: async () => [],
    // kin.js gives the words of its answer as they form
    stream,
    spoken,
  };
})();
