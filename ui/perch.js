// The perch (ADR 0032): kin's icon in the menu bar, whose drop-down says whether kin is watching and what it
// thinks you are doing, and pauses watching.
const $ = (id) => document.getElementById(id);

function show(p) {
  $("state").textContent = p.blind ? "Can't see the screen"
    : p.watching ? "Watching"
    : p.until ? `Paused until ${p.until}` : "Paused";
  $("doing").textContent = p.blind ? "Allow Screen Recording for Kin in System Settings, Privacy & Security."
    : p.watching && p.doing ? `${p.doing[0].toUpperCase()}${p.doing.slice(1)}${p.app ? `, in ${p.app}` : ""}.` : "";
  $("pause").hidden = !p.watching;
  $("stop").hidden = !p.watching;
  $("resume").hidden = p.watching;
  $("offer").hidden = !p.offer;
  $("offered").textContent = p.offer || "";
}

async function refresh() {
  try { show(JSON.parse(await vow.perch())); } catch (e) { $("state").textContent = "kin is starting"; }
}

$("pause").onclick = async () => show(JSON.parse(await vow.pause_watching(60)));
$("stop").onclick = async () => show(JSON.parse(await vow.pause_watching(0)));
$("resume").onclick = async () => show(JSON.parse(await vow.resume_watching()));
$("yes").onclick = async () => { show(JSON.parse(await vow.take_offer())); vowWindow.show(); };
$("no").onclick = async () => show(JSON.parse(await vow.decline_offer()));
$("open").onclick = () => vowWindow.show();

refresh();
document.addEventListener("visibilitychange", () => { if (!document.hidden) refresh(); });
setInterval(() => { if (!document.hidden) refresh(); }, 5000);
