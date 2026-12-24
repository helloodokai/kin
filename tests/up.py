"""kin on the model up keeps on this Mac (ADR 0057): offered on the first opening, got on a yes, asked at whatever
address it has now, and waited for when it has stopped. up and its model are stand-ins here; no network, no key.

  python3 tests/up.py
"""
import json, os, sqlite3, sys, tempfile, threading, time
from http.server import BaseHTTPRequestHandler, HTTPServer
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent / "bench"))
failed, asked, sent_keys = [], [], []

at = Path(tempfile.mkdtemp(prefix="kin-up-"))
# the stand-in says what now.json and plan.json hold, and what it was asked to do is kept in done
up = at / "kin-up"
up.write_text(f'#!/bin/sh\ncase "$1" in status) cat "{at}/now.json";; plan) cat "{at}/plan.json";; *) echo "$*" >> "{at}/done"; [ -f "{at}/then.json" ] && mv "{at}/then.json" "{at}/now.json";; esac\n')
up.chmod(0o755)
os.environ["KIN_UP"] = str(up)

from bench import turn as whole_turn  # noqa: E402
from doors import Doors  # noqa: E402

PLAN = {"choice": {"model": "gemma4-26b-q4", "name": "Gemma 4 26B (4-bit)", "download_bytes": 16_081_000_000}, "enough_disk": True}


def model(size=14_000_000_000):
    class Model(BaseHTTPRequestHandler):
        def out(self, o):
            self.send_response(200); self.end_headers(); self.wfile.write(json.dumps(o).encode())

        def do_GET(self): self.out({"data": [{"id": "m", "meta": {"size": size}}]})

        def do_POST(self):
            q = json.loads(self.rfile.read(int(self.headers["Content-Length"])))
            asked.append((self.server.server_port, self.path, q)); sent_keys.append(self.headers.get("Authorization"))
            if self.path.endswith("/embeddings"): return self.out({"data": [{"embedding": [0.1, 0.2]}]})
            text = json.dumps({"action": "say", "text": "Hello from here."})
            if not q.get("stream"): return self.out({"choices": [{"message": {"role": "assistant", "content": text}, "finish_reason": "stop"}]})
            self.send_response(200); self.send_header("Content-Type", "text/event-stream"); self.end_headers()
            self.wfile.write(f"data: {json.dumps({'choices': [{'delta': {'content': text}}]})}\n\ndata: [DONE]\n\n".encode())

        def log_message(self, *a): pass
    s = HTTPServer(("127.0.0.1", 0), Model)
    threading.Thread(target=s.serve_forever, daemon=True).start()
    return s.server_port


def ready(port, **more):
    return {"state": "ready", "base_url": f"http://127.0.0.1:{port}/v1", "embeddings_url": f"http://127.0.0.1:{port}/v1", "model": "gemma4-26b-q4", "name": "Gemma 4 26B (4-bit)", "asleep": False, **more}


def says(name, o): (at / f"{name}.json").write_text(json.dumps(o) + "\n")
def did(): return (at / "done").read_text() if (at / "done").exists() else ""


def fresh(now, plan=PLAN):
    for f in ("done", "then.json"): (at / f).unlink(missing_ok=True)
    says("now", now); says("plan", plan)
    env = {k: None for k in [*os.environ, "OPENAI_API_KEY", "GEMINI_API_KEY"] if k.endswith("_API_KEY") or k.startswith("VOW_")}   # no key at all, not even the stand-in for one
    d = Doors({**env, "HOME": tempfile.mkdtemp(prefix="kin-home-"), "OLLAMA_HOST": "http://127.0.0.1:1"}, grow=True)
    for _ in range(100):
        if (d.dir / "up" / "here").exists(): break
        time.sleep(0.05)
    return d, (lambda **t: json.loads(d.call("turn", input=json.dumps({"now": "2026-12-21T09:00", "day": "Monday", **t}))))


def say(d, text):
    b, _ = whole_turn(d, {"text": text, "now": "2026-12-21T09:01", "day": "Monday"})
    return " ".join(x.get("text", "") for x in b)


def check(what, ok, got=""):
    print(f"{'ok  ' if ok else 'FAIL'} {what}" + ("" if ok else f": {got}"))
    if not ok: failed.append(what)


def wait_for(what, limit=5):
    began = time.time()
    while time.time() - began < limit:
        if what(): return True
        time.sleep(0.05)
    return False


