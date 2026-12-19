# 0029 The screen widens

Status: accepted; pins built, as widgets, learned and kept fresh (2026-12-18); spreads and the whole screen not yet (docs/morning.html shows them)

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
4. **cues**: what the conversation is about, and the kept cues, down the left edge (ADR 0025)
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
9. **The surface.** The app that has kin's attention takes over the whole screen, edge to edge: the room itself eases
   into the app's shade, and back as the screen narrows. Never a window, frame or box, for an app, a pin or a spread.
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
  the four ways in an answer, one of a spread's parts, the whole screen. The same thing moves between them without being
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

## Pins, as built (2026-12-18)

- A pin comes when the person asks to keep something in view ("keep the weather up", "pin my design review"): the
  step's `pin` field gives a word for it and either `on`, one of their own things, or `ask`, the words that look it
  up in the world, with its `value` and `line` as they are now. `unpin` takes one down by its word. At most 4.
- A pin on their own thing is drawn from the store each time, so it is always as the thing is (an event's time
  over its name, how many are left on a list). No model call.
- A pin from the world is **kept fresh**: once it is 15 minutes old and kin is open, the page looks it up again in a
  quiet lane of its own (an `away` document taking steps like an offshoot, with `Thread.pin` set). That turn only
  looks (search, read, fetch, find, use), answers with the pin's fresh value and line, leaves no trail and teaches no
  habit. Nothing shows but the pin breathing while it looks.
- Pins are in every step's prompt (listed Pinned), so "is it still raining" can use one and "take the weather down"
  knows which.
- Learned pins: on opening, a habit that only reads, asked for at about this hour at least three times, not pinned
  and never offered, is offered as a pin in one line, decided with no model. The offer is a turn of the
  conversation, so "yes" pins it; it is marked on the habit so it is never offered again.
- Spots: pins keep the order they came in and never shuffle; past the room (eight places: small one, medium two,
  large four) the oldest go, never the newest.
- A timer pin keeps an event at its end with `remind: 0`, so the keeper tells them it is up even when kin is
  closed; the event goes when the pin goes.
- Tapped, a pin with a link opens it, and one on their own thing is cued in the conversation.

### Pins like widgets (2026-12-18)

- A pin has a **size**, small, medium or large, like a widget: one place, a row, or two rows of a two-place column
  down the right edge. Rule 9 holds: no box, fill or rim; space does the work.
- A pin has a **picture**: an **icon** the model names from kin's drawn set (`ui/icons.js`, names in `pin_icons()`:
  sun, rain, match, calendar, timer...), named again when how it looks changes on a fresh look (sun to rain), so the
  same pin always looks the same and sits with the type. Only when nothing in the set fits does the model draw its own
  SVG. That is the one place the model writes markup for the screen, so it is
  kept narrow: the picture is kept only if it is a whole SVG with no script, handler, embedded page, image or outside
  address (`safe_svg`), and the page shows it as an image, where nothing runs and nothing is fetched. It may animate
  (a stopwatch's hand). It is a line icon in thin strokes of `currentColor`, which the page draws in kin's ink; it
  is never in colour, and the page shows it without colour even if the model gives some.
- A pin may keep the web page it comes from (`link`), opened when tapped, and a timer or countdown keeps `until`,
  which the page counts down to each second with no model call.
