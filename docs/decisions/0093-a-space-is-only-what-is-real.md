# 0093: A space is only what is real

26 December 2026. Accepted. Changes ADR 0092: nothing in three dimensions is built by a model any more.

## What was wrong

What was real in a space was good: an organ from an atlas, a museum's scan, the streets of a real place. What a model built
from shapes was not. A small model gets proportions and places wrong, and a large one only gets them less wrong. Laying it
out in words, modelling each thing apart and showing it a picture of its own work all helped, and none of it was enough.

## What is decided

- **With no true one of it, it is not a space.** kin goes and finds one. When none is found the space closes, kin shows it
  flat (draws it, or makes a diagram of how it works) and says that is why.
- **How they want to see it is one word**, `view`: the thing, its workings, a place from above, or standing there.
- **A thing** is an organ from the Human Reference Atlas, a scan from the Smithsonian, or a model someone made: found by
  Sketchfab's search and brought from Objaverse, which keeps the files and needs no key. Its workings are only shown by a
  model that shows them.
- **Somewhere to stand is a photo opened up.** The Mac judges how far off each place in it is (Depth Anything V2 Small, in
  Core ML, inside the app; the photo never leaves the Mac for it) and the motes stand at those distances. They can look about, lean and take a
  few steps. Past there nobody took that picture, so when kin found others of the place, going on opens the next one, and
  back the one before. With only the one, it gently stops them. A photo of their own can be stepped into the same way.
- **Photos come from anywhere on the web** when they gave kin a Firecrawl key: one search finds plenty that are truly of
  the place, leaving out shops of pictures (their marks go across them) and sites of pictures no camera took. Without one, or with too few, they come from Commons, Wikipedia's articles and Openverse, which are often
  busy and answer someone without an account only a few times a minute.
- **kin looks before it takes one.** What was found is put on one sheet, each with its number, and a model that sees chooses
  the one that is truly it, or none. A museum's own scans are on that sheet beside what people made: chosen by its title
  alone, an old side chair once stood in for the office chair they had asked for.
- **It is never quiet about it.** The flock is seen looking, choosing and bringing it, and its words wait until there is
  something to say them of. Where none is true kin says so, and where the libraries only did not answer it says that
  instead, and the space is kept to be asked for again.
- **A place nobody could photograph** is painted, when they gave kin a key for that, and stood in like a photo.
- **What is said of it is pointed at.** Where parts have names, kin goes by them. Where they have none, a model is shown it as
  it stands and says where on it each line belongs, and the motes there are brought out.
- **Whoever made it is named** for as long as it is up. Models, and photos from the free libraries, are ones anyone may use
  and change. A photo from the web is only shown to them, as a search would, with the site it stands on; whose it is, and
  what may be done with it, is for them to find out before they use it anywhere else.

What stays from before: the ground and streets of real places, the ways it moves, the race against a slow start, the way back.

## What it costs

The app grows by about 30 MB: the depth model (25), and where each of Objaverse's 798,000 models is (5). `parts.sh` fetches
both when kin is built, pinned and checked, so neither is in the repository. A thing or a place takes two small questions
(what to look for, which one) and one to tell of it.

What cannot be done: walk a street from end to end (it goes from one photo to the next, not between them), change what is there, or see a real thing nobody has scanned.
