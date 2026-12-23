# 0059: An app is lent what kin can use

Status: accepted (widens 0006 and 0056)
Scope: apps kin makes; `lend.vow`, `ui/lend.js`, `borrow()` in `ui/page.js`

## Context

An app kin made ran sealed off from everything, so a sound meter could not hear, a mirror could not see and nothing could
be live. kin itself can do all of that. An app of kin's should be able to do what kin can.

## Decision

- **The app calls what any web page would.** `getUserMedia`, `fetch` and `clipboard.writeText` work as they do in a
  browser, so code from anywhere, and libraries, work unchanged. For what a browser has no word for there is
  `kin.notify(words)`, `kin.think(words)` (the model, in words alone) and `kin.ask(words)` (kin does something).
- **The person says yes, in kin's own question**, when it is first used: once for each app and each thing, and for a site
  by its name. A no holds until the app is closed. `kin.ask` is asked every time, with the very words, and goes through kin
  as anything they typed would, so what kin asks before (sending, posting) it still asks.
- **The frame stays sealed** (0006). Nothing is opened in it: kin's page uses the thing and passes it in, sound and
  pictures a piece at a time. So nothing is used that kin did not hand over, and a yes to one thing opens no other.
- **The Vow program checks a site, the model and a notification itself**, not only the page. None of the person's keys is
  ever filled into what an app sends.
- **It is let go** when the app stops its track or closes, and **taken back** in what kin can reach.
- **A copy only being tried uses nothing**: it hears a hum and sees a colour, and what it would send, tell or ask for is
  not. It may read a site, on the person's yes, as the page cannot be known to work without what is there.
- While kin asks, the app in front steps back, as cues and pins do.

## Consequences

- An app with a site lent to it could send there what is kept in it, the person's things it reads among them. The question
  says so.
- `<img src="https://...">` and a script by address still do not load: a page fetches, and shows what came.
- Still not to be had: files the person picks (they drop them on kin), location, Bluetooth and USB, which kin has not got
  either. When kin gets one, it is lent the same way.
