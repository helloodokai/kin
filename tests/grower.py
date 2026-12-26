"""the helper loop beside kin (grow.sh), with the real kin-read built here and stand-ins for the rest: it starts on what kin
leaves at once, sleeps while there is nothing, works without kin-read too, and ends with kin, taking its own with it."""
import os, re, resource, shutil, signal, subprocess, sys, tempfile, time
from pathlib import Path

KIN = Path(__file__).resolve().parent.parent
if sys.platform != "darwin":
    sys.exit(0)
home = Path(tempfile.mkdtemp(prefix="kin-grower-"))
failed = []


def check(name, ok, got=""):
    print(f"{'ok  ' if ok else 'FAIL'} {name}" + ("" if ok else f": {got}"))
    if not ok:
        failed.append(name)


def until(ready, seconds=5):
    ends = time.time() + seconds
    while time.time() < ends:
        if ready():
            return True
        time.sleep(0.001)
    return False


def group(pid):
    """every process the loop started and has still going, by its group: what each is"""
    out = subprocess.run(["ps", "-A", "-o", "pgid=,command="], capture_output=True, text=True).stdout
    return [what for g, what in (line.split(None, 1) for line in out.splitlines()) if int(g) == pid]


def begun(reader):
    """the loop started as kin.sh starts it: by a parent that can be gone in an instant"""
    at = Path(tempfile.mkdtemp(prefix="loop-", dir=home))
    shutil.copy(KIN / "grow.sh", at)
    env = dict(os.environ, KIN_READ=str(reader), KIN_SEE="/usr/bin/true", KIN_SPELL="/bin/cat", KIN_UP="", HOME=str(at))
    parent = subprocess.Popen(["/bin/sh", "-c", "./grow.sh & wait"], cwd=at, env=env, start_new_session=True, stdin=subprocess.DEVNULL, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    until(lambda: (at / "folders/changes").exists())
    time.sleep(1)
    until(lambda: not any("--ready" in p for p in group(parent.pid)), 40)     # what it warms up as it opens ends by itself
    return at, parent


def spelled(at, words):
    """how long, in ms, from kin leaving words to be checked until the answer is there"""
    (at / "spelling/came").unlink(missing_ok=True)
    (at / "spelling/text").write_text(words)
    was = time.time()
    (at / "spelling/want").write_text("")
    came = until(lambda: (at / "spelling/came").exists() and (at / "spelling/came").read_text() == words)
    return (time.time() - was) * 1000 if came else 99999


try:
    listed = re.search(r"^  (clang .*) reader\.m (.*) -o ", (KIN / "run.sh").read_text(), re.M)
    subprocess.run([*listed[1].split(), "reader.m", *listed[2].split(), "-o", str(home / "kin-read")], cwd=KIN, check=True)

    at, parent = begun(home / "kin-read")
    took = sorted(spelled(at, f"word {n}") for n in range(15))
    check("what kin leaves is started on at once", took[7] < 60 and took[-1] < 1000, took)
    ability = at / "abilities/new_one"     # a folder made just now is watched too
    ability.mkdir(); time.sleep(0.3)
    (ability / "args").write_text("{}"); (ability / "bin").write_text("#!/bin/sh\ncat > /dev/null; echo done\n"); (ability / "bin").chmod(0o755)
    time.sleep(0.3); was = time.time(); (ability / "call").write_text("")
    ok = until(lambda: (ability / "answer").exists() and (ability / "answer").read_text() == "done\n")
    check("in a folder made since, too", ok and time.time() - was < 1, time.time() - was)
    parent.send_signal(signal.SIGKILL); parent.wait()
    check("kin gone in an instant, it goes too, and all it started", until(lambda: not group(parent.pid), 12), group(parent.pid))

    # what the loop and everything it ran asked of the Mac, from beginning to end, with nothing left for it
    was = resource.getrusage(resource.RUSAGE_CHILDREN)
    at, parent = begun(home / "kin-read"); time.sleep(10); os.killpg(parent.pid, signal.SIGTERM); parent.wait()
    now = resource.getrusage(resource.RUSAGE_CHILDREN)
    used = now.ru_utime + now.ru_stime - was.ru_utime - was.ru_stime
    check("with nothing to do it asks next to nothing of the Mac", used < 0.3, f"{used:.2f}s in 12")

    at, parent = begun("/nothing/here")
    check("without kin-read it still does what is left for it", max(spelled(at, f"word {n}") for n in range(3)) < 1500)
    os.killpg(parent.pid, signal.SIGTERM); parent.wait()
    check("told to stop, it stops", until(lambda: not group(parent.pid), 5), group(parent.pid))
finally:
    shutil.rmtree(home, ignore_errors=True)
sys.exit(1 if failed else 0)
