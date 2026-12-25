# 0040 A reply is held against what was done

Status: accepted, 2026-12-21

## Context

A model sometimes says it did what it did not ("I've kept it"), or only promises to ("Next I'll add Mum's birthday").
kin caught these with hand-written lists of phrases, which grew with every new wording, missed most others, and took
back true replies that happened to use a listed one: "tell me the right port and I'll try again" was refused as a
promise, and a true answer about a meeting was refused as a claim, so kin kept the meeting a second time.

## Decision

- **One judgement, no phrases.** Before a say, show or put stands, the decision model is given the evidence: what they
  asked, what kin had kept, what came of this ask's steps, what goes along with the reply, and the reply. It answers
  Fine, Promised or Claimed (`told()`). Only when it is sure (`TOLD_BAR`) is the reply taken back, with what was really
  done, and the model takes another step.
- A promise is taken back twice at most. A claim that is not so never stands.
- Exact checks stay in code: an action written as words, ids and kin's own workings.
- **Describing a thing is not making it.** A model now and then writes the brief of a make as its words, and they would
  stand: they claim nothing. So when a long reply comes and nothing was done, the decision model is also asked whether it
  only describes what they asked to have made (`only_words()`, `ONLY_WORDS_BAR`). If so kin is told nothing was made, and
  makes it; twice at most, as with a promise.
- **A thing kept is not the whole answer while a part is left.** A put may say what to tell them once it is kept,
  which ends the ask. Before it does, the model is asked whether a part of what they asked is still not done
  (`left_undone()`, `LEFT_BAR`); if so the thing stays kept and kin goes on to the next part. Its evidence is short on
  purpose: given the longer one it took kin's word for it.
  The question names the evidence as the proof, not the reply: "both done" with one of them missing is not done, and a
  plain "I couldn't do the other" is an answer.
  A say or a show after a change is asked the same.
- **What a reply passes over.** One that keeps and changes nothing is asked a last question (`slipped()`, `SLIP_BAR`): did it
  only say a plan back to them and keep nothing, or give a figure
  it worked out in its head? Or does it take its own answer back ("9:30... no wait, 3:30")? Then kin is told which, and does it; once at most, as the first miss of the ask. It is asked
  beside the others, so it adds no wait.
  It is asked too whether the reply speaks of a list or a plan that is nowhere to be seen, says kin cannot do what it
  can, or explains in words what they asked to see as a picture.
- **An old memory told as now.** Whether an answer given with nothing looked up states what may have changed since the
  model learned it (who won most recently, a price) is a question of its own (`from_memory()`), and turns first on what
  they asked: a model asked whether its own answer was a slip believes its answer.
- **Never going round.** Told again and again that a part is left, a nervous model makes up more to do. It is told no more
  once it only changes what this same ask had just kept, puts a thing again as it was, or has been told four times
  (`going_round()`); and what was done is told to it short and to its end (`done_short()`). A reply that only promises
  the rest never ends a job half done.
- **What was read is evidence.** The things kin was given to answer from, and what was said in this conversation, stand in
  the evidence with what is kept: without them a true answer about earlier was taken back until kin gave up.
- **A day of the month and its weekday are held against the calendar** (`misdated()`): only a mismatch the calendar finds is
  asked about, so a right date costs nothing.
- The diary kin is shown gives each thing's #id, and a removal names what went. Without the id kin could not forget a
  reminder it could see, and said it had.
- In the evidence a refused step kept nothing, so only its refusal is told.
- When the model cannot be asked, the reply stands.
- A diary line says whether kin will remind them, so what is said about a reminder can be true.

## Consequences

- Measured on 258 labelled replies (91 replayed from the conversation cases, 22 of those with the change taken away, 49
  written by hand, 96 written by GLM and not used to word the question; the bar was set on all of them): SubQ Snap took back 94 of 103 untrue replies
  and 1 of 155 true ones; the lists took back 39 and 7. The labels are ours.
- "Remind me at ten, and keep a note" was done in full in 16 live runs of 16 (one kept the note as a list); before
  `left_undone()`, tried in the app, kin set the reminder, promised the note and stopped.
- On asks of two or three parts, written by hand with a part taken away, the two judgements together catch 98 of 105
  left undone (88 before the question named the evidence). On the 33 not used to word it: 29, from 23.
- It costs one call a reply, two when the reply comes with a thing kept: about 0.2 s on SubQ Snap. With no SubQ key kin's own model is asked: about 0.9 s on
  GLM 5.3 flash, which catches as much but takes back a few more true replies.
- What it still misses is mostly a small claim beside a true one ("tucked in your notes", when it went on a list).
- `claims_done`, `promises_keeping`, `promises_going_on`, `promises_work` and `asks_keeping` are gone.
- The conversation cases ask the decision model kin ships with. `RECORD=fill` records only the calls with no answer yet.
