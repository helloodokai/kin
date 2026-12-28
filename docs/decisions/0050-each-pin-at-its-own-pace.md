# 0050 each pin is looked at at its own pace

## Context

Every pin from the world was looked up every 15 minutes, by a whole turn of kin's model. That is far too slow for what
is playing, needless for what changes once a day, and too dear to simply do more often.

## Decision

- **kin sets each pin's pace**, when it pins it or first looks: how far behind it may fall before it is wrong, from every 10 seconds
  (something live) through a minute (a price) and five (the news) to hours. They can ask for more or less often. Clocks
  and timers are kept right by the screen and never looked up.
- **A look goes straight to the source.** A pin whose reading came from one plain page, one app's window, or one ability
  that needs no yes, remembers it and a fingerprint of what was there. The same again: the reading stands, with no model, nothing stored and
  no line in the record. Changed: kin's model words what came back, in one step.
- **A look may use anything kin has that only reads**: a page, an ability, or any open app. An app's window is read as
  text where it is: nothing comes forward, no picture is taken, nothing is kept. Clock times ticking by in it are not a
  change, unless the pin shows one. Before, a pin's look could not see an app at all.
- **A pin kin cannot read is said to be so, and kin works out a way**, asked in words or by a press on the open pin: an app
  that shows it, an ability it has, or one it grows. No kind of pin is built in.
- **A look is kin's own work, never something they said** (added for 0.54.2). It asks in the pin's words, and came in by the
  same way as what they type, so each look also asked what they had meant by it and whether they had told kin anything about themselves:
  four calls to a model, every 10 seconds for what is playing, with nothing new there. It has a way in of its own now.
- **Its words are gone over every 15 minutes even so**, as "clearing by 10" stops being true with nothing changing.
- **With no one source, a minute is the quickest**, since each look is the model finding it afresh.
- **A pin never looked at is looked at at once**, so what kin said when it pinned it, perhaps a guess, does not stay.
- **It is quiet.** A pin keeping its pace does not breathe; only a new reading shows. Nothing is looked at while kin is
  out of sight or on their work, and one that came back with nothing rests a minute, then
  twice as long each time (at most five minutes for something live, half an hour for the rest), until it has something,
  they ask, or the network comes back. The pages a pin is read from go once it is read.
- **A job's number is kin's own.** Vow reuses a stream's number as soon as it ends, and counts requests separately, so
  with many looks at once one piece of work could be given another's reply. Each job now has a number never used again.

## Consequences

A source that differs every time (a page with the time in it) still costs a model step a look. A pin set to 10 seconds
can be a few seconds later than that when others are being looked at.
