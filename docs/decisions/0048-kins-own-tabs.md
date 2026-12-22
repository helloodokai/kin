# 0048 kin's own tabs

## Context

`go` typed an address into whatever tab the person was on, so kin could take away a page they were in the middle of: a
form half filled, a document, a call. It also opened everything in whichever Chrome profile was in front, so a work
page could open signed in as home, or not signed in at all.

## Decision

- **A tab kin did not open is never taken anywhere else.** This is checked in code, never left to the model.
  - `go` works in kin's own tab when that is the one in front, and opens a new one otherwise. There is no choice to
    go over the tab they are on, so `new_tab` is gone.
  - kin remembers the last tab it opened (the `tab` document: the app, its address and title, `left_tab`). The tab in
    front is kin's only when it is still on that page (`same_tab`) and no other tab is open on the same one
    (`tabs_like`), which could be theirs. In any doubt it is theirs (`own_tab`). When kin opens its own copy of the
    page they are on, the address ends `#:~:kin` (`marked`), which browsers keep from the page, so the two can be told
    apart.
  - In a tab of theirs, following a link, sending off a search, or the keys that go back, reload or reach the address
    bar are refused (`leaves_page`, `over_theirs`), and kin is told to open the page in a tab of its own and do it
    there. Reading, scrolling and pressing parts that stay on the page are as before. A button that turned out to go
    somewhere is put back with mod+[ (`moved_on`), and where it led
    opens in kin's own tab.
  - A press or a filled field they said yes to is done where they said it.
- **In Chrome, kin opens a page in the profile it belongs to.** kin's prompt lists their profiles by name and account
  (only when there are two or more), and `go` takes `profile`. The model picks from what they asked and what kin knows
  of them; left out, it is the profile of the window they are using (`profile_of_window`). When it has to be the right
  account and could be two, kin asks, and keeps the answer in what it knows about them. Nothing about which site goes
  where is written in the code.
- kin's sandbox cannot start a browser or read Chrome's files, so `grow.sh` does both, as it does for films and
  printing: it opens the address in `browser/go` with `open`, which always makes a new tab and needs no keys pressed (with
  `--profile-directory` in Chrome), http and https only, and writes each Chrome profile's folder, name and account to
  `browser/profiles`. Only kin's own tab is driven through the address bar.

- macOS asks the person before kin may read which profiles Chrome has. kin first asks for them once it has worked in
  Chrome for them, never as it opens. Until then, or refused, it opens a new tab in the profile they are using.

## Consequences

- More tabs: each new piece of work in a browser leaves one, where before it left theirs changed.
- The names and accounts of their Chrome profiles go to the model with each request, as other things kin knows do.
- Safari, Arc and Firefox have no profiles here: the page opens in a new tab of the window in front. One that
  does not say what tabs it has open cannot show two on the same page, so there kin goes by the address and title.
- This revises ADR 0037, where `go` used the tab they were on.
