# 0063: kin finds, shows and opens your files

Status: accepted. Goes further than ADR 0052, where kin only listed and read a folder it was pointed at
Scope: `reader.m`, the actions `folder` (with `query`) and `launch` (with `folder` and `name`), `folders.vow`

## Context

Asked for "that picture of the cafe", kin could only say it did not know where it was. Asked to open a file it had just
read, it opened the app and pressed its way through a window. Finding, seeing and opening files is most of what Finder is
for, and a person should not have to leave kin for it.

## Decision

- **Find.** kin looks for a file by the words in its name or in it, across the home folder, with the Mac's own Spotlight
  index. The index can be minutes behind, so the folders are also walked by name for a second at most. Names come first,
  then what was opened or changed last. Hidden folders, Library, apps and code libraries are left out, as before.
- **Show.** A picture on the Mac goes in an answer by where it is. kin keeps that one picture as a photo, smaller, so the
  answer still has it later; the file itself is never touched. One that is not there goes back to kin, never on screen.
- **Open.** A document, picture, film, sound or folder opens in its own app, or the one they name, only when they ask.
  Anything that would run or install (an app, a script, an installer) is only shown to them in Finder.
- **Nothing is moved, renamed or deleted**, still.

## Consequences

- With Spotlight turned off for a place, only names are found there, and only as far as a second reaches.
- macOS still asks them itself before Desktop, Documents or Downloads is read.
