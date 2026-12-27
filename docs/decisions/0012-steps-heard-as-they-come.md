# 0012: A step's model call is heard as it comes

Status: superseded in part by 0013 (the loop hears the stream; the page no longer asks after it)
Scope: `heard.vow`, `step` and `act` in main.vow, the `listen` door, `hear()` in ui/kin.js

## Context

Offshoots (ADR 0011) take turns with the person's own thread, one page call at a time, and each step's
model call held the app for its whole 5 to 20 seconds. A quick question asked while an offshoot worked waited
behind that call, and every answer appeared only once the whole reply was in. Vow 0.28 can stream a model's
reply and let an app page ask after it without waiting (`chat_stream_poll`).

## Decision

- A step's model call starts as a stream (`begin_heard`) and the step returns at once, working, with the
  stream's number. The page asks after it with quick `listen` calls; between them the app is free, so other
  offshoots' steps and the person's own question go ahead.
- What has arrived is kept in a `heard` document under the stream's number, so it survives the calls and a
  restart. When it is in, the next step takes it (`take_heard`) and acts on it (`act`), as before.
- The reply is asked for as one JSON object in the action's shape. A reply that is not one action, or a stream
  that failed, is asked again whole with `try_ask_json`, so nothing is worse than before.
- While the model thinks, kin folds (thinking); while it writes, it stirs. When the reply is a say, its words
  form in the middle as they come, and the finished answer takes their place without a fade.
- A step with a picture is still asked whole: a stream cannot carry one yet.

## Consequences

- Offshoots and the person's own question now wait on the model at the same time. They still take turns for
  web work (search, fetch), which holds the app while it runs.
- Answers start forming in two or three seconds rather than after the whole reply.
- Words can form that kin then takes back: one of its own checks finds them wrong, or there is more to do first. They stay
  where they are, faint, until the right ones take their place, and kin has another half minute for that before the work goes
  off. They used to go at once, which left a blank where an answer had been.
- When Vow gives apps an event loop, the page's asking-after becomes events; the heard document stays.
