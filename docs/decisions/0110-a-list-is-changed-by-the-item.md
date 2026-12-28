# 0110: A list is changed by the item

28 December 2026. Accepted.

## What was wrong

To tick one thing on a list, the model wrote the whole list out again. On one of three things nobody notices. On a packing list of forty it writes 1,200 to 1,900
characters, two or three seconds, before kin can say "ticked", and each of the other thirty-nine is a chance to lose one.

## What is decided

**The model writes only what changes, and code changes the list.** A put with a list's doc takes edits, one for each item: `{"old": "eggs", "done": true}` ticks it, `"new": ""`
takes it off, another `"new"` rewords it, no `"old"` adds it at the end, and `"first": true` has it at the top (`list_edited` in main.vow). An app's page and a note were changed this way already.

**The whole is made before anything looks at it.** `of_kept` turns the edits into the list as it will be, so every check, the record and what they can undo are as they were.

**An item is found by its words, and never guessed at.** Its very words, or the only one with them in it. When there is none, or two, nothing is changed and the model is asked for the whole list.
Edits are all of the list as it was, so two things can change places.

**An item can go beside another.** `"after": "balloons"` or `"before": "balloons"` puts it there, new or already on the list. Without that a model asked to "put paper cups after the balloons"
wrote `{"old": "balloons", "new": "paper cups", "first": true}`: the balloons were gone, and kin said the cups were just after them. In saved runs each `"first"` with an `"old"` and
another thing as `"new"` meant that place, never that swap, so code takes it so: the new one goes to the top and the old one stays. One that shares a word with what it was is a rewording.
One given a place that is on the list already is moved there, never on it twice. And edits with their list's number left out are to the list the action says its work is about, when it names just one.

**Edits win.** A model often writes some of the list beside them, or an empty one: what it says changes is what changes.

**One answer can change two lists.** "Move the bulbs to my shopping" is an edit of one and an edit, or the whole, of the other: each is kept as a thing of its own (`puts_in`).

Sorting a list, or putting it in groups, is still the whole of it written out.
