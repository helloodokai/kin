# 0002: The model replies with blocks, never HTML

Status: accepted
Scope: `ui/`, the `turn` door

## Context

Generated HTML is slow for a small model to write, easy to get wrong, and a way for fetched
content to inject script into the page.

## Decision

- The model MUST reply with blocks of a fixed shape (`say`, `ask`, `show`), produced with `ask_json`.
- The page MUST draw blocks with its own renderer.
- The page MUST NOT insert model or fetched text as HTML; text goes in as text.

## Consequences

- A small model cannot produce an undrawable screen.
- The look is owned by the renderer, so it stays consistent and can be made beautiful once.
- A new kind of interface means a new block kind in the renderer, a deliberate change.

Check: `grep -rn "innerHTML\|insertAdjacentHTML\|outerHTML" ui/` finds no use with model or fetched text.
