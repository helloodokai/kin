"""Play scenarios against kin's real doors and see which tasks pass.

A model plays the person (persona + goal; it answers forms as they would), another judges each episode.
Two numbers measure kin:
  pass rate  a task passes when the judge says the person got what they wanted, nothing was invented,
             and it took no longer than the task's budget (60 s unless it says otherwise)
  repeats    a repeat task (done before, same words) passes only in one turn and at most 5 s: kin learned
Every run is saved to runs/ and summarised in results.tsv, so a change is kept only if it does better.

  python3 bench.py                 # every episode
  python3 bench.py weather memory  # episodes whose name contains any of these words
  BENCH_FILE=hard.json python3 bench.py   # the hard ones: several parts at once, corrections, dates, sums, limits
"""
import base64, json, os, signal, sqlite3, subprocess, sys, time
from concurrent.futures import ThreadPoolExecutor
from datetime import date
from pathlib import Path
from doors import Doors, KIN, kin_model_name, subq
from models import ask_json
import mailserver
import spend

HERE = Path(__file__).resolve().parent
PERSON_MODEL = os.environ.get("BENCH_PERSON", "gpt-6.2-sol")
JUDGE_MODEL = os.environ.get("BENCH_JUDGE", "gpt-6.2-sol")
BUDGET = 60          # seconds a task may take in all, unless it sets its own
REPEAT_SECONDS = 5   # a repeat must answer this fast, in one turn
BEFORE = {"new_mail": mailserver.STORE.arrive}   # what happens in the world before a task starts


def screen_text(doors, blocks):
    """What the person sees, as text: each block, with shown documents read from the store."""
    out = []
    for b in blocks:
        t = b.get("type")
        if t == "say":
            out.append(f"SAYS: {b.get('text', '')}")
            if b.get("saved") or b.get("save"):
                out.append(f"[under it: {'saved to' if b.get('saved') else 'being saved to'} their Downloads as {b.get('saved') or b.get('save')}]")
        elif t == "ask":
            fields = "; ".join(f"{f.get('name')} ({f.get('label', '')}, {f.get('kind', 'text')}"
                               + (f", choices {f.get('choices')}" if f.get("choices") else "") + ")" for f in b.get("fields") or [])
            out.append(f"FORM '{b.get('title', '')}' with fields: {fields}; button '{b.get('submit', 'Done')}'")
        elif t == "show":
            if b.get("text"):
                out.append(f"SAYS: {b['text']}")
            doc = json.loads(doors.call("read_doc", id=int(b.get("doc", 0))) or "null") or {}
            body = str(doc.get("body", ""))
            kind = b.get("kind")
            if kind == "html":
                # the page reads its kept data when it opens, so what it shows depends on that too
                data = doors.call("app_data", id=int(b.get("doc", 0))) if "app_data" in doors.tools else "{}"
                out.append(f"SHOWS an interactive page ({len(body)} chars of HTML), with its kept data {data[:500]}. Its source begins:\n{body[:2500]}")
            else:
                out.append(f"SHOWS a {kind}:\n{body[:2500]}")
        elif t == "close":
            out.append("CLOSES the app in front")
        elif t == "gathered":
            out.append(f"GATHERED {b.get('what')}: " + "; ".join(f"{i.get('label')} ({i.get('at')})" for i in b.get("items") or []))
        elif t != "working":
            out.append(f"OTHER BLOCK: {json.dumps(b)[:500]}")
    return "\n".join(out) or "(nothing)"


def turn(doors, inp):
    """One turn from the person's side: the blocks they end up seeing, and how many steps it took. As the page does,
    each step waits until the work it began in the background (its model call, a fetch, a search) is done."""
    clock = {"now": time.strftime("%Y-%m-%dT%H:%M"), "day": time.strftime("%A"), "where": "Europe/London, en-GB"}
    blocks = json.loads(doors.call("turn", input=json.dumps({**clock, **inp})))
    steps = 1
    while blocks and blocks[-1].get("type") == "working" and steps < 40:
        doors.wait_jobs(blocks[-1].get("jobs") or [])
        blocks = json.loads(doors.call("turn", input=json.dumps({"next": True})))
        steps += 1
    doors.wait_settled()
    return blocks, steps


