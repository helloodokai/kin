# 0027: Gathered: the past shown as things to pick up, not a history

Status: accepted (talks, files, apps, photos and films gathered; a film's words at a time to come); revised by ADR 0047 (talks are told, never gathered)
Scope: the `gather` action, `gathered()` in main.vow, kind `watched`, the gathered block in blocks.js and kin.js,
`bring to mind` for pages and files (ADR 0025)

## Context

kin keeps no history on screen, and should not: a person in a conversation remembers for themselves and is
never handed a list of everything said. But they can be asked, and a good friend can put things in front of you:
"what were we talking about yesterday?", "show me the files we were working on", "what was I watching last
night?". kin could only answer the first, in words, and only when its wording was recognised; asked for "an
exhaustive list" it said it had no trail. And what was cued was a name to kin: a dropped or pinned file was
forgotten after one turn.

## Decision

- **Asked to see, kin gathers.** When the person asks to see or list past talks, files, apps, photos or films,
  kin answers with a gathering: the things themselves, laid out softly in the middle, newest first, from the
  time their words name ("yesterday", "last night"; the last week when they name none). Talks are their gist
  and when; files and apps are a glimpse of themselves; photos are the pictures; films their stills.
- **Picking one up.** A touch on a talk goes back to it (a revisit, ADR 0024). A touch on anything else puts it at
  hand (ADR 0025), where the flock greets it, and the next words work on it: "let's work on this file".
- **Cues are in mind.** Each cue is in kin's mind at every step, as itself: a file's words, an app's
  page, a message, a thing's text; a cued photo stays in view. Resting on one at the edge brings it to mind as
  it is: a page as the page, a file as its words, a photo large.
- **Films are remembered.** Each film kin plays is kept as `watched` (its address, title and when), so "what was
  I watching last night" has an answer. Finding words at a time in a film ("what Dennis says 12 minutes in")
  needs its transcript, and comes next.

## Consequences

- The past is never on screen unless asked for, and then only as things to pick up, not a log.
- A gathering is one block in the middle, like a table: it recedes like any answer.
- Holding things in mind costs prompt: each cue is clipped (a few thousand characters; an app more, as
  it is worked on whole), and only the newest few are held whole (ADR 0046).
