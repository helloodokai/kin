# 0039 What can wait waits for the morning

Status: accepted, 2026-12-21; refines ADR 0018 and ADR 0032

## Context

Quiet hours (ADR 0018) held back every telling, so a reminder the person set for 23:00 to take a dose of medicine
came at 07:00. And an offer kin noticed while watching (ADR 0032) came as a notification at any hour, though it was
never urgent. The growth test "a sense of the person's day" asks that a thing that can wait does, and the rest
comes on time.

## Decision

- **The model judges what cannot wait.** When it keeps a reminder it sets `urgent: true` only when it cannot wait
  for the morning: a dose of medicine, an early train, something to do that same
  night, which is no use by morning (lock up, put the bins out), something they say they must not miss. There is no list of
  urgent kinds of thing in code.
- **Quiet hours hold back what can wait.** A reminder due in quiet hours waits for them to end, unless it is
  urgent. A follow-up waits too (it is the morning after anyway). An offer from watching is never told in quiet
  hours: it only waits in the perch, where the person finds it if they look.
- **What kin says of it is so.** A reminder that lands in quiet hours without saying whether it can wait goes back to
  the model once, told when it would come (`hush_unsaid()`): "I'll remind you at 11" is never said of one held to 07:00.
- An urgent event shows the model "told even in quiet hours", so it can say so and take it off when asked.

## Consequences

- One field on events, `urgent`, checked as true or false when kept; `event_due()` lets it through quiet hours.
- Two growth tests: `a-reminder-that-cannot-wait` (an antibiotics dose at 23:00 is told at 23:00) and
  `a-reminder-that-can-wait` (a "no rush" thought at 23:00 is told at 07:00). Conversation cases can now check
  what the keeper says at one minute (`says`, `not_says` on a keeper turn).
