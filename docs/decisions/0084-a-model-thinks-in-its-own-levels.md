# 0084 A model thinks in its own levels

Status: accepted, 2026-12-25. Amends ADR 0080 (thinking offers only the levels that model takes).

## Context

kin offered off, low, medium and high for every Ollama model, and low, medium and high for the rest. Levels differ by
provider and by model, and a level a model does not have is often taken without a word. GLM 5.3 has low, high and max:
on "medium" it thought more than on "high", for far longer. Some models only think or do not, and some go above high.

## Decision

- **The provider says.** kin asks when a model is chosen and each time the settings open, and keeps the answer:

| Provider | Where its levels are |
|---|---|
| Ollama, its cloud's and this Mac's | `/api/show`: `thinking.values`, where false is off and true is on |
| Anthropic | `/v1/models/NAME`: `capabilities.effort` |
| OpenAI | a level no model has is refused, unbilled, naming the ones this one does |
| Google, SubQ | they never say (Google names one list for every model; SubQ takes minimal, medium and xhigh as low, high and max), so kin has them from their docs |

- **Only those are offered,** in the provider's own words. With one or none, or while they are not known, there is
  nothing to choose, so nothing is shown.
- **A level the model has not got becomes the nearest it has,** and of two as near, the one that thinks more: medium is
  high on GLM 5.3. So it is when they change model, and for a level kept from before.
- **An older kin's choice is put right by itself:** kin asks once, soon after it opens, if it has never been told.

- **Medium, when nobody has chosen,** or the nearest a model has. It was low, which is quick but poor at anything that has
  to be worked out: on four long programs (`bench/effort_code.py`) low got 4 of 29 fully right, and the best level of each
  model 14 of 29. On everyday asks it is 5 or 6 points better and a few seconds slower (`bench/effort.py`). A model on
  this Mac still does not think unless asked to.
- **kin's own work thinks only a little, whatever is chosen:** watching, thoughts, settling, guesses and the small
  question of a drawing. Nobody waits on their depth, and they are most of the calls.

## As they were on 2026-12-25

| Model | Levels |
|---|---|
| glm-5.3, glm-5.3-flash, glm-5.4 | low, high, max |
| glm-5.2 | off, high, max |
| gpt-oss | low, medium, high |
| deepseek-v4.1-flash, deepseek-v4-pro, kimi-k3 | off, low, high, max |
| kimi-k3.1-pro, inkling-2-small | off, low, medium, high, max |
| minimax-m3, mimo-v2.6, kimi-k2.6, hy4, gemma4, nemotron-3 | off, on |
| beam, Claude Opus and Sonnet 5.6 | low, medium, high, xhigh, max |
| gpt-6.3-astra, gpt-6.2-sol | low, medium, high, xhigh |
| gpt-6.1-terra | off, low, medium, high, xhigh |
| gemini-helium | minimal, low, medium, high, xhigh |
| gemini-4-neon, gemini-4-hydrogen | low, medium, high, xhigh |
| subq-savant | low, high, max |

## Left out

A level chosen for each request by a small model ("auto"). It chose well, in 0.3 s, but there was little to win: GLM 5.3 on
high already thinks little about an easy ask, and on gpt-oss medium did as well for less. Worth trying again on a model
where high is dear for easy asks too.

One list kept in kin for every model: it would be wrong by the next release. Asking before each request: they change
rarely. A model that thinks but does not say its levels (mistral-large-4, ergo) is asked for low, and offers no choice.
