# 0035 kin's colour is theirs to change

Added to by ADR 0078: the ink can be theirs too, and how kin knows its own look was asked for.

## Context

kin has a light and a dark theme, picked in the settings. People want more than two: kin in green, in the colour of
the sea, in something warmer for the evening, or changing with how it feels. Asking is how everything else in kin
changes, so colour should be the same: no picker, no settings page, any colour at all.

## Decision

- One colour decides the rest. The model gives kin's background as `colour` (#rrggbb, any colour named, described
  or picked), `feeling` to let it follow how kin feels, or `default` to give it back to the theme. Vow checks it
  (`colour_choice`) and keeps it as kind `colour`, kept across a forget like the theme.
- The page draws everything from that one colour (`Paint` in ui/theme.js): an ink of the same hue that reads on it
  (light ink on a dark ground, dark on a light one), the soft grey and the line between the two, and an accent of
  the same hue. The grey is as near the background as it can be and still be read (4.5 to 1), however light or strong that
  background is, but always clearly quieter than the ink (0.47.0: it was one fixed mix, clear on black and faint on every light colour). The flock and the pins' icons read the ink, so they follow by themselves.
- `feeling` takes the hue of kin's feeling at the theme's own lightness, softly, so it is never muddy.
- Asked to show some colours, kin says a few words with `swatches` (4 to 8). A click on one is the pick: the room
  changes at once and Vow keeps it (`set_colour`), with no turn in between.
- A change is a 1.6s glide of all five colours at once (registered as CSS properties), never a cut. The last colour
  is painted before kin's first frame, so kin opens in its colour.
- Picking a theme in the settings gives the colour back to it.

## Consequences

The colour comes back with `feeling()` after each answer, so the page needs no new door to learn it. A swatch pick
skips the model; asking in words goes through it.
