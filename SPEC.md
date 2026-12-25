# kin: specification (v1)

## 1. The idea

Apps bundle data, logic and interface. kin keeps only what must last (your data, the
protocols it speaks, and the boundary it works inside) and makes everything else on the spot.

- **The user is the knowledge.** Only you know your accounts, your intent, your taste.
- **The model is the know-how.** It works out what is needed to reach the outcome.
- **The interface is the conversation.** It exists only as long as the outcome needs it.
- **The store is the memory.** What was learned and made lives in data, not in a transcript.

It starts as a blank screen and grows only as far as the task needs.

v0 made kin a capable harness for a model. v1 gives it a foundation: what it keeps and knows, so what it makes on
the spot has something lasting to stand on (section 10 below, and docs/foundation.md for the work in order).

## 2. The loop

1. The user types anything.
2. The model works in steps, calling tools (the doors, section 4) for data and the network.
3. When it needs the user, or has something to show, it replies with **blocks** (section 3).
4. The page draws the blocks. What the user does (types, fills in, taps) is the next turn.

Rule: **the simplest reply that moves the task on.** A paragraph until a form or a picture is
truly needed.

## 3. Say, ask, show

Every reply is a list of blocks. Each block is exactly one of:

| Block | When | Carries |
|---|---|---|
| `say` | default | a short paragraph |
| `ask` | the model needs something only the user knows | a title, fields, a submit label |
| `show` | the model has something for the user | a kind and a reference to stored data |

Field kinds for `ask`: `text`, `long`, `number`, `choice`, `date`, `file`, `secret`.
Show kinds for v0: `text`, `image`, `table`, `chart`, `file`, `link`. Later: `video`, `map`, `3d`, `audio` (ADR 0029: kept, then shown, a still first).

`show` points at a document in the store, never at a URL or raw bytes, so what is shown was
first fetched through a door. The page cannot reach the network or the disk itself. An app kin made uses what kin
can use (the microphone, a site, their calendar, the screen, any of their models, agents of its own...) only through kin, on the person's yes (ADR 0059, 0061, 0062, 0086).

The model produces blocks with `ask_json` and a fixed shape, so a small model cannot produce a
block the page cannot draw. The page never renders HTML written by a model (ADR 0002).

## 4. The doors

The whole boundary is a small set of `pub fn`s in `main.vow`. The compiler proves that the
app can do nothing else (ADR 0001). v0:

| Door | Effect |
|---|---|
| `put(kind, body) -> id` / `read_doc(id)` / `search(query)` / `drop(id)` | `Db` on one local SQLite file |
| `fetch(method, url, headers, body)` | `Net`; a key's stand-in goes only to that key's host |
| `keep_secret(name, value, host)` | `Secret`: the value goes to the keychain, never to the model (ADR 0004) |
| `turn(input)` | `Model`: runs the step loop, returns blocks (ADR 0005) |

The model sees the doors as tools. Anything it builds is a combination of these.

## 5. Models

Any model Vow can call, chosen in settings and switchable per conversation:

- this Mac: the best model it can run, found, got on a yes and kept by up (ADR 0057)
- local: `ollama:gemma...` or any OpenAI-compatible server on this Mac (no key)
- Ollama cloud: `ollama-cloud:glm-5.3-flash` and the rest of ollama.com's list, with the Ollama key; the OpenAI key is then never used
- remote OpenAI-compatible: `NAME@https://host` (no key sent) or OpenAI with a key
- Claude, Gemini (`google:`) or SubQuadratic (`subq:`), each with its key

Keys are given in the settings and kept in the keychain, never read from the environment (ADR 0080).

The floor is a 12B local model. Design for it; better models only make it smoother.

## 6. The conversation is a chat

Each step sends the conversation as a chat (ADR 0003, 0030, 0031):

- every kept turn: what they said and what kin said back; a long conversation's oldest turns folded into a summary
- this ask's header, built fresh from the store: now, the focus, the cues and pins, what is on screen, what bears
  about them, apps, abilities, keys and what is known
