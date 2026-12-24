# 0072: kin has thoughts of its own

Status: accepted. Takes the place of the offer made at a look (ADR 0032)
Scope: `think.vow`, `here.m`, `begin_glance()` and `end_glance()` in `watch.vow`, `may_think()` to `end_thought()` in
`main.vow`, `tellMind()` and `meet()` in `ui/kin.js`, `Formations.pair()`

## Context

kin saw a great deal and made nothing of it. Each look was on its own: it said what was on the screen and, at most, offered
something about that one window. The things worth saying are never in one window: the lunch being agreed in Mail and the
dentist in the diary, the quote in one app and the figure in another. And every look held kin up while the model answered,
and went on when nobody was there.

## Decision

- **A look goes by the window's own words** where macOS already lets kin read windows, else by a picture. It runs in the
  background, so kin is never held up. A window just as it was at the last look costs nothing. Watching never brings up
  macOS's question itself: reading starts once they have asked for something that needed it.
- **What it noticed bears on what they ask**, not only the last few minutes of it: the stretches of the two days that share
  the request's words go with it. "How is the release looking" is never answered with "which one?". When that window is
  gone, kin says so, says what it last saw there and when, and offers to open it; another window is never told as that one.
- **kin knows whether they are there**: how long since the Mac was touched, whether it is locked, whether something is
  playing. It hears no key. While they are away it neither looks nor thinks.
- **A thought** is what kin makes of what it noticed, put beside the diary, the cues and what it knows of them. It thinks
  at most every five minutes, when something new was noticed, and when they come back after twenty minutes or more.
- **Most thoughts are kin's alone and are not kept.** Always so for health, worries, money troubles, love, the hour, or how
  they spend their time.
- **Coming back is the moment.** A thought waits until they come to kin, on a clear screen: where they had got to, what
  comes next, what kin could do. Coming back to nothing in particular, kin says nothing.
- **Elsewhere kin keeps quiet.** While they are in another app its icon in the menu bar gains one mote, with no colour,
  sound or motion, and the thought waits in the perch, the first thing
  there; read there, it is not said again in kin. Only what would be costly
  to miss within the hour is a notification, never in quiet hours.
- **It is shown before it is said.** The flock parts into the two things that met, their few words under each, and flies
  together; the thought forms there. A key or a press goes straight past it.
- What it could do is the first guess in the composer. Nothing is done until they ask.
- **A look also says what kin could do in that window**: one short ask in the person's own words, resting on what the window
  says, or nothing. It costs no call of its own. It is only ever the grey line in the perch, and the first guess when they
  come to kin from there on a clear screen. Never about health, money troubles or private life, never what the window
  itself asks for, and it never decides their answer for them.

## Consequences

- A thought is said once, waits four hours at most, and is gone after two days, as what it came of is. Forgetting an
  observation forgets the thoughts that came of it.
- Window words go to the model in use, as pictures of windows did. On This Mac they never leave.
- A model that cannot see still watches, wherever windows can be read.
