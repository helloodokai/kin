# 0067: one hand draws the diagrams

Status: accepted
Scope: `ui/drawing.js`, `kit()` in `ui/page.js`, `maker_prompt()` and `look_words()` in `maker.vow`

## Context

A diagram kin made was drawn from nothing each time: its own type, its own colours, its own layout. Models draw outlines in
primary colours when left to it, with labels over each other. It looked like a school worksheet.

## Decision

- **The style is chosen by the subject**, before anything else: how a thing works is a technical drawing; what a thing is,
  the thing itself, painted or in space; light and weather, as they look; how much, a chart; an idea, words on a grid.
- **The design is kin's, in a drawing kit** (`kin.drawing`): flat tones of the page's own ink, three weights of line, one
  accent and one opposed pair. The title above, the names of the parts in two straight columns, the stages in a row beneath.
  No gradients, shine or shadows. The maker gives only the true shape of the thing and how it moves.
- **The kit does what models do badly.** It finds how large the drawing is and stands it in the middle; it sets the names
  so none meet; it holds them still while their parts move; it takes a point written either way.
- **A name that points at nothing is a fault**, told to the maker like any other, so the part is drawn or the name moved.
- **A page put right keeps how it was drawn.** It used to fall back to a canvas of its own.

Nothing in it is about any one subject.
