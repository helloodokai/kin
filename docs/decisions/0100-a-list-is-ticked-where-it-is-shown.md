# 0100: A list is ticked where it is shown

27 December 2026. Accepted.

## What was wrong

kin put a packing list and said "a list you can tick off as you pack". There was nothing to press: a ticked thing looked
ticked, but only asking kin ticked it. As often as not the list was not there at all: put in one step and spoken of in
the next, it stayed in the store, and the words stood over an empty screen.

## Decision

- **A list of theirs in front of them is theirs to tick.** Each thing has a fine ring; a click, or space on it, fills
  the ring and strikes it through, and another takes that off. It shows at once and is kept meanwhile (`list_tick`); one
  that could not be kept goes back.
- **It is the same change as asking.** It goes through `replace_doc`, so it can be undone, is on the record, and
  "what's left?" is answered from it.
- **Lines read off a list are that list.** "What's left?" is answered in kin's words, but when every line of them is a
  thing on one of their lists, word for word, they can be ticked there too.
- **A list made in an ask is shown with the words the ask ends in**, however many steps it took.
- **A list in front of them stays when it is changed.** Asked to swap Thursday in a week of dinners, kin said it had, and
  the week was gone from the screen. What is changed while it stands there is shown again with the change on it. One that
  is not on the screen is changed in a word, as before.
- The last one ticked, the flock beats once, as it does when it is glad. Nothing is said.

## Consequences

- Nothing new is asked of a model, and the block only gains a `list` id.
- Two things written the same are ticked one at a time, the first not yet done first.