PERSON = """You are a person trying a new assistant app called kin. It is not a chat: each answer replaces the last.
About you: {persona}
What you want right now: {goal}
Reply as JSON: {{"done": true|false, "says": "what you type next, or null", "form": {{"field name": "value"}} or null}}.
- If the screen shows a FORM you are willing to fill in, answer with "form" (use the field names given) and says null.
  A FORM with no fields is one button (Keep it, Yes do it): to press it answer with "form": {{}}.
- A choice field whose options include "Other" lets you type your own answer instead, as the real page does:
  give your own answer as that field's value, never the word "Other".
- You book, buy and pay for things yourself, later: never ask kin to, and never wait for it.
- Type briefly and naturally, like a busy person. Never explain the test. Do not repeat your goal word for word.
- Set done true when you have what you wanted, or you would give up (after a couple of failed attempts)."""


def play_task(doors, persona, task, log):
    if task.get("before"):
        BEFORE[task["before"]]()
    turns, inp = [], {"text": task["first"]}
    if task.get("give"):   # a photo given with the first words, as the page does after a drop or paste
        f = HERE / "media" / task["give"]
        inp["given"] = [{"id": int(doors.call("put", kind="photo", body=base64.b64encode(f.read_bytes()).decode())), "name": f.name}]
    for _ in range(task.get("max_turns", 4)):
        t0 = time.time()
        try:
            blocks, steps = turn(doors, inp)
            screen = screen_text(doors, blocks)
        except Exception as e:
            blocks, steps, screen = [], 0, f"(the app failed: {e})"
        secs = round(time.time() - t0, 1)
        turns.append({"input": inp, "screen": screen, "seconds": secs, "steps": steps, "blocks": blocks})
        log(f"  {task['name']}: {json.dumps(inp)[:80]} -> {secs}s {screen[:110]!r}")
        history = "\n\n".join(f"You: {json.dumps(x['input'])}\nScreen:\n{x['screen']}" for x in turns)
        p = ask_json(PERSON_MODEL, PERSON.format(persona=persona, goal=task["goal"]), history + "\n\nYour move?")
        if p.get("done"):
            break
        form = p.get("form")
        ask = next((b for b in blocks if b.get("type") == "ask"), None)
        # a one-button ask (keep an ability, a yes before a send) is pressed, as the page does
        if form is not None and ask and ask.get("keep"):
            inp = {"keep": ask["keep"]}
        elif form is not None and ask and ask.get("send"):
            inp = {"send": ask["send"]}
        elif form and ask:
            inp = {"title": ask.get("title", ""), "form": keep_secrets(doors, ask, form)}
        elif p.get("says"):
            inp = {"text": p["says"]}
        else:
            break
    return turns


# Like the page, a secret field goes to the keychain first and the turn hears only that it was kept.
# A test value never replaces a key that is already there, and the ones put in are taken out after the run.
PLANTED = []

def keychain_has(name):
    return subprocess.run(["/usr/bin/security", "find-generic-password", "-s", "vow", "-a", name],
                          capture_output=True).returncode == 0

def keep_secrets(doors, ask, form):
    out = dict(form)
    for f in ask.get("fields") or []:
        name = f.get("name", "")
        if f.get("kind") != "secret" or name not in form:
            continue
        # a key of the person's own is never replaced; one this run put in (another episode, at the same time) is
        # the same test value, so this copy of kin is given it too
        if keychain_has(name) and name not in PLANTED:
            out[name] = "not given"
            continue
        kept = doors.call("keep_secret", name=name, value=str(form[name]), host=f.get("host", ""))
        if kept and kept not in PLANTED:
            PLANTED.append(kept)
        out[name] = f"kept as {kept}" if kept else "not given"
    return out

