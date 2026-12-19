// The perch (ADR 0032): kin's icon in the menu bar. Its drop-down shows the window you are in and what kin thinks
// you are doing, takes an ask about it (ADR 0033), and pauses watching.
const $ = (id) => document.getElementById(id);
const FADE = 420;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

function show(p) {
  $("state").textContent = p.blind ? "kin can't see the screen"
    : p.watching ? "kin is watching" : p.until ? `kin is paused until ${p.until}` : "kin is paused";
  $("pause").hidden = !p.watching;
  $("stop").hidden = !p.watching;
  $("resume").hidden = p.watching;
  $("offer").hidden = !p.offer;
  $("offered").textContent = p.offer || "";
}

// something forms in, or dissolves out, never pops
async function form(el, on) { el.classList.toggle("gone", !on); if (!on) await wait(FADE); }

// the window in front of them, the moment the perch opens: its app and title at once, then a picture of it
let app = "", glancing = false;
async function glance() {
  if (glancing) return;
  glancing = true;
  try {
    const g = JSON.parse(await vow.perch_glance());
    // another window than last time: the old picture dissolves rather than standing in for it
    if ((g.app || "") !== app) form($("seen"), false);
    app = g.app || "";
    const doing = g.doing ? ` · ${g.doing[0].toUpperCase()}${g.doing.slice(1)}` : "";
    $("where").replaceChildren();
    if (app) { const b = document.createElement("b"); b.textContent = app; $("where").append(b, `${g.title ? ` · ${g.title}` : ""}${doing}`); }
    else $("where").textContent = "No other window in front";
    form($("where"), true);
    hint = g.hint && g.hint !== "Ask kin about this" ? g.hint : "";
    $("ask").placeholder = hint ? `${hint}  ⇥` : "Ask kin about this…";
    const picture = app ? await vow.perch_picture() : "";
    if (picture) { $("seen").src = `data:image/png;base64,${picture}`; $("seen").hidden = false; form($("seen"), true); }
    else { await form($("seen"), false); $("seen").hidden = true; }
  } catch (_) { /* kin is starting */ }
  glancing = false;
}

// what kin says back, as it comes; the ask mulls while kin works
let answer = "";
async function listen() {
  let a = {};
  try { a = JSON.parse(await vow.perch_answer()); } catch (_) { return; }
  if (!a.asked) return;
  if (a.working) { $("ask").value = a.asked; $("ask").classList.add("mulling"); $("ask").disabled = true; return; }
  $("ask").classList.remove("mulling");
  if (a.answer === answer) return;
  answer = a.answer;
  $("ask").value = a.asked; $("ask").disabled = true;
  $("answer").textContent = answer;
  $("type").textContent = `Type it into ${a.app}`;
  $("type").hidden = !a.app;
  $("done").hidden = false;
  form($("answer"), true); form($("done"), true);
}

async function ask() {
  const text = $("ask").value.trim();
  if (!text) return;
  $("ask").disabled = true; $("ask").classList.add("mulling");
  await vow.perch_ask(text);
}

async function clear() {
  await Promise.all([form($("answer"), false), form($("done"), false)]);
  $("done").hidden = true; answer = "";
  $("ask").value = ""; $("ask").disabled = false; $("ask").classList.remove("mulling");
  await vow.perch_clear();
  $("ask").focus();
}

// the faint suggestion is theirs with Tab; typing anything else simply replaces it
let hint = "";
$("ask").addEventListener("keydown", (e) => {
  if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); ask(); }
  else if (e.key === "Tab" && !e.shiftKey && !$("ask").value && hint) { e.preventDefault(); $("ask").value = hint; $("ask").dispatchEvent(new Event("input")); }
});
$("ask").addEventListener("input", () => { $("ask").style.height = "auto"; $("ask").style.height = `${$("ask").scrollHeight}px`; });
$("take").onclick = () => vowWindow.show();
$("copy").onclick = async () => { await navigator.clipboard.writeText(answer); $("copy").textContent = "Copied"; await wait(1400); $("copy").textContent = "Copy"; };
// typed only on this click, into the app they asked from, where their cursor is; never sent
$("type").onclick = async () => { const ok = await vow.perch_type(answer); $("type").textContent = ok ? "Typed" : `Couldn't reach ${app}`; };
$("clear").onclick = clear;

$("pause").onclick = async () => show(JSON.parse(await vow.pause_watching(60)));
$("stop").onclick = async () => show(JSON.parse(await vow.pause_watching(0)));
$("resume").onclick = async () => show(JSON.parse(await vow.resume_watching()));
$("yes").onclick = async () => { show(JSON.parse(await vow.take_offer())); vowWindow.show(); };
$("no").onclick = async () => show(JSON.parse(await vow.decline_offer()));
$("open").onclick = () => vowWindow.show();

async function refresh() {
  try { show(JSON.parse(await vow.perch())); } catch (e) { $("state").textContent = "kin is starting"; }
}
async function opened() {
  refresh(); listen();
  if (!$("ask").disabled) { glance(); $("ask").focus(); }
}
// the popover's page never hides and rarely hears focus, so whether it is open is whether it has focus: each time it
// opens it looks again at the window they were in, and while it stays open the picture keeps up with it, about once
// a second; closed, it looks at nothing
let open = false;
setInterval(() => {
  const now = document.hasFocus();
  if (now && !open) opened();
  else if (now) { refresh(); listen(); glance(); }
  open = now;
}, 900);
