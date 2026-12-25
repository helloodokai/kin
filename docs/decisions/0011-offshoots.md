# 0011: Offshoots: work that takes time goes on apart from the person

Status: accepted
Scope: `turn`, `send_away`, `come_home`, `away_gist`, `stop_away` in main.vow; `ui/kin.js`; the look

## Context

kin did one thing at a time: while it searched, read and worked something out, the person could only
wait. Learning a new ability (ADR 0010) and longer research take tens of seconds. The person should be able
to carry on, and see that the work is still going, without any interface for jobs or tasks.

## Decision

- Work that takes time MAY go off as an **offshoot**: when kin starts growing an ability, or its work has
  gone on past half a minute (it was six seconds, which sent ordinary answers away: those take kin 5 to 15), the page sends the thread away (`send_away`). The thread becomes an `away`
  document and the person's own thread starts empty; their line is free at once.
- The Vow app runs one page call at a time, and kin works one step per call, so no new concurrency is
  needed: the page runs the offshoot's steps (`turn` with `away`) and the person's own, and they take turns.
  For its one call, an offshoot's thread (and an ability it holds for growing) is swapped in as the
  thread, and swapped back out after, so nothing else in kin needs to know about it.
- On screen an offshoot is a small flock split from kin, working along the top edge in kin's own motions, with
  its line beside it. Done, it waits, breathing, with what it was about in ink. It **comes home**
  (`come_home`: its thread becomes the person's; what they were on is put away and can be come back to)
  by itself into an empty, quiet screen, or when they click it.
- The person can stop one with its cross (`stop_away`): it is dropped, the app it had in hand is free, and
  the person's own thread is told that work was not done, so kin never takes it for done.
- What they asked last goes first. Older work used to keep an app for as long as it had steps, so a newer ask
  waited behind it, and an offshoot waited without end. Now the person's own thread takes the app at once,
  only offshoots wait, and one that has waited about three minutes stops and says so.

- An offshoot tells its progress as kin's own work does, from the same news (`tellingOf` in kin.js): what it is doing,
  which part of a page it is at (`part_of_page`: its look, what is on it, how it works), how much is written, and how long
  it has all taken, one after another in its line. Its flock keeps time, a ring that fills once a minute round a turning
  ball. There is no share of the work done: kin cannot know how much is left, and never makes one up.

## Consequences

- The person can ask something quick while kin works on something long. Since ADR 0012 a step's model call no
  longer holds the app, so at worst they wait for an offshoot's web work.
- A sign-in inside an offshoot still waits on the Vow thread for the browser's answer, holding up the
  person's thread meanwhile.
- An offshoot lives in the page: if kin is closed mid-work, its `away` document is left behind unfinished.
