# 0077 The voice hears while it speaks

Replaces the call in ADR 0023. What it says of kin being the memory and the hands, and of a yes given only on screen, stands.

## Context

The Realtime model took turns: while kin worked, talk stopped, and changing your mind meant waiting. GPT-Live
(`gpt-live-1.2`) listens while it speaks and hands what it is asked to an agent of ours (client delegation).

## Decision

- **GPT-Live is the ears and the voice, kin is still the one asked.** A delegation carries no words, only that there is
  something to do, so the page keeps what they said since the last one, waits for it to be whole, and gives it to kin's
  own turn, on whichever model they chose.
- **Said while kin is working, it is next,** as words typed then are. The answer to the older ask is only told to the
  voice, never spoken: they have moved on.
- **kin's answer is handed over a sentence at a time as it forms.** The voice says it in its own way; what is on screen it
  is told of and does not read out. Work that went off by itself is spoken of when it comes home.
- **A minute with nobody speaking ends the call,** for it is paid by the minute. After 45 seconds the mic dozes, so it is
  seen coming, and a word wakes it. Talked with again within half an hour, the call is told what was said.
- **The Vow program opens the connection.** OpenAI gives no short-lived key for GPT-Live, so it needs their real one, which
  never comes to the page. A page with WebRTC has no sealed frame, where the apps kin makes run, so it is a WebSocket.

## Consequences

The sound comes without a break, silence and all, so whether the voice is speaking is judged by how loud it is. Sound
and words go to OpenAI while the mic is on, as before. Camera and screen need WebRTC and are not here.
