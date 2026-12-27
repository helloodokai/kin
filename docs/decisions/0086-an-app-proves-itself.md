# 0086 An app proves itself, and has kin's models

Status: accepted (widens 0056 and 0059)
Scope: `ui/proof.js`, `ui/made.js`, `ui/page.js`, `ui/lend.js`, `maker.vow`, the app doors in `main.vow`

## Context

An app was tried before anyone saw it, but only for errors and for showing nothing. One could run cleanly, look right and
not do its job: a Play button that played nothing. The person found out, and could only say so in words, which gave the
maker nothing to go on. And an app could ask kin's model one question in words, and no more.

## Decision

- **Checks.** The maker ends each page with a `kin.check` for each thing the page is for. Each runs in a copy of
  its own that nobody sees, which begins with nothing kept and makes no sound in the room, so none trips over what
  another left; three copies at once, or one of a scene. What a check has to use is what a person has: a
  press held as long as a finger holds it and only where nothing lies over the thing, letters typed one at a time, keys,
  a drag. What it looks for is the outcome: words on the page, sound that reaches the speakers, anything true once it
  worked. A check that fails goes back to the maker like any other fault, with what had been done and what the page then
  said, and the maker judges whether the page or the check is wrong. One with something to use and no checks is asked for
  them, once. kin knows nothing of what any app is for: only the maker does.
- **Not working.** An open app has a second small icon beside its cross. Pressed, kin asks what they expected (they need
  not say), and the maker is given: what they pressed and typed (how many letters, never which), whether anything came of
  it, errors and what the page logged, everything it asked kin or the web for with how long that took and what is still
  waiting, whether sound is running and heard, which controls are off or covered, its words, what it keeps, the window as
  it stood when the model can see, and what fails in a fresh copy. All of it is noted in the app's own frame and stays there
  until they press. The app stays in their hands meanwhile. Another takes its place only when every check it has passes, one
  for this fault among them; otherwise it is left as it was, and kin says so.
- **Any model of theirs.** `kin.think` takes a conversation, pictures, the shape of the answer and how hard to think, and
  gives the answer as it is written. `kin.models` names the ones they have: using any but the one kin thinks with is a
  yes of its own, as it may cost them. `kin.search`, `kin.embed` and `kin.paint` are what kin has of those. Keys stay with
  the Vow program: a page never sees one.
- **Agents.** `kin.agent` gives a model a goal and the page's own functions as tools, one at a time, in words any model can
  follow, so it works with every provider. The loop runs in the page: an agent can do what its app can and nothing more.
- **The maker is told where it is.** What works in the frame (WebAssembly, WebGPU, workers, video encoding) and what does
  not (storage of its own, WebSocket, an AudioWorklet), found by trying each, and which abilities there are.
- **In a copy being tried** no model is asked and nothing is spent: an answer is the very example the page gave of the
  shape it wants, and an agent uses each of its tools once.

## Consequences

Making takes longer: ten to twenty seconds to try a page, and a round of about half a minute for each repair, three at most.
A check can itself be wrong, and costs a round to put right. An app that runs but still fails one after that is opened at its
best, kin says something in it is not right, and it is kept so that opening it again does not begin the repairs again. A model's real answers are not tried, only that the page can use one. Vow compiled to WebAssembly is not made for a
page yet: it needs a linker most Macs lack, and an ability does the same work on the Mac itself.

Added for 0.54.0: a slip in a check never stops the app. The checks are written last, in the script that runs the page, so one
bracket too many in one of them left nothing on screen. A script that cannot be read, and can be without its checks, runs
without them, and they are asked for again once the app is open. Its checks also run as a rolling three, each begun as soon as
its copy is up, since what a check looks for it waits for: only the copy with everything in it used is watched for a while first.
