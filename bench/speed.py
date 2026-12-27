"""How quick kin itself is: what it adds to its model's own time. No model is called: a stand-in on this Mac answers each
call after a set wait, so what is measured is kin's, and is the same from one run to the next.

  VOWC=... python3 bench/speed.py [times]        # on a full store made up here (ten thousand things)
  STORE=path/to/kin.db python3 bench/speed.py    # on a copy of that store; nothing in it leaves this Mac

reach   from a request to the call to the model that answers it, with each quick question taking DECIDE ms
words   from the model's first word to kin telling the page
reply   the processor time kin spends as a reply of 400 pieces comes
act     from the answer's end to what kin does with it
told    words, when they told kin something of themselves, which it takes in beside its answer
next    reach, for what they ask a second after that answer
"""
import http.server, json, os, queue, random, re, sqlite3, statistics, subprocess, sys, tempfile, threading, time
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from doors import Doors, copy_store  # noqa: E402

DECIDE, FIRST, DIMS = 0.25, 0.3, 768
REPLY = json.dumps({"action": "say", "text": " ".join(["Tides come from the Moon pulling the sea."] * 45), "gist": "Tides"})


class Model:
    """answers kin's every call: a quick question after DECIDE, an answer in pieces after FIRST"""

    def __init__(self):
        self.asked, self.first, self.calls, self.pieces, self.reply = queue.Queue(), 0, [], 400, REPLY
        me = self

        class Handler(http.server.BaseHTTPRequestHandler):
            protocol_version = "HTTP/1.1"

            def do_GET(self): self.whole({"models": [{"name": "stand-in-embed"}]})

            def do_POST(self):
                req = json.loads(self.rfile.read(int(self.headers.get("Content-Length", 0))) or b"{}")
                me.calls.append((time.time(), "main" if str((req.get("messages") or [{}])[0].get("content", "")).startswith("You are kin, on") else (list(req["questions"]["q"].values())[1] if "questions" in req else self.path)))
                if "questions" in req:
                    time.sleep(DECIDE)
                    q = req["questions"]["q"]
                    if q["type"] == "noul": return self.whole({"answers": {"q": {"type": "noul", "noul": 0.99 if q["instructions"].startswith("Did this person, in these words, tell") else 0.02}}})
                    # the plain one: nothing amiss with an answer, else the last of the choices (a task, something new)
                    last = next((c for c, said in q["criteria"].items() if said.startswith(("Fine:", "NoSlip:"))), [*q["criteria"]][-1])
                    return self.whole({"answers": {"q": {"type": "choice", "choice": last, "probabilities": {last: 0.99}, "confidence": 0.99}}})
                if "embed" in self.path:
                    time.sleep(0.03)
                    return self.whole({"embeddings": [vector(random.Random(1))], "data": [{"index": 0, "embedding": vector(random.Random(1))}]})
                if not req.get("stream"): return self.whole({"choices": [{"message": {"content": "{}"}}]})
                main = str(req["messages"][0].get("content", "")).startswith("You are kin, on")
                if main: me.asked.put(time.time()); me.heard(req["messages"])
                time.sleep(FIRST)
                self.send_response(200); self.send_header("Content-Type", "text/event-stream"); self.send_header("Connection", "close"); self.end_headers()
                said = me.reply if main else me.told_of(str(req["messages"]))
                size = max(1, len(said) // me.pieces)
                if main: me.first = time.time()
                self.close_connection = True
                try:
                    for i in range(0, len(said), size):
                        self.wfile.write(f"data: {json.dumps({'choices': [{'index': 0, 'delta': {'content': said[i:i + size]}}]})}\n\n".encode())
                        time.sleep(0.004)
                    self.wfile.write(b"data: [DONE]\n\n")
                except BrokenPipeError: pass    # a second asking, let go

            def whole(self, body):
                out = json.dumps(body).encode()
                self.send_response(200); self.send_header("Content-Type", "application/json"); self.send_header("Content-Length", str(len(out))); self.end_headers()
                self.wfile.write(out)

            def log_message(self, *a): pass

        self.server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), Handler)
        self.url = f"http://127.0.0.1:{self.server.server_address[1]}"
        threading.Thread(target=self.server.serve_forever, daemon=True).start()

    def heard(self, messages):
        """what an answer's call was given, for a test that looks (tests/mail.py)"""

    def told_of(self, asked):
        """what they told of themselves, when they did, and the lines kept of them that it bears on"""
        return json.dumps({"told": "a move", "new": [{"fact": "Lives in Bath"}], "bears": [int(n) for n in re.findall(r"#(\d+)", asked)[:5]], "people": []}) if TELLS in asked else "{}"


