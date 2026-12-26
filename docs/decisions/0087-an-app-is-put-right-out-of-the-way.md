# 0087 An app is put right out of the way

Status: accepted (changes 0086 and 0056)
Scope: `ui/made.js`, `mends` in `ui/kin.js`, `ui/lend.js`

## Context

An app that failed its trial was put right in the middle of the screen: minutes of a hammer, with nothing else to be done
meanwhile. What kin said of it went when they looked at another app and came back. One that never passed was tried and put
right again each time it was opened, and one made before there were checks was written again before it could be seen.

## Decision

- **It tries to open.** A new or changed app is tried first. One that works opens. One with no checks opens too, and is
  asked for them as it is looked over.
- **If it fails, an offshoot puts it right.** They see it fail, kin says so, and the screen is theirs. The offshoot says
  what is not right yet, the part being written and how long it has taken; its cross stops it. Done, it is ready to open,
  and comes home by itself to an empty screen. The same goes for an app they say is not working, which stays in their
  hands meanwhile.
- **Ready means ready.** One made by an offshoot is tried, and put right, before the offshoot says it is ready, so it opens
  the moment they want it. One that reaches a site or needs a library is tried as it opens, when they can be asked.
- **Once.** After at most three tries the best there has been is kept as looked over. Opening it again opens it: nothing
  is tried or put right again until it is changed or they press the wrench. One of which nothing can be seen is the
  exception, as there is nothing to open.
- **Nobody is asked anything by a copy out of sight.** A site or a library it has no yes for is refused, and the maker is
  told that is no fault of the page. They are asked when they open it.
- **A question stays until it is answered.** An answer fading as it comes does not take it along, and a copy being tried
  waits while it is read, then is tried again.

## Consequences

An app can open with something in it still not right; its offshoot says so, and the wrench is how to go on. The work is the
page's own, so quitting kin ends it, and the app is tried again when it is next opened.
