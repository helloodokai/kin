# 0018: The keeper holds time while kin is closed

Status: accepted
Scope: time.vow (repeats, reminders, quiet hours), keeper/ (the keeper and its own policy), launcher.c, run.sh;
docs/foundation.md F2

## Context

kin keeps events and timed asks, but only knew about time while its window was open: a reminder for 7pm did
nothing if kin was closed at 7pm. An app that replaces Reminders and Calendar has to tell the person when
something comes, whatever is open. kin itself is a large program that may reach the network and call a model;
running all of it every minute in the background would be wasteful and would widen what runs unseen.

## Decision

- **Time is pure code** in time.vow: when a repeat comes next (`next_at`, with months that keep their day or
  their last day, and days like "first monday"), what to do with an event now (`event_due`: tell, move on, or
  nothing), quiet hours (`quiet_at`). Each is proved by examples, and kin and the keeper share it.
- **The keeper is a separate small Vow program** in Kin.app (`kin-keeper`), with its own vow.policy: it may read
  and write kin's store, read the clock, show notifications and schedule itself. It cannot reach the network,
  call a model, read files or run programs, and the compiler holds it to that.
- **It runs once a minute through the system's own scheduler** (Vow's `schedule_add`: launchd on a Mac, a
  systemd user timer on Linux, Task Scheduler on Windows). kin's launcher asks it to start each time kin opens,
  which replaces the schedule rather than adding another.
- **Each run is one pass**: events whose reminder has come are told once (title and when) and remembered as
  told; repeats move to their next time once done or an hour past; a timed ask kin was not open for is told
  ("open kin and it will do it now"), and kin does it when opened. Nothing is told in quiet hours (22:00 to 07:00
  unless the person says otherwise); it is told when they end.
- **Notifications come from Kin**: a program inside an app bundle notifies as that app (Vow v0.33.2), so a
  click opens kin.

## Consequences

- Reminders work with kin closed, at no cost: no model call, no network, a few milliseconds a minute.
- A Mac that is asleep tells late, once, when it wakes, rather than not at all.
- The keeper and kin may write the store at the same moment; SQLite's locking keeps that safe.
- What the keeper can do is short and fixed in its policy, so a reviewer reads four lines, not a program.
