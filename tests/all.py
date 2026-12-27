"""Every test kin has, side by side: ./test.sh. Each part says how long it took; one that fails is run once more by itself,
and is told as failed either way unless it then passes, when it is told as shaky, so it is put right rather than waited on.

  ./test.sh                 # everything; must pass before a merge or a release
  ./test.sh changed         # only what the files changed since the last commit bear on: while working. The examples pass or
                            # fail the same, without trying each against deliberate changes to the code (200s)
  ./test.sh changed main    # the same for all that changed since main
  ./test.sh shows take      # these parts
"""
import fnmatch, os, subprocess, sys, time
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

HERE = Path(__file__).resolve().parent.parent
VOWC = os.environ.get("VOWC", "vowc")
AT_ONCE = max(3, (os.cpu_count() or 4) // 3)     # each is a kin, its window and a stand-in: more only make one another late

page = lambda name: ["python3", f"tests/{name}.py"]
LOOKS = ["ui/*", "journeys/*", "bench/doors.py", "tests/stand_in.py"]
# each part: what runs it, and the files it bears on besides its own; the longest first, so nothing long is left for last
PARTS = {
    "cases": (page("run"), ["*.vow", "tests/cases/*", "tests/cassettes/*", "tests/stand_in.py", "bench/doors.py"]),
    "examples": ([VOWC, "test", "main.vow"], ["*.vow", "main.cassette"]),
    **{f"setup {n}/4": ([*page("setup"), f"{n}/4"], ["*.vow", "tests/setup.py", *LOOKS]) for n in (1, 2, 3, 4)},
    "shows": (page("shows"), LOOKS),
    "colour": (page("colour"), LOOKS),
    "store": (page("store"), ["*.vow"]),
    "easel": (page("easel"), LOOKS),
    "space": (page("space"), LOOKS),
    "look": (page("look"), LOOKS),
    "take": (page("take"), LOOKS),
    "voice": (page("voice"), LOOKS),
    "echo": (page("echo"), LOOKS),
    "caret": (page("caret"), LOOKS),
    "pages": (page("pages"), ["*.vow", *LOOKS]),
    "keeper": ([VOWC, "test", "keeper/keeper.vow"], ["keeper/*", "*.vow"]),
    "first": (page("first"), ["*.vow", *LOOKS]),
    "mail": (page("mail"), ["*.vow", "bench/mailserver.py", "bench/doors.py", "bench/speed.py"]),
    "up": (page("up"), ["*.vow", "tests/stand_in.py"]),
}


def git(*a): return subprocess.run(["git", *a], cwd=HERE, capture_output=True, text=True).stdout.split("\n")


def concerned(files):
    """the parts these files bear on"""
    return [n for n, (_, on) in PARTS.items() if any(f == f"tests/{n}.py" or any(fnmatch.fnmatch(f, g) for g in on) for f in files)]


def run(name):
    began = time.time()
    done = subprocess.run(PARTS[name][0], cwd=HERE, capture_output=True, text=True, stdin=subprocess.DEVNULL)
    said = [l for l in (done.stdout + done.stderr).split("\n") if l.strip()]
    return name, done.returncode == 0, said, time.time() - began


def told(name, ok, said, took):
    lines = said[-1:] if ok else [l for l in said if not l.startswith(("ok ", "PASS"))][-40:]
    print(f"{'ok  ' if ok else 'FAIL'} {name}  {took:.0f}s" + "".join(f"\n       {l}" for l in lines if not ok or "passed" in l), flush=True)


def main(asked):
    began = time.time()
    if asked[:1] == ["changed"]:
        PARTS["examples"][0].append("--quick")
        parts = concerned([f for f in git("diff", "--name-only", "origin/main" if asked[1:] == ["main"] else "HEAD") + git("ls-files", "--others", "--exclude-standard") if f])
    else: parts = [n for n in PARTS if n in asked or n.split()[0] in asked] if asked else list(PARTS)
    if not parts: return print("nothing here bears on a test") or 0
    if any("*.vow" in PARTS[p][1] for p in parts):
        errors = [l for l in subprocess.run([VOWC, "check", "main.vow"], cwd=HERE, capture_output=True, text=True).stdout.split("\n") if '"severity": "error"' in l]
        if errors: return print("\n".join(errors)) or 1
    if [VOWC] != ["vowc"]: os.environ["VOWC"] = VOWC
    sys.path.insert(0, str(HERE / "bench"))
    from doors import built
    built()     # once, before they start together
    with ThreadPoolExecutor(AT_ONCE) as pool:
        came = [f.result() for f in [pool.submit(lambda n: (lambda r: (told(*r), r)[1])(run(n)), n) for n in parts]]
    bad = []
    for name, ok, _, _ in came:
        if ok: continue
        again = run(name)
        if again[1]: print(f"shaky {name}: failed beside the others, passed by itself")
        else: told(*again); bad.append(name)
    print(f"{'failed: ' + ', '.join(bad) if bad else 'all passed'}  {time.time() - began:.0f}s")
    return 1 if bad else 0


if __name__ == "__main__": sys.exit(main(sys.argv[1:]))
