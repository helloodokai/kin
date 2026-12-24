// The perch (ADR 0032): kin's icon in the menu bar. Its drop-down shows the window you are in and what kin thinks
// you are doing, takes an ask about it (ADR 0033), and pauses watching. Its line has the focus the moment it opens.
// While there is no picture of the window (one is coming, or there is none), a small flock of kin wheels in its
// place; while kin works on an ask, a smaller one thinks at the end of the line. Both live only while it is open.
const $ = (id) => document.getElementById(id);
const FADE = 420;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
// the line is as tall as its words, never shorter than its own least
const fitLine = () => { $("ask").style.height = "0px"; $("ask").style.height = `${$("ask").scrollHeight}px`; };

// what the first line says while they talk with kin
const VOICE = { starting: "kin is getting ready to listen", listening: "kin is listening", dozing: "kin is about to stop listening", hearing: "kin hears you", speaking: "kin is speaking", both: "kin is speaking, and hears you" };
function show(p) {
  const voice = p.voice || "off";
  $("voice").setAttribute("aria-pressed", String(voice !== "off"));
  label($("voice"), voice === "off" ? "Talk with kin" : "Stop talking");
  const sees = p.voice_sees ? `, and sees your ${p.voice_sees}` : "";
  $("state").textContent = VOICE[voice] ? VOICE[voice] + sees : p.voice_why || (p.blind ? "kin can't see the screen"
    : p.watching ? "kin is watching" : p.until ? `kin is paused until ${p.until}` : "kin is paused");
  $("pause").hidden = !p.watching;
  $("stop").hidden = !p.watching;
  $("resume").hidden = p.watching;
  // what is on kin's mind to tell them, and what it could do about it (ADR 0072)
  thinks(p.thought || "", p.could || "");
}
let thought = "";
async function thinks(say, could) {
  if (say === thought) return;
  thought = say;
  if (!say) { await form($("thought"), false); if (!thought) $("thought").hidden = true; return; }
  $("thinks").textContent = say;
  $("yes").textContent = could; $("yes").hidden = !could;
  $("thought").hidden = false;
  requestAnimationFrame(() => form($("thought"), true));
  if (open) vow.saw_thought();
}

// the flocks, made as the perch opens and let go as it closes, so a closed perch moves nothing
let looking = null, busy = null;
const middleOf = (el) => { const r = el.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };
const lineEnd = () => { const r = $("ask").getBoundingClientRect(); return [r.right - 26, r.top + 32]; };
function flocks(on) {
  if (on && !looking) {
    looking = Presence($("looking"), { count: 520, scale: 0.8, at: middleOf($("shot")) });
    looking.set("watching");
    busy = Presence($("busy"), { count: 220, scale: 0.34, at: lineEnd() });
    busy.set("thinking");
    lookingShows(!pictured);
  } else if (!on && looking) {
    looking.stop(); busy.stop(); looking = busy = null;
    for (const c of [$("looking"), $("busy")]) c.classList.remove("on");
  }
}
function lookingShows(on) { $("looking").classList.toggle("on", on); if (looking && on) looking.to(...middleOf($("shot"))); }
function busyShows(on) { $("busy").classList.toggle("on", on); if (busy && on) busy.to(...lineEnd()); }

// something forms in, or dissolves out, never pops
async function form(el, on) { el.classList.toggle("gone", !on); if (!on) await wait(FADE); }

// the window in front of them, the moment the perch opens: its app and title at once, then a picture of it
let app = "", glancing = false, pictured = false;
async function glance() {
  if (glancing) return;
  glancing = true;
  try {
    const g = JSON.parse(await vow.perch_glance());
    // another window than last time: the old picture dissolves rather than standing in for it
    if ((g.app || "") !== app) { form($("seen"), false); pictured = false; lookingShows(true); }
    app = g.app || "";
    const doing = g.doing ? ` · ${g.doing[0].toUpperCase()}${g.doing.slice(1)}` : "";
    $("where").replaceChildren();
    if (app) { const b = document.createElement("b"); b.textContent = app; $("where").append(b, `${g.title ? ` · ${g.title}` : ""}${doing}`); }
    else $("where").textContent = "No other window in front";
    form($("where"), true);
    // one click puts kin and this app side by side, or ends it when they are (ADR 0054)
    $("with").hidden = !app;
    label($("with"), g.with && g.with.toLowerCase() === app.toLowerCase() ? `Done with ${app}` : `Work with ${app}`);
    hint = g.hint && g.hint !== "Ask kin about this" ? g.hint : "";
    $("ask").placeholder = hint ? `${hint}  ⇥` : "Ask kin about this…";
    const picture = app ? await vow.perch_picture() : "";
    if (picture) { $("seen").src = `data:image/png;base64,${picture}`; $("seen").hidden = false; form($("seen"), true); pictured = true; lookingShows(false); }
    else { pictured = false; lookingShows(true); await form($("seen"), false); $("seen").hidden = true; }
  } catch (_) { /* kin is starting */ }
  glancing = false;
}

