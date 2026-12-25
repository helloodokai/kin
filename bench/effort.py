"""Would a level of thinking chosen for each request do better than one level for all of them?

Every task in effort.json is asked of a fresh kin at each level the model has, several times. What a chooser would have done is then
read off those same runs: it picks a level for each task, and gets what that level got. So any number of choosers are
compared on the same answers, beside every fixed level, the best any chooser could do, and a chooser that picks as
often as this one but at random. Whether an answer is right is told by code: the words on the screen and what is kept.

  python3 effort.py run MODEL TIMES [words]   # e.g. ollama-cloud:gpt-oss:120b 3; adds to runs/effort-MODEL.jsonl
  python3 effort.py choose MODEL [TIMES]      # each chooser's levels, kept in runs/effort-picks.jsonl
  python3 effort.py score                     # the tables
Needs OLLAMA_API_KEY and SUBQ_API_KEY, and VOWC to run.
"""
import json, os, random, re, sqlite3, statistics, sys, time, urllib.error, urllib.request
from collections import defaultdict
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

HERE = Path(__file__).resolve().parent
RUNS = HERE / "runs"
LEVELS = ["low", "medium", "high", "max"]     # least first; each model has its own of these (ADR 0084)
CLOCK = {"now": "2026-12-25T11:00", "day": "Friday", "where": "Europe/London, en-GB"}
NOT_ANSWERED = ("answering just now", "too busy to answer", "did not answer")   # what kin says when its model never replied
TASKS = json.loads((HERE / "effort.json").read_text())


def kept(path):
    return [json.loads(line) for line in path.read_text().splitlines()] if path.exists() else []


def one(job):
    """One task at one level, on a kin of its own: whether it was right, how long it took and what it used."""
    from bench import screen_text, turn
    from doors import Doors
    model, task, level, n = job
    # the small yes-or-no choices stay on one model at every level, so only the thinking differs
    kin = Doors({"VOW_MODEL": model, "VOW_MODEL_EXTRA": json.dumps({"reasoning_effort": level}), "VOW_MODEL_TIMEOUT": "240",
                 "VOW_DECIDE_MODEL": "subq-snap-1.3", "OPENAI_API_KEY": "none", "GEMINI_API_KEY": "none", "ANTHROPIC_API_KEY": "none"})
    row = {"model": model, "task": task["name"], "kind": task["kind"], "level": level, "n": n}
    try:
        kin.call("set_embed", choice="mac")
        kin.call("set_search", choice="ollama")
        if task.get("before"):
            turn(kin, {**CLOCK, "text": task["before"]})
        was, began = json.loads(kin.call("usage")), time.time()
        blocks, steps = turn(kin, {**CLOCK, "text": task["say"]})
        now, screen = json.loads(kin.call("usage")), screen_text(kin, blocks)
        db = sqlite3.connect(kin.dir / "kin.db")
        wrong = [w for w in task.get("want", []) if not re.search(w, screen, re.I)] + [s for s in task.get("store", []) if not db.execute(s).fetchone()[0]]
        db.close()
        busy = any(w in screen for w in NOT_ANSWERED)
        row |= {"right": not wrong and screen != "(nothing)", "busy": busy, "seconds": round(time.time() - began, 1), "steps": steps,
                "calls": now["calls"] - was["calls"], "in": now["in"] - was["in"], "out": now["out"] - was["out"], "wrong": wrong, "screen": screen[:900]}
    except Exception as e:
        row |= {"right": False, "busy": True, "failed": str(e)[:300]}
    finally:
        kin.close()
    return row


def levels(model):
    """the levels Ollama says a model has: one it does not have is taken without a word, and means something else"""
    req = urllib.request.Request("https://ollama.com/api/show", json.dumps({"model": model.removeprefix("ollama-cloud:")}).encode(), {"Authorization": "Bearer " + os.environ["OLLAMA_API_KEY"], "Content-Type": "application/json"})
    with urllib.request.urlopen(req, timeout=30) as got:
        has = json.load(got)["thinking"]["values"]
    return [level for level in LEVELS if level in has]


