# 0055 Voice from the menu bar

## Context

Talking with kin (ADR 0023) could only be started and ended in kin's window, so it was no use while working in another
app, which is when hands are busy.

## Decision

- **The perch has the mic.** A press starts the call or ends it, and the perch's first line says how it goes (listening,
  hearing you, speaking), or why it would not start (no OpenAI key).
- **kin's window holds the call,** open or hidden: the perch only asks for it (`perch_voice`), and the window says back how
  it is (`voice_is`). One call, one microphone, however it was started.
- **From another app, kin knows where they are.** What they say goes with the name of the window in front of them
  (`talking_from`), never what is in it. kin looks at it only when what they said is about it.
- **A yes is still given on screen.** The voice cannot send, buy or delete.

## Consequences

macOS shows its own orange dot while the microphone is on. Nothing is heard until they press the mic: kin does not listen
for its name.
