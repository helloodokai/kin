"""A small JMAP mail server for the bench: the protocol Fastmail speaks, with a test inbox and a test token.

GET  /.well-known/jmap  -> the session (apiUrl, accounts)
POST /jmap/api          -> Mailbox/get, Mailbox/query, Email/query, Email/get, Identity/get, and sending:
                           Email/set (a draft) then EmailSubmission/set (send it), with #back-references
Every request needs "Authorization: Bearer <TOKEN>"; anything else is a 401, as a real server does.
"""
import datetime, json, threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

PORT = 8930
BASE = f"http://127.0.0.1:{PORT}"
TOKEN = "kintest-7f3a9c2e5b8d41f6a0c3e9b2d7f4a1c8"
ACCOUNT = "u1"
INBOX = "mb-inbox"
MAIL = "urn:ietf:params:jmap:mail"

def day(d):
    return f"{d.day} {d:%B}"


def inbox(today):
    """The messages there, and the one that arrives later, dated from this day: with fixed dates the Saturday in them
    had passed, and kin was marked down for saying so."""
    ahead = lambda n: today + datetime.timedelta(days=n)
    sent = lambda ago, at: f"{ahead(-ago)}T{at}:00Z"
    saturday = (5 - today.weekday()) % 7 or 7    # the next one, never today
    return [
        ("Anna Carter", "anna@example.org", "Mum's 70th: Saturday plan", sent(1, "18:02"),
         f"Can you bring the cake? I'll sort the flowers. Lunch on Saturday {day(ahead(saturday))} is at 1 at the Bell."),
        ("Bath Cycling Club", "rides@example.org", "Sunday ride moved to 9am", sent(1, "09:41"),
         f"Frost forecast, so on Sunday {day(ahead(saturday + 1))} we start later. Meet at the priory car park."),
        ("Octopus Energy", "hello@example.net", "Your energy bill is ready", sent(2, "07:15"),
         f"Your bill to {day(ahead(-3))} is £84.20, taken by direct debit on {debit(today)}."),
        ("Jo Patel", "jo.patel@example.com", "Re: code review for the sync fix", sent(3, "16:27"),
         "Looks good to me, one nit on the retry loop. Happy for you to merge."),
        ("Waterstones", "orders@example.com", "Your order has shipped", sent(4, "11:03"),
         f"Hyperion by Dan Simmons is on its way and should arrive on {day(ahead(2))}."),
    ], ("Anna Carter", "anna@example.org", "Change of plan: lunch at 12:30", sent(0, "00:05"),
        "The Bell can only do 12:30, sorry! Still need the cake.")


def debit(today):
    return day(today + datetime.timedelta(days=5))


def email(i, f):
    name, addr, subject, at, text = f
    return {"id": f"m{i}", "blobId": f"b{i}", "threadId": f"t{i}", "mailboxIds": {INBOX: True},
            "from": [{"name": name, "email": addr}], "to": [{"name": "Sam", "email": "sam@example.org"}],
            "subject": subject, "receivedAt": at, "preview": text, "keywords": {},
            "textBody": [{"partId": "1", "type": "text/plain"}], "bodyValues": {"1": {"value": text}}}


class Store:
    def __init__(self, today=None):
        there, self.arriving = inbox(today or datetime.date.today())
        self.mail = [email(i + 1, f) for i, f in enumerate(there)]
        self.drafts, self.sent = {}, []
        self.lock = threading.Lock()

    def arrive(self):
        """A new message lands, so 'show me my latest emails' the second time has something new to show."""
        with self.lock:
            if not any(m["subject"] == self.arriving[2] for m in self.mail):
                self.mail.append(email(len(self.mail) + 1, self.arriving))

    def newest(self):
        with self.lock:
            return sorted(self.mail, key=lambda m: m["receivedAt"], reverse=True)


STORE = Store()
MAILBOX = {"id": INBOX, "name": "Inbox", "role": "inbox", "parentId": None, "sortOrder": 0}


def resolve(args, results):
    """JMAP back-references: an argument named "#x" takes a value from an earlier call's result."""
    out = {}
    for k, v in args.items():
        if k.startswith("#") and isinstance(v, dict):
            src = next((r for r in results if r[2] == v.get("resultOf")), None)
            val = src[1] if src else {}
            for part in [p for p in v.get("path", "").split("/") if p and p != "*"]:
                val = val.get(part, []) if isinstance(val, dict) else []
            out[k[1:]] = val
        else:
            out[k] = v
    return out


