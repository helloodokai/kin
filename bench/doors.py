"""Talk to kin's doors the way the app page does: kin built with `vowc build main.vow --mcp`, on stdio, one call at a time."""
import fcntl, hashlib, json, os, queue, shutil, sqlite3, subprocess, tempfile, threading, time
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


def copy_store(store, to):
    """a store copied whole: its newest saves may still be in the file beside it (-wal), which a plain copy leaves"""
    one, two = sqlite3.connect(store), sqlite3.connect(to)
    with one, two:
        one.backup(two)
    one.close(); two.close()


def built():
    """kin's program for the code as it is now, compiled once and shared by every test that runs on it"""
    vowc = os.environ.get("VOWC", "vowc")
    parts = sorted(f for f in KIN.glob("*.vow") if f.is_file()) + [KIN / "vow.policy"] + sorted(f for f in (KIN / "keeper").rglob("*") if f.is_file())
    code = hashlib.sha256(vowc.encode())
    for f in parts:
        code.update(str(f.relative_to(KIN)).encode() + b"\0" + f.read_bytes())
    home = Path(tempfile.gettempdir()) / f"kin-built-{code.hexdigest()[:16]}"
    home.mkdir(exist_ok=True)
    with open(home / "lock", "w") as lock:
        fcntl.flock(lock, fcntl.LOCK_EX)     # tests started together wait for the one build
        if not (home / "kin").exists():
            done = subprocess.run([vowc, "build", str(KIN / "main.vow"), "--mcp", "-o", str(home / "building")], cwd=KIN, capture_output=True, text=True)
            if done.returncode or not (home / "building").exists():
                raise RuntimeError(f"kin did not build: {(done.stdout + done.stderr)[-1500:]}")
            (home / "building").rename(home / "kin")
            # a build for code as it was goes once no test has asked for it in a day
            for old in home.parent.glob("kin-built-*"):
                if time.time() - (old / "lock").stat().st_mtime > 86400:
                    shutil.rmtree(old, ignore_errors=True)
    return str(home / "kin")


# a kin under test never opens, reads or controls the apps on this Mac: macOS itself refuses it, whatever the model asks
BOXED = ["sandbox-exec", "-p", '(version 1)(allow default)(deny lsopen)(deny appleevent-send)(deny mach-lookup'
         ' (global-name "com.apple.tccd") (global-name "com.apple.tccd.system") (global-name-regex #"^com\\.apple\\.axserver"))']


