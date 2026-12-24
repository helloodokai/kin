# 0062: kin knows the Mac it runs on

Status: accepted
Scope: `vitals.m` (in `kin-read`), the action `mac`, `how_the_mac_is()` and `app_mac()` in `main.vow`, `kin.mac()` in `ui/lend.js`

## Context

Asked how much battery was left, kin could not say. Asked about space or what was slowing the Mac, it opened Disk Utility
or Activity Monitor over the person's work and read the window, which took from 20 seconds to a minute. Something that is
most of what a person sees of their Mac has to know how that Mac is.

## Decision

- **The Mac's vitals are read all at once**: battery, space, memory, what is busy (an app and its helpers counted as one),
  network, sound, screens, open apps and macOS itself. It takes under a second, opens nothing, changes nothing, and asks
  macOS for nothing the person would have to allow.
- **The reader does it**, as with folders (ADR 0052): kin runs no program itself.
- **It goes as data, not words**: the same reading answers a question, keeps a pin fresh, and feeds an app.
- **A pin can come from it**, so "keep an eye on my battery" needs no app.
- **An app is lent it once, on the person's yes**, like the rest of the Mac (ADR 0061). A copy being tried sees a made-up Mac.

## Consequences

- macOS gives a Wi-Fi network's name only to an app allowed to know where the person is; kin says so when asked.
- Nothing of it is kept, but what a pin shows.
- Changing any of it (the volume, dark mode) is still done in the Mac's own settings, on a yes.