// what kin says back, as it comes; the ask mulls while kin works
let answer = "";
// the answer as words to copy or type into another app: no markdown marks
const plain = (t) => t.replace(/\*\*|__|`/g, "");
// the answer drawn in the perch: **words** are bold, nothing else is read as markup
function drawn(t) {
  const f = document.createDocumentFragment();
  t.replace(/`/g, "").split("**").forEach((part, i) => {
    if (!part) return;
    if (i % 2) { const b = document.createElement("strong"); b.textContent = part; f.append(b); }
    else f.append(part);
  });
  return f;
}
async function listen() {
  let a = {};
  try { a = JSON.parse(await vow.perch_answer()); } catch (_) { return; }
  if (!a.asked) return;
  if (a.working) { $("ask").value = a.asked; $("ask").disabled = true; fitLine(); busyShows(true); return; }
  busyShows(false);
  if (a.answer === answer) return;
  answer = a.answer;
  $("ask").value = a.asked; $("ask").disabled = true; fitLine();
  $("answer").replaceChildren(drawn(answer));
  label($("type"), `Type it into ${a.app}`);
  $("type").hidden = !a.app;
  $("done").hidden = false;
  form($("answer"), true); form($("done"), true);
}

async function ask() {
  const text = $("ask").value.trim();
  if (!text) return;
  $("ask").disabled = true; fitLine(); busyShows(true);
  await vow.perch_ask(text);
}

async function clear() {
  await Promise.all([form($("answer"), false), form($("done"), false)]);
  $("done").hidden = true; answer = "";
  $("ask").value = ""; $("ask").disabled = false; fitLine(); busyShows(false);
  await vow.perch_clear();
  $("ask").focus();
}

// the faint suggestion is theirs with Tab; typing anything else simply replaces it
let hint = "";
$("ask").addEventListener("keydown", (e) => {
  if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); ask(); }
  else if (e.key === "Tab" && !e.shiftKey && !$("ask").value && hint) { e.preventDefault(); $("ask").value = hint; $("ask").dispatchEvent(new Event("input")); }
});
// a click on nothing in particular leaves the line ready to type on, rather than taking its focus away
addEventListener("mouseup", () => { if (document.activeElement === document.body && !$("ask").disabled && !getSelection().toString()) $("ask").focus(); });
$("ask").addEventListener("input", fitLine);
$("take").onclick = () => vowWindow.show();
// a button says what it does in its tooltip, and what it did there too, for a moment
const label = (b, words) => b.setAttribute("aria-label", words);
$("copy").onclick = async () => { await navigator.clipboard.writeText(plain(answer)); label($("copy"), "Copied"); await wait(1400); label($("copy"), "Copy"); };
// typed only on this click, into the app they asked from, where their cursor is; never sent
$("type").onclick = async () => { label($("type"), "Typing"); const ok = await vow.perch_type(plain(answer)); label($("type"), ok ? "Typed" : `Couldn't reach ${app}`); };
$("clear").onclick = clear;

// a press shows its outcome at once; kin's own answer follows and has the last word
const shown = () => ({ watching: $("resume").hidden, thought, could: $("yes").textContent });
// kin's window holds the call, so it goes on with the perch closed and kin's window hidden (ADR 0055)
$("voice").onclick = () => {
  const on = $("voice").getAttribute("aria-pressed") !== "true";
  show({ ...shown(), voice: on ? "starting" : "off" });
  vow.perch_voice(on);
};
$("pause").onclick = async () => { show({ ...shown(), watching: false }); show(JSON.parse(await vow.pause_watching(60))); };
$("stop").onclick = async () => { show({ ...shown(), watching: false }); show(JSON.parse(await vow.pause_watching(0))); };
$("resume").onclick = async () => { show({ ...shown(), watching: true }); show(JSON.parse(await vow.resume_watching())); };
$("yes").onclick = async () => { show({ ...shown(), thought: "" }); vowWindow.show(); show(JSON.parse(await vow.take_thought())); };
$("no").onclick = async () => { show({ ...shown(), thought: "" }); show(JSON.parse(await vow.leave_thought())); };
$("open").onclick = () => vowWindow.show();
$("with").onclick = async () => { vowWindow.show(); await vow.perch_with(app); };

async function refresh() {
  try { show(JSON.parse(await vow.perch())); } catch (e) { $("state").textContent = "kin is starting"; }
}
// the line takes the focus first, before anything is asked of kin, so what they type at once lands there
function opened() {
  open = true;
  if (thought) vow.saw_thought();
  if (!$("ask").disabled) $("ask").focus();
  flocks(true);
  refresh(); listen();
  if (!$("ask").disabled) glance();
}
function closed() { open = false; flocks(false); }
// the popover's page never hides, so whether it is open is whether it has focus: heard at once when the page is
// told, and checked often in case it is not. Each time it opens it looks again at the window they were in, and while
// it stays open the picture keeps up with it, about once a second; closed, it looks at nothing and nothing moves
let open = false, beat = 0;
addEventListener("focus", () => { if (!open) opened(); });
addEventListener("blur", () => setTimeout(() => { if (open && !document.hasFocus()) closed(); }, 200));
setInterval(() => {
  const now = document.hasFocus();
  if (now && !open) opened();
  else if (!now && open) closed();
  else if (now && ++beat % 4 === 0) { refresh(); listen(); glance(); }
}, 225);
