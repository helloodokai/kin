# 0031 A conversation is a chat

Status: accepted, 2026-12-19; revises ADR 0003 and ADR 0030

## Context

kin began on a completion endpoint, where every call is one block of text. It moved to chat, but kept working the
completion way: each step opened a new chat with one message, rebuilt from the store, that described the
conversation (turns as "They: / You:" lines), what kin had done ("Last steps"), what it had noted ("Facts so far",
written by the model in a facts field because it could not see its own steps) and the newest result ("Documents").
The model never saw its own actions or what came of them, only kin's notes about them. Plumbing grew to make up for
it: the facts field and its merging, a log shown as steps, a whole second ask when a reply was not one action, and
checks on what kin had done across turns.

## Decision

- **A conversation is a chat.** Each step sends the conversation as messages: every kept turn (what they said, what
  kin said back), then this ask's header and what they say, then this ask's steps: kin's action as its own message,
  and what came of it (done, refused and why, what was found) as theirs. The model reads its own work.
- **The header is the only part built fresh**: now, what is at hand and pinned, what is on screen, about them, apps,
  abilities, keys, what is known, what bears from before. It sits in this ask's message, so it is never repeated.
- **This ask's steps are kept with the thread** (`Thread.talk`), and start again with a new ask; words that carry
  on (go on, a form's answers, a yes) join them. The newest steps go whole; past a budget older ones keep their
  first line.
- **Turns and folding stay** (ADR 0030): a conversation can go on for ever, and its oldest turns still fold into a
  summary past a budget. A turn is two messages now, not a line.
- **Gone**: the facts field and its merging, Last steps and Documents in every step.
- **A reply that is not one action**: one with no action that carries what a say carries (words, a pin, a forget, a
  formation) is a say, since that is what the model meant; anything else is asked for once more, whole, in the
  shape. Telling the model "that was not one action" in the chat was tried: it sent the same reply back each time.
- **Kept**: every check on what kin does (asking before each send, refusing workings shown on screen, never claiming
  what it did not do), and the store as the full record.

## Consequences

- The model sees exactly what it did and what each step gave back, so fewer guards are needed over time.
- A long ask costs more context than a summary line did; MAX_STEPS and the budget bound it.
- Every case is recorded again, since every prompt changes.
- Next, as its own change: kin's actions as the model's own tool calls, which would retire the JSON repair code.
