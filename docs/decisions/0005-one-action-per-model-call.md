# 0005: Each model call returns one action

Status: accepted
Scope: the `turn` door

## Context

The floor model is a 12B local model. Native tool calling differs between servers and is shaky on
small models. `ask_json` with a fixed shape works the same everywhere.

## Decision

- Each model call MUST be `ask_json` with one fixed shape: a single action, one of `say`, `ask`,
  `show` (blocks for the user) or `fetch`, `put`, `find` (work for kin).
- Code MUST run work actions, write the result to the store and call the model again with a fresh
  prompt (ADR 0003), up to a fixed number of steps per turn.
- A block action ends the step loop and goes to the page.
- Code MUST check every action before running it (known kind, well-formed URL, known document).

## Consequences

- Any model that can write JSON can drive kin; no tool-calling support is needed.
- One decision per call keeps each prompt small and each failure local.
- A turn that runs out of steps ends with a `say` that says so.

Check: `vowc test` covers parsing and checking every action kind, including bad ones.
