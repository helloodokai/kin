# 0078 The ink can be theirs, and a colour asked for always takes

## Context

kin's colour is the person's to change by asking (ADR 0035), and one colour decides the rest. Two things were wrong.

- People had to push. A second model was asked "do they want kin itself to look different?" and its no was final and
  silent: the colour was dropped and kin's words went out as if it had changed. "Change your color to off white" could
  score 0.04. When the model described a colour but left the field out, nothing caught it. kin was not told what
  colour it is now, so it could say it was already there. And two words of colour ("dark green") were taken for a
  picture to draw, which skips the check on kin's words.
- People want to choose what kin is written in, too: "set ink red".

## Decision

- **Ink** is the colour of kin's words, icons and flock. It is worked out from kin's colour, near black or near white,
  and stays so until they ask for another by name (`ink`, #rrggbb), or for one that goes with the colour, which kin
  picks. A new background keeps the ink they chose; "ink back to normal" or a theme picked in the settings gives it
  back. Kept as kind `ink`, kept across a forget.
- The page moves a chosen ink only as far from the background as it takes to be read (4.5 to 1), and what was asked
  for is kept, so it is itself again on a background that suits it. Soft and line follow the ink; the accent follows
  the colour.
- The question is now the other way round: is it a mistake, did they plainly mean something else (a letter, a poster,
  a wall)? Only a sure yes (`NOT_LOOK_BAR`) stops it, and then kin is told why and carries on; never silently.
- kin is told its colour and ink on every step, and so is the check on its words, which now catches a reply that
  only names the look they asked for.
- Naming a colour is not asking for a drawing.

## Consequences

A wrong colour now and then, taken back in a word, instead of a right one that never comes.
