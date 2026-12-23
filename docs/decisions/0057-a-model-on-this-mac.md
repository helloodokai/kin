# 0057 A model on this Mac, kept by up

Status: accepted, 2026-12-23

## Context

A new person with no key and no Ollama had to go and get one or the other before kin could say a word (ADR 0041). Local
models worked only through Ollama, with the person choosing one. [up](https://github.com/helloodokai/up) finds the best
model a Mac can run, gets it on a yes, runs it and keeps one copy for every app.

## Decision

- **up is a provider, called This Mac.** There is no model to pick: up picked it. Its embedding model does the matching
  by meaning when that is on automatic.
- **kin carries up** (`kin-up` in Kin.app) and never runs it itself: grow.sh does, for what kin leaves in `up/`. up keeps
  one copy in `~/.up`, whichever app's up asked for it.
- **kin asks up where the model is on every turn.** Its address changes each time it starts. Not running, it is started,
  and the step waits for it; when it cannot start, kin says up's reason. With no address, kin gives the runtime one where
  nothing answers, never a bare name, which would go to a provider.
- **The first opening offers it** when no key is found: the model's name, its size, one button, and "Use a key". Nothing
  is got before the yes. One that is running already for another app is used at once.
- **Only a model big enough for kin is offered.** Macs under 32 GB get a 4 GB model from up's list, too small for kin, so
  there kin asks for a key as before.
- **It gets ready as they begin to type.** kin's own words are about 14,000 tokens, half a minute to read on a busy M3 Max.
  They are the same at the start of every step, so the model reads them once and keeps them: `stir()` has it do that at
  the first letter, when it has slept or just started, and when it is chosen in the settings. It may answer one token: a
  real question waits behind it. A first answer that waits says so in the note.
- **Choosing it starts it, without thinking.** One an older up started has too little room and is started again. A
  thinking level kept from the model before would cost a minute an answer.
- **Watching never wakes it.** up gives the memory back after five quiet minutes. A look round every few minutes would keep
  it loaded for good, so kin looks only while the model is awake.

## Consequences

- up must give a conversation 32,768 tokens and 3 GB to keep what it has read. With 16,384 kin's own words nearly fill it.
  Read, they take 1.7 GB and each short question between 0.4 GB, and a turn can ask eight, so they were pushed out and
  read again. Kept at 8 bits instead of 16 each takes half, and they stay.
  `UP_REF` names the commit of up that does.
- The first answer after a rest takes about 50 seconds here (M3 Max, 36 GB, busy); later ones 7 to 23.
- Gemma means the right thing but writes it loosely, so kin takes a time with seconds as the time, and tells a model that
  names an action there is not what the actions are.
- up may fall back to a smaller model if the best one is slow here; kin runs on what up chose and says its name.
- up.vow (what up says, pure), `here()`, `get_here()`, `stir()`, `up_look()`, `waits_for_mind()`; `tests/up.py`.
