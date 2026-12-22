# 0022: Growing on the foundation: abilities and apps work with the person's things through kin

Status: accepted, built (Vow v0.43.0's Net(read): a reading ability's card says "reading only" and the compiler
refuses it a send, E0596, so it runs unasked)
Scope: intake.vow (`to_keep`, `take_in`), `thing_from`, the `origin` field; kind `run`, `run_minutes`, `next_run`, the
keeper's `due_runs`, `call_ability`, `ran`; grow.sh's test step, `tested`; `app_things`, `app_keep`,
`kin.things`/`kin.keep` in blocks.js; `reach`, `turn_off`; docs/foundation.md F6

## Context

Everything past the foundation, kin builds itself: reading mail into people and events, keeping current, sending
with a yes, apps over the person's own lists. That only works if what kin grows can reach the person's things
without being trusted with the store, and keep at it while kin is closed.

## Decision

- **Abilities answer; kin keeps.** An ability never opens the store. Its answer may ask kin to keep things:
  `{"keep": [{"kind", "id", "thing"}], "said", "state"}`. Each comes through the intake: only the person's kinds,
  each checked against its kind's shape, matched by `origin` ("read_mail:18c2f", as the Mac's mirror uses
  "cal:E1") so a run every 15 minutes updates rather than doubles, and recorded as the ability's doing.
- **Runs.** `put kind run {"ability", "input", "every"}` sets a kept ability to run on its own: every N minutes
  (5 or more), hours, or any day-based repeat. The keeper runs what is due each minute, kin open or closed, by
  starting the ability's own program (in its own sandbox) and calling it over MCP, as kin does; it takes the
  answer in, keeps the ability's `state` for its next run, and records a failure once, not every run. The keeper
  may start only kin's kept abilities; its policy says so.
- **Tested before kept.** grow.sh runs `vowc test` before it builds, and kin refuses an ability with no example:
  the examples go on a helper that works the data out, since examples can't reach the network.
- **Apps share the person's things.** An app kin made reads them (`await kin.things("list")`) and keeps them
  (`await kin.keep("list", thing, id)`) through kin: checked, recorded "(in Groceries)", never a copy of its own.
- **Listed and removable.** Each ability shows in What kin can reach with what it may do and how often it runs;
  Remove takes its program, its runs and its sign-in's place.
- **Reading is free, sending is asked.** Once Vow can prove an ability only reads (Net(read)), using it needs no
  yes; one that can send is asked for each time, as a send is (ADR 0021).

## Tests

Examples: `to_keep`, an answer taken in twice, `run_minutes`, `next_run`, `run_input`, an ability's run kept
and moved on, `tested`, `without_id`. tests/store.py: an app keeps a list and reads it back, a list with no
title is refused, and the keep is recorded as the app's doing.
