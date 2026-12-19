# 0003: Each step gets a small prompt built from the store

Status: accepted; revised by ADR 0030 (the conversation comes in every prompt, within a budget) and ADR 0031 (the conversation is a chat)
Scope: the `turn` door and the code that builds prompts

## Context

The floor model is a 12B local model. Long transcripts make it slow and lose the thread.

## Decision

- Each model call MUST be built fresh from: the outcome, a short state summary, what is on
  screen, the documents that matter for this step, and the door list.
- The full conversation MUST NOT be sent as context. It is kept in the store.
- Prompt building MUST be pure Vow with `example` clauses, so its size and contents are tested
  without a model.

## Consequences

- Calls stay fast and cheap, and behave the same on small and large models.
- Choosing what goes in the prompt becomes the core engineering problem.
- Anything the model must remember has to be written to the store on purpose.

Check: `vowc test` covers the prompt builder, including a size limit.