def run(model, times, words):
    RUNS.mkdir(exist_ok=True)
    path = RUNS / f"effort-{model.replace(':', '-')}.jsonl"
    # one the service never answered says nothing of the level, so it is asked again
    done = {(r["task"], r["level"], r["n"]) for r in kept(path) if not r["busy"]}
    has = levels(model)
    jobs = [(model, t, level, n) for n in range(times) for t in TASKS for level in has
            if (t["name"], level, n) not in done and (not words or any(w in (t["name"], t["kind"]) for w in words))]
    random.Random(1).shuffle(jobs)     # so a slow spell of the service falls on every level alike
    with ThreadPoolExecutor(int(os.environ.get("AT_ONCE", "6"))) as pool, path.open("a") as f:
        for r in pool.map(one, jobs):
            f.write(json.dumps(r) + "\n")
            f.flush()
    print("done", len(jobs), flush=True)


# ---- choosers ----

ASK = """You choose how hard an assistant's model should think before it answers, for this one request.
low: it can be answered or done straight off: a fact, a greeting, a reminder, a list, one sum, a simple change, a few such things at once.
medium: some care is needed: several rules or dates to hold together, a comparison, a plan with a few parts.
high: it must be worked out: options weighed against each other, a puzzle or a proof, the best of many arrangements, counting with care, a mistake that would be easy to make and hard to see.
Thinking costs time and money, so choose the lowest that would get it right."""
DECISIONS = {"subq-snap-1.3": ("https://api.subq.ai/v1/systemone", "SUBQ_API_KEY")}   # small models that only choose, as kin's own quick choices are made


def request(model, user, effort):
    """the call that puts the question to a model, and how its answer is read"""
    if model in DECISIONS:
        url, key = DECISIONS[model]
        head, _, rest = ASK.partition("\nlow: ")
        low, medium, high, last = ("low: " + rest).split("\n")
        body = {"model": model, "state": user, "questions": {"q": {"type": "choice", "instructions": f"{head} {last}", "criteria": {x.split(": ", 1)[0]: x.split(": ", 1)[1] for x in (low, medium, high)}}}}
        return url, key, body, lambda d: (d["answers"]["q"]["choice"], 0)
    body = {"model": model, "reasoning_effort": effort, "messages": [{"role": "system", "content": ASK + "\nReply with one word: low, medium or high."}, {"role": "user", "content": user}]}
    return "https://ollama.com/v1/chat/completions", "OLLAMA_API_KEY", body, lambda d: (d["choices"][0]["message"]["content"], d["usage"]["completion_tokens"])


def chat(model, user, effort):
    url, key, body, read = request(model, user, effort)
    for i in range(4):
        try:
            began = time.time()
            r = urllib.request.Request(url, json.dumps(body).encode(), {"Authorization": "Bearer " + os.environ[key], "Content-Type": "application/json", "User-Agent": "kin-bench"})
            with urllib.request.urlopen(r, timeout=60) as got:
                said, out = read(json.load(got))
            m = re.search(r"\b(low|medium|high)\b", said.lower())
            if m:
                return {"level": m[1], "seconds": round(time.time() - began, 2), "out": out}
            last = said
        except urllib.error.HTTPError as e:
            last = f"{e.code} {e.read()[:200]}"
        except Exception as e:
            last = e
        time.sleep(2 * (i + 1))
    raise RuntimeError(f"no choice came: {last}")


def choose(model, times):
    """a chooser is a model asked the one question, without thinking; it sees what they said, and what was said before it"""
    def pick(job):
        t, n = job
        before = f"Just before, they said: {t['before']}\n" if t.get("before") else ""
        return {"chooser": model, "task": t["name"], "n": n, **chat(model, f"{before}They said: {t['say']}", "none")}
    path = RUNS / "effort-picks.jsonl"
    with ThreadPoolExecutor(6) as pool, path.open("a") as f:
        for r in pool.map(pick, [(t, n) for t in TASKS for n in range(times)]):
            f.write(json.dumps(r) + "\n")


# ---- the tables ----

def cells(rows):
    """each task at each level, over its times: how often it was right, its seconds and the tokens written"""
    by = defaultdict(list)
    for r in rows:
        if not r["busy"]:
            by[r["task"], r["level"]].append(r)
    return {k: {"right": statistics.mean(r["right"] for r in v), "seconds": statistics.mean(r["seconds"] for r in v), "out": statistics.mean(r["out"] for r in v), "in": statistics.mean(r["in"] for r in v), "n": len(v)}
            for k, v in by.items()}