- what they say now
- this ask's steps: kin's actions, and what came of each (done, refused and why, what was found)

The store holds the full record. The model reads its own work, so nothing is noted twice; budgets keep a long
conversation or a long ask in bounds. Rules stay domain-neutral: no special cases for one kind of task.

## 7. Hiding a small model's limits

- **Fixed shapes** for every reply (`ask_json`), so output is always drawable.
- **Small steps.** One decision per call, not a plan of twenty.
- **Code does what models do badly:** dates, sums, parsing, sorting, validation.
- **Retry, then fall back.** A failed step is retried once, then becomes a plain `say` that
  says what went wrong.
- **Stream** text as it arrives, so the app feels instant even when the model is not.

## 8. Speed

- **Native where possible.** The doors, the store and model calls are compiled Vow.
- **WASM where needed.** Heavy work in the page (charts over large tables, image work) runs as
  WASM. Possible later: model-written Vow compiled to WASM and run in the page, where it
  can touch nothing.
- **Reuse before generate.** A screen or step that already worked is used again without a model call.

## 9. Look and feel

Principles to design against, not a finished design:

Reference: the film *Her*. Almost no interface: simple, minimal, only what the moment needs.

- **Not a chat.** There is no transcript on screen. Each answer replaces the last; what lasts is in
  the store, not on the screen.
- **Nothing until needed.** A blank canvas and a cursor. No chrome, no menus, no sidebar.
- **Things grow, they don't appear.** New blocks form out of what is already there; a
  paragraph can become a form, a form can become a table.
- **The past recedes.** Earlier turns fade and fold away rather than scrolling forever.
- **One focus.** At any moment there is one obvious thing to look at or do.
- **Calm while working.** Between answers the old one fades out, a quiet thinking state takes its
  place, and the new one fades in. Never a spinner.
- **Never a fixed interface.** The screen widens only as far as the moment needs (a line, an answer, pins, a spread,
  the whole screen) and narrows back to nothing, learning how this person likes to work (ADR 0029).

### Where things live

Names for all of this are in docs/vocabulary.md; use those words everywhere.

The screen has five places and a presence, and nothing else; the middle can widen into a spread or the whole screen (ADR 0029). kin's prompt describes them too, so it
answers for the place its words will land.

| Place | Holds | Voice |
|---|---|---|
| Top left: the thread | the gist (what you are on and how it is going, kept by the model), firm, only while that is worth a title; while kin works, what it is doing now, under it | kin's, firm |
| Middle: the answer | the one thing now: words, a table, a form, a page. No title, never the question again | kin's |
| Right: pins | small readings kin keeps up to date because the person asked (their next meeting, the weather), each a word, what it is now and a line, kept fresh; faint until looked at (ADR 0029) | none: they are your things |
| Left: the edge | the cues (ADR 0046): what you asked kin to hold on to, in every conversation until you let it go, each as itself (a face, a thumbnail, a sender, a word), quiet until touched or used | none: they are your things |
| Bottom right: the footprints | what kin has noticed you doing, two days of it, each removable; closed until you open it, over the answer's place (ADR 0045) | kin's |
| Top middle: the nine | the shelf, every app kin has made, each a picture of itself, opened at once or let go; closed until you open it, over the answer's place, and not there before the first app (ADR 0060) | kin's |
| Bottom: the composer | what you type, under a crisp caret; what you just asked, for a moment; guesses at what you might say next; a slip put right as you pause, with an undo (ADR 0049) | yours, crisp |
| kin itself | a cloud of motes that works under the thread and rests in empty space, clear of anything you need | none |

