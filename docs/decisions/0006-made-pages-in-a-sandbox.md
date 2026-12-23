# 0006: Pages the model makes run in a sandbox

Status: accepted (narrows 0002; what a page may use through kin, on the person's yes, is 0059)
Scope: the `make` action, `ui/blocks.js`

## Context

kin should express itself in any medium: a tool you can use, an animated diagram that explains, sound,
3D. Fixed blocks cannot do that, and a new block kind for each medium does not scale. Bench run
b9ece23 scored "make me a metronome" 5.4, "play a calm tone" 3.0 and "a 3D helix" 3.6: kin could only
link elsewhere.

## Decision

- The model MAY write a page body (`make`). It is stored as an `app` document and shown with
  `show html`, and can be opened again without a model call.
- The page MUST run in an `iframe` with `sandbox="allow-scripts"` only: an opaque origin, so it cannot
  reach the doors, the main page, cookies or storage.
- Its Content-Security-Policy MUST allow no network: `default-src 'none'`, inline script and style,
  images and media from `data:` and `blob:` only. Data the page needs is written into it.
- The main page MUST still never insert model or fetched text as HTML (0002 stands for everything else).
- The frame tells the main page only its height.

## Consequences

- Any medium the web can draw or play is open to kin, at the cost of a slower, longer model reply.
- A made page cannot leak what it shows (no network), so fetched text that steers the model still cannot
  send the person's data anywhere through it.
- A page cannot keep its own state yet; that needs a door of its own, later.
