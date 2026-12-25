# 0056 The maker

## Context

kin wrote a page (a tool, a game, a picture that moves) in the same breath as its answer, as one string in an action. The
pages came out small and plain, a slip in one line left an empty box, and nobody looked at what it had drawn. Real figures
were sometimes written from memory.

## Decision

- **kin says what, the maker writes it.** A `make` carries a title, a brief and the ids of the data it needs. The **maker**
  is a second call to the same model with its own instructions, which gives back a whole page and nothing else.
- **It is tried before it is seen.** A copy that keeps nothing runs out of sight, and everything in it is pressed, filled
  and dragged. What goes wrong, a refused save and a figure that is no number among it, goes back to the maker, up to
  three times. What they get is a fresh one. It also has to pass its own checks (ADR 0086).
- **A page that shows nothing has gone wrong.** One can run without an error and draw one flat colour. So kin looks for
  something to see: words, a control, a picture, or a drawing that is not all one colour, for up to three seconds with
  the pointer moving. A dark page with a few stars passes, and so does a page lit in one bright colour (a lamp). An empty
  one goes back to the maker like any other fault, and if it is still empty after the last try it is not opened: kin says
  it came out blank.
- **Then it is looked at.** kin takes a picture of its own window (Vow's `page_picture`, no Screen Recording needed), the
  maker says what it truly shows and what is wrong (a model that can see is asked when kin's own cannot; with none, there
  is no look), and writes it better, up to three times. The better one takes the
  place of the last, in the open, while they already use it. A better one that does not run is never
  shown, and a changed scene takes the place of the last only when kin, shown a picture of each, would rather have it.
- **A sheet or a scene.** A **sheet** stands in the middle, as tall as it needs. A **scene** has the whole window, and the
  room and the page's own words take on its shade.
- **An open app is in front.** It is no part of the answer. While it is open the cues, pins, footprints and guesses go
  behind it, the flock keeps small, and nothing kin says takes its place: words stand at its foot and fade as ever. It
  stays until they close it (the cross, Esc, or saying so) or open another (one made meanwhile waits at the top edge until it is closed), and comes back with what they kept in it.
- **It is changed by talking.** kin is told which app is in front and what they keep in it, so "add the room" changes that
  app, and "how many have I got?" is answered from it.
- **Tools to make with.** `kin.shader` and `kin.world` do the plumbing models get wrong; three.js and D3 come with kin.
  Any other **library** comes from npm on the person's yes, once, and is kept.
- **Real things are fetched.** A page that would show figures or records of the real world is not made until kin has
  fetched them, and one that was given data and never reads it goes back. The data must be about the very thing shown (a
  country's row does not say where its capital is), and when the maker looks at its page it checks a few places, dates
  and names against what it knows, and claims (shortest, best) against what was worked out.
- **kin's own abilities.** A page can use an ability kin wrote (`kin.use`): compiled Vow, for the heavy work.

## What a page can never do

It is sealed: no network of its own (what kin lends it on the person's yes is ADR 0059), no window of its own, no part of kin's page and none of its doors. It runs in the frame Vow keeps
for this (`/_vow/sealed`, v0.63), whose own rules let any script run and nothing out. It may now hold a library's code, so the ways out
are shut too: it can use only abilities that never go online, and a link in it does not open the browser (Vow v0.62). A
loop that never ends is stopped after four seconds, since the page shares its thread with kin's window.

- An app opened later is run and put right the same way as one just made, and the flock shows it: opening, failed, being
  fixed. One with nothing in it is caught then too, unless it draws or plays video, as that may rightly be dark while it
  waits for the person.
- The frame gives a page the clicks WebKit loses. When what was pressed is written again before it is let go of (a button
  whose words are set on every frame), WebKit sends no click, so the button does nothing; the maker could not see why, as
  its own trial presses are instant (`lands` in page.js).

## Consequences

The first version takes about half a minute and the last a few minutes, on a small model. Each look is a model call, so a
page costs a dozen at the very most, and two or three as a rule. The person can stop it at any point and keep what is there.