def vector(r): return [r.uniform(-0.05, 0.05) for _ in range(DIMS)]


WORDS = "boiler lisbon recipe garden train birthday dinner flight invoice painting music walk letter school piano bread river window market lamp".split()


def fill(path):
    """a store as it is after some months: what is kept of each kind is as a full one of theirs has it"""
    r = random.Random(7)
    words = lambda n: " ".join(r.choice(WORDS) for _ in range(n))
    whole = lambda: [round(x * 10000) for x in vector(r)]
    at = lambda i: f"2026-{1 + i % 12:02d}-{1 + i % 28:02d}T{i % 24:02d}:15"
    make = {
        "trail": (1200, lambda i: {"at": at(i), "gist": words(3), "asked": words(8), "talk": words(4), "said": words(40), "words": words(60), "vec": whole()}),
        "recipe": (1100, lambda i: {"outcome": words(7), "uses": 1 + i % 3, "steps": [{"action": "search", "query": words(5)}], "hours": [i % 24], "last": at(i), "seen": words(30)}),
        "about": (65, lambda i: {"fact": words(8), "from": "told", "on": at(i)[:10], "source": "", "vec": whole(), "until": ""}),
        "person": (290, lambda i: {"name": f"{words(1).title()} {i}", "phone": "", "email": "", "about": words(4), "relation": "friend"}),
        "event": (70, lambda i: {"title": words(3), "at": at(i), "remind": 30, "about": "", "every": "", "done": False}),
        "noticed": (450, lambda i: {"at": f"2026-12-26T{i % 24:02d}:10", "app": "Safari", "doing": words(12), "stretch": words(4), "til": ""}),
        "feel": (1500, lambda i: {"f": "calm"}), "used": (2400, lambda i: {"said": words(6)}),
        "fetched": (2700, lambda i: {"url": f"https://example.com/{i}", "body": words(1800)}),
        "photo": (20, lambda i: {"p": "A" * 2000000}),
        "pin": (6, lambda i: {"what": words(2), "value": "9", "line": words(5), "at": at(i), "ask": words(5), "every": 3600}),
        "cue": (4, lambda i: {"key": words(3), "why": words(6)}),
    }
    db = sqlite3.connect(path)
    for kind, (n, body) in make.items():
        db.executemany("INSERT INTO docs(kind, body) VALUES (?, ?)", [(kind, json.dumps(body(i))) for i in range(n)])
    db.commit(); db.close()


def cpu(pid):
    m, s = subprocess.run(["ps", "-o", "cputime=", "-p", str(pid)], capture_output=True, text=True).stdout.strip().rsplit(":", 1)
    return (int(m.split(":")[-1]) * 60 + float(s)) * 1000


