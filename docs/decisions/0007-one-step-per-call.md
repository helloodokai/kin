# 0007: One step per door call

Status: accepted (extends 0005)
Scope: the `turn` door, `ui/kin.js`

## Context

The app runs door calls one at a time. A turn that ran its whole loop in one call left the person
looking at a turning circle for 25-40 seconds with no sign of what was happening.

## Decision

- `turn` runs ONE model call per door call. When the work goes on, its answer ends with
  `{"type": "working", "text": "Looking up ..."}` and the page calls `turn({"next": true})`.
- Where the work stands between calls lives in the single `state` document (a `Thread`), replaced
  each step, kept to a fixed size.
- The words come from the action itself (`doing`), never from an extra model call.

## Consequences

- The person sees a few faint words of what kin is doing, step by step.
- The page could later stop or steer work between steps.
