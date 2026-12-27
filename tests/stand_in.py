"""The stand-in model: what kin talks to under test, in place of Ollama's cloud and SubQ's decision model.

kin is pointed at it (OLLAMA_CLOUD_URL, VOW_DECIDE_MODEL), so every model call a case makes comes here. Replaying, it
answers each call from the case's cassette; recording, it passes the call on to ollama.com or api.subq.ai and keeps
the answer. Filling, it does both: what is recorded is replayed, and only a call with no answer yet is passed on and kept.

A call is matched by what kind of call it is and how many of that kind came before it in the case, never by its
words: kin's prompts can change (a line added, a rule reworded) and every recording still plays. A recording only
needs making again when what kin does in the case changes: a call more or fewer, or a different answer wanted.

A call's kind is the first six words of its instructions ("Classify the text: pick the Ask", "You are kin, on the
person's"), whether it streams, and its answer's shape. The cassette is one JSON line per answer:
{"kind": ..., "n": ..., "type": ..., "body": ...}, body exactly as the model sent it. A question kin asks several of side
by side (BESIDE) has no first and second: its answer also says what it is "of", and is found by that.
"""
import http.server, json, threading, urllib.request
from pathlib import Path

CLOUD = "https://ollama.com"
DECIDE = "/v1/systemone"          # the decision model's path: SubQ Snap's, which kin decides with
SUBQ = "https://api.subq.ai"
SETTLING = ("You keep true what", "Some lines kin,")   # how settling's two calls begin (settle.vow)

BESIDE = ("Did this person, in these words,", "Does what this person says make")


def asked_of(kind, req):
    """what one of several questions asked side by side is of, its last line; "" for any other call"""
    return req["state"].split("\n")[-1] if any(b in kind for b in BESIDE) else ""


def call_kind(path, req):
    """what kind of call this is: its path, the first line of its instructions, whether it streams, its answer's shape"""
    if path == DECIDE:
        return f"{path} | {opening(req['questions']['q']['instructions'])} | whole | {req['questions']['q']['type']}"
    msgs = req.get("messages") or []
    first = next((m.get("content") for m in msgs if m.get("role") == "system"), "") or ""
    if not isinstance(first, str):
        first = json.dumps(first)
    shape = ((req.get("response_format") or {}).get("json_schema") or {}).get("name", "")
    return f"{path} | {opening(first)} | {'stream' if req.get('stream') else 'whole'} | {shape}"


def opening(instructions):
    """the first six words of a call's instructions: enough to tell its kind ("Classify the text: pick the Ask",
    "You are kin, on the person's"), little enough that rewording the prompt leaves it alone"""
    return " ".join(instructions.split()[:6])


class StandIn:
    """a model server on a free local port for one case; url is what kin is given"""

    def __init__(self, cassette, record, key="", fill=False, subq_key=""):
        self.cassette, self.record, self.key, self.fill, self.subq_key = Path(cassette), record, key, fill, subq_key
        self.seen = {}
        self.lock = threading.Lock()
        self.answers = {}
        # a step begun early and let go (ADR 0099) is asked again at once, and takes no answer of its own: of one kind of
        # step, whatever one turn of kin's asks for counts once
        self.turns, self.last, self.let_go = 0, {}, 0
        # settling runs beside the answer, and which comes first would change the ids kin gives things, which recorded
        # answers name: so its calls are answered only once the runner says the answer is done
        self.answered = threading.Event()
        if not record and self.cassette.exists():
            for line in self.cassette.read_text().splitlines():
                if line.strip():
                    a = json.loads(line)
                    self.answers[(a["kind"], a.get("of") or a["n"])] = a
        if record:
            self.cassette.unlink(missing_ok=True)
        me = self

        class Handler(http.server.BaseHTTPRequestHandler):
            def do_POST(self):
                raw = self.rfile.read(int(self.headers.get("Content-Length", 0)))
                req = json.loads(raw or b"{}")
                kind = call_kind(self.path, req)
                of = asked_of(kind, req)
                with me.lock:
                    again = "| stream |" in kind and me.last.get(kind) == me.turns
                    n = me.seen.get(kind, 0) - again
                    me.seen[kind] = n + 1
                    me.last[kind] = me.turns
                    me.let_go += again
                got = me.answers.get((kind, of or n))
                if any(f"| {s}" in kind for s in SETTLING):
                    me.answered.wait(60)
                if me.record or (me.fill and not got):
                    req = urllib.request.Request((SUBQ if self.path == DECIDE else CLOUD) + self.path, data=raw, headers={"Content-Type": "application/json", "User-Agent": "kin", "Authorization": f"Bearer {me.subq_key if self.path == DECIDE else me.key}"})
                    try:
                        with urllib.request.urlopen(req, timeout=600) as r:
                            status, typ, body = r.status, r.headers.get("Content-Type", "application/json"), r.read()
                    except urllib.error.HTTPError as e:
                        status, typ, body = e.code, e.headers.get("Content-Type", "application/json"), e.read()
                    if status == 200:
                        with me.lock, open(me.cassette, "a") as f:
                            f.write(json.dumps({"kind": kind, "n": n, **({"of": of} if of else {}), "type": typ, "body": body.decode("utf-8")}) + "\n")
                else:
                    if got:
                        status, typ, body = 200, got["type"], got["body"].encode("utf-8")
                    else:
                        status, typ = 500, "application/json"
                        body = json.dumps({"error": {"message": f"no recorded answer for call {n + 1} of this kind ({kind}): record the case again"}}).encode()
                self.send_response(status)
                self.send_header("Content-Type", typ)
                self.send_header("Content-Length", str(len(body)))
                self.end_headers()
                self.wfile.write(body)

            def log_message(self, *a):
                pass

        self.server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), Handler)
        self.url = f"http://127.0.0.1:{self.server.server_address[1]}"
        threading.Thread(target=self.server.serve_forever, daemon=True).start()

    def next_turn(self):
        with self.lock:
            self.turns += 1

    def close(self):
        self.server.shutdown()
        self.server.server_close()
