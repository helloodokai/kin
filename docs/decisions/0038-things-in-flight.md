# 0038 Things in flight

## Context

"My headphones are meant to arrive on Friday" got "Noted, I'll have them on the calendar; say the word if you'd
like a nudge", with nothing kept and nothing asked after. Things people wait on or have promised (a parcel, a reply,
money owed, a call they said they'd make) slip between apps, and no assistant follows them up. kin has time (the
keeper, ADR 0018) and events, but its prompt set a reminder only when asked.

## Decision

- A **thing in flight** is kept, unasked, as one event on its day with a **follow-up**: `follow`, when to ask after
  it (the morning after), and `ask`, the question then ("Did the headphones come?"). The keeper asks it once that
  time comes, kin closed (a notification); kin open says it on its screen. kin says it has done so in a few words.
- One put holds both, so kin cannot keep the day and only promise the follow-up: with two events, kin kept one and
  said "I'll ask after it on Saturday".
- Told it came or happened, kin puts the event back done, and nothing is asked. Other reminders are still set only
  when asked.
- The rule is in kin's prompt and the event's shape, domain-neutral: no code for parcels, replies or calls. The growth test is `tests/cases/follows-up-a-delivery.json`: said on Tuesday, asked about on Saturday by
  the keeper with kin closed.

- The growth tests: `follows-up-a-delivery` (said on Tuesday, asked after on Saturday by the keeper, kin closed)
  and `a-thing-in-flight-that-came` (told it came, nothing is asked). Cases can now run a keeper minute.

## Consequences

kin now speaks unasked the day after something was due. Quiet hours hold it back like any reminder, and "never
mind" or done stops it.
