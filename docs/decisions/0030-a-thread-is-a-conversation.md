# 0030 A thread is a conversation

Status: accepted, 2026-12-18; revises ADR 0003; revised by ADR 0031 (turns are chat messages); revised by ADR 0047 (it ends by itself, when they move on)

## Context

kin's thread carried too little of the conversation it stood for. Each step's prompt had the last three things the
person asked and the answer now on screen; kin never saw what it had said itself two turns back. Past
conversations were kept only when they had a gist, and were reached mostly as single trail lines. The prompt was
clipped at 13,000 characters, so a busy step could lose its end. Talking to kin felt like talking to someone who
forgot the conversation every other sentence.

The screen stays low interface (SPEC section 9): it never shows the conversation back. But kin itself must hold it,
as anyone you talk to would.

## Decision

- **A thread is a conversation.** It is what the person is in from their first words until they let go. It keeps
  every **turn**: what they said, and what kin said back (an answer, a question it asked, what it showed). Things
  **focus** is the things the conversation is about (ADR 0046); the **gist** is its few words on top.
- **All of it is context, in budget, for ever.** Every step's prompt has the conversation so far: the last six turns
  whole, older ones a line each. A conversation can go on indefinitely, the way long-running agents are kept going:
  - **Fold on size, early.** Once the kept turns pass 12,000 characters, the oldest are **folded** into the
    conversation's **summary** in one model call, leaving about 6,000; the last six turns are never folded. It is
    rare, makes room for many turns at once, and happens well before the prompt is crowded.
  - **A summary with a shape.** The summary is written under five labels, Want, Decided, Known (names, numbers,
    dates and ids word for word), Ruled out (and why, so it is not tried again) and Open, at most 250 words. Free
    prose drops exactly these.
  - **Anchored, so it does not drift.** What they first said is kept word for word (**began**) and given with every
    fold, so a summary of a summary never wanders from what the conversation was for.
  - **Nothing is lost.** Every turn also leaves its trail line, tagged with its conversation. A folded turn comes
    back whole, matched by meaning, as "earlier in this conversation", when it bears on what they say now.
- **Letting go starts a new conversation.** The one let go of is kept whole as a **past thread** (any thread with a
  turn, not only one with a gist), with its turns, summary and focus.
- **Past conversations are reachable.** kin can go back into one (ADR 0025's back), or, asked about one ("what did
  we decide about the boiler?", "sum up yesterday's chat about the trip"), read it from its turns and summary and
  answer from that. The trail stays as the light, searchable line each answer leaves, matched by meaning.
- **Nothing on screen changes.** The person sees the thread's line, the answer, and the cues; never a
  transcript.

## Consequences

- ADR 0003 said the full conversation must not be sent. It still is not, word for word: the prompt stays
  built fresh from the store and bounded in size, and the conversation comes in it as the last few turns whole,
  older ones a line each and a summary of the start. That budget is tested without a model, as 0003 asks.

- `Thread.earlier` (the last three asks) goes: the turns hold them.
- Each prompt grows by up to a few thousand characters; PROMPT_MAX rises to make room.
- Quiet turns (a pin kept fresh, an unasked glance) leave no turn, as they leave no trail.
- Checked live with a twelve-turn case (a-long-conversation-folds): long answers push it past the budget, it folds
  once, and asked at the end for the budget, builder and start date from its second turn, kin has all three.
