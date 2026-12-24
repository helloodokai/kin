# 0041 kin sets itself up on its first opening

Status: accepted, 2026-12-21; its form for a key gives way to the settings (ADR 0080), and those to a key pasted at the first opening (ADR 0083)

## Context

A stranger who opened kin saw suggestions, pressed one, and was told "OpenAI needs its key. Add it in the settings".
Without a SubQ key every quick choice failed unseen, and macOS could ask for Screen Recording before kin could do
anything with it. Nothing on the screen said what to do first.

## Decision

- **kin finds a model before it asks for one.** With none chosen, it uses a provider whose key this Mac already
  keeps, else the biggest chat model in Ollama here (4 GB or more; smaller ones cannot run kin well), and says which.
- **Else it offers to get one for this Mac,** where a good one runs (ADR 0057).
- **Else it asks for one thing: a key.** One private field, with links to where Ollama, OpenAI and Anthropic give
  one. kin tells whose it is by its shape and tries it with the smallest real question, so a wrong key or an account
  with no credit is said there and then. A key that does not work is not kept.
- **Nothing before that.** No suggestions, no watching, and so no permission asked for by macOS, until kin has a
  model to do something with.
- **A decision model is a model made for deciding.** SubQ's, TypeSafe's, or one in Ollama, on this Mac or in its
  cloud, all speak one API. Chat models are not offered: they are slower at it, and the main model's thinking goes
  with every chat call, which some refuse. Kin's own model decides when none is chosen or its key is missing, so a
  quick choice is always made. Until the person chooses, it is SubQ's with its key, else Ollama's cloud's.
- **The app moves itself in.** Opened from its disk image or from a fresh download, it copies itself to Applications
  and opens from there, as its keeper and its updates need a place that stays.

## Consequences

- `start_with()`, `find_mind()` and `has_mind()`; the page's `begin()`; `tests/first.py` plays a first opening with
  a stand-in for Ollama and no keychain.
- The Ollama key is kept twice, as `OLLAMA_API_KEY` and `VOW_DECIDE_KEY`, because the runtime sends only the second to
  a decision model at an address. It is dropped if quick choices go to an Ollama on another machine.
- A key kin finds may be one the person uses for something else; kin says so in its first words, and the cog changes it.
