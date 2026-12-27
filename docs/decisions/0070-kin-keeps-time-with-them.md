# 0070: kin keeps time with them

Status: accepted
Scope: `rhythm` and `rounds` on say, `with_rhythm()` in `main.vow`, `keepTime()` in `ui/kin.js`, `Formations.ring()`

## Context

Asked to help someone calm down, kin wrote out a breathing exercise, or built an app for it. A friend would breathe with
them.

## Decision

- **A rhythm** is a few beats, each with a word, its seconds and what the flock does (opens, holds, closes), and how many
  rounds. kin writes them for whatever is done in time: breathing, stretches, intervals, a tempo.
- **The flock is the guide.** It becomes a ring that opens, holds and closes with each beat, its word in the middle. The
  answer steps back while it goes, once there has been time to read it, and nothing is suggested until it is over. A key or a press ends it at once.
- **Nothing in it is about breathing.** The beats are kin's; the page only keeps them.
- Someone worried is helped first, never handed a form.

## Consequences

- At most twelve beats, ten minutes a beat and an hour in all.
- It is kept by the page's clock, with no model call while it goes.
