# 0075: A scene is sketched by an image model

Date: 24 December 2026. Status: accepted; adds to ADR 0074.

## Context

The flock draws from true pictures. A fox reading a newspaper has none.

## Decision

- **A scene is sketched**: when they ask to see a thing doing something, or something made up, the quickest image model
  they gave kin a key for makes it, and the flock forms it. Google's `gemini-3.1-flash-lite-image` first (about 3 s),
  else OpenAI's `gpt-image-2.6-flare` at its quickest (about 6 s).
- **It is asked for as a bold black print on white**, wide gaps between its parts. Motes show ink and gaps; fine lines
  and shading are lost in them. Only the ink is stippled, so it is right on light and dark alike.
- **The flock is the brush while it waits**, and the words are there already.
- **Only on an ask to draw, and only when it is a scene.** It costs two to four cents on their own key.
- **With no key kin draws the thing itself, and kin, not the model, says the rest takes one.** A model says it drew the lot.
- If the sketch fails, the thing itself is drawn and the thread says so.
- **It says so only when something is missing.** A model gives a scene for one thing just moving (a horse galloping), and
  the picture of the thing is all of that. The decision model is asked whether the thing alone leaves something out
  (`leaves_out()`, `LEAVES_OUT_BAR`); if not, kin's own words stand and nothing is said of a rest.
- **Their own words are the scene when the model gives none**, as it often does ("draw an owl reading a book" came back
  as an owl). They are held against the thing in the same way, so the owl gets its book, or kin says it could not. Words
  that never name the thing ("another one") tell of no scene (`scene_asked()`).
