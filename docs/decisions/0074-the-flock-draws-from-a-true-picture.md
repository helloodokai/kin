# 0074: The flock draws from a true picture

Date: 24 December 2026. Status: accepted.

## Context

Asked to show a banana, a Nike swoosh or the Spotify logo with its flock, kin did badly: the model wrote the shape as
lines from memory, and how well that went depended on the model. Often it painted, searched, or said it could not. The
flock can form any picture well; what was missing was a true one to form.

## Decision

- **Whether they want a thing drawn is one quick question**, asked beside the others before a reply (`wants_drawn`).
  It hears what is pinned, and for a few words the ask before too: "take Tokyo down" beside a Tokyo clock drew the city
  falling, and "and New York" drew New York.
- **A drawing may stand with no words.** Held for them to look at, it says enough.
- **The model only says what it is.** A drawing gets its own small prompt: the thing's plain name, its emoji if there
  is one, a few words to stand under it. Any model is quick and sure at that. The same is an action, `draw`, for a
  drawing in the middle of other work.
- **kin finds the picture by that name** (figure.vow): a word in letters; an emoji, when the decision model says it is
  the very thing (a torch is not a lighthouse); a logo or sign from the open icon sets at iconify.design; else the photo
  at the top of its Wikipedia page, with the thing lifted out of it on this Mac (Vision, in `kin-see --lift`). A
  person, a building or a make goes to its photo first. Where nothing stands out, the whole photo; with nothing to be
  had, nothing is formed.
- **A mark nobody drew an icon of is the one its own article wears** (amended for 0.40.1): the first picture there filed
  as a logo, a badge, a crest or a seal with the name in it. No other photo stands in for a mark: what came nearest was
  another firm's works.
- **A picture of flat colours is drawn by what stands out in it**, not by light and dark: a mark's colours are often as
  dark as each other, and a gold lion on pale blue was lost. The colour there is most of is the ground, and the motes
  stand on what is not it, the same on any paper.
- **A name spelled out is not the thing.** "Triumph Motorcycles logo" stood in dots over "The Triumph badge". With no
  true picture to be had the flock stays itself, and kin hears that nothing of it is on the screen, as it does of any
  answer that did not come (ADR 0097), and finds it another way or says so.
- **Not while something is open.** "Show me the left atrium" beside a heart in 3D is of the heart, so it is never taken
  for a drawing.
- **The flock stipples it**: some 5,600 motes, close where it is dark and along its edges.
- **Bigger is bigger.** Asked for one bigger or smaller, kin draws it again with a `size`: large has the window, and the
  composer steps back until a key; small is under half the usual.
- **Only a name goes out, and only when they asked** to see it. A drawing kin adds by itself to an answer is still its
  own simple one, and looks nothing up.
- Nothing is listed in kin: no logos, no shapes, no names.

## Consequences

- About two seconds to the words and half a second to a second and a half more to the shape, on glm-5.3, 5.3-flash and 5.4.
- A drawing is as good as the photo that leads its page: a gramophone comes with Edison sitting at it.
- With no network, emoji and words still form; the rest does not.
- A drawing's words are not held against what was done (ADR 0040): there is nothing in it to have been left undone.
