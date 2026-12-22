# 0024: Revisit by when: kin remembers when, as a person does

Status: accepted; revised by ADR 0047 (told in kin's own words, found by meaning across everything)
Scope: the trail (`leave_trail`, `trail_for`, `lately`), revisit (`past_thread`, `back_when`, `within`), a new `Ask.LookBack`; the flock's remembering; docs/foundation.md F7.1

## Context

kin is not a chat: nothing stays on screen, and that is right. But people remember a conversation by when it
happened and how it felt, and come back to it that way: "what did you just say?", "what were we talking about
yesterday?", "back to what we were saying at lunchtime". kin can't answer these today. The trail keeps one line
per answer with what kin said cut to 220 characters, and finds lines by meaning only; revisit picks a past
thread by its gist. Neither knows "just", "yesterday" or "lunchtime", and neither can give back the words kin
actually said.

## Decision

- **The trail keeps it all.** Each trail line keeps: when (the person's time), the gist, what they
  asked, what kin said in full (words, not blocks; a table or picture is kept as what it was, such as "a table
  of trains to Bristol"), the things it touched (links to people, places and things), and the thread it belonged
  to. Nothing is shown. What lasts is in the store, not on screen, as before.
- **Back by time as well as meaning.** A request that points back in time ("just", "earlier", "this morning",
  "at lunchtime", "yesterday", "on Monday", "last week") is a **look back** (to hear what was said) or a
  **revisit** (to carry on with it). The time words become a window on the
  person's own clock (lunchtime is 12:00 to 14:30 in their day, "just" is the last answer), and the trail lines in
  that window are ranked by meaning against the rest of the request. Without time words, it is by meaning,
  as the trail is now.
- **What comes back.** "What did you just say?" says the last answer again. "What were we talking about
  yesterday?" is a few gists, each a line, newest first. "Back to what we were saying at lunchtime" revisits
  that line's thread: its gist forms in the thread and kin picks up where it was, the answer included. There
  is never a transcript, only the line asked for.
- **How it felt, lightly (later).** When an answer plainly came at a tone (they were rushed, worried, pleased), the model
  may give one word for it, kept as a guess in the ADR 0020 sense. It helps kin pick up a thread in the right
  way ("you were worried about the surveyor's report"); it is never shown on its own and can be forgotten like
  any fact.
- **Kept like a life, not a log.** Trail lines are kept for a year, then fold into their thread's gist. Forget
  everything drops them all; "forget what we said about X" drops those lines.

## Consequences

- The conversations kin has become something the person can come back to, by when as well as what, with no
  history list.
- A trail line costs one embedding, as now, and more storage for the full words.
- "moment" stays the name of a placement and "recall" the asking what kin keeps; the new word is **look back**,
  and revisit gains time.
- The flock is seen to remember: thinking back it turns slowly the other way, each mote drawn in and out again in
  its own time (**remembering**), before it answers or says its words again.
- "Find out what John thinks about this House of Lords stuff" is not a look back: it reads John's words from the
  person's mail and messages, through doors and abilities, as an offshoot. Looking back is kin's own memory of
  its own conversations.
- Moving between devices does not carry the trail yet. When it comes, the keeper is the natural place to sync from.
