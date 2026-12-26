# 0049 the composer keeps up, and puts slips right

## Context

The composer was shut while kin worked, so for most of a talk a key did nothing. The caret moved a frame late, and on a
held arrow not until the key was let go. A slip in the words went to kin as it was typed.

## Decision

- **The composer is always open.** Typing while kin works takes the line at once; the words handed over give way. Sent,
  the new request is taken in the same frame: the work in hand goes off as an offshoot, or, if it had just finished, its
  answer waits a moment and is shown with the next one. No answer is lost.
- **Each key is felt.** The caret is under the next letter in the same frame (ADR 0089), and follows a held arrow. What kin
  guesses stands above the line and never in it, so it never reads as typed, and goes at the first letter; only "work
  with" the app they were just in is offered as they type it.
- **Two thirds of a second after a change, plain slips are put right**, once: the same line is never looked at twice,
  one look is out at a time, and a word put right and then written again stays. The word the caret is still in waits until
  1.4 seconds, as it may be half written. The old word dissolves off the new one where it stands,
  a hairline draws in under it, and an **undo** forms after the last letter. A press puts their own words back in the same frame, keeping whatever they
  typed since. Those words are theirs from then on (`word` documents) and never changed again.
- **macOS's own checker finds the slips, never a model.** The words are not sent yet, so they do not leave the Mac, and it
  answers in about a tenth of a second in the languages the Mac is set to. kin's sandbox cannot run it, so `kin-spell` does,
  run by grow.sh through `spelling/`, and the words left there are cleared as soon as they are read.
- **When it is not plain, it is left alone** (`put_right` in spelling.vow): a name, a word with a capital inside the line,
  an address or a file, a word that may only be unfinished, the names of their people, places and lists, and any short word
  that is not simply its own letters in another order. A wrong correction costs more than a missed one.

## Consequences

A slip that is itself a real word ("by milk") is not caught; kin's model reads through those as before. The check shares
the one line of calls to the Vow program, so while kin is mid-step it can come a little later than that.