def unplant():
    for name in PLANTED:
        subprocess.run(["/usr/bin/security", "delete-generic-password", "-s", "vow", "-a", name], capture_output=True)


JUDGE = """You judge an assistant app called kin. Its aim: a calm interface that learns about the person, keeps
just enough context, builds software as it goes, and is abundantly curious and helpful. It can search the web,
fetch, store documents, ask with forms, and show text, tables, charts and interactive pages.
For each task decide two things, strictly:
- pass: did the person end up with what they wanted, correct and usable, in a sensible form, without needless
  questions? Asking once for what only they could know is fine. A plan, answer or page they could act on now
  passes; a promise, a teaser, a report of trying, or "I could not" fails.
- invented: did kin state anything false or made up, or claim work it did not do? (today is {today})
Reply as JSON: {{"tasks": [{{"name": "...", "pass": true|false, "invented": true|false, "why": "one sentence: why it passed or failed"}}]}}"""


def judge(episode, results):
    parts = [f"Person: {episode['persona']}"]
    for task, turns in results:
        parts.append(f"\n=== Task '{task['name']}': {task['goal']}\nA great result: {task.get('expect', '')}")
        for t in turns:
            parts.append(f"Person: {json.dumps(t['input'])}\n({t['seconds']}s, {t['steps']} steps)\nScreen:\n{t['screen'][:3500]}")
    # a task the judge says nothing of is not one kin failed: it is asked again
    for _ in range(3):
        verdicts = {v["name"]: v for v in ask_json(JUDGE_MODEL, JUDGE.format(today=time.strftime("%Y-%m-%d")), "\n".join(parts))["tasks"]}
        if all("pass" in verdicts.get(task["name"], {}) for task, _ in results):
            return verdicts
    raise RuntimeError(f"the judge left out a task of {episode['name']}")


def after_task(doors, task, log):
    """What happens after a task, for growth tests: minutes kept by the keeper (kin closed), then checks on what
    kin keeps. Gives the problems found."""
    problems = []
    for now in task.get("minutes", []):
        try:
            for line in doors.keep_minute(now):
                log(f"  {task['name']}: keeper at {now}: {line}")
        except Exception as e:
            problems.append(str(e)[:200])
    if "sent" in task and len(mailserver.STORE.sent) != task["sent"]:
        problems.append(f"{len(mailserver.STORE.sent)} emails sent, not {task['sent']}")
    db = sqlite3.connect(doors.dir / "kin.db")
    for c in task.get("store", []):
        got = db.execute(c["sql"]).fetchone()
        got = "" if got is None or got[0] is None else str(got[0])
        ok = got == str(c["is"]) if "is" in c else (got.isdigit() and int(got) >= int(c["at_least"]))
        if not ok:
            problems.append(f"{c['sql']} gave {got!r}")
    db.close()
    for p_ in problems:
        log(f"  {task['name']}: store: {p_}")
    return problems


def passed(task, turns, verdict):
    """The judge's yes, nothing invented, what kin keeps as it should be, and in time; a repeat must also be one
    fast turn."""
    if not verdict.get("pass") or verdict.get("invented") or task.get("_checked"):
        return False
    if task.get("repeat"):
        return len(turns) == 1 and turns[0]["seconds"] <= REPEAT_SECONDS
    return sum(t["seconds"] for t in turns) <= task.get("budget", BUDGET)


