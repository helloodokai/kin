# 0042 Files they can edit

Status: accepted, 2026-12-22

## Context

A document kin wrote could only be kept as a PDF, by a click on its …. Asked to "write it in a markdown file and open
it", kin showed it on the screen and saved nothing, and it could not do what its own suggestions offered ("Export that
as Markdown"). Worse, it filled in a file maker it had once made as an app and said to press Save there, with no such
button on the screen.

## Decision

- **The ways are on show.** Under a long answer or a document are PDF, Markdown and Text, there to press, not behind
  the …. The one pressed says when the file is saved and when it could not be, and the flock tells it too.
- **… opens the rest** (0.49.0). Someone who asked to understand a thing properly had to save it to read how it ended. A press on
  the … and the rest comes in where it stops.
- **A message is copied** (0.49.0). Words that are theirs to send elsewhere are written at once, with gaps for what only they
  know, set apart from kin's own by their place alone. Under them is Copy, which takes them as they read, without marks.
- **save is an action.** Asked for a file, kin writes it itself: something new, the answer on their screen, or one of
  their things. The model chooses the name, and .md, .txt or .pdf from what they asked. The answer on the screen is saved as
  it stands, never written out again by the model.
- **Only when asked for a file.** A document they just want written is still the answer on their screen.
- **What was saved is shown.** The document is the answer, with its way marked as saved.
- **kin never points at what is not there.** When a reply sends them to an app whose data it just changed, the app is
  put on the screen with it (`pointed_app()`), decided by the decision model, not by phrases.
- **It needs no yes.** It is a new file in their Downloads, never over another, and only Markdown, plain text or a PDF.
- **The page makes the PDF**, with its pictures: asked for one, kin shows the document and the page saves it at once and
  says how it went.
- Plain text loses the Markdown marks and keeps lists and tables as they are; a link's address follows its words. A
  photo kept in kin is its caption in both, as no other app can open it.

## Consequences

- `files.vow`, the `save_words` door, `words_to_save()`. A save is in the record, so a reply that says a file is saved
  is held against it (ADR 0040).
- A table or a chart is not saved by its number: the model writes it out in Markdown.
