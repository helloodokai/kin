# 0054 work with: kin and an app side by side

## Context

kin can look at an app and work it (ADR 0015, 0037), but its own window sat over the app or behind it, so the two were
never seen together. Working on something in an app for a while meant going back and forth.

## Decision

- **Side by side.** kin takes a third of its own screen (the app comes to it from any other), on the left or the right as they chose in settings, never narrower than its window goes, and the app the
  rest. An app that will not go that narrow keeps its width and kin takes what is left. Where both were is kept.
- **Said outright, it just happens.** "work with Calendar", "work with Chrome: notion.so", "work with notion.so" (a slash
  first is fine) are taken with no model and no question, and so is one click in the perch. An app that is not open is opened;
  a page opens in kin's own tab (ADR 0048). "and ..." after it is what they want done there, next.
- **Worked out, kin asks first.** When kin's model takes them to mean it, or the name could be more than one app, it is one
  question: Shall I work with Calendar? kin never moves a window unasked.
- **One yes covers the work.** Working with an app is their yes to working in it: typing, filling, pressing and keys go
  straight on. Only a step that would send, post, share, spend, book, sign or delete is still asked, each time (this narrows
  ADR 0032, 0034 and 0037 for that one app while it is beside kin). Return in any field
  but a search, and a button that says it sends, buys or deletes, always ask, with the words that would go shown under the
  question; the decision model judges the rest, and with no judgement it asks. (Judged alone, it once let a message go to
  another assistant with a yes in it the person never gave.) kin writes for them only what they told it to say.
- **A question stands over everything,** here and anywhere: cues and pins step back and cannot cover it or dim it.
- **What they ask is about that app** unless it is plainly about something else: its window is read with every ask, a blank screen or not. An app can
  take seconds to give its words the first time, so kin asks for them as the two come together (`ready_with`).
- **Done with it** in words ("all done", "come back", "stop working with Spotify", or their own way of saying it), by the cross or in the perch puts both windows back; one they have moved since stays where they
  put it. An app they close is done with. kin opened again carries on if the app is still there. kin comes to the front as
  they part, and does what they asked in the same breath: "Done with Maps. Draw me a ship" (`next_after`).
- **"Show me" is the app's to do.** With Maps beside kin, "show me Lisbon" is the map going there, not the flock drawing it.
- **The flock leans on the seam** (docs/look.html), and the pins (or the cues, with kin on the right) step back from it.
- **It shows which app.** The flock forms the app's mark as they come together, and a small one stays by the thread. The mark
  is found in the app's own icon, read by `kin-read` beside kin, so it works for any app and kin keeps no logos.

The windows are moved by Vow (`window_place`, `screen_room`, v0.60), not by a helper of kin's: it is general, and any app
made with Vow may want it.

## Consequences

macOS moves other apps' windows only for a program allowed under Accessibility, as pressing and typing already need. Vow waits until
the mouse and keyboard have been still a moment, so the windows follow the flock by a second or two.