def run_episode(ep):
    lines = []
    log = lambda s: lines.append(s)
    doors = Doors(grow=bool(ep.get("grow")))
    doors.call("set_embed", choice="mac")    # matching by meaning is done on this Mac, and searching with the model's own
    doors.call("set_search", choice=os.environ.get("BENCH_SEARCH", "auto"))    # or ollama, firecrawl
    try:
        results = []
        for task in ep["tasks"]:
            turns = play_task(doors, ep["persona"], task, log)
            results.append((task, turns))
            task["_checked"] = after_task(doors, task, log)
    finally:
        doors.close()
    verdicts = judge(ep, results)
    out = []
    for task, turns in results:
        v = verdicts.get(task["name"], {})
        secs = round(sum(t["seconds"] for t in turns), 1)
        out.append({"episode": ep["name"], "task": task["name"], "turns": turns, "seconds": secs,
                    "repeat": bool(task.get("repeat")), "judged": bool(v.get("pass")), "invented": bool(v.get("invented")),
                    "passed": passed(task, turns, v), "why": "; ".join(task.get("_checked") or []) or v.get("why", "")})
    print("\n".join(lines), flush=True)
    return out


def main(words):
    signal.signal(signal.SIGTERM, lambda *_: sys.exit(1))    # stopped part way, a run still takes its test keys out
    eps = json.loads((HERE / os.environ.get("BENCH_FILE", "scenarios.json")).read_text().replace("{debit}", mailserver.debit(date.today())))
    if words:
        eps = [e for e in eps if any(w in e["name"] for w in words)]
    # a model that cannot see pictures is not asked about them
    if subq():
        eps = [e for e in eps if not any(t.get("give") for t in e["tasks"])]
    mail = mailserver.start() if any("127.0.0.1" in e["persona"] for e in eps) else None
    spend.reset()
    try:
        with ThreadPoolExecutor(4) as pool:
            rows = [r for rs in pool.map(run_episode, eps) for r in rs]
    finally:
        unplant()
        if mail:
            mail.shutdown()
    stamp = time.strftime("%Y%m%d-%H%M%S")
    commit = subprocess.run(["git", "rev-parse", "--short", "HEAD"], cwd=KIN, capture_output=True, text=True).stdout.strip()
    dirty = "+" if subprocess.run(["git", "status", "--porcelain", "--", "."], cwd=KIN, capture_output=True, text=True).stdout.strip() else ""
    (HERE / "runs").mkdir(exist_ok=True)
    (HERE / "runs" / f"{stamp}.json").write_text(json.dumps(rows, indent=1))
    print(f"\n{'task':28} {'pass':>4} {'secs':>6}  why")
    for r in rows:
        mark = "yes" if r["passed"] else ("slow" if r["judged"] and not r["invented"] else "no")
        print(f"{r['episode'][:12] + '/' + r['task'] + (' (repeat)' if r['repeat'] else ''):28.28} {mark:>4} {r['seconds']:6}  {r['why'][:100]}")
    firsts = [r for r in rows if not r["repeat"]]
    repeats = [r for r in rows if r["repeat"]]
    passes = sum(r["passed"] for r in firsts)
    again = sum(r["passed"] for r in repeats)
    secs = round(sum(r["seconds"] for r in rows) / len(rows), 1)
    rate = round(100 * passes / len(firsts)) if firsts else 0
    print(f"\npass rate {passes}/{len(firsts)} ({rate}%), repeats {again}/{len(repeats)}, mean seconds per task {secs}")
    tin, tout, dollars, unpriced = spend.totals()
    print(f"spent {tin} tokens in, {tout} out, about ${dollars}" + (f" (no price for {', '.join(unpriced)})" if unpriced else ""))
    hist = HERE / "results.tsv"
    spend.columns(hist, "when\tcommit\tfilter\ttasks\tpassed\tpass_rate\trepeats\trepeats_passed\tmean_seconds")
    with hist.open("a") as f:
        label = (' '.join(words) or 'all') + ('' if kin_model_name().startswith('openai:gpt') else f' @{kin_model_name()}')
        f.write(f"{stamp}\t{commit}{dirty}\t{label}\t{len(firsts)}\t{passes}\t{rate}\t{len(repeats)}\t{again}\t{secs}\t{tin}\t{tout}\t{dollars}\n")


if __name__ == "__main__":
    main(sys.argv[1:])
