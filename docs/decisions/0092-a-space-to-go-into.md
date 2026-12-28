# 0092: A space to go into

26 December 2026. Accepted. ADR 0093 took out what a model built, and what follows from it below: a space is only what is real.

## What was wrong

Some things are only understood by going round them or into them: a heart, a lock, a street, a dinosaur. kin could say it,
draw it flat with its flock, or make an app of it, which takes minutes and is a tool, not a thing you are shown.

## What is decided

- **A space** is something in three dimensions that kin's flock becomes. You turn it, go into it, walk in it, press its parts
  and ask about them, and ask for it to be different. It is kept as lines, one JSON object to a line, in a doc of kind `space`.
- **What is real is brought, never drawn.** kin's own step names the one real thing or place (`real`, `across`). The page
  fetches it at once, and only then is a model asked to take them round it, knowing what is named in it. Organs come from the
  Human Reference Atlas, museum pieces from the Smithsonian, places from open elevation tiles and OpenStreetMap. None needs a
  key. With nothing found, or nothing there to see (open sea), it is built instead.
- **What is not is written by the model**, a part a line, each taking shape as it arrives. Shapes are general: solids, tubes,
  lathes, sheets, what branches, stones, what flows. A number may be a sum of the time and of names given once. Sums are read by
  a small reader of their own (solids.js) and never run as code. Small slips (sums without quotes, two lines run together) are
  put right rather than lost.
- **Somewhere to be is stood in.** Their eyes are at eye height over the ground, what is set down on the ground rests on it,
  none of it lands where they stand, and more motes go to what is near.
- **It shows how it can be moved.** Once formed it moves a little by itself, and motes become an arrow for each way it goes,
  until they have done it. With less motion asked for, it keeps still.
- **A slow start is raced.** The same question to the same model starts in two seconds or thinks for forty. With nothing said in
  three seconds it is asked again beside the first, three at most; the first to speak is heard and the others are dropped.
  This can cost up to three calls for one.

## Tried and left out

Building organs freehand (not true enough), and showing a model its own picture to correct (it saw real faults and half
mended them).

## Measured

On an M3 Max: 59 to 60 frames a second, 0.3 to 2 ms to draw one. A real heart is up 0.6 s after it is asked for. With GLM 5.3,
from the asking, the first of it is usually seen in 7 to 17 s, and an imagined place is whole in about 20 to 30.

## A thing to turn is never a page

Asked for a real thing to spin or zoom into, a model may take it for an app to build. A page that would only be that is
turned back, and the true one is found; when there is no true one, it may be made after all.
