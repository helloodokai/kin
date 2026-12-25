# 0020: A model of the person: facts that say how kin knows them, and only what bears on a request

Status: accepted
Scope: person.vow, `learn_about`, `about_for`, `kept`, the action's `about` field, store step 5;
docs/foundation.md F4

## Context

kin kept what it learned about the person as plain lines, the newest 16 in every prompt. That loses three things
a person relies on: whether kin was told or guessed, when, and from what; it can't say "you told me" or speak a
guess as a guess. A move to Bath left "lives in Leeds" beside it. And a prompt with the newest 16 lines
can't scale to the people, places and facts of a real life, nor tell "my sister" apart in a thousand contacts.

## Decision

- **A fact is shaped**: `{"fact", "from": told | seen | guessed, "on", "source"}`, where source is the words
  it came from. The model gives `from`, and `replaces` with the id of a fact it corrects: the old fact is
  dropped (kept as an earlier copy, so undo brings it back). Old plain facts become `told` facts on the day they were
  kept (store step 5).
- **Each line says how kin knows it**: `#12 Lives in Bath (they told you, 2026-12-17)`, and a guess says
  "say it as a guess". Asked how it knows, kin answers from `fact_how`: "You told me on 2026-12-17: ...".
- **What bears on a request**: each step sees up to 40 facts, so all of them until there are more; then those nearest the
  request by meaning (embedding kept with the fact) or shared words, the newest 4 always among them, and a line saying how
  many are left out. It was 12, and only those near enough: asked "what don't I eat?", kin was not shown "Dislikes
  coriander" and said nothing was ruled out. It also sees the 8 people and places it names or who
  are someone to the person (a relation, a place of their own). However much is kept, it is a few lines: an
  example proves it with 1,000 facts and 1,000 contacts.
- **People are things.** "My sister" is the person kept with relation sister; the prompt says so.
- **What kin knows, grouped**: asked "what do you know about me?", kin answers from everything kept, grouped:
  about you (each with how it knows), your people, your places, habits, how to. Each can be forgotten by asking,
  people and places too.

## Consequences

- kin can be asked why it thinks something, and a correction replaces rather than piles up.
- The prompt doesn't grow with a life: kin can keep years of facts and every contact on the Mac.
- A fact costs one embedding when it's kept (it is how the right one comes back later).
