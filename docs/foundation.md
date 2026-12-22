# kin's foundation: delivery plan

## How kin is built

There are two layers, and the line between them is the most important decision in kin.

- **The foundation** is small and has to work perfectly and beautifully. It is everything kin cannot safely or
  possibly build for itself: where the person's things live and what shape they keep, time that runs when kin is
  closed, the doors to the Mac and the network (each one an effect the compiler holds kin to), kin's memory of the
  person and how it picks what each step sees, trust (asking first, a record, undo), and the machinery for kin to
  grow its own abilities on top of all this. We build it by hand, test every part twice (automated, and by hand in
  the installed app) and keep it as small as it can be.
- **Everything else, kin builds itself**: connectors to services (Gmail, Google Calendar, a bank's export), things
  that happen on a schedule, domain behaviour (receipts become spending, a parcel gets a follow-up), apps for the
  moment. It does that with abilities it grows (compiled Vow, sandboxed, checked against their policy, ADR 0010),
  apps it makes, and what it knows, all reading and writing the same lasting things.

The rule that follows: **when kin cannot build something itself, the gap is in the foundation**, and it is fixed
there, generally, never by special-casing one feature. So every foundation stage ends with growth tests: plain
requests where kin must build the feature itself, on the foundation, with nobody's help.

How things are tested:

- **examples**: `example` clauses on the pure functions, run by `vowc test main.vow`
- **cases**: recorded conversations (tests/cases, replayed from tests/cassettes) with checks on what kin showed and
  kept; **store** checks run on old stores and a copy of the real one
- **in the app**: installed with `./run.sh`, tried by hand in Kin.app; what was checked is written in the PR
- all of it through `./test.sh`, which must be green before anything merges

## The foundation, in order of impact

Done: G0 (spec v1, ADR 0017, Vow v0.32, test.sh), G1 (store versions).

### F1. Things in lasting shapes

| # | Deliver | Test |
|---|---|---|
| F1.1 | Typed kinds with a shape each (`list`, `note`, `person`, `place`, `event`, `money`, `saved`), checked when kept; a refusal goes back to the model as one line it can act on | examples on each shape; case: a refused put is put right on the next step |
| F1.2 | Links between things (from, to, how), shown to the model in words ("with Anna, at home") | examples; store check: dropping a thing drops its links |
| F1.3 | Earlier copies: each change keeps the old body | store check: three edits then undo gives the second |
| F1.4 | Today's documents moved to the kinds where they fit; the rest stay as they were | store check on a copy of the real store: nothing lost, each moved document opens as its kind |

### F2. Time

| # | Deliver | Test |
|---|---|---|
| F2.1 | Events and reminders with repeats ("every first Monday"), snooze, done | examples on repeat rules (month ends, leap years, clock changes); case: "remind me to call Mum on Sunday at 6" keeps one event at that time |
| F2.2 | The keeper: a small background part that holds time while kin is closed and speaks through macOS notifications, quiet in the person's quiet hours | in the app: a reminder 2 minutes out, kin quit, the notification comes on time; none in quiet hours |
| F2.3 | A notification opens kin at the thing due | in the app: click it, kin opens showing the reminder |
| F2.4 | The keeper also wakes abilities on a schedule (for F6: "check my mail every 15 minutes") | store check: a scheduled test ability runs on time with kin closed |

### F3. The Mac's own stores

| # | Deliver | Test |
|---|---|---|
| F3.1 | Calendar, Contacts and Reminders read through the Mac's stores, with the person's yes; contacts become people, events become events | in the app: "what's on tomorrow?" lists tomorrow's events |

### F4. A model of the person

| # | Deliver | Test |
|---|---|---|
| F4.1 | People and places as things, "my sister" resolving to one person | case: "my sister Anna's birthday is 3 May", later "when is my sister's birthday?" answers from the person |
| F4.2 | Each fact carries where it came from (told, seen, guessed), when, and how sure | examples; case: a guess is spoken as a guess, and "how do you know?" names the source |
| F4.3 | Correcting and forgetting: a newer fact replaces the one it contradicts; "forget that" drops it | case: Leeds then Bath leaves one home; "forget my address" leaves none |
| F4.4 | Each step sees the few people, places and facts that matter (found by meaning), within the small context | examples: the prompt stays in size with 1,000 things kept; case: the right person is chosen |
| F4.5 | "What do you know about me": shown grouped, each correctable or forgettable | in the app: ask, forget one, ask again and it is gone |

### F5. Trust

| # | Deliver | Test |
|---|---|---|
| F5.1 | A record of everything kin (and every ability) did, in plain words, linked to what it touched; "what have you done today?" | store check: every put, send and drop in a case leaves one record line; in the app the answer matches |
| F5.2 | Asking first, by kind of action, each yes for one action only | case: two sends need two yeses |
| F5.3 | Undo from the record; 30 days' grace on deletes | store check: undo brings a thing back; gone after the grace period |
| F5.4 | What each connection and ability may read and do, and a way to turn it off | in the app: turn one off, kin says it no longer reads it |
| F5.5 | Export everything as plain files, and import them | a fresh kin fed the export answers the same |

### F6. Growing on the foundation

| # | Deliver | Test |
|---|---|---|
| F6.1 | Abilities read and keep the person's things through kin, shapes checked, every change recorded (F5.1) and asked for (F5.2) | case: a grown ability keeps an event that a later question finds |
| F6.2 | Abilities run on a schedule through the keeper (F2.4), keep their own state, and are tested on their examples before they are kept | case: kin grows a scheduled ability and it runs |
| F6.3 | Apps kin makes read and write the shared kinds (`kin.things(kind)`, `kin.keep(thing)`) | in the app: a shopping-list app shows the list kept earlier, and an item added in it is found later |
| F6.4 | Abilities and their sign-ins kept, listed and removable (with F5.4) | in the app: list, remove one, it no longer runs |

## Kin builds these itself

Each is a growth test, run when the foundation it needs is in: a plain request, and kin must build it with no
code from us. A failure is a foundation gap to fix (above), not a feature to hand-write.

| Kin builds | Needs | Test |
|---|---|---|
| Reading Gmail and Google Calendar into people and events | F4, F5, F6 | case against the bench mail server: "keep my mail in mind" ends in an ability that brings new mail in |
| Keeping current: new mail and events taken in on a schedule | F2.4, F6.2 | store check: a new test message becomes a linked thing within 15 minutes |
| Sending an email or invite, with a yes | F5.2, F6.1 | case: drafted, confirmed, sent to the bench server; never sent without the yes |
| Follow-ups on things in flight (a parcel, a promised call) | F2, F4 | case: "the parcel comes Friday", and on Saturday kin asks |
| Preferences in what it suggests | F4 | case: "I'm vegetarian", then dinner ideas with no meat |
| A sense of the person's day (when they like to hear from kin) | F2.2, F4 | case: a non-urgent thing waits for the morning |
| Receipts and bills becoming spending | F1, F4, F6 | case: a receipt photo becomes `money` linked to the shop |
| Travel times to places | F4, F6 | case: "how long to work?" uses the place and a grown route lookup |

## Done

The foundation merged, `./test.sh` green, every growth test passing with kin building the feature itself, and a
week of real use in which kin remembers people and places, keeps time while closed, and everything it or its
abilities changed can be seen and undone.

### F7. Memory, cues, beyond the window

| # | Deliver | Test |
|---|---|---|
| F7.1 | Revisit by when (ADR 0024): every answer's trail line kept in full; look back and revisit by time words on the person's clock and by meaning | examples on time windows (just, lunchtime, yesterday, on Monday across a week end); cases: "what did you just say?" repeats the last answer; "back to what we were saying at lunchtime" revisits that thread |
| F7.2 | Cues (ADR 0046): what the person asked kin to hold on to, on the edge in every conversation and in every prompt; and the focus, what the conversation is about, which "this" resolves to | examples; case: "keep Anna in mind", then "when is her birthday?" answers from Anna; in the app: they form on the edge, a touch brings one into the answer, let go dissolves it |
| F7.3 | Beyond the window (ADR 0026): Mail messages, contacts, links and text dropped are understood and in focus; then kin's small presence outside its window and a key to bring kin forward | cases on a dropped message and vCard; in the app: drag a Mail message on kin, "reply saying yes" drafts to its sender |

