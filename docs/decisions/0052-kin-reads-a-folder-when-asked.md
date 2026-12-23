# 0052 kin reads a folder when asked

## Context

Asked to summarise the files on the desktop, kin laid out old things it kept itself (`gather`), as it had no way to see
a folder and was told never to say it could not.

## Decision

- **A step of its own.** `folder` lists what is in a folder of theirs, newest first, with how each file starts when what
  they say matters (`words`), or reads one file whole (`name`). `gather` is only for what kin keeps.
- **Only when they ask.** Never in an unasked turn, never for a pin.
- **Only reading, only their home.** The reader (reader.m, `kin-read`) cannot write, and refuses anything outside the
  home folder, hidden, in Library, or reached by a link that leads out. kin itself still cannot leave its own folders:
  it leaves a wish in `folders/` and grow.sh runs the reader, as with the speller.
- **macOS asks them.** The first time in the Desktop, Documents or Downloads, macOS asks whether kin may. kin waits up
  to 20 seconds, then says to press Allow and ask again.
- **None of it is kept.** The words are read for that request; the wish and what came back are cleared at once. They go
  to the model kin runs on, as anything they show kin does.
- **What can be read:** plain text, Markdown, code, PDF, RTF and Word. Pictures, films, spreadsheets, files over 40 MB and
  files still in iCloud are listed, and kin says it could not read them. At most 60 things a folder.

## Consequences

kin cannot move, rename or delete a file, and does not look inside folders within a folder unless asked for one.
