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
- **What is said of it is pointed at**, whether kin is taking them round or answering what they asked. It is said a line at a
  time; for each, the thing turns to that side, goes close and the motes there are brought out. Where parts have names, kin
  goes by them. Where they have none, a model that sees is shown it from four sides on one sheet. That sheet is drawn solid
  and plainly lit, not in motes: in a cloud of white dots a violin has no bridge. It is 1000 dots across, the same as the
  numbers a place on it is told by, as models answer in either. And it says what is beside the place before saying where it
  is, which is what keeps it from the part next door. Ground is told which side is north.
- **What is lit is the thing itself, not what is near it.** A ball of light round the place spilled over whatever was beside
  it: of eight real models whose files name their parts, asked for 42 of those parts, it scored 0.23 (1 is all of the part
  and nothing else), and only 0.28 with a perfect box. What holds together by its corners is one piece, so what is lit is
  each piece the box is round. On a scan, all one piece, it is what is seen in the box, fading at the edge.
- **kin looks twice.** On a sheet of four sides a small part is a few dozen dots, and was taken for the one beside it. So
  they are taken to where it seemed to be, and it is lit once kin has looked again from closer by, with five times as much
  round it as the first box, so that a wrong first look can still be put right. With both, the same model on the same 42
  scored 0.57 to 0.63. It is one more small question for each line about a place. If the second look comes to nothing, the first stands.
- **kin does not describe a photo it has not seen.** The words written while it is still being found are let go, and what is
  said there is said by looking. A photo that will not open after all makes way for the next one that was as good.
- **The teller is told what the maker called it**: by its look alone, a hairspring was told as a mainspring.
- **What is solid hides what is behind it.** Its motes lie where they can be seen from outside, worked out once when it comes;
  those inside are only drawn to someone who has gone in.
- **A place is the best known of its name. What a model's maker wrote about it is kept with it, so its parts are called what they are. What is said of all of it lights no one place.** Models write "the Matterhorn", and a map has one called just that, a hill in
  Connecticut. So the "the" is left off, and of all that share the name the one most written about is taken.
- **It is looked for by every name it goes by, and what people liked counts.** The sheet was filled by how many of the words
  asked for were in a title, so a fine model called "ISS" never reached it, and a scan torn from a shaky film, called
  "International Space Station | 3D Scan", did. Now a title that has all of any one name is as good as another, the better
  liked goes first, and whoever chooses is told how liked each is, and that such scans are ragged close to.
- **Whoever made it is named** for as long as it is up, with the licence it came under, or the site a photo from the web stands
  on. It is only shown to them, on their own Mac, as a search would, so it may be any that can be had. What may be done with
  it anywhere else is for them to find out first.

- **The flock never stands still for it.** Opening a file, laying its motes, making the ground and finding what a box is round
  take up to some seconds, and kin's flock is drawn on the page's own thread. So all of that is done on a thread beside it
  (`Beside` in beside.js, the work itself in beside-work.js), and the page is only handed what it is to draw, a little at a time. One thing cannot be moved off it: a large file
  lands on the page in one lump. So until it has, the flock is gathered into a round, so still that a moment without it is not seen.

What stays from before: the ground and streets of real places, the ways it moves, the race against a slow start, the way back.

## What it costs

The app grows by about 30 MB: the depth model (25), and where each of Objaverse's 798,000 models is (5). `parts.sh` fetches
both when kin is built, pinned and checked, so neither is in the repository. A thing or a place takes two small questions
(what to look for, which one) and one to tell of it. An answer about it takes one more, of about a second.

What cannot be done: walk a street from end to end (it goes from one photo to the next, not between them), change what is there, or see a real thing nobody has scanned.
