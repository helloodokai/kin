"""Talk to kin's doors the way the app page does: `vowc run main.vow --mcp` on stdio, one call at a time."""
import json, os, shutil, subprocess, tempfile, threading
import spend
from pathlib import Path

KIN = Path(__file__).resolve().parent.parent


# BENCH_SUBQ=1 runs the whole bench on SubQ Savant: kin, the simulated person and the judge (free for now;
# it reasons, so it is slower, and it cannot see pictures). kin's process gets the SubQ key as the
# OpenAI-compatible key Vow sends to VOW_MODEL_URL.
SUBQ_URL = "https://api.subq.ai/v1/chat/completions"


def subq_key():
    """The SubQ key: from the environment, else from the keychain item Vow reads (vow/SUBQ_API_KEY). Never printed."""
    key = os.environ.get("SUBQ_API_KEY", "")
    if not key:
        got = subprocess.run(["security", "find-generic-password", "-s", "vow", "-a", "SUBQ_API_KEY", "-w"], capture_output=True, text=True)
        key = got.stdout.strip() if got.returncode == 0 else ""
    if not key:
        raise SystemExit("BENCH_SUBQ needs the SubQ key: keychain item vow/SUBQ_API_KEY, or SUBQ_API_KEY in the environment")
    return key


def subq():
    return os.environ.get("BENCH_SUBQ", "") not in ("", "0")


def kin_model():
    if not subq():
        return {}
    return {"VOW_MODEL": "openai:subq-savant-1.4", "VOW_MODEL_URL": SUBQ_URL, "OPENAI_API_KEY": subq_key(),
            "VOW_MODEL_TIMEOUT": "240", "VOW_MODEL_EXTRA": '{"reasoning_effort": "low"}'}


def kin_model_name():
    return "subq-savant-1.4" if subq() else os.environ.get("VOW_MODEL", "openai:gpt-6.2-sol")


