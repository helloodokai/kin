"""Does more thinking pay on long, hard work? Four programs to write (effort_long.py), each at every level, several times.

The model is asked directly, not through kin, so only the level differs. What it writes is run on hidden cases, sealed
off from the network, the disk and other programs; it is right when every case is.

  python3 effort_code.py ours                 # our own solutions through the same tests: all must be right
  python3 effort_code.py run MODEL TIMES      # an Ollama cloud model, e.g. glm-5.3 3; adds to runs/long-MODEL.jsonl
  python3 effort_code.py score
Needs OLLAMA_API_KEY to run.
"""
import inspect, json, os, random, re, statistics, subprocess, sys, tempfile, time, urllib.error, urllib.request
from collections import defaultdict
from concurrent.futures import ThreadPoolExecutor, as_completed
import effort_long
from effort import LEVELS, RUNS, kept, levels

SEALED = ["sandbox-exec", "-p", '(version 1)(allow default)(deny network*)(deny file-write*)(deny file-read* (subpath "/Users"))(deny process-fork)(deny mach-lookup)(deny appleevent-send)']
# reads the program and its cases, answers each within its time, and says which were right
HARNESS = '''
import json, signal, sys
job = json.load(sys.stdin)
def late(*_): raise TimeoutError
def same(a, b):
    if type(a) is not type(b): return False
    if isinstance(a, float): return abs(a - b) <= 1e-9 * max(1, abs(a), abs(b))
    if isinstance(a, list): return len(a) == len(b) and all(map(same, a, b))
    if isinstance(a, dict): return a.keys() == b.keys() and all(same(a[k], b[k]) for k in a)
    return a == b
signal.signal(signal.SIGALRM, late)
said, out = sys.stdout, []
sys.stdout = sys.stderr
space = {"__name__": "written"}
exec(compile(job["code"], "written", "exec"), space)
for args, want in job["cases"]:
    signal.alarm(job["seconds"])
    try: out.append(same(space[job["call"]](*args), want))
    except (Exception, RecursionError): out.append(False)
    finally: signal.alarm(0)
json.dump(out, said)
'''


def marked(problem, code):
    """how many hidden cases the program gets right, of how many, and why it could not be run"""
    cases = problem["cases"](random.Random(7))
    if re.search(problem.get("banned", r"(?!)"), code, re.M):
        return 0, len(cases), "used what it was told not to"
    try:
        r = subprocess.run([*SEALED, sys.executable, "-I", "-S", "-c", HARNESS], cwd=tempfile.gettempdir(), text=True, capture_output=True, timeout=240,
                           input=json.dumps({"code": code, "call": problem["call"], "cases": cases, "seconds": 15}), env={"PATH": "/usr/bin:/bin"})
        out = json.loads(r.stdout)
        return sum(out), len(out), ""
    except subprocess.TimeoutExpired:
        return 0, len(cases), "too slow"
    except ValueError:
        return 0, len(cases), (r.stderr.strip().splitlines() or ["nothing came back"])[-1][:200]


def asked(model, ask, level):
    body = json.dumps({"model": model, "reasoning_effort": level, "messages": [{"role": "user", "content": ask + "\n\nReply with one Python code block holding the whole program, using only the standard library."}]}).encode()
    for i in range(6):
        try:
            began = time.time()
            req = urllib.request.Request("https://ollama.com/v1/chat/completions", body, {"Authorization": "Bearer " + os.environ["OLLAMA_API_KEY"], "Content-Type": "application/json", "User-Agent": "kin-bench"})
            with urllib.request.urlopen(req, timeout=900) as got:
                d = json.load(got)
            c = d["choices"][0]
            return {"seconds": round(time.time() - began, 1), "in": d["usage"]["prompt_tokens"], "out": d["usage"]["completion_tokens"], "ended": c["finish_reason"], "said": c["message"]["content"] or ""}
        except urllib.error.HTTPError as e:
            last = f"{e.code} {e.read()[:150]}"
        except Exception as e:
            last = repr(e)[:200]
        time.sleep(5 * (i + 1))
    return {"failed": last}


def one(job):
    model, problem, level, n = job
    row = {"model": model, "task": problem["name"], "level": level, "n": n, **asked(model, problem["ask"], level)}
    if "failed" in row:
        return row | {"busy": True, "right": False}
    code = max(re.findall(r"```(?:python|py)?[ \t]*\n(.*?)```", row["said"], re.S) or [""], key=len)
    good, of, why = marked(problem, code)
    return row | {"busy": False, "right": good == of, "good": good, "of": of, "why": why}


def run(model, times):
    RUNS.mkdir(exist_ok=True)
    path = RUNS / f"long-{model.replace(':', '-')}.jsonl"
    done = {(r["task"], r["level"], r["n"]) for r in kept(path) if not r["busy"]}
    has = levels(model)
    jobs = [(model, p, level, n) for n in range(times) for p in effort_long.LONG for level in has if (p["name"], level, n) not in done]
    random.Random(1).shuffle(jobs)
    with ThreadPoolExecutor(int(os.environ.get("AT_ONCE", "4"))) as pool, path.open("a") as f:
        for came in as_completed([pool.submit(one, j) for j in jobs]):
            r = came.result()
            f.write(json.dumps(r) + "\n")
            f.flush()
            print(r["task"], r["level"], r.get("seconds"), r.get("out"), f"{r.get('good')}/{r.get('of')}", r.get("why") or r.get("failed", ""), flush=True)


def score():
    for path in sorted(RUNS.glob("long-*.jsonl")):
        by = defaultdict(list)
        for r in kept(path):
            if not r["busy"]:
                by[r["task"], r["level"]].append(r)
        names = [p["name"] for p in effort_long.LONG]
        print(f"\n== {path.stem[5:]}\n{'':8}{'all right':>10}{'cases':>8}{'secs':>7}{'written':>9}   " + "".join(f"{n:>26}" for n in names))
        for level in LEVELS:
            rows = [r for n in names for r in by[n, level]]
            if rows:
                mean = lambda what: statistics.mean(map(what, rows))
                each = "".join(f"{sum(r['right'] for r in v)}/{len(v)} right, {statistics.mean(r['good'] / r['of'] for r in v):.0%}, {statistics.mean(r['out'] for r in v):.0f}".rjust(26) if (v := by[n, level]) else " " * 26 for n in names)
                print(f"{level:8}{sum(r['right'] for r in rows):>6}/{len(rows):<3}{mean(lambda r: r['good'] / r['of']):8.0%}{mean(lambda r: r['seconds']):7.0f}{mean(lambda r: r['out']):9.0f}   {each}")


if __name__ == "__main__":
    what, *a = sys.argv[1:] or ["score"]
    if what == "run":
        run(a[0], int(a[1]))
    elif what == "ours":
        for p in effort_long.LONG:
            print(p["name"], *marked({**p, "banned": r"(?!)"}, inspect.getsource(effort_long)))
    else:
        score()
