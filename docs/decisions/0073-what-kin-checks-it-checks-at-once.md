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
- Nothing is skipped to be quick: the same questions are asked, in the same words, with the same bars. The recordings
  made for them one at a time still replay.

## Consequences

- The first words of an everyday answer come about a second sooner (glm-5.4, six asks, one run each way: about 3.4
  seconds before and 2.3 after).
- When `left_undone` says a part is left, the question of whether the reply is true was asked for nothing. It is a
  small call, and it is rare.
