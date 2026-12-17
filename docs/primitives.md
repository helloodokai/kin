# kin's primitives

kin should have a few primitives that compose, not a feature for each thing it can do.
A new capability is a new composition. A new primitive is only added when no composition reaches it.

## The six

| Primitive | What it is | Today |
|---|---|---|
| **doc** | Everything kept: `{id, kind, body, of?}`. One store, searchable. `of` ties a doc to another (an app's data, a note about a key). | docs table |
| **event** | Something that happened: words, a form, a photo or file given, the page opened, an app saving, later a time or a change. Each event starts a turn. | text, form, given, next; glance and app_save are separate doors |
| **act** | Touch the world: `search`, `fetch`, `read`, `find`, `put`, `drop`. | work() |
| **express** | Reach the person: `say`, `ask`, `show`, `make`, or nothing. | blocks |
| **recipe** | Acts that once reached an outcome, kept and replayed with no model. | recipes |
| **think** | One model call that picks the next act or expression from just enough context. | step() |

A turn is: event, then think, act, think, act... until express. Recipes let a turn skip think.

## Compositions

- **Answer a question**: event(words), think, act(search, fetch, read), express(say or show).
- **Get my email**: as above, with ask(secret field) the first time; the recipe replays the fetch after.
- **Make a tool**: event(words), think, express(make). A made page is a doc of kind app.
- **App that remembers**: the app's saves are event(app saved) and act(put a doc `of` the app). kin changes the same doc with put, so "add a walk for yesterday" needs no new code.
- **Glance**: event(opened), recipe(the most used one), think, express(say or nothing).
- **Photo of a receipt**: event(photo given), think (it sees the image), act(put a table), express(show).
- **Learning about the person**: think may put a note doc of kind about; notes ride in every think.

## Folding in what is special today

1. Done: `glance()` is now `turn({"event": "opened"})`, and express gained `quiet`.
2. Done: an app's data is a doc of kind `data` with `of` set to the app. `put` with a `doc` replaces a document
   whole, so kin changes an app's data the way it changes a list. Changing what is on screen (or the data of
   the app on screen) redraws it with no further model call.
3. Done: the `take` door is gone; the page keeps a dropped photo or file with `put`, then sends the turn `given` its id. `eyes` stays a device door.

Each fold has to keep the bench where it is or raise it.

## Time is an event

The page sends its own clock (`now`, `day`) with every turn, and a `tick` event each idle minute. Anything later
or regular is a `when` doc (`at`, `every`, `ask`) the model writes with `put`. On a tick, the first due `when`
becomes the request, as if asked then; one that repeats moves to its next time, one that does not is dropped.
Reminders, daily briefings and checks are the same thing: no scheduler, no feature per kind.
