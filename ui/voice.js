// kin's voice (voice.vow, ADR 0077): a live conversation, spoken both ways at once. GPT-Live is the ears and the
// voice: it listens while it speaks, so it can be talked over, and it keeps talking while kin works.
// It answers nothing about the person itself. When they ask for something it delegates, and that is kin's own turn:
// the same record, the same asking first, the same answer on screen. Anything that goes out still waits for a yes on
// screen; the voice cannot give it.
// The call is held on a page of its own (call.js, ADR 0079): the microphone, the sound and what kin is shown are there,
// and here is only what is said. The key stays in the Vow program.
"use strict";
const Voice = (() => {
  const QUIET = 60000;        // nobody has spoken and kin is not working: the call ends, for it is paid by the minute
  const DOZES = 45000;        // and before it does, it is seen to doze off, so a word can keep it
  const RECENT = 1800000;     // talked again within half an hour, it goes on from where they were
  const KEPT = 24;            // lines of the talk it is told when it does
  const MOST = 1500;          // characters in one piece handed to the voice (the model takes 500 tokens)
  const LULL = 350, LATE = 1500;   // their words come in pieces: whole once none has come for a moment, or late anyway

  let call = null, started = false, seeing = "";
  let theirs = "", heardAt = 0, spokeAt = 0, busyAt = 0, watch = 0, shown = "off";
  let talk = [], endedAt = 0;
  const listeners = new Set(), watchers = new Set();
  const tell = (state) => { if (state === shown) return; shown = state; for (const f of listeners) f(state); };
  const pause = (ms) => new Promise((r) => setTimeout(r, ms));

  const send = (o) => { if (call) call.send(JSON.stringify({ send: o })); };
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
    if (newest !== turn || !call) return;     // more was asked while the words came: they are all in that one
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

  // who is speaking, a few times a second: they, the voice, both at once, or nobody for a while
  function look() {
    const now = Date.now(), hears = now - heardAt < 700, speaks = now - spokeAt < 350;
    const quiet = newest || inHand ? 0 : now - Math.max(heardAt, spokeAt, busyAt);
    if (quiet > QUIET) return stop();
    tell(hears && speaks ? "both" : hears ? "hearing" : speaks ? "speaking" : quiet > DOZES ? "dozing" : "listening");
  }

  function heard(m) {
    if (m.type === "session.input_transcript.delta") { line("user", m.delta); theirs += m.delta; heardAt = Date.now(); }
    else if (m.type === "session.output_transcript.delta") line("assistant", m.delta);
    else if (m.type === "session.delegation.created") delegated(m.delegation.id);
    else if (m.type === "session.closed") stop();
    else if (m.type === "error") console.warn("voice:", m.error && m.error.message);
  }
  // what kin sees now, for its page to show: "" when it sees nothing, with why when it could not
  const sees = (what, more = {}) => { seeing = what; for (const f of watchers) f(what, more); };

  async function start() {
    if (call || shown !== "off") return;
    tell("starting");
    const before = Date.now() - endedAt < RECENT ? talk : talk = [];
    const input = before.map((l) => ({ type: "message", role: l.who, content: [{ type: l.who === "user" ? "input_text" : "output_text", text: l.text.trim() }] }));
    const mine = call = Voice.dial();
    try {
      await new Promise((ok, no) => {
        mine.onclose = () => no(new Error("The call ended before it began."));
        mine.onmessage = (e) => {
          const m = JSON.parse(e.data), event = m.event && JSON.parse(m.event);
          if (m.failed) no(new Error(m.failed === "no_key" ? "Add an OpenAI key in Settings to talk with kin." : m.failed));
          else if (event && event.type === "session.started") ok();
        };
        mine.send(JSON.stringify({ begin: input }));
      });
    } catch (e) {
      if (call === mine) stop();
      throw e;
    }
    if (call !== mine) return;      // they ended it before it began
    mine.onmessage = (e) => {
      const m = JSON.parse(e.data);
      if (m.event) heard(JSON.parse(m.event));
      if (m.loud) spokeAt = Date.now();
      if ("seeing" in m) sees(m.seeing, { why: m.why });
      if (m.still && seeing) sees(seeing, { still: m.still, of: m.of });
      if (m.over || m.failed) stop();
    };
    mine.onclose = () => { if (call === mine) stop(); };
    theirs = "";
    heardAt = spokeAt = 0;
    busyAt = Date.now();
    started = true;
    watch = setInterval(look, 120);
    look();
  }

  function stop() {
    const was = call;
    clearInterval(watch);
    if (started) endedAt = Date.now();
    call = newest = inHand = null;
    started = false;
    if (was) {
      const gone = () => { was.onmessage = was.onclose = null; was.close(); };
      was.onclose = null;
      was.onmessage = (e) => { if (JSON.parse(e.data).over) gone(); };
      was.send(JSON.stringify({ end: true }));      // the minutes stop here, and the microphone and camera with them
      setTimeout(gone, 2000);
    }
    if (seeing) sees("");
    tell("off");
  }

  // camera, screen or "off", on their word, and only in a call
  const see = (what) => {
    if (!started) return;
    if (what === "off") sees("");       // gone from the screen at once; the call page lets go as it hears
    call.send(JSON.stringify({ see: what === "off" ? "" : what }));
  };

  return {
    start, stop, see,
    get live() { return shown !== "off"; },
    get seeing() { return seeing; },
    on(f) { listeners.add(f); },
    onSeen(f) { watchers.add(f); },
    // set by kin.js: runs one of kin's turns and resolves to the blocks it showed; it calls back when kin takes it up,
    // which is later when the turn before has to give way first
    ask: async () => [],
    // the page the call is held on
    dial: () => vowPage("call.html"),
    // kin.js gives the words of its answer as they form
    stream,
    // work that went off by itself has come home: the voice says so, if they are still talking
    news(words) { if (started) append("commentary", null, aloud(words)); },
  };
})();
