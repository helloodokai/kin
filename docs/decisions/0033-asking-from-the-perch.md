# 0033 Asking from the perch

## Context

Most of what someone wants help with is in the app they are in: an email to answer, a page to make sense of. Going to
kin's window to ask means leaving it, and then describing what kin could simply see.

## Decision

- The perch's drop-down is larger (380 by 560) and shows the window in front of them: a small picture of it, its app
  and title, and what kin saw them doing, every time it opens: the app and title at once (`perch_glance()`), the
  picture a moment after (`perch_picture()`). While the drop-down stays open the picture keeps up, about once a
  second, so it is the window as it is now; closed, kin looks at nothing. The picture is seen there and never kept.
- Under it is a line to ask on. An ask from the perch (`perch_ask()`) looks at that window at once, while it is still
  in front, and is worked by kin's window as its own ask (`perch_asked()`), with the picture and a note of which
  window it is. What kin says goes back to the perch (`perch_answered()`, `perch_answer()`).
- A short answer stays in the perch, with Copy, and Type it into the app, which types it where their cursor is on
  that one click and never sends. **Take it to kin** opens kin's window, where the whole of it already is, to carry on.
- Done lets the ask go (`perch_clear()`).

## Consequences

- No new turn machinery: the perch only hands an ask over and reads an answer back.
- kin's window works the ask even when hidden, so a long one is there to see when they take it to kin.
