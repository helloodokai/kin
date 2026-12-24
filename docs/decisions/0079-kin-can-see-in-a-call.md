# 0079 kin can see what you show it in a call

Goes on from ADR 0077, which left the camera and screen out, and replaces how its call is carried. The rest of it stands.

## Context

GPT-Live can see, but only over WebRTC. A page with WebRTC has no sealed frame, and the apps kin makes run in one. Vow 0.86
gives an app a second page for its calls: nobody sees it, it has WebRTC, and the app's own page gains none of it.

## Decision

- **The call is on a page of its own** (ui/call.html), and does nothing else. It has the microphone, the camera and WebRTC,
  and may call two of kin's functions: the one that swaps its offer for OpenAI's answer, so the key stays in the program, and
  the one that gives a picture of the window they are in. kin's own page is as closed as it was.
- **It sees only when asked.** "Look at this" and their camera comes on; "look at my screen" and it is the window they are in,
  taken afresh as they move about. One at a time, only in a call they began.
- **Only their own words can open it.** A page or an email kin read could ask to see too, so before the camera or screen is
  opened a decision is made on what they said and nothing else.
- **Stopping never waits on kin.** While it sees, what they say is checked for a wish to stop before kin's own turn begins. A
  press on the picture stops it, and the end of the call does.
- **What kin sees is on screen the whole time:** the picture itself beside the mic, with a line saying what it is. The menu bar
  says it too, for when they are in another app.
- **The voice is told it sees once pictures have gone,** not as the camera is asked for. Told sooner, it made them up.
- **A connection is given a moment, then begun again.** The first a page makes often finds no way out, however long it waits,
  and the next finds one at once.

## Consequences

Looking costs more than talking does, by the minute, on their key. Pictures go to OpenAI while kin looks, and are not kept by
kin. macOS asks for the camera the first time. macOS only, as Vow's call page is.
