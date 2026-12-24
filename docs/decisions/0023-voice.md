# 0023: Voice: a live conversation, with kin as the memory and the hands

Status: the call itself is replaced by ADR 0077; the rest stands. Built (on Vow v0.43.0: `page uses Net("api.openai.com/v1/realtime"), Microphone`, one WebSocket, no
WebRTC in an app's page)
Scope: voice.vow (`voice_instructions`, `voice_session`, `voice_answer`), main.vow `voice_key`, ui/voice.js, ui/mic.js,
the mic bottom left

## Context

Talking to kin should feel like talking, both ways at once, with no wait for a whole answer and room to talk over
it. Speech on the Mac (transcribe, then think, then speak) is too slow for that.

## Decision

The voice is OpenAI's Realtime model (`gpt-realtime-2.1`) over one WebSocket from the page: the microphone goes up as
24 kHz PCM from an AudioWorklet, the reply plays as it comes, and the web view's echo cancellation lets them talk
over it. An app's page has no WebRTC (Vow v0.43): its media could go anywhere its offer said, past the page's
boundary. It is only the ears and the voice. It has one tool, `ask_kin`, which runs kin's own turn with
the person's words: the same record, the same asking first, the same answer on screen. Anything that goes out still
waits for a yes on screen; the voice cannot give one.

kin mints a key that lasts a minute (`voice_key`, network only to api.openai.com); the page starts the call with it,
and the person's own key never leaves the keychain. The page reaches only api.openai.com/v1/realtime, and only because the
program says so (Vow names the page's hosts and its use of the microphone on the review card).

## Consequences

- An OpenAI key is needed to talk; without one the mic says so and the line still works.
- The mic sits bottom left, beside the cog (ADR 0045), always in reach; Esc or a second click ends the call.
- The voice asks kin once per request, and never over a turn in hand.
- kin's answer is said as it forms: each whole sentence goes to the voice as soon as kin writes it, said word for
  word outside the conversation, so speech starts long before the answer is finished. Talking over it stops it.
- The voice's turn-taking is `semantic_vad`: it waits for the person to finish a thought, not a pause.
- The mark follows the call: still while listening, stirring while it hears, the moving line while it speaks.
