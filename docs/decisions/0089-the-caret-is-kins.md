# 0089 The caret is kin's, and says what the line can do

Status: accepted (adds to 0049 and 0088)
Scope: `ui/caret.js`, `ui/resting.js`, the arrows in `ui/kin.js`

## Context

The caret was a dot that glided after the letters, late when they typed fast, and breathed under their words. It said
nothing of whether kin was ready, and nothing on the screen told of Tab or the arrows. A guess was smaller than the line
and stood off its edge, with a dozen motes beside it that said nothing.

## Decision

- **The caret is a pinch of motes standing as one point**, exactly where the next letter goes, in the same frame, on any
  row of a long message.
- **It rests while the line is theirs.** Looked away from, it draws out into a faint line along the
  foot of the composer, which breathes and now and then plays, and shows where to come back to. It is the point again
  within a third of a second. It is drawn only while it changes, and what it plays comes more rarely the longer they are
  away: from every six seconds to once a minute. While kin works it is half its
  size and faint, and it springs back as kin finishes or they type.
- **It knocks what they send on its way**, and is back at the start of the line. The words go under the old answer and up
  its side, never across it.
- **One left edge.** A guess is the size of the line and starts where it does. Every mark hangs in the margin.
- **It tells a key by becoming its mark**: Tab, Up and Down, Left, a few words beside each, when a guess has stood a while.
  A key they have used is never told again, and none more than three times.
- **Up and Down are kin's ideas. Left and Right are what they said.** Left starts from an empty line; Right comes forward
  and ends at one. Meanwhile the caret is a pair of chevrons.
- **Held for 0.3 seconds, Left goes into the words** to change them. The arrows are then the caret's own until it is back at
  the end or the line is empty. Words they have changed are never swapped for others.

## Consequences

Going back is answered as Left is let go, since until then it may be a hold; the chevrons answer the press itself. Shift
and Up no longer brings back what they said.
