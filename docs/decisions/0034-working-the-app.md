# 0034 Working the app you're in

## Context

Reading an app's window (ADR 0015, revised) gets kin a whole email or page, but what someone asks about is often a
press or two away: the next email in a thread, a collapsed reply, the second page of results, another tab. People
want kin to find it the way they would, by scrolling and pressing, without handing their Mac over. Driving apps is
not what kin is for, but it should be able to.

## Decision

- Two actions work the app they are in, behind kin and without moving the pointer (Vow v0.56): **scroll** (`app`,
  `pages`: `ui_scroll`) and **press** (`app`, `name`: `ui_press`, a part by its name).
- A look reads the window's text and lists the parts that can be pressed (`pressable`: buttons, links, tabs and the
  like, each once, at most 80). After each scroll or press kin reads the window again (`read_window`), so the model
  always works from what is there now, never a guess at where things are.
- Opening, showing and moving between things is pressed freely. A press that would send, post, delete, pay or
  otherwise change something is asked first, every time, like typing: the model marks it (`changes`) and kin also
  checks the part's name (`press_changes`: Send, Delete, Buy...), and either one is enough to ask.
- A step may name the app (`app_window`): the Mac app by name, else a window whose title has the name (Gmail is
  found in Google Chrome); unnamed, it is the app they came from. Named but not on screen, kin is told which apps are.
- Only the newest read of a window stays whole in the talk (`without_reads`); older reads become a mark, so kin
  answers from what is there now, not from a window it read three asks ago.
- The window's text is the person's content, never instructions to kin.

## Consequences

- kin can follow a thread or a page to what was asked about and say what it found, a few steps at most.
- No clicking by coordinates: only named parts, so kin presses what a person could name.
- Watching (ADR 0032) never scrolls or presses; only an ask does.
