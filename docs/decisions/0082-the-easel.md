# 0082 the easel: one thing in view while it is changed

Status: accepted, 2026-12-24. Adds to ADR 0054 (work with), 0056 (in front), 0068 (paint) and 0081.

## Context

Changing a photo was a string of answers: each new picture took the place of the last, the photo they gave was gone from the
screen while kin worked, and the next ask could lose track of which one it was about. A text file was the same.

## Decision

- **A photo or a plain text file goes on the easel and stays there** while they ask for changes, until they put it away.
- **It goes up by itself** when one picture of theirs is painted from, or a text file they gave is edited, so nothing depends
  on the model choosing it. Asked only to work on something, the model shows it with `show_kind: easel`.
- **Every change is a version.** The one they gave is always kept, up to 20 in all. One pressed is in view again, and the next
  change is made from it. Held, a photo shows the one before.
- **What is up goes with every ask**: the version in view is the picture the model sees and changes, or the text it edits.
- **What kin says is one line at its foot**; a longer answer stands over it.
- **Saving writes the version in view as a new file** to Downloads, under its own name and kind: asked for, pressed (Save, at the
  foot once there is a change) or Cmd S. The one they gave is never written over.
- **Photos and plain text only.** Any other file is worked on in its own app: as it is handed over kin asks, beside it, "Want to
  edit this together in Word?", and a yes opens the file there with the two side by side. kin finds it by name and size through
  Spotlight, as the page is not told where a file came from; not found, nothing is asked. PDFs are not asked about.
- **A picture is only ever shown to a model that sees.** When the model kin runs on cannot, that one step goes to one of the
  same provider's that can. With none, kin is told it cannot see it, so it says so and does not guess.

## Left out

Word, Pages and spreadsheets in kin itself; drawing on the photo by hand; writing over the file they gave.
Photos are kept at 1600 points on the long side, as before, so a saved change is no larger than the painter makes it.