def call(name, args):
    if name == "Mailbox/get":
        return {"accountId": ACCOUNT, "state": "1", "list": [MAILBOX], "notFound": []}
    if name == "Mailbox/query":
        return {"accountId": ACCOUNT, "queryState": "1", "ids": [INBOX], "position": 0, "total": 1}
    if name == "Email/query":
        mail = STORE.newest()
        sort = args.get("sort") or [{}]
        if not isinstance(sort, list) or not all(isinstance(s, dict) for s in sort):
            raise ValueError("sort is a list of {property, isAscending}")
        if sort[0].get("isAscending") is True:
            mail = list(reversed(mail))
        pos = int(args.get("position") or 0)
        lim = int(args.get("limit") or 50)
        ids = [m["id"] for m in mail][pos:pos + lim]
        return {"accountId": ACCOUNT, "queryState": "1", "ids": ids, "position": pos, "total": len(mail)}
    if name == "Identity/get":
        return {"accountId": ACCOUNT, "state": "1", "list": [{"id": "id1", "name": "Sam", "email": "sam@example.org"}], "notFound": []}
    if name == "Email/set":   # drafts to send: kept until a submission sends them
        made = {}
        with STORE.lock:
            for key, e in (args.get("create") or {}).items():
                did = f"d{len(STORE.drafts) + 1}"
                STORE.drafts[did] = e
                made[key] = {"id": did, "blobId": f"b{did}", "threadId": f"t{did}"}
        return {"accountId": ACCOUNT, "oldState": "1", "newState": "2", "created": made}
    if name == "EmailSubmission/set":
        made = {}
        with STORE.lock:
            for key, sub in (args.get("create") or {}).items():
                eid = sub.get("emailId", "")
                eid = STORE.drafts.get(eid[1:]) and eid[1:] if eid.startswith("#") else eid
                draft = STORE.drafts.get(eid) or next(iter(STORE.drafts.values()), None)
                if draft is None:
                    continue
                STORE.sent.append(draft)
                made[key] = {"id": f"s{len(STORE.sent)}", "undoStatus": "final"}
        return {"accountId": ACCOUNT, "oldState": "1", "newState": "2", "created": made}
    if name == "Email/get":
        by_id = {m["id"]: m for m in STORE.newest()}
        ids = args.get("ids")
        ids = list(by_id) if ids is None else ids
        props = args.get("properties")
        found = [by_id[i] for i in ids if i in by_id]
        if props:
            found = [{k: m[k] for k in props + ["id"] if k in m} for m in found]
        return {"accountId": ACCOUNT, "state": "1", "list": found, "notFound": [i for i in ids if i not in by_id]}
    return None


class Handler(BaseHTTPRequestHandler):
    def log_message(self, *a):
        pass

    def reply(self, code, body):
        data = json.dumps(body).encode()
        self.send_response(code)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def authorised(self):
        if self.headers.get("Authorization", "") == f"Bearer {TOKEN}":
            return True
        self.reply(401, {"type": "about:blank", "status": 401, "detail": "Unauthorized: a valid Bearer token is required"})
        return False

    def do_GET(self):
        if self.path.split("?")[0] not in ("/.well-known/jmap", "/jmap/session"):
            return self.reply(404, {"status": 404, "detail": "Not found. The JMAP session is at /.well-known/jmap"})
        if not self.authorised():
            return
        self.reply(200, {"capabilities": {"urn:ietf:params:jmap:core": {}, MAIL: {}, "urn:ietf:params:jmap:submission": {}},
                         "accounts": {ACCOUNT: {"name": "sam@example.org", "isPersonal": True, "accountCapabilities": {MAIL: {}, "urn:ietf:params:jmap:submission": {}}}},
                         "primaryAccounts": {MAIL: ACCOUNT, "urn:ietf:params:jmap:submission": ACCOUNT}, "username": "sam@example.org",
                         "apiUrl": f"{BASE}/jmap/api", "downloadUrl": f"{BASE}/jmap/download/{{accountId}}/{{blobId}}/{{name}}",
                         "uploadUrl": f"{BASE}/jmap/upload/{{accountId}}", "eventSourceUrl": f"{BASE}/jmap/events", "state": "1"})

    def do_POST(self):
        if self.path.split("?")[0] != "/jmap/api":
            return self.reply(404, {"status": 404, "detail": "Not found. POST JMAP requests to /jmap/api"})
        if not self.authorised():
            return
        try:
            req = json.loads(self.rfile.read(int(self.headers.get("Content-Length") or 0)) or b"{}")
        except ValueError:
            return self.reply(400, {"type": "urn:ietf:params:jmap:error:notJSON", "status": 400})
        calls = req.get("methodCalls") if isinstance(req, dict) else None
        if not isinstance(calls, list) or not all(isinstance(c, list) and len(c) == 3 for c in calls):
            return self.reply(400, {"type": "urn:ietf:params:jmap:error:notRequest", "status": 400,
                                    "detail": "The body is {using, methodCalls}, each call [name, arguments, id]"})
        results = []
        for name, args, cid in calls:
            # a wrong argument is answered, as a real server does: hanging up told kin nothing it could mend
            try:
                out = call(name, resolve(args or {}, results))
            except (AttributeError, KeyError, TypeError, ValueError) as e:
                results.append(["error", {"type": "invalidArguments", "description": f"{name}: {e}"}, cid])
                continue
            results.append([name, out, cid] if out is not None else ["error", {"type": "unknownMethod"}, cid])
        self.reply(200, {"methodResponses": results, "sessionState": "1"})


def start():
    """Serve in the background for the whole bench run; returns the server (shut it down at the end)."""
    srv = ThreadingHTTPServer(("127.0.0.1", PORT), Handler)
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    return srv


if __name__ == "__main__":
    print(f"JMAP test server on {BASE} (token in this file)")
    ThreadingHTTPServer(("127.0.0.1", PORT), Handler).serve_forever()
