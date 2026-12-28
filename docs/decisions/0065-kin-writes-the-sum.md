# 0065: kin writes the sum, and its own code works it out

Status: accepted
Scope: `sums.vow`, `step_action()` in `jobs.vow`, `belies_sums()` in `main.vow`, the prompt

## Context

A model does arithmetic by guessing what the answer looks like. Asked what 250 a month at 4% comes to in 12 years, kin
said about 45,200; it is 46,109. A figure that looks right and is wrong is worse than none, and nobody checks it.

## Decision

- **kin writes the sum, not the figure**: `{= 250 * ((1 + 0.04 / 12) ^ 144 - 1) / (0.04 / 12) : 0 =}` wherever the figure
  goes, in words or in a table's or chart's figures. The number after the colon is how many decimal places.
- **It is worked out where the step is read**, before anything else sees it, so there is no extra call and no wait. In words
  thousands are marked; in a figure of its own it stays a plain number.
- **Days are counted the same way**: `days(from, to)` and `workdays(from, to)` inside a sum, from the calendar. A model asked
  for the working days in five weeks said 25 where there were 23.
- **A sum that cannot be worked out goes back to kin**, never to the person.
- **The words are held against the figures.** kin writes "the two smaller ones win" before it knows; the decision model
  asks whether what it says is belied by its own figures, and if so it is said again with them in hand. Only a reply with a
  sum in it is asked about.

## Not chosen

- A calculator kin calls as a step: a second model call for every sum, seconds each.
- Working out sums found in plain words: it cannot tell a sum from a date or a score.

28 December 2026: a time of day is worked out too. "When do I leave?" was answered "Leave at 74:10": `{= 07:10 - 2h - 1h =}` was read as 7 with "10 - 2h - 1h" for its decimal places, and
the model had put its own 4:10 after it. A time with hours and minutes added or taken off is a time, and one time less another is how long it is between them. What follows the colon and is not a
number of places makes it no sum, so it goes back. `date_days("2027-03-14")`, which some models write, is that day as a number.
