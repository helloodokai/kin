# 0046 Cues are what you asked kin to hold on to

Status: accepted, 2026-12-22; pins given one rule the same day (revises ADR 0029); replaces ADR 0025, revises ADR 0026 (what is dropped) and ADR 0027 (what is picked up)

## Context

Two things were called cues. Most came by themselves, from whatever the conversation touched, and went with it. A few
were kept because the person asked. They sat in one column, at most seven and five, and past that the oldest went
without a word, so something the person had asked kin to hold could be pushed out by something they had only mentioned.

## Decision

- **A cue is something the person asked kin to hold on to.** To keep in mind, keep hold of, wait for or do later.
  Nothing else makes one: not being talked about, not being dropped on kin, not being watched.
- **What they ask kin to do later is one too.** A reminder, a thing in flight and a timed ask are cued as they are
  kept, and leave when they are done. Moving one does not bring back a cue they let go.
- **There in every conversation.** Cues live in the store, not the thread. Letting a conversation go leaves them.
- **Never dropped silently.** There is no limit. More than fit the window scroll, fading out at the end where there are
  more. Only the person lets one go, or it is done, or the thing itself is gone.
- **Checked, not trusted.** A model cues what is only talked about. So when it holds something, or sets a reminder, the decision model is
  asked whether they wanted it held; with a no, it does not become a cue. No list of phrases decides it.
- **The focus is kin's own.** What the conversation is about still tells kin what "it", "this" and "her" mean. That is
  the focus: at most seven things, kept in the thread, gone with it and back with it, never on the screen.
- **Picking something up holds it.** A touch on a thing kin gathered is a deliberate act, so it becomes a cue.
- **A pin is a reading, a cue is a thing.** A pin is for what kin keeps up to date (the weather, a clock, a timer, a
  score, the next meeting) and is never done. One particular list, person, note or event is held as a cue, even when
  they say pin, and kin says so. "My next meeting" stays a pin: which meeting that is keeps changing.
- **A pin always has something in it that changes.** News is the headlines, each opening its page, never a count or
  what they are about. What will not change is a cue. The person can have one, or all of them, refreshed.
- **A clock is only the time.** kin had made a clock of a news pin, which emptied it for good and let kin say it was
  filled. So the decision model is asked whether a pin is the time itself before it becomes one.

## Consequences

- Pins already on the person's own things stay until taken down.

- The edge is empty until something is asked for, which is where a blank screen should start.
- What was on the edge for the conversation in hand becomes cues when the store moves to version 8, so nobody loses
  one. Reminders set before then are not cued.
- One more decision call, only when the model wants to hold something.
- Every cue is named in every prompt, the five newest with what they hold; the list is cut only past 8000 characters,
  the oldest first.
- Letting a cue go never removes the thing: a reminder let go of still reminds.
- When a model lets a cue go, the decision model is asked whether they meant it (`asked_to_let_go()`): a weak model let
  go of a cue because it had just been spoken of.
