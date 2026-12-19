# 0025: At hand: what the conversation is about, as context for every turn

Status: accepted; revised 2026-12-18 (things come to hand from the conversation)
Scope: a new `hand` list in the store, the screen's fourth place (SPEC section 9), the action's `hand` and `unhand`
fields, `hand_lines()` in the prompt, the doors `at_hand()` and `let_go_of()`; docs/foundation.md F7.2

## Context

People work with things in front of them: a photo on the desk, a name on a note, the letter they are answering.
kin's context is whatever the model finds by itself for each request. There is no way to say "keep this in
mind" and have it stay, nor to see what kin is holding.

## Decision

- **At hand is the conversation's context.** When an answer is about one of the person's own things (an event, a
  person, a message, a file, a list, a photo, a place) or a subject of their life they are working on, it comes to
  hand by itself: "can you check my 10am meeting?" puts the meeting there. Nobody has to say "keep this". Facts
  about the world never come to hand.
- **Pointers, not copies.** Each is a thing in the store (or a subject's few words). Everything at hand is in every
  step's prompt, with what it holds, and "it", "this", "her" mean it first. When two could be meant, kin asks which
  in a few words.
- **Why it is here.** When kin puts a thing at hand it writes one short line to the person on what it is to this
  conversation ("You asked me to check it."). Resting on it brings that line to mind first, then the thing itself:
  only what matters here. The others on the edge step back meanwhile.
- **They belong to the conversation.** They are kept in the thread. Let it go and they dissolve with it; go back
  to it and they come back as things are now. As many as fit down the edge of their screen (the page measures it and tells kin, `hand_room`; 5 until it does): one more and the one least lately talked about goes.
- **Kept beyond it.** Asked to keep something in mind, kin keeps it beyond the conversation, at the top of the edge
  with a little space before the conversation's things. Up to half the room, never fewer than 3; they stay until let go.
- **Dropped things.** Something dropped on kin is held beside the line until the words it comes with, then comes
  to hand like anything else talked about (ADR 0026).
- **How it looks.** The edge, as before: each thing as itself, quiet until touched or used, forming and dissolving.
  A thing that changes (a meeting moved to 11) dissolves and forms again in its place; one that moves (kept) glides.

## Consequences

- The person can shape kin's context by hand, and see it, with no settings.
- The screen gains a place. SPEC section 9 and docs/look.html change with the first build of it, and the edge
  is kept clear of the answer and the line.
- Every thing at hand is in every prompt, but only the kept ones and the 5 most lately talked about with what they hold (`HAND_WHOLE`); the rest by name, kind and why, brought up whole when named.
- The model's `hand` field is now each thing with its why; `keep` holds one beyond the conversation.
