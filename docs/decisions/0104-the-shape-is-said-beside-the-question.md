# 0104: The shape of a reply is said beside the question

27 December 2026. Accepted.

## What was wrong

kin tells its model the shape of a reply once, at the end of its own words and some 80 KB of rules. What they ask comes after
that, with all that is kept about them. GLM 5.3 flash had forgotten the shape by then four times in ten: its words came
bare. kin takes bare words for the answer, but they have no feeling, gesture or gist, so the flock had nothing to go by, and now and
then they were not an answer at all.

## What is decided

**One line follows whatever a step ends with**: "(Your reply is one JSON object, action first.)" It is only for the model:
it is not kept in the conversation, nor in what is asked again whole.

## What it came to

Over 63 everyday asks, made up, on GLM 5.3 flash, bare words went from 39 to 5, and replies with a feeling, a gesture or
a gist from 40 to 69. As many answers were right, and the first words came no later on the whole.

## What was tried and dropped

- **Holding the model to the shape in the request.** Ollama Cloud takes it and ignores it when the reply is streamed.
- **Asking for the words straight after the action**, so they could be shown sooner. Twelve in 41 came bare again.
