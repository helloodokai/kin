# 0037 Using their apps

## Context

Asked "find me something thought provoking, a documentary" while they were on Netflix, kin searched the web and
listed films, some not even on Netflix. It could read Netflix and press its parts (ADR 0034) but had no way to put
words in a search box or go to a page, and typing was always asked first (ADR 0032). People want kin to use their
apps the way they would: search Netflix, open the film, and say "It's open in Netflix". That holds for every app on
their Mac, not only a browser: Music, Spotify, Mail, Notes, Finder, Slack.

## Decision

- Three more actions work an app as a person would. The app comes forward first, since keys and typing go to the app
  in front; after each, kin waits for the app to answer and reads its window again (`read_window`).
  - **go** (`app`, `url`, `profile`): their browser goes to an address, in a tab of kin's own, never over one of theirs
    (ADR 0048). The site's own search pages make this the quickest way in (netflix.com/search?q=...).
  - **fill** (`app`, `name`, `text`, `enter`): a field found by its name is pressed (or clicked where it has no press
    action), its text replaced, and Return pressed when `enter`. A look now lists the fields that can be filled
    (`fillable`) beside the parts that can be pressed.
  - **keys** (`app`, `keys`): key combinations, one per word (mod+f, down down enter), for what has no part to press.
    Keys that quit, close or hide an app are refused.
  - **launch** (`app`): a Mac app they have that is not open is opened (`open_app`) and read once it has a window. An
    app that opens only a floating panel or a menu bar item is open all the same, and kin says so.
- A press whose name was not quite right is tried once more on the nearest part `ui_find` finds by the name's first
  words (`press_near`); a miss lists the parts with like names, so the next try is exact.
- When the ask names an app or site to do it in (`in_app`: "on Netflix", "in Spotify"), kin hears which apps are open
  and works the Mac app if it is there, its website only if not; and it may not answer before it has worked it, so it
  never answers from memory of a page. Every key goes to the app only once it is in front, and is raised again only if
  something else came in front (`in_front`): raising an app already in front can move its focus out of the field.
- A task (`is_task`: in stock, under a price, cheapest, compare, track down, make me a) or any turn that works an app runs up to
  30 steps instead of 7, worked through to the answer: where, the price, a link, and the best one opened.
- It does not go round in circles: a step that came to just what it came to before in this request is told so
  (`came_before`), a window that reads as it did before the step is said to (`read_before`), and the fourth time is the
  last: kin answers with what it has.
- Looking something up is done freely: going to an address, filling a field for searching (`searches`: Search,
  Find, Filter, "Titles, people, genres"...), opening a result. Anything that sends, posts, deletes, pays or changes
  something is still asked first: a press by `press_changes`, a fill of any other field (a message, a form), keys
  with Return, Backspace or Delete (`keys_change`), or whatever the model marks `changes`.
- The prompt tells kin: when they are in an app that does what they ask, do it there, never with a web search; choose
  well for them, open what it chose, then say what it found and where: "It's open in Netflix".

## Consequences

- kin can finish a task in the app it belongs to and leave the result open, in any app with accessible fields and
  parts, or keys.
- kin takes the keyboard for a moment; Vow waits while the person is typing. Vow v0.59 (vow#111) fixed typed text
  after a shortcut arriving with the shortcut's modifier still held (typing after cmd+l came as cmd+h, cmd+t...).
- This revises ADR 0032 and 0034: typing someone's words into a message is still asked every time; searching is not.
