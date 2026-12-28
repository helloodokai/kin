# 0114: The first ask after a quiet hour is as quick as the rest

28 December 2026. Accepted.

## What was wrong

kin's own words are the same at the start of every step, and Ollama Cloud keeps them read for a while: an answer then begins about 0.5 s after
it is asked for. It does not keep them for ever. Tried with copies nobody else had sent: still there after 20 and 45 minutes, gone after 90. The
first ask of a sitting, the one most noticed, began at 1.4 s.

A model on this Mac had the same trouble, and reads them as the person begins to type (ADR 0057).

## What is decided

**The first letter typed has a cloud model that has let go of kin's words read them again** (`has_forgotten` in jobs.vow, `stir` in main.vow). It is
asked for one token, which is let go. Seven tries of each: 1.41 s to the first word with nothing read ahead, 0.70 s when it was begun a
second and a half before.

**Nothing they are typing goes with it** (ADR 0049): only kin's own words, the same for everyone.

**Only when it is needed, and only on Ollama Cloud.** When a step was last asked of that model is noted, and within 45 minutes nothing is sent. One that
charges by the word would charge for an ask that may never come, so those are left alone.
