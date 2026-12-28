# 0044 Memory that stays true

Status: accepted, 2026-12-22

## Context

What kin knew about a person only ever grew. A made-up life of eighteen turns (`journeys/true.json`: a move, a split, a
new job, a trip that ends, a change of diet), run live, found old facts kept beside the new ones, a trip that never
ended, six facts told in one breath with none kept, and kin saying it had taken something off what it knew when it had
not. The model that answers was asked to keep facts as well, naming the one each corrects, and it often forgot: it has a
reply to write.

## Decision

- **Settling is its own work.** What the person types is also held against what kin knows about them, beside the answer,
  which never waits for it. One model call says what they told that is new, which facts it may bear on, and which people
  or places changed.
- **The decision model finds what went stale.** The model that writes is poor at spotting it: however it was asked, it
  missed about one change in seven, and it was quick to suppose (a steak for a brother's birthday was the end of being
  vegetarian). The decision model, asked of one fact at a time, told the two apart cleanly: over 437 pairs every real
  change scored 0.97 or more and nothing else more than 0.31. So the facts the first call names, and those nearest in
  meaning to what is new, are each put to it. What is new is put to it too: did they say this, or was it supposed?
- **Part of a fact can be so.** Only when something went stale, a second small call says what in it still is.
  "Vegetarian and dislikes coriander" loses its first half and keeps its second. The note kin keeps with a person or
  place they name is held to the same.
- **Forgetting is not settling.** Asked to forget something, kin asks for a yes first, as before; settling lets nothing
  go on those words. A fact the model replaces with nothing is one to forget, so it is asked about too.
- **Some things end.** A fact may have a last day (`until`). Once that is past, kin no longer knows it as so,
  and for a month says it is over, since the talk so far may still speak of it as now.
- **News of someone else leaves their own facts alone.** "My friend Priya is vegetarian" took "Eats meat again" from
  someone who does. A line that does not name the one the news is of is held only against what they told of themselves
  (`said_of()`).
- **What they told beats a guess.** A guess never replaces something they said.
- **If settling comes to nothing**, because it failed or found nothing, the facts the answer learned are kept as they
  were before this. A reply cut short is asked for once more first.

## Consequences

- One more model call for each new thing they type, two when something went stale. When they tell kin something, a few
  quick decisions follow (about a fifth of a second each), which other calls to kin wait behind.
- A fact changes a moment after the answer, so a question asked in the same second may still be answered from the old one.
- A fact let go is still an earlier copy, so undo brings it back, and the record says what went.
- Their words a forgotten or corrected fact came from go with it (`unquote()`), also from behind other facts told in the
  same breath.
- A note is looked at only when its person or place is named: Home's note can still say who it was shared with.
- Only what they type is settled. What kin sees while it watches changes nothing it was told.

## What kin cannot do is not a lesson

A note kin writes itself about how to do things ("learned") is about the world: an address that works, a site that refuses.
After one failed search kin could write that it cannot show some kind of thing, and that note then steered every ask that
shared a word with it. So each note is weighed once, before it is first gone by, and one about kin's own limits is let go
of. Telling the model to try anyway was tried first, and the note still won.
