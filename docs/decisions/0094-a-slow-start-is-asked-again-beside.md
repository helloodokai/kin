# 0094: A slow start is asked again beside the first

26 December 2026. Accepted.

## What was wrong

Some answers took far longer than others for no reason anyone could see. Asked the very same small question eighteen
times, with nothing of kin's in between, GLM 5.4 on Ollama Cloud began to answer in 0.8 seconds at best and 10.7 at worst.
It was never silent: it was thinking, a hundred letters one time and four thousand another. kin waited, up to 25 seconds,
before asking again without thinking.

## What is decided

- **kin learns how long its model mostly takes** to its first word, and how far from that it is as a rule, and keeps that in mind
  only while it runs.
- **A step that has said nothing for longer than its model nearly ever takes is asked a second time beside the first**: the same
  model, the same words, the same level. Whichever speaks first is the one it goes on with, and the other is let go. That is
  four times the usual spread past the usual time, as the internet's own traffic is sent again, never under a second and a half,
  and never over twice the usual time (or four seconds, if that is longer). Of 184 asks of GLM 5.3 flash, 180 were begun
  within 1.4 seconds and the other four took 3.6 to 4.8: it was stuck, not slow, and waiting four seconds told kin nothing.
- **If one of the two fails, the other carries on**, so a dropped line no longer costs a whole step.
- It is done once a step, and never with a model on this Mac, which would only answer both later.
- What was there stays: past 25 seconds a step is asked again without thinking.

## What it costs

A step that starts slowly is paid for twice, up to the moment one of them speaks.
