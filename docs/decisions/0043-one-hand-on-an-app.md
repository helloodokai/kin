# 0043 One hand on an app

Status: accepted, 2026-12-22

## Context

Asked for something like two documentaries they had seen on BBC iPlayer, kin went off to look in Chrome. The person
then said "Update the request: ... only things I have not watched before". That started a second offshoot with the same
job, and the two took turns in the same Chrome window, each moving the page before the other could press what it had
just read. Neither could finish. Two checks made it worse: "on BBC iPlayer" was taken as where to work though it only said
where they had watched, and answers were refused because the suggestion did not show in the browser.

## Decision

- **A change joins the work.** What they say while an offshoot is working is held against what it is doing. If it
  changes that work, the offshoot comes home still working and goes on with both, keeping what it found. The decision
  model judges it, not phrases. Work that is done, or was left behind by a kin that was closed, is never joined.
- **One hand on an app.** Work that acts in an app, or reads it, has it in hand until it is done or has not touched it
  for a minute. Other work that needs the app waits and says so, then looks afresh: what it meant to press was in a
  window that has since moved. Work in different apps goes on side by side.
- **The done check hears the answer.** What had to happen in the app is judged by the app; what they asked to be told is
  judged by what kin is about to say.
- **Naming a place is not asking for it.** Whether they want the work done in an app they named is the model's to
  judge.
- **A part that is not there is not pressed again** until something in the window has changed. A name given as the list
  shows it ("link: TraumaZone") is pressed as its name.
- **A change to their own conversation's work joins it too.** "Update that: it has to be about the sea", said while kin
  waits for their yes, keeps the place and the ask it changes. Said of an answer on the screen, it changes that answer,
  not something kin keeps about them.
- **The app is the proof.** How the app stands now, read afresh, goes in the record a reply is held against (ADR 0040),
  so a true reply is not taken back because the record was cut short.
- **Reading the app they named is working there.** Whether a look was enough is judged by what the app shows, so a right
  answer is not turned down for want of a press.
- **Only the front window's parts.** An app with several windows gives the parts of all of them but the text of one;
  kin keeps to the one it reads.
- **Whose it is, they say.** When a site asks who is using it, kin presses theirs only if it knows which that is, and
  asks if not. It never presses an advert as the thing they asked it to find.

## Consequences

- One more quick decision when they speak while offshoots are working, one for each.
- A short ask that needs a busy app no longer waits behind the longer work there: what they asked last goes
  first (ADR 0011).
- The everyday jobs (`journeys/everyday.json`) are ten asks run live in the person's own apps before a release. They
  catch what replays cannot: the first run found three of ten failing with every test green.
