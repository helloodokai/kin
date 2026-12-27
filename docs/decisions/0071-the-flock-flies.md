# 0071: The flock flies

Status: accepted; revises ADR 0036 and 0058 in how the flock moves, not in what it says
Scope: `ui/murmuration.js`, `ui/presence.js`

## Context

The flock was drawn: each mote had a place in a moving picture, worked out by the page every frame. It was beautiful, but
prescribed. It repeated, felt nothing, and every mote cost the page time, so there could only be a few hundred.

## Decision

- **Each mote steers by its neighbours**, keeping with them, apart from them and turning as they turn. The body, its folds
  and its thin places come of that, so it is never twice the same. About five thousand motes, one in eight drawn as a bird
  and the rest as fine mist between them.
- **It runs on the graphics chip.** The page only says, each frame, where home is, how lively it is and what draws it.
- **A leader flies and the body trails it.** What kin is doing is a temper (how fast, how tight, how far), not a picture.
- **A shape is a place for each mote**, which it is drawn to and still breathes in, so a signal, a face, the cog or a ring
  is made of the same living flock.
- **It feels them.** A letter typed and a press go through it as a ripple from where they were.
- **It suits the Mac it is on.** It drops to fewer motes when frames come late, and gives them back if that was not why.
  Left alone for twelve seconds it draws less often.

## Consequences

- It needs WebGL2 with float textures, which every Mac kin runs on has. Without it there is no flock, and kin works.
- On the Mac it was made on, a frame costs the page 0.3 ms, where it was 0.6 to 1.5 (3 at rest).
- How it looks is judged by watching it in kin's window; a still says little.

## Since

A flock whose frames came late drew fewer, larger motes, and went on so until kin was opened again: one busy moment on the
Mac and its detail was gone. Now it has them back a step at a time once it has drawn easily, or rested, for ten seconds, and
waits twice as long each time that was too soon (`Presence.keeping()`).
- 27 December 2026: at rest its canvas is only as large as the room it moves in, and it flies slower at 20 frames a second
  while the window is not in front. Idle, kin takes 17% of one core where it took 28% (2566 by 1413, on the Mac it was
  made on).
- 27 December 2026: it is out of the whole column an answer will take from the first word, not only off the words so far.
