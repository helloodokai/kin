# 0008: Made apps keep their own data

Status: accepted (extends 0006); storage revised, see the end
Scope: `app_data`, `app_save`, `ui/blocks.js`

## Context

An app kin makes (0006) forgot everything when it closed. A habit tracker or a budget that forgets is not
software anyone keeps using, and kin could not answer questions about what was done in it.

## Decision

- Inside its frame an app sees `window.kin.data` (what it kept last time, `{}` at first) and calls
  `kin.save(object)`. The save goes to kin's page by `postMessage`, which passes it on only from that frame,
  only as JSON text of at most 200 kB, to `app_save(id, json)`.
- `app_save` keeps it only for a document of kind `app`, only a JSON object, replacing what that app kept before.
- What an app keeps is listed with it under "Apps made before" in every step, clipped, so kin answers
  questions about it without opening it.
- The kept JSON is written into the frame with `<`, U+2028 and U+2029 escaped, so it cannot close the script.

## Consequences

- An app still reaches nothing but its own data: no network, no other documents, no doors.
- kin can read but not yet change an app's data; "add a walk for yesterday" needs the app open.

## Revised: data is a document like any other

The data an app keeps is a document of kind `data` that belongs to the app (the `of` column). `app_save`
replaces it, and the model's `put` with that document's id replaces it too, so "I also walked yesterday"
changes the habit tracker's data with no code for apps. The app list shows each app's data and its id.
