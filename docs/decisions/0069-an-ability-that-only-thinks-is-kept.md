# 0069: An ability that only works things out is kept without asking

Status: accepted; revises ADR 0010
Scope: `only_thinks()` in `ability.vow`, `grow_held()` in `main.vow`

## Context

kin asked "Keep it?" for every ability it grew. For one that reads the moon's phase from a date, or turns words into
Morse, there is nothing to decide: it can reach nothing. The question only got in the way of the answer.

## Decision

- An ability the compiler proves pure (it computes, and at most uses memory) is kept at once, and used in the same work.
- Any other effect at all, network, keys or the clock, is asked about as before. The compiler's card decides, never the
  model's word.
- It is listed with the rest in the settings, and removed there.

## Consequences

- kin learns such things in one go, and the answer is what the person sees.
- They are not told each time something small was learned; the settings say what there is.
