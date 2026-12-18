# 0025: At hand: things the person keeps in view, as context for every turn

Status: accepted
Scope: a new `hand` list in the store, the screen's fourth place (SPEC section 9), the action's `hand` and `unhand`
fields, `hand_lines()` in the prompt, the doors `at_hand()` and `let_go_of()`; docs/foundation.md F7.2

## Context

People work with things in front of them: a photo on the desk, a name on a note, the letter they are answering.
kin's context is whatever the model finds by itself for each request. There is no way to say "keep this in
mind" and have it stay, nor to see what kin is holding.

## Decision

- **At hand.** The person can keep a few things at hand: a photo, a person, a place, an email, a document, a
  subject (a few words, such as "the house move"). Each is a thing already in the store, or a subject kept as a
  note. At most 7, so they stay at a glance and in the small context (ADR 0003).
- **How they come.** By saying so ("keep this in mind", "hold on to Anna"); by dropping something on kin (ADR
  0026); or from an answer, by a gesture on it. kin may offer once to keep something at hand when a
  conversation keeps coming back to it, and never keeps it unasked.
- **What it does.** Everything at hand is in every step's prompt as a short line each (what it is, and its id),
  and "this", "her", "that one" resolve to it first. A request about something at hand needs no search to find it.
- **How it looks.** A fourth place on the screen: the edge. Things at hand rest small along the left side,
  each as itself: a face or initials for a person, a thumbnail for a photo, the sender and subject for an email,
  a word for a subject. They are quiet (soft, still) until touched or used. When kin uses one in a turn, the
  motes pass by it. A touch brings it into the answer. Pushed out of the edge, or "let go of it", it dissolves
  and is no longer at hand (the thing itself stays in the store). They form and dissolve like everything else:
  nothing pops in.
- **They last.** Things at hand stay across threads and days until let go. Letting go of a thread does not
  clear them.

## Consequences

- The person can shape kin's context by hand, and see it, with no settings.
- The screen gains a place. SPEC section 9 and docs/look.html change with the first build of it, and the edge
  is kept clear of the answer and the line.
- Up to 7 short lines more in every prompt.
