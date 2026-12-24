# 0032 kin is always watching, and helps in other apps on a yes

Status: accepted, 2026-12-19; revises ADR 0015; revised by ADR 0045 (looks are kept as observations, two days, and no longer cue) and by ADR 0072 (looks run in the background and offer nothing; a thought takes the offer's place)

## Context

ADR 0015 let kin look at the screen only when asked, and never control it. That keeps kin safe but makes it wait
to be told what is going on. A companion that understands what you are doing can jump in when it can help: the
reply you are stuck on, the meeting you are about to miss, the form that wants the address it already knows.
Vow gives kin what this needs: `windows()` and `screen_shot` to see, `notify` to speak up, a menu bar item
(`vow-menubar`), and `Control` to type and press keys in another app, which Vow allows only while that app is in
front, stops the moment the person touches the keyboard or mouse, and stops on Escape.

## Decision

- **kin is always watching while it runs.** It notes the front app and window as they change, and once a window has
  settled on something new it looks at it, as a look does (the front window of another app, never its own, at most
  1280 wide), and keeps one line of what the person is doing when it changes. A window is looked at again every 30
  seconds while it stays in front; nothing while paused or while kin is in front. Pictures are never kept: only the latest look, as before, and a day of those lines,
  which are what kin knows of what is on screen.
- **Kin's screen observes.** While the person works elsewhere, kin's own screen is quieter: the flock watches, the
  thread says what kin sees them doing, and each look cues what in view is theirs (a person, an event, a
  subject of their life) and, rarely, pins a fact they will want. When they come back it is ready, with any offer
  first among the composer's guesses.
- **The perch.** kin sits in the macOS menu bar, one icon, whenever it is watching, so the person always knows. Its
  drop-down says "Watching" and what kin thinks they are doing, has Pause (for an hour, or until they resume), and
  shows any offer.
- **Jumping in.** kin offers only when it can do one concrete thing now, for what is on screen, from what it
  knows (a person, an event, a note, a pin). The bar is high: one offer at a time, never the same twice, and
  rarely. An offer is a notification as Kin, one line, and waits in the perch; ignored, it fades. Saying no tells
  kin, so it offers less of that.
- **Help in other apps: offer beside, act on yes.** kin drafts beside the app, in the perch or kin's window: the
  words it would type, the button it would press. Nothing goes into another app until the person says yes to
  that one thing. Then kin brings the app forward and types under `Control`, where their cursor is. A yes covers one
  action, never a standing one. kin never presses send: the person sends it themselves. Pressing buttons comes
  later, under the same yes.

## Consequences

- vow.policy allows `Control`, with this ADR as the reason. macOS asks for Accessibility once, as it asks for
  Screen Recording.
- What is on screen goes to the model in use every few minutes while kin is watching. On a local model it never
  leaves the Mac; the person sees that kin is watching in the menu bar and can pause it there.
- Looks cost model calls all day, two a minute at most while one window stays in front. Lines are kept only when
  what they do changes.
- kin is no longer only what the person asks of it. Every offer must earn its interruption; the high bar, and
  learning from no, are what keep kin calm.