# nothing here yet
d, turn = fresh({"state": "not_installed"})
b = turn(event="opened")
check("kin offers the model this Mac can run, and says how big it is", b[0].get("begin") == "here" and "Gemma 4 26B" in b[0]["title"] and b[0]["submit"] == "Get it, 16.1 GB", b)
check("nothing is got before a yes", did() == "", did())
check("or says a key can go in the settings", b[0]["later"] == "Open Settings" and "in Settings" in b[0]["title"], b)
says("then", {"state": "downloading", "done_bytes": 3_200_000_000, "total_bytes": 16_081_000_000})
check("their yes gets it", d.call("get_here") == "true" and wait_for(lambda: "install --yes" in did()), did())
check("and kin says how it goes", json.loads(d.call("here"))["going"] == "Getting my model, 3.2 of 16.1 GB", d.call("here"))
check("closed and opened meanwhile, it is still getting it", turn(event="opened")[0].get("getting") is True)
one = model()
says("now", ready(one))
check("then it is ready", json.loads(d.call("here"))["has"] is True, d.call("here"))
check("and answers", "Hello from here." in say(d, "hello there"), asked[-1:])
q = [x[2] for x in asked if x[1].endswith("/chat/completions")]
check("it is asked not to think at length", q and all(x.get("reasoning_effort") == "none" for x in q), q[:1])
check("matching by meaning is done by it too", any(x[1].endswith("/embeddings") for x in asked), [x[1] for x in asked])
check("no key goes to it", not any(sent_keys), sent_keys)
db = sqlite3.connect(d.dir / "kin.db")   # something they ask for at this hour, as kin would have kept it
db.execute("INSERT INTO docs(kind, body) VALUES ('recipe', ?)", (json.dumps({"outcome": "What does example.com say?", "uses": 3, "hours": ["09:00", "09:02", "08:58"], "last": "2026-12-20", "seen": "", "doubts": 0, "passed": 0,
    "steps": [{"action": "fetch", "method": "GET", "url": "https://example.com/"}]}),)); db.commit(); db.close()
b = turn(event="opened")
check("opened again with it running, kin's glance comes as ever", len(b) == 1 and b[0]["type"] == "say", b)
two = model()
says("now", ready(two)); asked.clear()
say(d, "and again please")
check("moved to another address, it is asked there", asked and all(x[0] == two for x in asked), [x[0] for x in asked])
asked.clear()
check("typing wakes one that sleeps", (says("now", ready(two, asleep=True)), d.call("stir"))[1] == "true" and wait_for(lambda: asked), asked)
stirring = [x[2] for x in asked if x[1].endswith("/chat/completions")]
check("and it only reads: one token, no more", stirring and stirring[0].get("max_tokens") == 1 and stirring[0].get("reasoning_effort") == "none", stirring and {k: v for k, v in stirring[0].items() if k != "messages"})
(at / "done").unlink(missing_ok=True); asked.clear()
d.call("set_model", name="up:best", thinking="off")
check("choosing it starts it, with the room kin needs", wait_for(lambda: "start" in did()), did())
say(d, "still there")
check("and an answer after may be as long as before", any(x[2].get("max_tokens") == 1500 for x in asked if x[1].endswith("/chat/completions")), "")
says("now", {"state": "stopped", "name": "Gemma 4 26B (4-bit)", "why": ""}); says("then", ready(two)); (at / "done").unlink(missing_ok=True)
check("stopped, it is started and waited for", "Hello from here." in say(d, "one more thing") and "start" in did(), did())
says("now", {"state": "stopped", "name": "Gemma 4 26B (4-bit)", "why": "Your other apps need the memory right now."})
check("when it cannot start, kin says why", "need the memory" in say(d, "are you there"), "")
says("now", {"state": "stopped", "name": "Gemma 4 26B (4-bit)", "why": "The disk is full."})
check("and the reason it gives is the one there is now", "disk is full" in say(d, "and now"), "")
d.close()

d, turn = fresh(ready(one))
b = turn(event="opened")
check("one another app got is found and used", "Gemma 4 26B running on this Mac" in b[0].get("text", ""), b)
d.close()
d, turn = fresh({"state": "not_installed"}, {"choice": {"name": "Gemma 4 E2B (4-bit)", "download_bytes": 4_900_000_000}, "enough_disk": True})
b = turn(event="opened")
check("a Mac that runs only a small one is told it needs a model", b[0].get("need") == "assistant", b)
d.close()

sys.exit(1 if failed else 0)
