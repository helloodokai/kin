# 0015: Sight: kin looks at the screen, never controls it

Status: accepted; revised by ADR 0032 (kin watches always, and acts in other apps on a yes)
Scope: the `look` action; `look` in main.vow, `seen_window` in turn.vow; `allow Screen` in vow.policy

## Context

kin is close to no interface, not an agent that drives other apps. The spec has always said sight comes later as
context: what kin sees joins the thread, what it shows is the answer. Vow v0.31 added two effects, `Screen` (see
the screen) and `Control` (click and type), each checked on every call at run time.

## Decision

- kin gets `Screen` and never `Control`. The policy allows only `Screen`, so a prompt cannot talk kin into
  clicking, typing or bringing an app forward: the compiler refuses any such code.
- One new work action, `look`, for when the person asks about something on their screen they have not described
  ("this", "what is this error"). kin takes a picture of the front window of another app (never its own, nothing
  smaller than a palette) at most 1280 wide, and the model sees it for the rest of that turn, like a photo they
  dropped.
- kin never looks unasked: a glance kin offers by itself cannot take `look`.
- Only the latest look is kept, as an internal `seen` document (never listed, shown or read as a document), so
  what was on their screen does not pile up in the store.
- The thread says "Looking at your screen" while it happens, and kin moves as it does when reading.
- The first look asks for Screen Recording permission (macOS asks once). Refused, kin says what to allow.

## Consequences

- "What does this mean?" works with no copying or describing.
- A look sends a picture of that window to the model in use. On a local model it never leaves the Mac.
- Control stays out. Doing things in other apps remains kin's own work through its doors, never by driving them.
