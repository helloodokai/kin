"""kin's voice (ADR 0077) on the real page, with a stand-in for the call and for kin's turn, so no model and no microphone:
what they say reaches kin whole, its answer goes to the voice as it forms, and changing their mind moves on.

  python3 tests/voice.py
"""
import json, os, sys, time
from pathlib import Path

HERE = Path(__file__).resolve().parent.parent
sys.path[:0] = [str(HERE / "bench"), str(HERE / "journeys")]
from doors import Doors  # noqa: E402
from journey import Page  # noqa: E402

STAND_IN = """
window.T = {};
T.sent = []; T.asks = []; T.states = [];
T.gives = (m) => T.call.onmessage({ data: JSON.stringify(m) });
T.after = (ms) => new Promise((r) => setTimeout(r, ms));
T.says = (words) => T.gives({ type: "session.input_transcript.delta", delta: words });
T.sends = (id) => T.gives({ type: "session.delegation.created", delegation: { id, type: "delegation", target: "client" } });
T.told = (id) => T.sent.filter((m) => m.delegation_id === id && m.type !== "session.input_audio.append").map((m) => [m.type.split(".")[1], m.content]);
const quiet = new AudioContext().createMediaStreamDestination().stream;
MediaDevices.prototype.getUserMedia = async () => quiet; navigator.mediaDevices.getUserMedia = MediaDevices.prototype.getUserMedia;
Voice.dial = async () => (T.call = { readyState: 1, close() { this.readyState = 3; }, send(s) { const m = JSON.parse(s); T.sent.push(m); if (m.type === "session.start") setTimeout(() => T.gives({ type: "session.started" }), 20); } });
Voice.ask = (text, taken) => { taken(); return new Promise((done) => T.asks.push({ text, done })); };
Voice.on((s) => T.states.push(s));
return "";
"""
SAY = '[{ type: "say", text: "%s" }]'
CHECKS = {
    "a call starts, and says who it is for": ("await Voice.start(); return JSON.stringify([T.sent[0].type, T.sent[0].session.model, T.sent[0].session.input, Voice.live]);", ["session.start", "stand-in", [], True]),
    "words that come after the delegation are waited for": ("T.says('What is '); T.sends('a'); await T.after(150); T.says('on tomorrow?'); await T.after(700); return JSON.stringify(T.asks.map((a) => a.text));", ["What is on tomorrow?"]),
    "the answer is handed over as it forms": ("Voice.stream('The **dentist** at two. Then'); const early = T.told('a').length; Voice.stream('The **dentist** at two. Then tea'); T.asks[0].done(" + SAY % "The **dentist** at two. Then tea." + "); await T.after(50); return JSON.stringify([early, T.told('a')]);",
                                              [1, [["commentary", "The dentist at two."], ["commentary", "Then tea."]]]),
    "what is on screen is told, not read out": ("T.says('Show me the table'); T.sends('b'); await T.after(600); T.asks[1].done([{ type: 'say', text: 'Here.' }, { type: 'show' }]); await T.after(50); return JSON.stringify(T.told('b'));",
                                                [["commentary", "Here."], ["thinking", "On their screen now: show."]]),
    "changing their mind moves on": ("T.says('Book Thursday'); T.sends('c'); await T.after(600); T.says('No, Friday'); T.sends('d'); await T.after(600); T.asks[2].done(" + SAY % "Thursday is free." + "); await T.after(50); T.asks[3].done(" + SAY % "Friday is free." + "); await T.after(50); return JSON.stringify([T.asks[3].text, T.told('c'), T.told('d')]);",
                                     ["No, Friday", [["thinking", "Thursday is free."]], [["commentary", "Friday is free."]]]),
    "work that went off by itself is told when it is home": ("T.says('Look into it'); T.sends('e'); await T.after(600); T.asks[4].done([]); await T.after(50); const wait = T.told('e')[0][1].includes('goes on by itself'); Voice.news('It is done.'); return JSON.stringify([wait, T.sent.at(-1).type === 'session.input_audio.append' ? T.sent.filter((m) => m.content === 'It is done.').length : 1]);", [True, 1]),
    "a kin that fails says so": ("Voice.ask = async () => { throw new Error('no model'); }; T.says('Hello'); T.sends('f'); await T.after(600); return JSON.stringify(T.told('f'));", [["commentary", "That did not work: no model"]]),
    "a long answer goes in pieces": ("Voice.news('Word here. '.repeat(400)); const p = T.sent.filter((m) => (m.content || '').startsWith('Word here.')); return JSON.stringify([p.length > 2, p.every((m) => m.content.length <= 1500)]);", [True, True]),
    # (a covered window's timers are slowed to a second, so this waits for what is seen, not for the clock)
    "both can speak at once": ("""T.states.length = 0; const loud = btoa(String.fromCharCode(...Array.from({ length: 24000 }, (_, i) => i % 2 ? 32 : 0)));
        const until = async (state, meanwhile = () => {}) => { for (let n = 0; n < 60 && T.states.at(-1) !== state; n++) { meanwhile(); await T.after(100); } return T.states.at(-1) === state; };
        for (let n = 0; n < 6; n++) T.gives({ type: "session.output_audio.delta", delta: loud });
        return JSON.stringify([await until("speaking"), await until("both", () => T.says("wait ")), await until("listening")]);""", [True, True, True]),
    "silence is not speaking": ("""T.gives({ type: "session.output_audio.delta", delta: btoa("\\0".repeat(9600)) }); await T.after(200); return JSON.stringify(T.states.at(-1));""", "listening"),
    "a minute with no word, it dozes and then ends": ("""const real = Date.now, on = async (ms) => { const at = real() + ms; Date.now = () => at + 1; await T.after(300); return T.states.at(-1); };
        const seen = [await on(30000), await on(50000)]; T.says("still here"); seen.push(await (T.after(200)).then(() => T.states.at(-1))); seen.push(await on(100000), await on(120000)); Date.now = real; return JSON.stringify([...seen, T.sent.at(-1).type]);""",
        ["listening", "dozing", "hearing", "dozing", "off", "session.close"]),
    "ended and begun again, it knows the talk": ("""Voice.stop(); const closed = T.sent.at(-1).type; await T.after(50); const off = Voice.live; T.sent.length = 0; await Voice.start(); const input = T.sent[0].session.input; Voice.stop();
        return JSON.stringify([closed, off, input.length > 0, input[0].role, input[0].content[0]]);""", ["session.close", False, True, "user", {"type": "input_text", "text": "What is on tomorrow?"}]),
}


