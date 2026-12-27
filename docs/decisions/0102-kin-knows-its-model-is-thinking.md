# 0102: kin knows whether its model is thinking, or not there

27 December 2026. Accepted.

## What was wrong

A model that thinks before it answers sends nothing kin can show, and neither does one whose line has gone dead. kin could
not tell the two apart, and said "Working out what you need" for both. After 25 seconds with no word it let go and asked
again without thinking, but only of a model that can be asked not to think. Several always think, and with those a dead
line was waited on for minutes.

## What is decided

- **kin looks in on every step that has no word yet, once a second.** The runtime says whether a model is at its thoughts,
  though never what they are.
- **It says which it is.** After 3 seconds of thinking: "Thinking it through". After 8 with nothing at all: "Waiting for the
  model". The time so far is counted from when they asked, not from when the words changed.
- **A model that is thinking is left to think**, for as long as one writing a page is, when it cannot be asked not to. How
  much it thinks is theirs to choose (ADR 0084).
- **One that is not there is let go after 25 seconds and asked afresh**, whether it can stop thinking or not.
- **A model on this Mac is the exception**: it reads the whole ask before it does anything, and says nothing meanwhile.
- **Asked how hard it is thinking, kin says what it is set to**, which it is told with the services it has (ADR 0081).
- **What an earlier kin was waiting for is over when a new one opens.** Its lines went with it, and asking after one of them
  ended the new kin a minute in.

## What it costs

One look a second while a step has no word yet, and nothing otherwise.