class Doors:
    """A fresh copy of kin (its own empty store) with its doors served over MCP."""

    def __init__(self, env=None, store=None, grow=False):
        self.dir = Path(tempfile.mkdtemp(prefix="kin-"))
        self.grower = None
        self.answered = None    # told when an answer is done, for a stand-in model that settles only then
        if store:   # start from this store (a copy), not an empty one
            shutil.copy(store, self.dir / "kin.db")
        for f in (f for f in KIN.glob("*.vow") if f.is_file()):
            shutil.copy(f, self.dir)
        shutil.copy(KIN / "vow.policy", self.dir)
        shutil.copytree(KIN / "keeper", self.dir / "keeper")
        if grow:
            (self.dir / "Downloads").mkdir()    # files kin gives them, never this Mac's own
            # the compiler for abilities, beside kin as in Kin.app, so kin can grow and use them
            shutil.copy(KIN / "grow.sh", self.dir)
            self.grower = subprocess.Popen(["./grow.sh"], cwd=self.dir, env=dict(os.environ, VOWC=os.environ.get("VOWC", "vowc")),
                                           stdout=subprocess.DEVNULL, stderr=open(self.dir / "grow.txt", "w"))
        # kin gives itself its model settings from its store, as in Kin.app; the environment only for SubQ
        # kin under test never watches: a look would see this Mac's real screen
        e = dict(os.environ, **(env or {}), **kin_model(), KIN_WATCH="off")
        e = {k: v for k, v in e.items() if v is not None}     # a None in env takes that variable away
        self.proc = subprocess.Popen([os.environ.get("VOWC", "vowc"), "run", "main.vow", "--mcp"], cwd=self.dir, env=e,
                                     stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=open(self.dir / "stderr.txt", "w"),
                                     text=True, bufsize=1, start_new_session=True)
        self.lock, self.next = threading.Lock(), 0
        self.on_news = None     # on_news(text): kin's news to the page (page_send), as it comes
        self.rpc("initialize", {"protocolVersion": "2025-06-18", "capabilities": {},
                                "clientInfo": {"name": "kin-bench", "version": "0"}})
        self.tools = {t["name"]: list(t["inputSchema"].get("properties", {})) for t in self.rpc("tools/list", {})["result"]["tools"]}

    def rpc(self, method, params):
        with self.lock:
            self.next += 1
            self.proc.stdin.write(json.dumps({"jsonrpc": "2.0", "id": self.next, "method": method, "params": params}) + "\n")
            self.proc.stdin.flush()
            while True:
                line = self.proc.stdout.readline()
                if not line:
                    why = (self.dir / "stderr.txt").read_text().replace("\n", " ")[-1500:]
                    raise RuntimeError(f"kin's door server stopped: {why}")
                try:
                    m = json.loads(line)
                except ValueError:
                    continue
                if m.get("id") == self.next:
                    return m
                if self.on_news and m.get("method") == "notifications/message" and m.get("params", {}).get("logger") == "page_send":
                    self.on_news(m["params"]["data"])

    def call(self, door, **args):
        r = self.rpc("tools/call", {"name": door, "arguments": args})
        res = r.get("result", {})
        text = "".join(c.get("text", "") for c in res.get("content", []))
        if "error" in r or res.get("isError"):
            raise RuntimeError(f"{door}: {text or r.get('error')}")
        return text

    def wait_jobs(self, jobs, limit=180):
        """Until each job kin began is done, as its job document says (the page hears this as news instead)."""
        import sqlite3, time
        began = time.time()
        while jobs and time.time() - began < limit:
            # as the page does, hear kin's news while it works: unread, it fills the pipe (a long answer streams the
            # whole answer so far with every piece) and kin stops, mid-write, until the wait runs out
            self.hear()
            db = sqlite3.connect(self.dir / "kin.db")
            left = [j for j in jobs if db.execute("SELECT 1 FROM docs WHERE kind = 'job' AND json_extract(body, '$.job') = ? "
                                                  "AND NOT json_extract(body, '$.done')", (j,)).fetchone()]
            db.close()
            if not left:
                return
            time.sleep(0.05)

    def wait_settled(self, limit=60):
        """Until what the person said is settled (ADR 0044): the answer never waits for it, but a check of the store does."""
        import sqlite3, time
        began = time.time()
        if self.answered:
            self.answered.set()
        while time.time() - began < limit:
            self.hear()
            db = sqlite3.connect(self.dir / "kin.db")
            left = db.execute("SELECT 1 FROM docs WHERE kind = 'settling' AND json_extract(body, '$.state') = ''").fetchone()
            db.close()
            if not left:
                break
            time.sleep(0.05)
        if self.answered:
            self.answered.clear()

    def hear(self):
        """Read kin's news waiting on its pipe, between calls (unread, it fills the pipe and kin stops mid-write)."""
        import select
        with self.lock:
            while select.select([self.proc.stdout], [], [], 0)[0]:
                line = self.proc.stdout.readline()
                if not line:
                    break
                try:
                    m = json.loads(line)
                except ValueError:
                    continue
                if self.on_news and m.get("method") == "notifications/message" and m.get("params", {}).get("logger") == "page_send":
                    self.on_news(m["params"]["data"])

    def keep_minute(self, now):
        """One minute of kin's keeper at `now` (YYYY-MM-DDTHH:MM): what it would tell, one line each."""
        r = subprocess.run([os.environ.get("VOWC", "vowc"), "run", "keeper/keeper.vow", "--", "at", now], cwd=self.dir,
                           capture_output=True, text=True, timeout=300)
        if r.returncode != 0:
            raise RuntimeError(f"the keeper stopped: {r.stderr[-800:]}")
        return [l for l in r.stdout.splitlines() if l.strip()]

    def close(self):
        try:   # what this copy of kin spent, before it goes
            u = json.loads(self.call("usage"))
            spend.add(kin_model_name(), u.get("in", 0), u.get("out", 0))
        except Exception:
            pass
        self.proc.kill()
        if self.grower:
            self.grower.kill()
        shutil.rmtree(self.dir, ignore_errors=True)
