# 0019: The Mac's own Calendar, Contacts and Reminders, mirrored as things

Status: accepted
Scope: mac.vow, the `set_mac` and `mac_sync` doors, the settings' "Your Mac" row, vow.policy; docs/foundation.md F3

## Context

Most of a person's time and people already live in their Mac's Calendar, Contacts and Reminders, often synced
from a phone and shared with others. kin can't be the place their life is kept if it starts empty and can't see
those. kin also has to keep one way of finding things: an answer about Friday should not have to look in two
places with two shapes.

## Decision

- **Read only, and only what the person turns on.** The settings have a "Your Mac" row: Calendar, Contacts,
  Reminders, each off until pressed. The first read asks the person through the Mac's own prompt; if they say no
  there, kin says where to allow it. kin's policy allows `Calendar(read)`, `Contacts(read)` and
  `Reminders(read)` and nothing that writes, so the compiler holds kin to never changing them.
- **Mirrored as things.** Calendar events (from 90 days back to a year ahead) become events, contacts become
  people, each Reminders list becomes a list, and a reminder with a time also becomes an event. Each carries the
  Mac's id in `mac` (`cal:`, `con:`, `rem:`, `list:`), so a later read changes it in place, or drops it when it
  has gone from the Mac. kin's own things are never touched by this.
- **An empty one is not believed.** The Mac can open Contacts or Calendar and give nothing at all, as it did to a copy of
  kin it did not know, and kin let go of everyone it had kept from there. With more than a handful kept, none at all is
  taken as not read. Turning the store off still lets go of every copy.
- **Kept up** when kin opens and every quarter of an hour while it is open, and at once when a store is turned on.
- **The Mac keeps telling its own reminders.** Mirrored things never have `remind`, so the keeper never tells
  the same thing twice.
- **Times are the person's.** The Mac's stores give UTC; each is turned into local time with the time zone rules
  for its own date (Vow's `local_time`), so an event across a clock change keeps its hour.

## Consequences

- "What's on tomorrow?" finds tomorrow's events however they were made, with one shape.
- A change kin's person makes on their phone reaches kin within a quarter of an hour.
- kin can't add to the Mac's calendar. When it should (sending invitations, keeping a shared calendar), that is
  a growth to ask for, with `Calendar(write)` added to the policy in review.