class Doors:
    """A fresh copy of kin (its own empty store) with its doors served over MCP."""

    def __init__(self, env=None, store=None, grow=False, mac=False, files=False, paints=False):
        self.dir = Path(tempfile.mkdtemp(prefix="kin-"))
        self.grower = None
        # a home made for this kin alone goes with it
        self.home = next((h for h in [(env or {}).get("HOME")] if h and Path(h).name.startswith("kin-home-")), None)
        self.answered = None    # told when an answer is done, for a stand-in model that settles only then
        if store:   # start from this store (a copy), not an empty one
            copy_store(store, self.dir / "kin.db")
        for f in (f for f in KIN.glob("*.vow") if f.is_file()):
            shutil.copy(f, self.dir)
        shutil.copy(KIN / "vow.policy", self.dir)
        shutil.copytree(KIN / "keeper", self.dir / "keeper")
        (self.dir / "making").mkdir()       # where the maker's pictures go (grow.sh makes it in the app)
        # the folders grow.sh makes in the app. Without it nobody reads this Mac's own files, so every wish finds nothing,
        # unless the test answers for the files itself (files)
        for f in ("folders", "spelling", "browser"):
            (self.dir / f).mkdir()
        if not grow and not files:
            threading.Thread(target=self.no_files, daemon=True).start()
        if grow:
            (self.dir / "Downloads").mkdir()    # files kin gives them, never this Mac's own
            # the compiler for abilities, beside kin as in Kin.app, so kin can grow and use them
            shutil.copy(KIN / "grow.sh", self.dir)
            self.grower = subprocess.Popen(["./grow.sh"], cwd=self.dir, env=dict(os.environ, VOWC=os.environ.get("VOWC", "vowc")),
                                           stdout=subprocess.DEVNULL, stderr=open(self.dir / "grow.txt", "w"))
        # kin gives itself its model settings from its store, as in Kin.app; the environment only for SubQ
        # kin under test never watches: a look would see this Mac's real screen
        # and never paints unless the test is of painting: it costs money, on whichever key this Mac has
        unpaid = {} if paints or not env and kin_model_name().startswith(("openai", "subq")) else {"OPENAI_API_KEY": "none", "GEMINI_API_KEY": "none"}
        e = dict(os.environ, **{**unpaid, **(env or {})}, **kin_model(), KIN_WATCH="off")
        e = {k: v for k, v in e.items() if v is not None}     # a None in env takes that variable away
        # mac: a journey that is meant to work in this Mac's real apps
        self.proc = subprocess.Popen([*([] if mac else BOXED), built()], cwd=self.dir, env=e,
                                     stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=open(self.dir / "stderr.txt", "w"),
                                     text=True, bufsize=1, start_new_session=True)
        self.lock, self.next = threading.Lock(), 0
        self.on_news = None     # on_news(text): kin's news to the page (page_send), as it comes
        self.replies = queue.Queue()
        threading.Thread(target=self.read, daemon=True).start()
        self.rpc("initialize", {"protocolVersion": "2025-06-18", "capabilities": {},
                                "clientInfo": {"name": "kin-bench", "version": "0"}})
        self.tools = {t["name"]: list(t["inputSchema"].get("properties", {})) for t in self.rpc("tools/list", {})["result"]["tools"]}

    def no_files(self):
        """Answers for the helpers grow.sh runs in the app: no file found, no slip in the spelling."""
        said = {"folders/want": ("folders/came", '{"problem": "nothing there by that name"}'), "folders/icon-want": ("folders/iconed", '{"n": 0}'),
                "spelling/want": ("spelling/came", "[]")}
        while self.dir.exists():
            for want, (came, words) in said.items():
                if (self.dir / want).exists():
                    (self.dir / want).unlink()
                    (self.dir / came).write_text(words)
            time.sleep(0.03)

    def rpc(self, method, params):
        with self.lock:
            self.next += 1
            self.proc.stdin.write(json.dumps({"jsonrpc": "2.0", "id": self.next, "method": method, "params": params}) + "\n")
            self.proc.stdin.flush()
            while True:
                m = self.replies.get()
                if m is None:
                    self.replies.put(None)     # it has stopped for every call after this one too
                    why = (self.dir / "stderr.txt").read_text().replace("\n", " ")[-1500:]
                    raise RuntimeError(f"kin's door server stopped: {why}")
                if m.get("id") == self.next:
                    return m

    def read(self):
        """Every line kin writes, the moment it comes: its news goes to the page, as in the app, and a reply to the
        call waiting for it (read only between calls, news sat in a buffer until kin next wrote, up to a minute)."""
        for line in self.proc.stdout:
            try:
                m = json.loads(line)
            except ValueError:
                continue
            if m.get("method") == "notifications/message":
                if self.on_news and m.get("params", {}).get("logger") == "page_send":
                    self.on_news(m["params"]["data"])
            elif "id" in m:
                self.replies.put(m)
        self.replies.put(None)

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
            db = sqlite3.connect(self.dir / "kin.db")
            left = db.execute("SELECT 1 FROM docs WHERE kind = 'settling' AND json_extract(body, '$.state') = ''").fetchone()
            db.close()
            if not left:
                break
            time.sleep(0.05)
        if self.answered:
            self.answered.clear()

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
            self.grower.terminate()     # asked, so it takes its own helpers with it
        self.proc.wait()
        shutil.rmtree(self.dir, ignore_errors=True)
        if self.home:
            shutil.rmtree(self.home, ignore_errors=True)
