# 0047 Company, not a conversation

Status: accepted, 2026-12-22; revises ADR 0024, 0027 and 0030

## Context

kin was never meant to be a chat, but it still showed the shape of one. The title in the top left stood for a
conversation, and a cross beside it ended it. Asked "recall the conversation we had about the Lotus car", kin laid out
the week's talks as a list, none of them about it. The person had a conversation to manage and a history to search.
Someone in the room with you has neither: you change the subject and they come with you, and you ask them to
remember and they tell you.

## Decision

- **Conversations are kin's own.** They exist, as the model needs them to, and are never shown, listed or named.
- **Moving on.** Nobody starts or ends one. On each request the decision model says whether it is about something
  else. If so the talk so far is kept and the request starts fresh, or goes back to the one from the last day it
  plainly belongs to. The last thing said comes along, so a wrong guess costs little. Work under way, and a question
  kin is waiting on, are never moved on from.
- **Remembering is told.** In kin's own words, a sentence or two, with what mattered and when. Never a list, even
  when asked for one, and never talk of records. If it was never talked about, kin says so, with the nearest thing
  there is.
- **Everything is searched.** What was said is found by meaning among the latest 2000 answers, and by its words before
  that. What was made then can be shown again.
- **The past comes up by itself** when it bears on a request, said in passing, with when. Never for its own sake.
- **A title only while it is worth one.** Work past its first step, or a subject of two turns or more. It leaves with the
  answer.

## Consequences

- Each request that follows another costs one more quick decision.
- `let_go`, the cross and gathered talks are gone. Letting go is only ever of a cue.
- A change of subject can be misjudged. The last exchange and the trail carry what was said across.
