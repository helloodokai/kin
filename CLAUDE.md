# Working on kin

Read SPEC.md, then docs/decisions/, then docs/vocabulary.md before changing anything.

## Vocabulary

@docs/vocabulary.md

That is kin's one set of names, a line each. Use those words in code, comments, UI text, kin's prompt, commit
messages and talk. docs/vocabulary-in-code.md has the detail: how each works, where it lives in the code, and its
retired words, which are never used. Look a word up there before changing that part. A new part of kin gets its line
and its entry in the same commit that adds it; a rename changes both, the code and the prompt together. Keep
vocabulary.md to one short line a word.

## The look

docs/look.html is kin's style guide: its rules, type, colour, motion, presence and how pictures sit. Anything
that changes how kin looks or moves follows it, and changes it in the same commit when the look itself changes.

## Direction

Low to zero interface: a blank screen that grows only as far as the moment needs (SPEC section 9).
Things form and dissolve, never pop in. Every action answers at once: a click, key or word shows its
effect in the same frame, never after a call to the Vow program (those go one at a time, so one can wait seconds
behind kin's work); the work follows, and a failure is said and undone (docs/look.html, "Every action answers at once"). kin can look at the window you were in when you ask
(ADR 0015), and while it runs it is always watching, from its perch in the menu bar, and offers help when it can (ADR 0032).
Video comes later, in the same places on the screen. kin uses the person's apps as they would to do what they ask (search, open, find; ADR 0037), and sends, posts or
changes anything in another app only on a yes to that one thing.

## The loop

kin is an installed app, `~/Applications/Kin.app`, living in `~/Library/Application Support/kin` (its store, abilities
and page); it opens from Finder or the Dock. `VOWC=path/to/vowc.sh ./run.sh` installs what changed and reopens it:
the page, `kin.sh` and `grow.sh` every time (with `UP=path/to/up`, a checkout of helloodokai/up at `UP_REF`, up too), the Vow program only when its code changed (a rebuild is a new app to
macOS, so Screen Recording must be allowed again). Its output is in `~/Library/Logs/kin.log`.

    VOWC=path/to/vowc.sh      # Vow v0.88 or later (decide_timeout, for quick questions alone; google: and subq: models, and Claude's effort; a page of its own for calls, for the voice; classify_start, decide_start, embed_start; a key for the menu bar item, file pickers; menubar_icon; the sealed frame, for pages kin made; page_picture; an app's front window is never its floating badge; stop_events and control_resume; window_place and screen_room; front_app and ui_text; page keeps keys in the keychain; json_len 0 when missing, json_has tells missing from empty; model_set, now_local, --mcp...)
    VOWC=... ./dev.sh         # while working: reinstalls and reopens Kin.app on every save (page: seconds; Vow: under a minute)
    ./test.sh changed         # while working: only what the files you changed bear on (one part: ./test.sh take)
    ./test.sh                 # everything: check, every example, every conversation case; must pass, once, before a merge
    RECORD=1 python3 tests/run.py NAME   # record a case's model answers (OLLAMA_API_KEY, SUBQ_API_KEY); only when what kin does in it changes:
                                         # recordings are matched by call, not prompt words, so prompt edits need none
    RECORD=fill python3 tests/run.py     # after a change adds a model call: replays, and records only the calls with no answer yet
    cd bench && VOWC=$VOWC python3 bench.py [groups]     # task bench; BENCH_SUBQ=1 runs it on SubQ
    cd bench && VOWC=$VOWC python3 week.py [days] [times] # a simulated week
    VOWC=$VOWC python3 bench/speed.py [times]   # what kin adds to its model's own time, against a stand-in; STORE=kin.db for a copy of a real store
    VOWC=$VOWC python3 journeys/journey.py saturday [4-9]   # a journey, live through the real page; report in journeys/runs/

Every change is tested twice before it merges: `./test.sh` green, and tried by hand in the installed Kin.app
(after `./run.sh`), with what was checked written in the PR. The foundation is built in the order of
docs/foundation.md.

App work stays in this repo, never in Vow.