def total(c, picks):
    """what a choice of levels comes to: {task: {level: share of the time it is chosen}}"""
    add = lambda what: sum(share * c[t, level][what] for t, levels in picks.items() for level, share in levels.items()) / len(picks)
    return {w: add(w) for w in ("right", "seconds", "out", "in")}


def spread(rows, picks, against=None, draws=2000):
    """how sure the share right is (or its lead over another choice): tasks and their answers drawn again and again"""
    by = defaultdict(list)
    for r in rows:
        if not r["busy"]:
            by[r["task"], r["level"]].append(r["right"])
    rnd, out, tasks = random.Random(3), [], list(picks)
    for _ in range(draws):
        s = 0
        for t in rnd.choices(tasks, k=len(tasks)):
            seen = {level: statistics.mean(rnd.choices(by[t, level], k=len(by[t, level]))) for level in LEVELS if (t, level) in by}
            s += sum(x * seen[level] for level, x in picks[t].items()) - (sum(x * seen[level] for level, x in against[t].items()) if against else 0)
        out.append(s / len(tasks))
    out.sort()
    return out[int(draws * .05)], out[int(draws * .95)]


def score():
    picked = defaultdict(lambda: defaultdict(list))
    for p in kept(RUNS / "effort-picks.jsonl"):
        picked[p["chooser"]][p["task"]].append(p)
    for path in sorted(RUNS.glob("effort-ollama*.jsonl")):
        rows = kept(path)
        c = cells(rows)
        has = [level for level in LEVELS if any(r["level"] == level for r in rows)]
        as_has = lambda level: level if level in has else "high"     # medium, on a model with none
        tasks = [t for t in TASKS if all((t["name"], level) in c for level in has)]
        kinds = {t["name"]: t["kind"] for t in tasks}
        fixed = {level: {t: {level: 1} for t in kinds} for level in has}
        # the best any chooser could do: the level most often right, and the cheapest of those
        best = {t: {min(has, key=lambda level: (-c[t, level]["right"], c[t, level]["out"])): 1} for t in kinds}
        arms = {**{f"always {level}": p for level, p in fixed.items()}}
        extra = {}
        for name, by in picked.items():
            if any(t not in by for t in kinds):     # it did not get through them all
                continue
            p = {t: {level: sum(as_has(x["level"]) == level for x in by[t]) / len(by[t]) for level in has if any(as_has(x["level"]) == level for x in by[t])} for t in kinds}
            arms[f"auto, by {name}"] = p
            extra[f"auto, by {name}"] = statistics.median(x["seconds"] for v in by.values() for x in v)
            mix = {level: sum(x.get(level, 0) for x in p.values()) / len(p) for level in has}
            arms[f"  as often as {name}, at random"] = {t: mix for t in kinds}
        arms["best possible"] = best
        print(f"\n== {path.stem[7:]}: {len(tasks)} tasks, {sum(not r['busy'] for r in rows)} answers ({sum(r['busy'] for r in rows)} never came)")
        print(f"{'':34}{'right':>6} {'90% range':>11}{'secs':>7}{'written':>9}{'read':>8}   plain several hard   over always high")
        for name, p in arms.items():
            a, lo_hi = total(c, p), spread(rows, p)
            per = [total(c, {t: v for t, v in p.items() if kinds[t] == k})["right"] for k in ("plain", "several", "hard")]
            lead = spread(rows, p, fixed["high"])
            print(f"{name[:34]:34}{a['right']:6.0%} {lo_hi[0]:5.0%}-{lo_hi[1]:<5.0%}{a['seconds'] + extra.get(name, 0):7.1f}{a['out']:9.0f}{a['in']:8.0f}   " + "  ".join(f"{x:4.0%}" for x in per) + f"   {lead[0]:+.0%} to {lead[1]:+.0%}")
        print("where the level matters: " + "; ".join(f"{t} " + "/".join(f"{c[t, level]['right']:.0%}" for level in has) for t in kinds if len({c[t, level]["right"] for level in has}) > 1))


if __name__ == "__main__":
    what, *a = sys.argv[1:] or ["score"]
    if what == "run":
        run(a[0], int(a[1]), a[2:])
    elif what == "choose":
        choose(a[0], int(a[1]) if a[1:] else 3)
    else:
        score()
