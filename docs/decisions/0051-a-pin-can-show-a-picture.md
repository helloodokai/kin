# 0051 a pin can show a picture

## Context

A pin had only an icon from kin's set. For some readings a picture says it better: a record's cover, a film's poster.

## Decision

- **Only when they ask.** Every other pin keeps its thin icon, so the edge stays quiet.
- **The picture is of the reading.** It goes when the reading changes, and kin looks for the new one, once, after the new
  words are already up. Nothing says where to look: kin finds it with whatever it has (a search, a page, a public
  catalogue).
- **It is fetched before it is kept.** An address that does not answer with a picture is not kept, and kin is told so and
  looks somewhere else, once for each address that failed.
- **It takes the icon's place** at 32px, and stands above the words when the pin is opened. If it cannot be had the icon stays.
- **A moving one is still at rest**, on its first frame, and moves under the hand, held open or opened. Reduced motion
  keeps it still.
- **The first place a look read is the pin's source** when it shows a picture; the places after it were for the picture.
- **A time that only counts on is dropped from what a pin says** (how far through a track is), whatever the model writes:
  it would be wrong at the next look, and make every look a new reading with a picture to find. The decision model judges
  once for each pin whether its times are of that kind; a departure or a start stays.

## Consequences

A new reading on such a pin costs a few model steps instead of one. A picture that changes at the same address (a live
camera) is not fetched again until its address or the reading changes. Films are not shown in a pin.
