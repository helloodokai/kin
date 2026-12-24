"""kin's first opening (ADR 0041): on a Mac with no key and no model kin asks for a key; with a good model in Ollama it
starts on that. No network and no key: Ollama is a stand-in here, and a HOME of its own hides this Mac's keychain.

  python3 tests/first.py
"""
import json, os, sys, tempfile, threading
from http.server import BaseHTTPRequestHandler, HTTPServer
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "bench"))
from bench import turn as whole_turn  # noqa: E402
from doors import Doors  # noqa: E402

BIG = {"models": [{"name": "clef-flash", "size": 12_300_000_000, "capabilities": ["decision", "vision"]}, {"name": "llama3.2:1b", "size": 1_300_000_000}, {"name": "gemma4:12b", "size": 8_100_000_000}]}
failed = []
asked = []     # (path, model, key) of each call to the stand-in


def ollama(tags):
    class Tags(BaseHTTPRequestHandler):
        def do_GET(self):
            self.send_response(200); self.end_headers(); self.wfile.write(json.dumps(tags).encode())

        def do_POST(self):
            q = json.loads(self.rfile.read(int(self.headers["Content-Length"])))
            asked.append((self.path, q.get("model"), self.headers.get("Authorization")))
            out = {"answers": {"q": {"type": "noul", "noul": 0.1, "choice": "o0", "confidence": 0.9, "probabilities": {"o0": 0.9}}}} if self.path.endswith("/systemone") \
                else {"choices": [{"message": {"role": "assistant", "content": "Hello."}, "finish_reason": "stop"}]}
            self.send_response(200); self.end_headers(); self.wfile.write(json.dumps(out).encode())

        def log_message(self, *a): pass
    s = HTTPServer(("127.0.0.1", 0), Tags)
    threading.Thread(target=s.serve_forever, daemon=True).start()
    return f"http://127.0.0.1:{s.server_port}"


def fresh(tags):
    env = {k: None for k in [*os.environ, "OPENAI_API_KEY", "GEMINI_API_KEY"] if k.endswith("_API_KEY") or k.startswith("VOW_")}   # no key at all, not even the stand-in for one
    here = ollama(tags)
    d = Doors({**env, "HOME": tempfile.mkdtemp(prefix="kin-home-"), "OLLAMA_HOST": here})
    return d, here, (lambda **turn: json.loads(d.call("turn", input=json.dumps({"now": "2026-12-21T09:00", "day": "Monday", **turn}))))


def check(what, ok, got=""):
    print(f"{'ok  ' if ok else 'FAIL'} {what}" + ("" if ok else f": {got}"))
    if not ok: failed.append(what)


d, here, turn = fresh({"models": []})
b = turn(event="opened")
check("with nothing here, kin asks for a key", b[0]["type"] == "ask" and b[0].get("key") is True and "I'm kin" in b[0]["title"], b)
b, _ = whole_turn(d, {"text": "What's the weather tomorrow?", "now": "2026-12-21T09:01", "day": "Monday"})
check("asked anything first, it asks for the key again", b[-1].get("key") is True, b)
check("and offers nothing it cannot do yet", json.loads(d.call("next", now="2026-12-21T09:01", clear=True)) == [], d.call("next", now="2026-12-21T09:01", clear=True))
b = json.loads(d.call("start_with", key="hello"))
check("a key it does not know is asked for again", b[0].get("key") is True and "don't recognise" in b[0]["title"], b)
check("with no SubQ key, kin's own model decides", json.loads(d.call("settings"))["decide"] == "", d.call("settings"))

d, here, turn = fresh(BIG)
b = turn(event="opened")
check("a good model in Ollama is found and used", b[0]["type"] == "say" and "gemma4:12b" in b[0]["text"], b)
check("and kept", json.loads(d.call("settings"))["name"] == "ollama:gemma4:12b", d.call("settings"))
check("the next opening says nothing of it", turn(event="opened") == [], "")
check("and now has things to offer", len(json.loads(d.call("next", now="2026-12-21T09:01", clear=True))) > 0)

# quick choices go to the decision model chosen for them, whoever's it is
pick = lambda decide: d.call("set_model", name="ollama:gemma4:12b", thinking="off", decide=decide) in (True, "true")
chosen = lambda: json.loads(d.call("settings"))["decide"]
d.call("set_address", provider="ollama", url=here)
check("a decision model in Ollama can be chosen", pick("ollama:clef-flash") and chosen() == "ollama:clef-flash", chosen())
asked.clear()
whole_turn(d, {"text": "what do you know about me?", "now": "2026-12-21T09:02", "day": "Monday"})
check("and is the one asked", any(p == "/v1/systemone" and m == "clef-flash" for p, m, _ in asked), asked)
check("TypeSafe's can be chosen before its key is there", pick("jev-latest") and chosen() == "jev-latest", chosen())
asked.clear()
whole_turn(d, {"text": "what have you done today?", "now": "2026-12-21T09:03", "day": "Monday"})
check("and kin's own model does without it", asked and not any(p == "/v1/systemone" for p, _, _ in asked), asked)
check("a chat model is not one", not pick("ollama-cloud:x@http://elsewhere") and not pick("openai:gpt-6.2-sol"), chosen())

sys.exit(1 if failed else 0)
