"""A week with kin: one person, one store, the same routine every day and a few one-off asks.

Each thing the person wants starts with them opening kin at that time, as they would. What kin puts on the screen
unasked counts: if it already gives them what they want, it cost them nothing. Then they do what it takes (type,
fill a form, tap a mark kin offers) until they have it or give up.

The measure is effort for the routine, day by day: how many times the person had to act, how many characters
they typed, how long kin took. An interface that learns gets cheaper through the week; one that does not stays flat.

  python3 week.py          # the whole week, twice, judged on the mean
  python3 week.py 3 1      # the first 3 days, once
"""
import json, os, subprocess, sys, time
from datetime import date, timedelta
from pathlib import Path
from doors import Doors, KIN, kin_model_name
from models import ask_json
from bench import screen_text, turn, keep_secrets, unplant, PERSON_MODEL, BEFORE
import mailserver
import spend

HERE = Path(__file__).resolve().parent

PERSON = """You are a person using an assistant app called kin on your Mac. It is not a chat: each answer replaces the last.
About you: {persona}
It is {day} {at}. You just opened kin because you want: {goal}
When you type this, you say it the way you always do: "{says}" (vary it only if that did not work).
Reply as JSON: {{"done": true|false, "got": true|false, "says": "what you type next, or null", "form": {{"field": "value"}} or null, "tap": "a mark's label, or null"}}.
- If the screen already gives you what you want, set done and got true and do nothing else.
- If the screen offers MARKS and one is what you want, tap it (give its label) rather than typing.
- If the screen shows a FORM you are willing to fill in, answer with form (field names as given).
- A choice field whose options include "Other" takes your own answer as its value, never the word "Other".
- Set done true when you have what you wanted (got true) or would give up (got false)."""


def screen_of(doors, blocks):
    marks = [b for b in blocks if b.get("type") == "marks"]
    text = screen_text(doors, [b for b in blocks if b.get("type") != "marks"])
    if marks:
        text += "\nMARKS you can tap: " + " | ".join(m.get("label", "") for b in marks for m in b.get("marks") or [])
    return text if blocks else "(an empty screen: just the line to type in)"


def live(doors, persona, day, when, item, says, log):
    clock = {"now": f"{day.isoformat()}T{item['at']}", "day": day.strftime("%A")}
    t0 = time.time()
    blocks, _ = turn(doors, {"event": "opened", **clock})
    opened = [b for b in blocks if b.get("type") not in ("working",)]
    # the page shows marks under the line when it opens, if kin has any
    mk = doors.call("marks", now=clock["now"]) if "marks" in doors.tools else ""
    if mk:
        opened.append(json.loads(mk))
    secs = time.time() - t0
    acts, chars, got, history = 0, 0, False, []
    screen = screen_of(doors, opened)
    # what kin said or showed by itself; marks are offers, counted apart
    shown_unasked = any(b.get("type") != "marks" for b in opened)
    has_marks = any(b.get("type") == "marks" for b in opened)
    for _ in range(5):
        history.append(f"Screen:\n{screen}")
        p = ask_json(PERSON_MODEL, PERSON.format(persona=persona, day=clock["day"], at=item["at"], goal=item["goal"], says=says),
                     "\n\n".join(history) + "\n\nYour move?")
        if p.get("done"):
            got = bool(p.get("got"))
            break
        marks = {m.get("label"): m for b in opened for m in (b.get("marks") or []) if b.get("type") == "marks"}
        ask = next((b for b in opened if b.get("type") == "ask"), None)
        if p.get("tap") and p["tap"] in marks:
            inp = {"text": marks[p["tap"]].get("says", p["tap"]), "tapped": True}
        elif p.get("form") and ask:
            inp = {"title": ask.get("title", ""), "form": keep_secrets(doors, ask, p["form"])}
            chars += sum(len(str(v)) for v in p["form"].values())
        elif p.get("says"):
            inp = {"text": p["says"]}
            chars += len(p["says"])
        else:
            break
        acts += 1
        history.append(f"You: {json.dumps(inp)}")
        t0 = time.time()
        try:
            # the page tells kin when nothing was on screen, so it never assumes it is
            blocks, _ = turn(doors, {**inp, **clock, **({} if opened else {"blank": True})})
        except Exception as e:
            blocks = [{"type": "say", "text": f"(the app failed: {e})"}]
        secs += time.time() - t0
        opened = blocks
        screen = screen_of(doors, blocks)
    log(f"day {when} {item['at']} {item['name']:8} acts {acts} chars {chars:3} {secs:5.1f}s {'got' if got else 'MISSED'}"
        f"{' (on opening)' if acts == 0 and got else ''}")
    return {"day": when, "at": item["at"], "name": item["name"], "routine": item.get("routine", False), "acts": acts,
            "chars": chars, "seconds": round(secs, 1), "got": got, "unasked": shown_unasked, "free": acts == 0 and got,
            "marks": has_marks, "tapped": any('"tapped": true' in h for h in history), "transcript": history}


