# 0021: Trust: a record of what kin did, a yes before each send, and everything removable and portable

Status: accepted
Scope: the `record` table (store step 6), `record()`, `record_folded()`, `record_words()`; `carry_out()`, the
`send` input, kind `asking`; `GRACE_DAYS`; `reach()`, `turn_off()`, `set_mac()`; export.vow, `export_all()`,
`import_all()`, `store_dump()`, `store_take()`; docs/foundation.md F5

## Context

kin keeps a person's things, and abilities it grows act for them. Neither is safe to rely on if the person can't
see what was done, stop something before it leaves the Mac, take back a mistake, turn off what kin can reach,
or take everything with them.

## Decision

- **The record.** One plain line for everything kin or an ability did, at the person's own time, linked to
  the thing it touched: "Kept the list “Films”", "Dropped Tom", "Reminded you: Dentist", "Used read recent
  gmail", "Kept up with your Mac: 3 changes". It is written at the doors (put, change, drop, undo, forget,
  learn, use, send, the keeper's reminders, Mac reading, export and import), never by the model, so it can't
  be skipped or dressed up. "What have you done today?" is a recall, answered from it.
- **A yes before each send.** A fetch that is not GET (an email, a booking, a delete) is held, kept as an
  `asking` document, and shown as one plain line and "Yes, do it". The yes comes back as its own input, naming
  that one held action, and is spent on it: two sends need two yeses, the model can't grant itself one, and a
  remembered recipe never replays a send.
- **Undo, with grace.** Every change keeps an earlier copy (ADR 0017); a dropped thing can be
  brought back for 30 days, then its earlier copies go when the store next opens.
- **What kin can reach.** The settings list each kept ability, sign-in and learned key with what it may do in
  plain words (from what the compiler proved for an ability). Remove turns one off for good: the ability's
  program goes, a sign-in's tokens and a key leave the keychain. Turning off one of the Mac's stores lets go
  of kin's copies of it.
- **Export and import.** Export writes a folder in Downloads: `kin.json`, which a fresh kin takes back whole
  (things, facts, habits, photos and their links; not kin's working notes), a Markdown file per kind as kin
  draws it, and the photos. Import matches what is already there by kind and body, so it never doubles up.
  Forgetting everything now takes earlier copies and the record with it.

## Tests

tests/store.py: a drop, undo and drop leave three record lines; a thing dropped 31 days ago doesn't come back;
an export fed to a fresh kin holds the same things, and importing it twice adds nothing. Cases
`records-what-it-did` and `asks-before-each-send`. Examples on the record, `record_words`, `sends`,
`send_words`, `exported`, `kind_markdown` and a dump taken into a fresh store.