Words form out of blur and dissolve back; nothing pops in. When the answer recedes the thread
goes with it. Later, sight and video join the same places (what kin sees is context in the
thread, what it shows is the answer). kin is always watching while it runs, sitting in the menu bar so the person
knows, puts together what it notices, and says what is worth saying when they come back to it (ADR 0032, 0072). Asked to do something, it uses the person's apps as they would: it
searches, opens and finds freely, and sends, posts, deletes, pays or changes anything only on a yes to that one
thing (ADR 0037); side by side with an app, one yes covers working in it, and only what sends, spends or deletes is
asked again (ADR 0054). In their browser it works in tabs of its own, never over one of theirs (ADR 0048).

kin is company, in the room with you, not a conversation to manage (ADR 0047). You talk of what you like and it keeps
up; it holds everything said, never shows it back, and there is nothing to start, end or look through. Asked to
remember, it tells you in its own words, and it brings up what was said before when that helps.

Nothing past stays on screen, but nothing is lost: every answer leaves a trail line kin can be asked back for by when
as well as what ("what did you just say?", "back to what we were saying at lunchtime"; ADR 0024). Anything
dropped on kin is understood and in focus (pictures, mail, PDFs and scans, Office files, several at once), and stays in mind for as long as
they talk about it. A small presence of kin's own stays within reach outside its window, a click or a key away from any
app (ADR 0026).

## 10. The foundation (v1)

kin keeps five things that last. Everything else is made on the spot and let go.

1. **A model of the person**: the people in their life, their places, what they like and do, each fact with
   where it came from (told, seen, guessed), when, and how sure; corrected and forgotten on request, and shown to
   them whenever they ask what kin knows.
2. **Time**: events and reminders that repeat, a small part that keeps time while kin is closed and speaks
   through notifications, a sense of the person's day (quiet hours, mornings), and follow-ups on things in flight.
3. **Their things in lasting shapes**: `list`, `note`, `person`, `place`, `event`, `money`, `saved`, each with a
   shape checked when kept, linked to each other, every change kept so it can be undone (ADR 0017). Apps kin
   makes read and write these same things.
4. **Connections in and out**: what kin may read (photos, files, the screen when asked, the Mac's calendar,
   contacts and reminders, mail once signed in) and what it may give (files, PDFs, a message sent with a yes),
   each a door the compiler holds it to.
5. **Trust**: asking before anything is sent, posted, deleted, paid or changed in another app, each yes for one
   action only; a plain record of everything kin did; undo,
   with 30 days' grace on deletes; and everything exportable as plain files.

The store knows its version and moves itself forward when kin opens it. `test.sh` runs every check: the
compiler's, every example, and recorded conversations replayed with checks on what kin showed and kept.

## 11. Evolution (later, deliberately open)

The library of screens and steps that worked, with fitness, lineage and fading, comes after
v0. Recipes are the first piece: a turn that ends by showing something saves its work steps, and a
recipe for the same outcome that has worked twice runs its fetches with no model call. A reusable step can also be compiled Vow code: an **ability** kin grows for itself and the person
keeps (ADR 0010). v0 only records what happened so that later versions can learn from it.

## 12. Not yet

iOS, sharing between people, more than one window beyond kin's small presence (ADR 0026), moving kin's memory
between devices.

## 13. First milestone (v0, met)

Done when, on a Mac with a local 12B model:

1. A blank window opens.
2. "Show me the weather in Lisbon this week" ends in a table or chart, through `say`, then
   `fetch`, then `show`.
3. "Keep a list of books I want to read" asks once with a form, stores the list, and shows it.
4. A key typed into a `secret` field reaches the keychain and never appears in a prompt or log.
5. The same three work unchanged with a remote model.

## 14. Open questions

- **Secrets.** Settled in ADR 0004: secrets named at run time (Vow v0.26), bound to one host each.
- **Network scope.** Settled: plain `Net`, open. Keys are bound to their host; nothing else is limited in v0.
- **Anthropic-compatible servers without a key.** Vow sends no key only to local servers or
  OpenAI-compatible `NAME@URL`; a remote Anthropic-compatible server needs a key.
- **Protocols beyond HTTP** (IMAP, for email). Vow has `tcp_connect`; is TLS needed first?
