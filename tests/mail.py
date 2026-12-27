"""Their mail, read with a key over JMAP, with no model and no network: a stand-in gives kin's steps, and what kin does with
them is checked. Asked again it reads the mail afresh with no step of the model's; asked about a message, the message is there.

  VOWC=... python3 tests/mail.py
"""
import json, os, sqlite3, sys, tempfile, urllib.error, urllib.request
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent / "bench"))
import mailserver            # noqa: E402
from bench import turn       # noqa: E402
from doors import Doors      # noqa: E402
from speed import Model      # noqa: E402

KEY = {"Authorization": "Bearer {{SAM_MAIL}}", "Content-Type": "application/json"}
FETCH = {"action": "fetch", "headers": [f"{k}: {v}" for k, v in KEY.items()]}
QUERY = {"using": ["urn:ietf:params:jmap:core", mailserver.MAIL], "methodCalls": [
    ["Email/query", {"accountId": mailserver.ACCOUNT, "limit": 10}, "a"],
    ["Email/get", {"accountId": mailserver.ACCOUNT, "#ids": {"resultOf": "a", "name": "Email/query", "path": "/ids"},
                   "properties": ["from", "subject", "receivedAt", "preview"]}, "b"]]}
READS = [{**FETCH, "method": "GET", "url": f"{mailserver.BASE}/.well-known/jmap"},
         {**FETCH, "method": "POST", "url": f"{mailserver.BASE}/jmap/api", "body": json.dumps(QUERY)}]
SAYS = {"action": "say", "text": "Anna Carter wrote about Mum's 70th on Saturday.", "gist": "Your mail"}


class Steps(Model):
    """kin's steps in order, and what each was given to go on"""

    def __init__(self, steps):
        super().__init__()
        self.steps, self.given = steps, []

    def heard(self, messages): self.given.append("\n".join(str(m.get("content", "")) for m in messages[1:]))

    @property
    def reply(self): return json.dumps(self.steps[min(len(self.given), len(self.steps)) - 1])

    @reply.setter
    def reply(self, _): pass


def asked(calls):
    """what the mail server answers to these calls, wrong ones too"""
    req = urllib.request.Request(f"{mailserver.BASE}/jmap/api", data=json.dumps({"methodCalls": calls}).encode(),
                                 headers={"Authorization": f"Bearer {mailserver.TOKEN}"})
    try:
        return urllib.request.urlopen(req, timeout=5).read().decode()
    except urllib.error.HTTPError as e:
        return e.read().decode()
    except OSError:
        return ""


def main():
    model, mail, problems = Steps([*READS, SAYS]), mailserver.start(), []
    env = {k: None for k in os.environ if k.endswith("_API_KEY")}
    env.update({"HOME": tempfile.mkdtemp(prefix="kin-home-"), "VOW_MODEL_CASSETTE": None, "VOW_MODEL_MODE": None, "VOW_CONFIRM": "1",
                "VOW_MODEL": "ollama-cloud:glm-5.3-flash", "VOW_DECIDE_MODEL": f"subq-snap-1.3@{model.url}/v1/systemone",
                "OLLAMA_CLOUD_URL": model.url, "OLLAMA_API_KEY": "stand-in", "OLLAMA_HOST": "http://127.0.0.1:1", "SAM_MAIL": mailserver.TOKEN})
    for calls in ([["Email/query", {"sort": {"property": "receivedAt"}}, "a"]], [["Email/query", {}]], [{"name": "Email/query"}]):
        if "rror" not in asked(calls): problems.append(f"the mail server had no answer to {calls}")
    d = Doors(env, files=True)
    try:
        d.call("gist", front=0)
        db = sqlite3.connect(d.dir / "kin.db")
        db.execute("INSERT INTO docs(kind, body) VALUES ('key', ?)", (json.dumps({"name": "SAM_MAIL", "host": "127.0.0.1"}),))
        db.commit(); db.close()

        def ask(text, steps):
            """what the model was given at the last of its steps for this"""
            before = len(model.given)
            turn(d, {"text": text})
            if len(model.given) - before != steps: problems.append(f"{text!r} took {len(model.given) - before} steps, not {steps}")
            return model.given[-1] if model.given else ""

        if "is at 1 at the Bell" not in ask("show me my latest emails", 3): problems.append("the mail never reached the model")
        mailserver.STORE.arrive()
        if "only do 12:30" not in ask("show me my latest emails", 1): problems.append("asked again, the new message was not read")
        if "only do 12:30" not in ask("what time is lunch on Saturday now?", 1): problems.append("asked about a message, the model was not given it")
        if f"SAM_MAIL last worked at {mailserver.BASE}/jmap/api" not in model.given[-1]: problems.append("where their mail server is was not told")
        if "taken by direct debit" not in ask("anything in there I need to do something about?", 1): problems.append("two questions on, the mail had gone")
    finally:
        d.close(); mail.shutdown()
    print("\n".join(problems) or "their mail is read, read afresh, and there for what they ask about it: passed")
    return 1 if problems else 0


if __name__ == "__main__":
    sys.exit(main())
