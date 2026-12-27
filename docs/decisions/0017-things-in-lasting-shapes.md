# 0017: The person's things in lasting shapes, linked, in a store that knows its version

Status: accepted
Scope: store.vow (schema versions, `links`), things.vow (the kinds and their shapes), the `put` action and door;
docs/foundation.md G1 to G5

## Context

kin keeps everything as documents: a kind and a text body, in one table. The kind is whatever the model chose
("table", "markdown", "about"), and nothing checks the body. That was enough while kin answered one task at a
time. It is not enough for what kin must become (SPEC section 10): something that keeps your people, your time
and your things and gets more useful the longer you live with it. A list made today has to still be a list next
month, a reminder has to have a time a clock can read, and "my sister" has to be one person every part of kin can
find. Apps kin makes keep their own private data, so what they hold is lost to the rest of kin.

## Decision

- **A few kinds the person's things come in**, each with a fixed shape checked in code when it is kept:
  `list`, `note`, `person`, `place`, `event`, `money`, `saved`. The shape is JSON, its fields named in
  things.vow, with one pure function that says what is wrong with a body, or nothing. A body of the wrong shape is
  refused with that one line, which goes back to the model as the step's result, so it puts it right on the next
  step. Other kinds kin keeps (its own bookkeeping, fetched pages, made apps) are unchanged and unchecked.
- **Links between things**: a `links` table of (from, to, how), such as an event `with` a person or `at` a place.
  The model sees a thing with its links in words ("with Anna, at home"). Dropping a thing drops its links.
- **The store knows its version** (`PRAGMA user_version`) and moves itself forward when kin opens it, one step
  per version, each step tested on a copy of a real store before it ships. Nothing is lost in a move: what cannot
  become a typed thing stays a document as it was.
- **Every change keeps the old body** as an earlier copy (the `versions` table), so any change to a thing can be undone.
- Made apps reach the shared kinds through two calls (`kin.things(kind)`, `kin.keep(thing)`), checked the same way.

**An undo is whole** (added for 0.47.0). Told dinner was now at 8 and at Lorenzo's, then "undo that", kin said it was back
at 7 and it was still at 8. What was kept before each change was the thing's words alone, and the same thing put again counted
as a change. Now who and where it went with are kept too and come back with it, a change that changed nothing is not one, and
kin is told how the thing stands after an undo, so it says that and nothing else.

**"Undo that" is the newest change, whatever it was** (added for 0.54.0). Asked straight after a new colour, or a list just
made, kin brought back a timer cancelled minutes before: it was only told of things changed or removed. What a step sees now
holds what is new (taken back by forgetting it, or unpinning) and kin's own colour, ink and flock as they were (set back),
newest first. A pin that fills itself in is no change of theirs, so it is left out.

## Consequences

- One place says what each kind of thing is: the code, the prompt (generated from the same names) and
  docs/vocabulary.md agree.
- A small model gets a refusal it can act on, not a silently wrong document.
- Moving today's store is a one-off step (G4), tested on a copy of the person's real `kin.db`.
- Adding a kind is a code change with its tests, not something the model can invent. New needs that fit no kind
  stay documents until they earn a kind.
