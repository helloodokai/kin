# 0080 kin says what it needs, and the settings put it right

Status: accepted, 2026-12-24. Amends ADR 0041 (the first opening's own form for a key is gone).

## Context

kin does four kinds of thing with models: it thinks and acts, makes pictures, makes quick choices, and talks live. Each
can be missing by itself, and kin mostly kept quiet about it: a picture quietly became a drawing, quick choices went to the
main model unseen, and the mic failed after asking for the microphone. Keys could come from the environment, from kin's own
form or from three places in one long settings page, and a provider with a bad key looked the same as a good one.

## Decision

- **One place knows what each needs** (setup.vow): what is missing, in kin's words, and the tab that puts it right. The
  model is told too, so what it says agrees.
- **No model to think with:** kin says so on every ask, before anything else is tried.
- **No image model, or turned off:** kin still does what it can, and says how to have pictures under the answer.
- **No classification model:** the main model makes the quick choices, more slowly, and kin says so under each answer until
  one is chosen. Choosing the main model for it is a choice, and ends that. A kin that thinks only on this Mac starts there.
- **No OpenAI key for the mic:** kin says so before the microphone is asked for.
- **Keys are given in the settings and nowhere else.** They live in the keychain; kin.sh takes every one out of the
  environment. A new key is tried first: a refused one is not kept, and the one before it stays.
- **Connected means it answered.** Every key kept is tried as the settings open (the smallest call each provider has, at
  most every ten minutes). At an address of their own it only says the key is saved.
- **The settings are five tabs:** Providers, Models, Appearance, Access, Memory. The menus under Models hold only what the
  connected providers have, and thinking only the levels that model takes.
- **Google and SubQuadratic are providers of main models** (`google:`, `subq:`, Vow 0.87). Claude's thinking is its effort.
- **A model that was only busy is asked once more.** Then kin tries its key and says what is wrong: busy, refused, or no credit.
  Google's key is tried on its list of models, since the models themselves are often busy.
- **The main model is a line to type in**, since the lists get long.
- **Releases are read from GitHub's feed**, not its API, which answers 60 times an hour for everyone behind one address.
- **A newer kin is told once**, and offered at the top of every tab until it is here.

## Left out

Ollama's cloud has no embeddings, so matching by meaning there uses Ollama on this Mac. OpenAI, Google and up have
them, and are offered once there is a key, or up is the main model. Live has one provider.
