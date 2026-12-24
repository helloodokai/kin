# 0061: An app is lent the Mac too

Status: accepted (widens 0059)
Scope: apps kin makes; `ui/lend.js`, `borrow()` in `ui/page.js`, `app_reads`, `app_screen`, `see` in `main.vow`, `seer.m`

## Context

0059 lent an app what a browser has a word for. An app could still not open a file, know where the person is, read their
day or tell what a picture shows, all of which the Mac can do and kin mostly could.

## Decision

- **What a web page would call still works.** A file input opens the Mac's own picker and a drop arrives as it does in a
  browser: choosing the file is the yes, so nothing more is asked. `navigator.geolocation`, `clipboard.readText`,
  `getDisplayMedia` and `window.open` or a link are asked for once, as in 0059.
- **What a browser has no word for is kin's**: `kin.calendar(from, to)`, `kin.contacts(words)` and `kin.reminders()`,
  each asked for once and only ever read.
- **The Mac's eye** is `kin.see(picture)`: the lines of words in it, what it shows, faces, people, animals and codes, each
  with its place. It asks nothing: the picture is one the app already has, and it never leaves the Mac. The **seer**, a
  helper beside kin, does it, as kin runs no program itself. It is made ready as kin opens, since macOS takes a while over a
  new kin's first look.
- **A photo the person gave kin goes into an app they ask for with it**, and an app made over keeps what it was given.
- **A copy only being tried sees made-up things**, never the person's day, people or place.

## Consequences

- macOS asks too, once for kin, the first time any app needs the place, calendar, contacts or reminders.
- An app cannot change the calendar, contacts or reminders. It asks kin to (`kin.ask`), which is asked every time.
- Still not to be had: Bluetooth and USB, which kin has not got either.
