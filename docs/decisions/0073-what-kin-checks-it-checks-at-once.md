# 0073: What kin checks, it checks at once

Date: 24 December 2026. Status: accepted.

## Context

Around each answer kin asks a few small questions: how the words follow what is on screen, whether they have moved on,
what they mean as numbers; and after it, whether a part is left undone and whether the reply is true. Each is quick,
but they were asked one after another, and guesses and settling were asked before or beside the answer itself. On a
full store that was a second or more of nothing but waiting.

## Decision

- Questions that do not need each other's answers start together (Vow v0.81: `classify_start`, `decide_start`,
  `embed_start`, each taken when it is needed). `asked_ahead()` does it before a reply, `judged()` after one.
- The answer's own call goes first. Settling starts after it, and guesses are asked behind everything.
- **A step lost in thought is let go.** Some models think for minutes however little they are asked to. A step that has said
  nothing in 25 seconds, from a model asked to think only a little that can be asked not to, is stopped and asked again
  without. Answered then twice in an hour, the model is set to think no more, as the settings show. Someone's choice of
  medium or high is never touched, and a silent retry is held against nobody: the service may be down. Hy4 went from no
  answer in four minutes to one in three seconds.
- **A step that never came is not asked again whole.** That second call held kin still for a minute more. It is asked twice
  more in the background, a moment apart, before kin says its model is busy.
- **A tool call is the action it means.** Some models answer one time in five by calling an action as a tool, though they are
  given none, and a stream carries nothing of it: an empty reply. They are told an action is written, not called, and one
  that still comes empty is asked whole, its call read as the action (`called_whole()`).
- **A quick question is given up on in seconds** (added for 0.54.1). A model that had stopped answering held kin still for up
  to a minute at each. One made for them has 4 seconds, a chat model 10, and one on this Mac or a machine of theirs as long
  as an answer has (`quick_seconds()`). One given up on counts as not settled, as one that failed always did.
- **A garbled reply is asked for again in the background** (added for 0.54.1), as the step was. Kin stood still while it
  waited for that second reply, Stop too. The empty reply above is still waited for: only a call that waits can carry a
  tool call.
- Nothing is skipped to be quick: the same questions are asked, in the same words, with the same bars. The recordings
  made for them one at a time still replay.

## Consequences

- The first words of an everyday answer come about a second sooner (glm-5.4, six asks, one run each way: about 3.4
  seconds before and 2.3 after).
- When `left_undone` says a part is left, the question of whether the reply is true was asked for nothing. It is a
  small call, and it is rare.
