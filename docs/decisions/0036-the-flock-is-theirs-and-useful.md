# 0036 The flock is theirs to shape, and it shows where things are

## Context

The flock moves with kin's feeling and with what kin is doing. Some people want it quieter, smaller or gone; others
want to tell it to calm down or liven up. And a flock that only decorates is wasted: it can show someone where
things are on their screen better than words can.

## Decision

- How much of the flock shows (opacity, 0 to 100, 0 is off) and how big it is (small, medium, standard, large) are
  the person's: by asking, or in the settings, the same either way.
- Its temper is the model's to set when they ask ("calm down", "cheer up", "hide", "liven up"): `flock` with
  `pace` (0.2 to 3), `wide` (0.5 to 2), `bend` (0.5 to 2), `hide` (tucked small and faint), `reset`. It lies over
  the feeling (ADR 0028), which still moves it. Vow makes it safe (`flock_of`); the page holds the settings and keeps
  them (`set_flock`, kind `flock`, kept across a forget); they come back with `feeling()` as kin opens.
- Asked where something is, the model sets `point`: a place (pins, cues, settings, voice, box, thread) or a pin or
  cue by its words, with `open` to pull it open. The flock flies there and swarms round it (a pin or cue round its
  icon, so its words stay clear), the thing shows its peek, then the flock goes back to open space. A new place is
  one line in `PLACES`, with its other names in `PLACE_WORDS`.
- A change of size is a slow swell (U and D in presence.js eased by `size()`); opacity fades over 1.4s.

## Consequences

The model can only shape the flock within these ranges and point at what is on the page; anything more is a new
place or a new part of `flock`, added the same way.
