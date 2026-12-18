// A stand-in for kin's program, so the real page (ui/) can play a scripted conversation in a browser. It keeps
// what kin's program keeps for at hand (the conversation's things, at most 5, and the few kept beyond it) the
// same way main.vow does, and answers each turn as the scenario says: a few working steps, then the answer.
// The scenario player (docs/scenarios.html) sets window.KIN before the page's own scripts run.
"use strict";
(() => {
  const K = window.KIN || (window.KIN = {});
  K.things = K.things || {};          // "#12": {label, kind, mark, recall, photo}
  K.hand = K.hand || [];              // the conversation's: [{key, why, at}]
  K.kept = K.kept || [];              // beyond it: [{key, since}]
  K.gist = K.gist || "";
  K.at = K.at || 0;
  K.saved = K.saved || {};            // conversations let go of, by gist, to come back to
  const HAND_MAX = 5, KEPT_MAX = 3;
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));

  // as handed() in main.vow: a thing already at hand keeps its place and is refreshed; past 5 the least recent goes
  function handed(key, why) {
    const at = K.at;
    const i = K.hand.findIndex((e) => e.key === key);
    if (i >= 0) K.hand[i] = { key, why: why || K.hand[i].why, at };
    else K.hand.push({ key, why, at });
    while (K.hand.length > HAND_MAX) {
      const least = K.hand.reduce((m, e, n) => (e.at < K.hand[m].at ? n : m), 0);
      K.hand.splice(least, 1);
    }
  }
  function keep(key) {
    if (K.kept.some((k) => k.key === key)) return;
    K.kept.push({ key, since: new Date().toISOString().slice(0, 19).replace("T", " ") });
    while (K.kept.length > KEPT_MAX) K.kept.shift();
  }
  function atHand() {
    const item = (key, extra) => ({ key, mark: "", photo: 0, recall: "", page: "", ...K.things[key], ...extra });
    const kept = K.kept.map((k) => item(k.key, { why: "", kept: true, since: k.since, at: 0 }));
    const seen = new Set(K.kept.map((k) => k.key));
    return [...kept, ...K.hand.filter((e) => !seen.has(e.key)).map((e) => item(e.key, { why: e.why, kept: false, at: e.at, since: "" }))];
  }

  // the answer to a turn comes from the scenario: {work: [[doing, words, ms]], say, hand: [[key, why]], keep, unhand,
  // gist, back}; working steps come one per call, as kin's own loop sends them
  let steps = [];
  async function turn(json) {
    const input = JSON.parse(json || "{}");
    if (!input.next) {
      K.at++;
      if (input.given) handed(`#${input.given}`, "You handed it to me.");
      const a = (K.answer && K.answer(input)) || { say: "…" };
      steps = (a.work || []).map(([doing, text, ms]) => ({ doing, text, ms }));
      steps.push({ end: a });
    }
    const s = steps.shift();
    if (!s.end) { await wait(s.ms || 900); return JSON.stringify([{ type: "working", doing: s.doing, text: s.text }]); }
    const a = s.end;
    await wait(a.ms || 700);
    for (const [key, why] of a.hand || []) handed(key, why);
    for (const key of a.keep || []) keep(key);
    for (const key of a.unhand || []) { K.hand = K.hand.filter((e) => e.key !== key); K.kept = K.kept.filter((k) => k.key !== key); }
    if (a.back && K.saved[a.back]) { K.hand = K.saved[a.back].map((e) => ({ ...e, at: K.at })); }
    if (a.gist !== undefined) K.gist = a.gist;
    return JSON.stringify([{ type: "say", text: a.say, back: !!a.back }]);
  }

  // a small picture for a photo, drawn here: soft greens like a kit on grass
  function picture(seed) {
    const c = document.createElement("canvas");
    c.width = 480; c.height = 360;
    const g = c.getContext("2d");
    const grad = g.createLinearGradient(0, 0, 480, 360);
    grad.addColorStop(0, ["#9aa59a", "#a7b3c4", "#c9b79c"][seed % 3]);
    grad.addColorStop(0.6, ["#5d6b64", "#59677a", "#8a7356"][seed % 3]);
    grad.addColorStop(1, "#3b4541");
    g.fillStyle = grad; g.fillRect(0, 0, 480, 360);
    g.fillStyle = "rgba(255,255,255,.55)"; g.beginPath(); g.ellipse(240, 170, 70, 95, 0, 0, Math.PI * 2); g.fill();
    return c.toDataURL("image/jpeg", 0.8).split(",")[1];
  }
  K.picture = picture;

  const answers = {
    at_hand: () => JSON.stringify(atHand()),
    turn,
    gist: () => K.gist,
    let_go: () => { if (K.gist) K.saved[K.gist] = K.hand.slice(); K.hand = []; K.gist = ""; return true; },
    let_go_of: (key) => { K.hand = K.hand.filter((e) => e.key !== String(key)); K.kept = K.kept.filter((k) => k.key !== String(key)); return true; },
    let_go_of_all: () => { K.hand = []; K.kept = []; return true; },
    hand: (id) => { K.at++; handed(`#${id}`, "You picked it up."); return true; },
    read_doc: (id) => { const t = K.things[`#${id}`]; return t && t.photo ? JSON.stringify({ kind: "photo", body: picture(id) }) : "null"; },
    next: () => "[]",
    feeling: () => "",
    settings: () => JSON.stringify({ name: "openai:stand-in", model: "stand-in", keys: {}, addresses: {}, voices: [], mac: {} }),
    models: () => JSON.stringify({ openai: [], anthropic: [], ollama: [], "ollama-cloud": [] }),
    reach: () => "[]",
  };
  window.vow = new Proxy({}, {
    get: (_, name) => (name === "on" ? () => {} : (...a) => Promise.resolve(answers[name] ? answers[name](...a) : "")),
  });
})();