class Called(Page):
    """the page, its call asked for by nobody's key"""
    def answer(self, m):
        if m["name"] == "voice_session":
            return self.send({"reply": m["call"], "ok": True, "text": json.dumps({"session": {"model": "stand-in"}})})
        super().answer(m)


env = {k: None for k in os.environ if k.endswith("_API_KEY") or k.startswith("VOW_")}
kin = Doors(env)
kin.call("gist")
page = Called(kin, [])
failed = []
try:
    time.sleep(2)
    page.js(STAND_IN)
    for name, (js, want) in CHECKS.items():
        try:
            got = json.loads(page.js(js))
        except Exception as e:
            got = str(e)
        print(f"{'ok  ' if got == want else 'FAIL'} {name}" + ("" if got == want else f": {got}"))
        if got != want:
            failed.append(name)
    # the settings offer every voice, those with an accent under where it is from
    got = json.loads(page.js("""await new Promise((r) => setTimeout(r, 300)); const s = document.getElementById("s-voice"); s.value = "lark";
        return JSON.stringify([s.options.length, s.value, [...s.querySelectorAll("optgroup")].map((g) => g.label)]);"""))
    want = [23, "lark", ["Australian", "British", "Filipino", "Indian", "Irish", "North American", "Southern US"]]
    print(f"{'ok  ' if got == want else 'FAIL'} the settings offer every voice, by accent" + ("" if got == want else f": {got}"))
    if got != want:
        failed.append("voices")
finally:
    page.close()
    kin.close()
sys.exit(1 if failed else 0)
