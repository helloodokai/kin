# 0001: Built as a Vow macOS app, with a fixed set of doors

Status: accepted
Scope: `main.vow`, `vow.policy`

## Context

kin lets a model decide what to build at run time. That is only safe if what the model can
reach is fixed and provable, as in Creed. Vow compiles effects into the program and can build a
native macOS app around a web page (`vowc build main.vow --app`).

## Decision

- kin MUST be a Vow app. Every capability the model has MUST be a `pub fn` in `main.vow`.
- A `vow.policy` MUST sit next to `main.vow`, so every door's effects are checked against it.
- New capabilities are added as new doors, never by widening an existing one.

## Consequences

- `vowc review main.vow` lists everything kin can do. That list is the product's boundary.
- The page can reach nothing on its own; everything goes through a door.
- Android and the web are out of reach for now; iOS is possible later with the same code.

Check: `vowc review main.vow` lists only the doors in SPEC.md section 4.