def week(plan, days):
    """One person's week on a fresh kin; the rows, one per thing they wanted."""
    start = date.fromisoformat(plan["start"])
    mailserver.STORE.__init__(start)   # the inbox as it was before the week
    doors = Doors()
    rows = []
    try:
        for n in range(1, days + 1):
            day = start + timedelta(days=n - 1)
            if str(n) in plan.get("mail", {}):
                BEFORE[plan["mail"][str(n)]]()
            items = [dict(r, routine=True) for r in plan["routine"]] + [o for o in plan["once"] if o["day"] == n]
            for item in sorted(items, key=lambda i: i["at"]):
                says = item.get("first", item["says"]) if n == 1 else item["says"]
                rows.append(live(doors, plan["persona"], day, n, item, says, lambda s: print(s, flush=True)))
    finally:
        doors.close()
        unplant()
    return rows


def main(days, times):
    """Weeks vary run to run, so a change is judged on the mean of several."""
    plan = json.loads((HERE / "week.json").read_text())
    mail = mailserver.start()
    try:
        weeks = []
        for i in range(times):
            print(f"-- week {i + 1} of {times}", flush=True)
            weeks.append(week(plan, days))
    finally:
        mail.shutdown()
    stamp = time.strftime("%Y%m%d-%H%M%S")
    (HERE / "runs").mkdir(exist_ok=True)
    (HERE / "runs" / f"week-{stamp}.json").write_text(json.dumps(weeks, indent=1))
    mean = lambda xs: round(sum(xs) / len(xs), 1) if xs else 0
    print(f"\n{'day':>3} {'acts':>5} {'chars':>6} {'secs':>6} {'got':>4} {'free':>5}   (routine, mean of {times})")
    for n in range(1, days + 1):
        r = [[x for x in w if x["day"] == n and x["routine"]] for w in weeks]
        print(f"{n:>3} {mean([sum(x['acts'] for x in d) for d in r]):>5} {mean([sum(x['chars'] for x in d) for d in r]):>6} "
              f"{mean([sum(x['seconds'] for x in d) for d in r]):>6} {mean([sum(x['got'] for x in d) for d in r]):>4} "
              f"{mean([sum(x['free'] for x in d) for d in r]):>5}")
    rows = [x for w in weeks for x in w]
    late = [[x for x in w if x["routine"] and x["day"] > days // 2] for w in weeks]
    late_days = days - days // 2
    late_chars = mean([sum(x["chars"] for x in l) / late_days for l in late])
    late_acts = mean([sum(x["acts"] for x in l) / late_days for l in late])
    routine = [x for x in rows if x["routine"]]
    shown = [x for x in rows if x["unasked"]]
    one_off = [x for x in rows if not x["routine"]]
    print(f"\nsecond half of the week, per day: {late_acts} acts, {late_chars} characters typed")
    print(f"routine got {sum(x['got'] for x in routine)}/{len(routine)}, ready on opening {sum(x['free'] for x in routine)}")
    print(f"shown unasked {len(shown)}, of which wanted {sum(x['free'] for x in shown)}")
    print(f"marks offered {sum(x['marks'] for x in rows)}, tapped {sum(x['tapped'] for x in rows)}")
    print(f"one-off asks got {sum(x['got'] for x in one_off)}/{len(one_off)}")
    commit = subprocess.run(["git", "rev-parse", "--short", "HEAD"], cwd=KIN, capture_output=True, text=True).stdout.strip()
    dirty = "+" if subprocess.run(["git", "status", "--porcelain", "--", "."], cwd=KIN, capture_output=True, text=True).stdout.strip() else ""
    tin, tout, dollars, unpriced = spend.totals()
    print(f"spent {tin} tokens in, {tout} out, about ${dollars}" + (f" (no price for {', '.join(unpriced)})" if unpriced else ""))
    hist = HERE / "week-mean.tsv"
    spend.columns(hist, "when\tcommit\tweeks\tdays\tlate_acts_per_day\tlate_chars_per_day\troutine_got\tready_on_opening\tunasked_shown\tunasked_wanted\tmarks_tapped\toneoff_got")
    with hist.open("a") as f:
        f.write(f"{stamp}\t{commit}{dirty}{'' if kin_model_name().startswith('openai:gpt') else ' @' + kin_model_name()}\t{times}\t{days}\t{late_acts}\t{late_chars}\t{sum(x['got'] for x in routine)}/{len(routine)}\t"
                f"{sum(x['free'] for x in routine)}\t{len(shown)}\t{sum(x['free'] for x in shown)}\t{sum(x['tapped'] for x in rows)}\t"
                f"{sum(x['got'] for x in one_off)}/{len(one_off)}\t{tin}\t{tout}\t{dollars}\n")


if __name__ == "__main__":
    main(int(sys.argv[1]) if len(sys.argv) > 1 else 7, int(sys.argv[2]) if len(sys.argv) > 2 else 2)
