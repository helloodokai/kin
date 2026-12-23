# 0053 an answer is laid out

## Context

Every answer was one column 640 wide, whatever was in it, with most of the window empty around it. ADR 0029 meant the
screen to widen to a spread; nothing did.

## Decision

- **kin chooses, the page draws.** A say can carry `layout`: `two` or `three` parts level side by side, a `board` of four
  or more, or `main`, one part with the others small beside it. Each part starts with its own `##` name. Left out, it is
  a column, as most answers are. kin never writes HTML (ADR 0002).
- **As wide as what is in it.** Each says how much room it can use (`data-room`): a layout, a gathering, a table of many
  columns. It gets that, or all there is between the cues and the pins as they are now, held open ones too.
- **In the middle of the window,** moved off it only as far as the edges make it.
- **Nothing is covered.** A wide answer starts under the thread's line. While the hand is on a cue or a pin, or one
  is open, any answer, wide or not, dims and drops behind it where it stands; it is back as it was when they leave. A pin held
  open keeps room for its words at their widest, so a new reading never moves the answer.
- **Nothing moves as it forms.** The layout is known before the words, so each part starts in its place; when all are
  here they glide once to the middle.
- **Narrow, it is a column again.** The parts answer to the room they have, not the window (container queries). A board
  packs its parts up where the web view can (`grid-lanes`), else in rows.

## Consequences

Words still keep to about 640. When kin leaves the layout out, the answer reads as it always did.
