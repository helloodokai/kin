# 0009: A glance on opening

Status: accepted
Scope: `glance`, `remember`, `docs_of_kind`, `content_of`, `ui/kin.js`

## Context

kin learned habits (recipes) but only used them when asked again. Something that knows you check the
weather every morning should just tell you, when it matters, without being asked. It should also stay
quiet when it has nothing to say: a home screen that always talks is noise.

## Decision

- On opening, the page calls `glance()`. It takes the person's most used recipe (two or more uses), replays its
  fetches and searches with no model, then makes one model call that returns a line or nothing.
  The prompt tells it that saying nothing is the usual answer.
- A line it says goes into the thread (on screen, in recent steps, the fresh document as context), so a
  follow-up like "will it clear up?" works.
- It shows softly, as the screen's only content, and only if the person has not started typing.

- **A new day is an opening** (added for 0.45.0). kin is left open for days, and what it does on opening came only when
  it was started, so whoever keeps it nearby got the least of it. The first sign of them after four in the morning opens
  it again, on a clear screen with nothing typed and nothing of theirs in front; otherwise it waits for the next sign.

Fixes this needed, and that help every request:

- Recipes are keyed on the request alone, not the request plus the one before. Every answer counts as a use,
  including made pages. Only fetches and searches go into a recipe, since reads and pages need the model.
  A run that only reused what it knew keeps the steps that once fetched it.
- `docs_of_kind` matches the kind exactly. `find_docs("about")` had matched any page that mentions "about",
  which filled "About the person" in every prompt with fetched pages.
- `content_of` drops menu lines (a few words and one link) from fetched pages, so the model's view of a page
  is its content. It was 3000 characters of Met Office menu before the forecast.

## Consequences

- Opening costs one model call, and only once a habit exists.
- Only the most used habit is glanced at. Several habits, time of day and what changed since last time come later.
