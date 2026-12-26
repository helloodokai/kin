# 0090 Rules go with every request, the rest is found by meaning

Someone told kin "from now on when I ask the time, show me with your flock: time, day, date". kin kept it, then did not
do it. Two things were wrong. What kin knows was cut to 900 characters in each step, so with fifty facts most were never
seen, that one among them. And a time given to the flock to draw was taken for the name of a thing: no photo was found of it, so the image model was
asked to paint it, and painted an elephant. The
Memory settings also listed nothing, so kin looked as if it remembered nothing.

## What others do

They keep two tiers: a little that is always there, and a store that is searched.

- ChatGPT has saved memories in mind in every chat, like custom instructions, and refers to past chats as needed
  (help.openai.com, Memory FAQ). OpenAI's agents cookbook puts a small profile and notes in the prompt, and warns that
  search alone misses things when the wording differs.
- Google's Memory Bank gives an agent every memory, or the nearest few by similarity.
- Letta keeps small core memory blocks always in the prompt, and a larger archive behind a search.
- Anthropic's memory tool keeps memories in files, which the model reads when it needs them.

## Decision

- A **rule** is a fact with `rule` true: how they want kin to do things from now on. Settling finds them, and marks ones
  kept before rules were told apart. The decision model is asked whether they did ask for it as a rule; if not, it is
  kept as an ordinary fact when it is one.
- **Every rule goes with every step**, just before what they say, and with the quick question of what the flock could
  draw. Up to 20; past that, those nearest the request.
- **Everything else is found by meaning.** A step sees 12 facts, not 40: the newest three and those nearest the request.
  The request's meaning is asked for once and the facts' are kept with them, so this adds no model step, which a search
  the model had to choose to make would.
- **`find` searches facts by meaning**, for when more is kept than a step sees; the step is told how many are not there.
- A fact with no meaning kept, or another model's, is given one after an answer, three at a time.
- A rule let go is named as let go for a day, as the talk so far still has kin keeping to it.
- A habit's recipe is not used when a rule is newer than it.
- **Memory** in the settings lists the rules and the facts, each with Forget, at once, and Undo in its place.
- The flock writes a time, a date or a number as letters, over as many lines as make it largest. Anything with a time of
  day in it, or more than one line, is never looked up or painted; for other words the decision model is asked.

## What it costs

A fact far in meaning from the question, and past the twelve, is not seen unless kin looks. With 51 facts and the
embedding model on this Mac, seven questions sharing no words, or few, with their fact ("what don't I eat?" and "Dislikes
coriander") had it first six times and second once, in 11 to 40 ms. With matching by meaning off, only shared words and
the newest are left.