class Kin:
    def __init__(self, model, store):
        env = {k: None for k in os.environ if k.endswith("_API_KEY")}
        env.update({"HOME": tempfile.mkdtemp(prefix="kin-home-"), "VOW_MODEL_CASSETTE": None, "VOW_MODEL_MODE": None, "VOW_CONFIRM": "1",
                    "VOW_MODEL": "ollama-cloud:glm-5.3-flash", "VOW_DECIDE_MODEL": f"subq-snap-1.3@{model.url}/v1/systemone", "OLLAMA_CLOUD_URL": model.url,
                    "OLLAMA_API_KEY": "stand-in", "OLLAMA_HOST": model.url, "VOW_EMBED_MODEL": "ollama:stand-in-embed"})
        self.model, self.d, self.news = model, Doors(env, files=True, store=store), queue.Queue()
        self.d.on_news = lambda said: self.news.put((time.time(), json.loads(said)))

    def ask(self, text, **more):
        """one request, to the end of its answer: when it reached the model, when its words did the page, and what it took"""
        while not self.model.asked.empty(): self.model.asked.get()
        while not self.news.empty(): self.news.get()
        inp = json.dumps({"text": text, "now": "2026-12-26T09:30", "day": "Saturday", **more})
        began = time.time()
        blocks = json.loads(self.d.call("turn", input=inp))
        jobs = {j for b in blocks for j in b.get("jobs", [])}
        reached = self.model.asked.get(timeout=20)
        before, told = cpu(self.d.proc.pid), 0
        while True:
            when, said = self.news.get(timeout=120)
            if said.get("job") not in jobs: continue    # what it settles beside the answer
            if not told and (said.get("saying") or said.get("doing") or said.get("so_far")): told = when
            if said.get("done"): break
        spent, ended = cpu(self.d.proc.pid) - before, time.time()
        after = self.d.call("turn", input=json.dumps({"next": True, "now": "2026-12-26T09:30"}))
        if os.environ.get("CALLS"): print("  then", after[:600])
        if os.environ.get("CALLS"):
            for at, what in self.model.calls: print(f"  {(at - began) * 1000:6.0f}  {str(what)[:110]}")
            print(f"  {(ended - began) * 1000:6.0f}  the answer ended; dealt with at {(time.time() - began) * 1000:.0f}")
        self.model.calls.clear()
        return {"reach": (reached - began) * 1000, "words": (told - self.model.first) * 1000 if told else 0, "reply": spent, "act": (time.time() - ended) * 1000}


TELLS = "I have moved to Bath, to a flat by the river"
ASKS = ["how do the tides work around the world and why are there two each day", "and why does the moon matter so much more than the sun does here",
        "tell me about the boiler in the garden and the train to lisbon please", "what would you cook tonight for four people who all like bread a lot",
        "is it the same everywhere or do some places get only one of them", "why"]


def main(times):
    model, tmp = Model(), Path(tempfile.mkdtemp(prefix="kin-speed-")) / "kin.db"
    if os.environ.get("STORE"): copy_store(os.environ["STORE"], tmp)
    else:
        fresh = Doors(); fresh.call("read_doc", id=1); fresh.d = None
        copy_store(fresh.dir / "kin.db", tmp); fresh.close(); fill(tmp)
    kin, came = Kin(model, tmp), []
    # where the time goes, for reading: SAMPLE=path keeps ten seconds of what kin is doing, once it is warm
    if os.environ.get("SAMPLE"):
        kin.ask(ASKS[0]); subprocess.Popen(["sample", str(kin.d.proc.pid), "10", "1", "-file", os.environ["SAMPLE"]], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    try:
        for i in range(times):
            for a in ASKS[:int(os.environ.get("ASKS", 9))]: came.append(kin.ask(a))
        told = [(kin.ask(TELLS)["words"], time.sleep(1), kin.ask(ASKS[0])["reach"]) for _ in range(times)]
    finally: kin.d.close()
    # the first is kin's first since it opened, so it is told apart
    for k in came[0]:
        rest = [c[k] for c in came[1:]]
        print(f"{k:6} {statistics.median(rest):7.0f} ms   first {came[0][k]:7.0f}   most {max(rest):7.0f}")
    for k, n in (("told", 0), ("next", 2)): print(f"{k:6} {statistics.median(t[n] for t in told):7.0f} ms")
    tmp.unlink()


if __name__ == "__main__": main(int(sys.argv[1]) if len(sys.argv) > 1 else 3)
