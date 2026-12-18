# 0029 The screen widens

Status: accepted, not built yet (docs/morning.html shows it)

## Context

kin's screen has been a line and one answer in the middle. That is right for most moments and too little for some:
a morning wants a few live things in view, planning a trip wants several things side by side, a budget wants to be a
whole tool for an hour. Apps answer that with a fixed interface. kin should not have one: the interface is the
conversation, and it should last only as long as the outcome needs it, and learn how this person likes to work.

## Decision

The screen **widens** only as far as the moment needs and **narrows** back when it has passed. It can be at any of
these, and moves between them all day:

1. **nothing**: a blank screen and kin resting
2. **a line**: kin says something and it dissolves
3. **an answer**: a few blocks in the middle (say, ask, show), as now
4. **at hand**: what is kept, down the left edge (ADR 0025)
5. **pins**: small live things kin keeps in view because the person keeps wanting them (the 8am weather, the next
   train, a running total, a timer), down the right edge
6. **a spread**: a few things side by side for one task (the packing list, the bookings, a map)
7. **the whole screen**: an app or thing given the full window for as long as the work needs it (a budget, an editor,
   a film with its transcript), and given back after

Rules:

1. **Start from nothing.** Widen only as far as the moment needs; narrow back to blank when it is done.
2. **Form and dissolve, never pop.** Every part arrives out of blur and leaves into it (docs/look.html).
3. **The model chooses, the page draws.** Everything on screen is one of kin's **parts**, drawn by the page in kin's
   look: words, list, table, chart, form, picture, film, map, 3D object, timeline, editor, pin. The model picks parts
   and fills them from the store; it never writes HTML or script (ADR 0002). New parts come from the foundation, and
   kin can make apps for the rest.
4. **One focus.** However wide the screen, one thing is plainly the thing now; the rest steps back. A spread is one
   task laid out, not several. kin never covers what the person is working on unless they ask.
5. **Learned, not configured.** No layout settings. kin notices what the person does (always wants the calendar
   first, likes numbers as tables, sorts by amount) and keeps it as a habit with a **spot**; it says so in one soft
   line, and a word changes or drops it ("not in the mornings", "smaller"). Anything learned can be undone.
6. **Steady where it counts.** Once something has a spot it keeps it. Adapting never means shuffling.
7. **Data first.** A pin, spread or whole screen only shows what is in the store, so closing it loses nothing and it
   comes back as it was left.
8. **Quiet.** Pins stay faint until looked at. No badges, counts or nudges unless asked for.
9. **A surface for apps.** Pins, a spread's panes and the whole screen sit on a **surface**, a step lighter than kin's
   room, which forms as the screen widens and sinks back as it narrows. The thread, the line and the flock stay on the
   room outside it, so it is always plain where kin ends and the app begins.
10. **Always one way back.** Esc, or "put it away", narrows to blank.
11. **Instant when known.** A learned shape draws straight from the store with no model call; the model is only
    needed for something new.

### Media

Pictures, films, maps and 3D objects are parts like any other, and follow the same rules plus these:

- **Kept, then shown.** What a part shows comes through a door and is kept in the store first (a photo, a film's
  still, map tiles, a 3D file), so the page never reaches the network itself. Films still play in the **player**
  over kin's window; the page holds their still.
- **A still first.** Every medium arrives as a still: a picture, a film's frame, a map drawn once, a 3D object from
  one side. It becomes live (plays, pans, turns) when looked at or asked for, and goes still again when it steps
  back.
- **Colour is earned.** At rest a medium is muted, as the strip's pictures are now; colour comes back under the
  pointer or when it is the thing now.
- **The size it is given.** A medium takes the size of where it sits: a thumbnail in the strip or on the edge, one of
  the four ways in an answer, a pane in a spread, the whole screen. The same thing moves between them without being
  fetched again.
- **Maps** are drawn by the page from places in the store (a place has where it is), over plain muted tiles kept
  through a door. Only the places that matter are marked; no controls but a drag and a pinch.
- **3D objects** come from a file the person drops or kin fetches (glTF, USDZ), kept in the store, and are drawn by
  the page lit softly in kin's greys. They turn slowly when looked at and follow a drag. Scenes kin builds itself are
  apps (make), not a part.
- **Sound** (a voice note, music) is a part later, with the same still-first rule: a quiet line until played.

## Consequences

The screen gains a right edge for pins, and the look guide's "one axis" rule bends for spreads: a spread sits side by
side, centred as one. The prompt learns the parts and when each is worth it, and gains one field for a pin or a spot.
Habits and their shapes (docs/vocabulary.md) grow a spot. Maps need a tile source and 3D needs a WebGL part, both drawn only
from the store. Built in steps: pins first (the smallest real gain), then spreads, then the whole screen, then maps
and 3D.
