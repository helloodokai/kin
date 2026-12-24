// The call itself (ADR 0079), on a page of its own, which is all this page does: the microphone, the voice, and what
// kin is shown. It has WebRTC, so nothing kin did not write may ever run here; kin's own page has no WebRTC and keeps
// the sealed frames. It talks to kin's page in words, and may call only the two functions named for it in main.vow.
"use strict";
const Call = (() => {
  const EVERY = 1500;         // how often their screen is looked at, while it is shared
  const UNREACHED = "I couldn't reach OpenAI to start the voice. Check the connection and try again.";
  const WIDE = 320;           // the small picture kin's page shows of what kin sees
  let peer = null, events = null, mic = null, video = null, ctx = null, seen = "", eyes = null, hears = 0, count = 0, over = false;
  const tell = (o) => vowMain.send(JSON.stringify(o));
  const send = (o) => { if (events && events.readyState === "open") events.send(JSON.stringify({ event_id: `kin_${++count}`, ...o })); };
  const pause = (ms) => new Promise((r) => setTimeout(r, ms));

  // The offer names the ways to reach this Mac, so it waits for them: one sent sooner connects only by luck. A page's
  // first connection often finds none, however long it is given, and the next finds them at once: so each has a moment,
  // and then it is begun again
  const TRIES = 6, MOMENT = 1200;
  async function reachable() {
    for (let n = 1; n <= TRIES && !over; n++) {
      connect();
      await peer.setLocalDescription(await peer.createOffer());
      for (const until = Date.now() + MOMENT; peer && peer.iceGatheringState !== "complete" && Date.now() < until;) await pause(20);
      if (!peer || peer.iceGatheringState === "complete") return;
      peer.close();
    }
    throw new Error(UNREACHED);
  }
  function connect() {
    peer = new RTCPeerConnection({ bundlePolicy: "max-bundle" });
    for (const t of mic.getAudioTracks()) peer.addTrack(t, mic);
    video = peer.addTransceiver("video", { direction: "sendonly" });    // a place for what kin is shown, empty until then
    events = peer.createDataChannel("oai-events");
    events.onmessage = (e) => {
      const type = JSON.parse(e.data).type;
      tell({ event: e.data });
      if (type === "session.closed") end();
    };
    peer.ontrack = (e) => plays(new MediaStream([e.track]));
    peer.onconnectionstatechange = () => { if (peer && peer.connectionState === "failed") fail(UNREACHED); };
  }

  async function begin(input) {
    try {
      mic = await Call.ears();
      await reachable();
      if (over) return;
      const got = JSON.parse(await vow.voice_offer(peer.localDescription.sdp, JSON.stringify(input)));
      if (over) return;
      if (!got.sdp) return fail(got.error);
      await peer.setRemoteDescription({ type: "answer", sdp: got.sdp });
    } catch (e) { fail(String(e && e.message || e)); }
  }
  function fail(why) { if (!over) { tell({ failed: why }); end(); } }

  // the voice, out loud, and how loud it is, so kin's page can show who is speaking
  function plays(stream) {
    const out = new Audio();
    out.srcObject = stream;
    out.play().catch((e) => fail(`The voice could not be played: ${e.name}`));
    ctx = new AudioContext();
    const ear = new AnalyserNode(ctx), wave = new Float32Array(ear.fftSize);
    ctx.createMediaStreamSource(stream).connect(ear);
    ctx.resume();
    hears = setInterval(() => {
      ear.getFloatTimeDomainData(wave);
      if (Math.sqrt(wave.reduce((sum, v) => sum + v * v, 0) / wave.length) > 0.008) tell({ loud: true });
    }, 120);
  }

  // What kin is shown: their camera, or the window they are in. One at a time, only once they ask, and never kept
  async function see(what) {
    blind();
    if (what !== "camera" && what !== "screen") return shown("");
    const mine = eyes = { tracks: [], timer: 0 };
    try {
      if (what === "camera") await camera(mine); else await screen(mine);
      if (eyes !== mine) return;
      tell({ seeing: what, why: "" });
      await arrives(mine);
      if (eyes === mine) shown(what);
    } catch (e) {
      if (eyes !== mine) return;
      blind();
      shown("", what === "camera" ? "I can't see your camera: allow it for kin in System Settings, Privacy & Security, Camera." : String(e && e.message || e));
    }
  }
  // told it can see before a picture has gone, the voice makes one up: so it is told once a few have
  async function arrives(mine) {
    for (const until = Date.now() + 4000; eyes === mine && Date.now() < until;) {
      for (const r of (await video.sender.getStats()).values()) if (r.type === "outbound-rtp" && r.framesSent - (mine.sent ??= r.framesSent) >= 3) return pause(400);
      await pause(100);
    }
  }
  function blind() {
    if (!eyes) return;
    clearInterval(eyes.timer);
    for (const t of eyes.tracks) t.stop();
    eyes = null;
    if (video && !over) video.sender.replaceTrack(null).catch(() => {});
  }
  async function camera(mine) {
    const stream = await Call.eyes();
    mine.tracks = stream.getTracks();
    if (eyes !== mine) { for (const t of mine.tracks) t.stop(); return; }
    await video.sender.replaceTrack(mine.tracks[0]);
    mine.tracks[0].onended = () => { if (eyes === mine) see(""); };
    const view = document.createElement("video");
    view.muted = true;
    view.srcObject = stream;
    await view.play();
    const small = () => still(view, view.videoWidth, view.videoHeight, "your camera");
    small();
    mine.timer = setInterval(small, 1000);
  }
  async function screen(mine) {
    const page = document.createElement("canvas"), pen = page.getContext("2d");
    let img = null;
    const draw = () => { if (img) pen.drawImage(img, 0, 0); };
    const look = async () => {
      const got = JSON.parse(await vow.their_screen());
      if (eyes !== mine || !got.picture) return !!got.picture;
      const now = new Image();
      now.src = `data:image/png;base64,${got.picture}`;
      await now.decode();
      img = now;
      if (page.width !== img.width || page.height !== img.height) { page.width = img.width; page.height = img.height; }
      draw();
      still(page, page.width, page.height, got.app);
      return true;
    };
    if (!await look()) throw new Error("I can't see a window of yours: allow kin in System Settings, Privacy & Security, Screen Recording.");
    if (eyes !== mine) return;
    mine.tracks = page.captureStream(5).getVideoTracks();
    await video.sender.replaceTrack(mine.tracks[0]);
    // a window that does not change is still drawn over and over: a picture sent once is hardly seen at all
    mine.timer = setInterval(draw, 200);
    // each look waits for the one before it
    (async () => { while (eyes === mine) { await pause(EVERY); if (eyes === mine) await look().catch(() => {}); } })();
  }
  function still(from, w, h, of) {
    if (!w || !h) return;
    const c = document.createElement("canvas");
    c.width = WIDE; c.height = Math.round(WIDE * h / w);
    c.getContext("2d").drawImage(from, 0, 0, c.width, c.height);
    tell({ still: c.toDataURL("image/jpeg", 0.7), of });
  }
  // the voice is told, silently, what it can and cannot see now
  function shown(what, why = "") {
    if (what !== seen || why) send({ type: "session.instructions.append", delegation_id: null, content:
      what === "camera" ? "Their camera is on and you see it now. Answer from it what they asked, yourself, and what they ask of it next. Don't announce this change."
        : what === "screen" ? "You see the window they are in now, a fresh picture every second or two. Answer from it what they asked, yourself, and what they ask of it next. Don't announce this change."
          : `You see nothing now${why ? `: ${why}` : ""}. Earlier pictures are only what was there then. ${why ? "Tell them why, briefly." : "Don't announce this change."}` });
    seen = what;
    tell({ seeing: what, why });
  }

  function end() {
    if (over) return;
    blind();
    over = true;
    clearInterval(hears);
    if (mic) for (const t of mic.getTracks()) t.stop();
    if (ctx) ctx.close().catch(() => {});
    if (peer) peer.close();
    peer = events = mic = ctx = null;
    tell({ over: true });
  }

  vowMain.onmessage = (e) => {
    const m = JSON.parse(e.data);
    if (m.begin) begin(m.begin);
    if (m.send) send(m.send);
    if ("see" in m) see(m.see);
    // said, so the minutes stop; then everything is let go, whether or not they answer
    if (m.end) { send({ type: "session.close" }); blind(); if (mic) for (const t of mic.getTracks()) t.stop(); setTimeout(end, 1200); }
  };
  return {
    ears: () => navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } }),
    eyes: () => navigator.mediaDevices.getUserMedia({ video: { width: { ideal: 1280 }, height: { ideal: 720 } } }),
  };
})();
