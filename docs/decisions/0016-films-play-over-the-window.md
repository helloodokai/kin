# 0016: Films play over kin's window, from kin's own player

Status: accepted
Scope: `film()` and `watch()` in ui/blocks.js; film.vow; the `film_poster`, `film_play` and `film_stop` doors; film.m
(`kin-film`); grow.sh; `allow Fs(read/write, "film")` in vow.policy

## Context

Answers bring videos: a YouTube or Vimeo address, or a video file. Until now a link to one opened the browser,
which takes the person out of kin. kin's page cannot hold a film. The Vow runtime serves it under a policy that
frames nothing (`frame-src 'none'`), plays media only from `vow:` and `blob:`, and cancels any frame that leaves
`vow:`. That rules out YouTube and Vimeo embeds entirely. A file could come through a door as base64 into a blob,
but films run to hundreds of megabytes, and doors run one at a time, so a download would hold up every turn.
Loosening the runtime's policy is a change to Vow, and kin's work stays in kin.

## Decision

- A film is written like a picture, `![what it shows](address)`, and sits in the same places (the placements) as its
  still with a play mark. With no placement given it leads, because they asked to watch it. A link to a film plays it
  in kin too.
- A click **watches** it: the page steps back as it does when looking closer and holds the still where the film
  will be. kin leaves the wish in `film/`, and the grower starts the **player**, `kin-film`, a small program in
  Kin.app beside the printer. It shows the film in a borderless panel exactly over that place: the service's own
  player for YouTube (youtube-nocookie) or Vimeo (dnt), or a plain `<video>` for a file. It follows kin's window
  as it moves and resizes, sits just above it in the window order, and hides when kin's window does.
- The page and the player share one rule for the place: the window less fixed margins (64 top, 40 sides,
  88 bottom), as large as fits at 16:9. Each works it out alone, so a resize needs no message between them.
- The player forms only once the film is ready (never a black box first) and dissolves when ended. It never
  takes the keyboard, so Esc stays kin's. A click on the film brings kin forward, so Esc always reaches it.
  Esc, a click off the film or the cross ends it.
- Sound plays: the person chose to watch. Nothing plays on its own, and a film stops when they leave it.
- The film's bytes never pass through kin. kin only names the address, and `film_of` in Vow checks it is a film
  before the player is asked for anything. The player keeps nothing (a non-persistent data store).

## Consequences

- YouTube, Vimeo and any https video file play inside kin, at full quality and streaming.
- The player is outside Vow's policy, like the printer and the grower. It loads only addresses kin's `film_of`
  accepted, and its links go to the browser.
- A video that its owner forbids embedding shows the service's own message in the player.
- vow.policy gains `Fs(read, "film")` and `Fs(write, "film")` for the handoff, and nothing else.
