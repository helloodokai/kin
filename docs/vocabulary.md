# kin's vocabulary

One name for each thing, used the same way in talk, docs, code and kin's own prompt. When a thing
changes, its entry changes first. "Retired" words are the ones we stop using for it.

kin is always written in lower case, even to start a sentence or a title: it is a word, not a brand.

How it evolves:

- A new part of kin gets its word here in the same commit that adds it.
- Renaming something changes this file, the code, the UI text and kin's prompt together, in one commit.
- Each entry names where the thing lives in code, so a reader can go from word to file.
- When talk drifts to a retired word, the fix is to use the word here, or to change this file on purpose.

## On screen

| Word | What it is | In code | Retired |
|---|---|---|---|
| **screen** | the whole window: three places and kin, nothing else | | page, app, UI |
| **kin** | the whole thing, and the presence on screen; always lower case | | Kin, clade |
| **the cog** | kin while the settings are open: the Shoal gathers into a small turning cog in the top left, out of the way, and flows back out when they close; the settings button turns dark while they are open | `gear` state in ui/presence.js, `settingsOpen()` in ui/kin.js, `#cog[aria-expanded]` | gear |
| **voice** | a live spoken conversation with kin; the Realtime model hears and speaks, kin answers through `ask_kin` | voice.vow, ui/voice.js, `voice_key` | |
| **kin's voices** | the voices kin can speak in, each with a name of kin's own: kin (its own), mist, moss, fern, wren, heath, brook, fell, flint, rook. Chosen in the settings; the next call speaks in it | `voices()`, `voice_of()` in voice.vow, `set_voice`, `#s-voice` | OpenAI's names (marin, alloy...) |
| **thread** | the line in the top left, kin's one place to speak about the work: the gist, then the note. Behind it, the thread is a **conversation**: what the person is in until they let go | `#thread` | header, status bar |
| **conversation** | what a **thread** is: everything from their first words until they let go. Every **turn** is kept and given to kin in each step, within a budget; never shown back on screen (ADR 0030) | `Thread.turns`, `talk.vow`, `talk_lines()` | chat, session, history |
| **turn** | one exchange in a conversation: what they said and what kin said back (an answer, a question, what it showed) | `turn_entry()`, `heard()` | message |
| **fold** | putting a long conversation's oldest turns into its **summary**, once its turns pass the budget; the last six never fold, and a folded turn still comes back by meaning from the trail | `turns_to_fold()`, `fold_prompt()`, `fold_system()` | compact, truncate, trim |
| **summary** | a long conversation's folded turns, written under Want, Decided, Known, Ruled out and Open | `Thread.summary` | memory, digest |
| **began** | what they first said in a conversation, kept word for word so its summary never drifts | `Thread.began` | first message, title |
| **gist** | a few words on what this is about and how it is going; written by the model, kept until it changes | `#gist`, `gist` field and door, `Thread.gist` | context, title, summary |
| **note** | what kin is doing now, after the gist, only while it works | `#note`, `note()`, `doing()` in turn.vow | busy message, status, working text |
| **answer** | the one thing in the middle: words, a table, a form, a page | `#stage` | result, response, output |
| **composer** | the person's place at the bottom of the window, where they type. A long message grows up the page from there (Shift-Return for a new line). Sent, its words are **handed over**: they lift as kin takes them, a slow light runs through them while kin works, and they rise into the flock as the answer begins | `#composer`, `#compose`, `composing`, `handOver()` | line (for this), input, prompt box, chat box |
| **caret** | the crisp point under the next letter | `#caret` | cursor |
| **echo** | what they just asked, kept in the composer for a moment after the answer | `echo()`, `.echo` | previous question |
| **guesses** | what they might say next, forming faintly in the composer; Tab takes one | `#guess`, `guesses`, door `next` | suggestions, ghost, marks |
| **the Shoal** | our name for it, never shown or said to the person (to them it is just kin): the cloud of motes, kin's presence on screen, which works under the thread and rests in empty space. Its shapes are below (moving with the work, notice, the cog) | `Presence` in presence.js, `#kin` | murmuration, mark, flock, point, avatar |
| **leaning** | the Shoal's thinking shape takes something of the question: its lobes and which way it turns come from the words asked (a hash, on the Mac, free and instant), eased in. The same question thinks the same way. Every move the Shoal makes is eased and limited in speed, so it is always calm. | `kin.hear(words)` |
| **motes** | the points kin is made of | | particles, birds, dots |
| **form / dissolve** | how words arrive and leave: out of blur, back into it | `letters()`, `.go` | fade in, pop |
| **let go** | ending the thread, and with it the conversation: the gist dissolves, the answer recedes, the next request starts a new conversation. The thread is **put away** (kept as a **past thread**), not deleted. From **something else** (a plain cross beside the gist) or by telling kin | `let_go` door and action field, `#leave`, `put_away()` | new chat, reset, clear |
| **more** (…) | the end of a long answer, cut at a paragraph, or of a document (an answer opening with a # title): a click keeps the whole of it, pictures and all, as a PDF in their Downloads and opens it | `.more`, `say()`, `shortened()` and `printable()` in blocks.js | read more, expand, download |
| **files** | what kin gives the person, saved in their Downloads (never over a file already there): from **more**, or an app's `kin.file(name, text)` (and its download links); each opens in its usual app | `save_file` door, `file_name()`, `numbered()`, the `Downloads` link run.sh makes | export |
| **not now** | the quiet way out of a question kin asks: it recedes and the composer is back (Esc too) | `.later`, `kin:later` | cancel, dismiss |
| **recede** | the answer fading away after Esc or a few quiet minutes; the thread stays, fainter | `recede()` | clear, reset |

kin's states: **resting** (gathered), **idle** (loosened after a while alone), **stirring** (something
dragged over), **thinking** (working), **speaking** (streaming into the answer).

Where kin goes: it never sits on or beside words. Resting, it finds open space anywhere in the window,
and now and then **drifts** to another open place while you are still (`aside()`, `aside(true)`).

## The work

| Word | What it is | In code | Retired |
|---|---|---|---|
| **request** | what the person says or does: typed words, a dropped file, a filled form | `input` | prompt, query, message |
| **turn** | everything from a request to its answer | door `turn` | conversation turn, exchange |
| **step** | one model call that picks one action | `step_prompt` | iteration, loop |
| **action** | what a step does: say, ask, show, make, search, read, fetch, put, find, quiet. Any model's reply is **fitted** to the action's shape before it is read (an object where text goes becomes its text, "#28" where a number goes becomes 28, one thing where a list goes a list of one), so no model is asked twice for the form of its answer. A put that says what to tell them is the whole answer | action.vow, `action_fit()` | tool call |
| **ask** | kin asking the person something only they know, as a form | `ask` action and block | question, prompt |
| **make** | kin building something they can use: a tool, game, diagram; it becomes an **app** | `make` | generate |
| **app** | something kin made; it can keep its own data | kind `app` | widget, artifact |
| **spend** | the tokens and rough dollars a bench run or week used, from kin's `usage` door and the person's and judge's replies | bench/spend.py, `usage` door | cost, bill |
| **ability** | something kin learned to do: a small Vow program the model wrote, the compiler proved, and the person kept with one yes. kin's own, never shown as a document | `ability` documents, ability.vow, `abilities/NAME/` | tool, skill, plugin |
| **grow** | kin writing an ability for itself, when the other actions cannot do the job or code does it better | `grow` action, `grow()` | forge, generate code |
| **use** | kin calling an ability it grew | `use` action, `use_ability()` | invoke, call tool |
| **Firecrawl** | the web service kin can search with, and read pages through when a plain fetch comes back turned away or empty; a key and a search choice in the settings | `uses_firecrawl`, `may_scrape`, `scrape_start`, `firecrawl_lines`, `thin_page` (ADR 0014) | scraper, crawler |
| **job** | work kin waits on in the background: its own model call, a page it fetches, a search. A step starts its jobs and returns; kin's one loop hears them and tells the page, which takes the next step when they are done; a say's words form on screen as they come | `jobs.vow`, `main()`, `start_work`/`finish_work` in main.vow, `hear()` and `speakLive()` in kin.js, the `job` document | heard (before 0013), streaming, polling |
| **offshoot** | work that takes time, gone off on its own: a small flock at the side, working in kin's motions with its line under it set as the thread is (what it is off doing, then what it is doing now), while the person talks to kin about anything else. Its thread is **sent away** (an `away` document) and takes steps in turn with theirs; done, it waits and **comes home** into an empty screen or on a click | `send_away`, `come_home`, `away_gist` doors, `turn` with `away`; `sprout()`, `away()`, `home()` in kin.js; `.offshoot` | sub-agent, background job, task, spinner |
| **grower** | the helper beside kin, outside its sandbox, that compiles abilities and runs them, and hands documents to the **printer** | grow.sh | compiler service, daemon |
| **player** | plays a film over kin's window, where the page has stepped back for it, and moves with the window; started and ended by the grower | film.m (`kin-film` in Kin.app), the `film` folder | video window, overlay |
| **printer** | turns a document kin made into a PDF of A4 pages in the person's Downloads | printer.m (`kin-pdf` in Kin.app), the `print_pdf` door, the `print` folder | export, converter |
| **photo** (`photo:ID`) | a picture the person gave kin, kept in its store; kin puts it in what it writes as `![what it shows](photo:ID)` | `photo` docs, `source()` in blocks.js | attachment, upload |
| **doors** | the only things kin can do: the `pub fn`s in main.vow | | API, tools, endpoints |
| **store** | the one local database; everything that lasts | store.vow | memory, DB |
| **doc** | one thing in the store, with a kind | `put_doc`, `get_doc` | record, row |
| **thing** | one of the person's own things, in a kind that keeps its shape: list, note, person, place, event, money, saved. A body that does not fit is refused with one line the model can act on (ADR 0017) | things.vow, `thing_problem()`, `thing_text()` | entity, object, item |
| **link** | how two things belong together, such as an event `with` a person or `at` a place; shown in words ("with Tom, at home") | `links` table, `set_links()`, `links_words()` | relation, edge, reference |
| **version** | the body a thing had before a change or a drop; the newest 20 of each are kept | `versions` table, `keep_version()` | history, revision, backup |
| **undo** | putting a thing back as it was before its last change, or bringing back one that was dropped | `undo_doc()`, `undo` door | revert, restore |
| **store version** | which shape the store is in; kin moves an older store forward when it opens it, keeping a copy first (`kin-before-vN.db`) | `STORE_VERSION`, `store_open()` | migration, schema version |
| **event** | a thing at a time: it may **repeat** (`every`: day, weekday, week, 2 weeks, month, year, or a day like first monday) and **remind** (minutes before; 0 at the time). Done or **snoozed** are kept on it | kind `event`, time.vow `next_at()`, `event_due()` | appointment, reminder item |
| **timed ask** | something kin does for the person later or regularly ("every morning tell me the weather"): kin is asked it at that time | kind `when`, `due_when()`, `move_on()` | scheduled task, cron, job |
| **keeper** | the small program beside kin that keeps time once a minute, even with kin closed: it tells the person, as Kin, when an event's reminder or a timed ask has come, and moves repeats on. It may only read and write the store, read the clock, notify and schedule itself (ADR 0018) | keeper/keeper.vow (`kin-keeper` in Kin.app), `keep()` | daemon, scheduler, background service |
| **your Mac** | the Mac's own Calendar, Contacts and Reminders, each read only when the person turns it on in the settings; **mirrored** into kin as events, people and lists that carry the Mac's id and keep up with it (ADR 0019) | mac.vow, `set_mac`, `mac_sync` doors, `mirror()`, `#s-mac` | integration, import, sync |
| **quiet hours** | when the keeper tells nothing (22:00 to 07:00 unless the person says otherwise); what came in them is told after | kind `quiet`, `quiet_hours()`, `quiet_at()` | do not disturb |

## What kin learns

| Word | What it is | In code | Retired |
|---|---|---|---|
| **facts** | what this turn has found out so far | `Thread.facts` | notes, scratch |
| **about** / **fact** | a lasting thing about the person (where they live, their tastes), saying how kin knows it: **told** (they said it), **seen** (in their things), **guessed** (said as a guess), when, and the words it came from. A newer fact **replaces** the one it corrects (ADR 0020) | kind `about`, person.vow `fact_body()`, `fact_line()`, `fact_how()`, `learn_about()` | profile, memories |
| **what bears** | the few facts, people and places a step sees: those nearest the request by meaning or words, the newest facts, and the people who are someone to the person; never everything | `about_for()`, `about_text()` | context, retrieval, RAG |
| **learned** | how to do things next time (a source that works), kept only once the work succeeds | `learned`, `pending` | tips, knowledge |
| **habit** | a request they make again | `habits()` | routine, favourite |
| **recipe** | the saved steps that answer a habit with no model call | kind `recipe` | macro, workflow, script |
| **shape** | how a table was made from fetched data, so a repeat redraws it the same way | `shape` | template, layout |
| **restyle** | the person asking to see the last answer another way; it sticks for next time. Told apart from a **correction** (it was wrong) and a new request by classifying each follow-up | `follow()` classifies into `Follow`, `Thread.restyle` | preference |
| **glance** | kin's one unasked line on opening, only when something changed | `unasked("opened")` | notification, greeting |
| **seen** | what was last shown for a habit, so a glance is only ever new | `seen` | history, cache |

| Word | What it is | In code | Retired |
|---|---|---|---|
| **sign in** | reaching a service that wants the person to sign in (OAuth): its page opens in their browser, kin waits on this Mac for the answer and keeps the tokens in the keychain; it **renews** them by itself. Works for any service the model reads the docs of | action `signin`, `signin.vow`, `signin_finish()`, `renew()`, kind `signin` | connector, integration |

### Managing what kin keeps (all by talking)

| Word | What it is | In code | Retired |
|---|---|---|---|
| **trail** | one short line every answer leaves (when, what they asked, the gist, what kin said, and its full words so they can be said again), kept across days. What bears on a new request comes back to the model by itself, so there are no sessions to manage. Matched by meaning (embeddings, OpenAI text-embedding-3-small), or by shared words when there is no embedding | kind `trail`, `leave_trail()`, `trail_for()`, `lately()` | history, sessions, chats |
| **forget everything** | the settings' reset: everything kin knows about the person goes (about, habits, notes, past threads, the trail, the screen). Theme, model, keys and sign-ins stay | `forget_everything()` | wipe, clear data |
| **switch** | choosing in the settings what kin runs on: provider (OpenAI, Anthropic, Ollama on this Mac, Ollama cloud at ollama.com with the Ollama key), with under it the provider's **address** (where it answers, as a base such as https://ollama.com/v1 to which kin adds each call's path: its own unless another is typed, so any OpenAI-shaped service, another Mac's Ollama or a proxy can stand in) and the **key** its calls carry, model (each provider's own list), thinking, and the model for classifying and deciding; kin starts again on it. When the model gives no answer kin says which key is missing, or where it asked. Web search (automatic, Ollama, the model's own, off) and keys (add, replace, remove; keychain only) change at once | `set_model()`, `set_address()`, `set_search()`, `set_model_key()`, `drop_model_key()`, `restart()`, kinds `model` `extra` `decide` `search` `address`, `unanswered()`, kin.sh, run.sh | endpoint, base URL |
| **kept guesses** | the suggestions for a screen, kept so the same question is never sent to the model twice | kind `next_kept` | cache |
| **strip** / **look closer** | the pictures an answer brings, kept apart from the words: small, muted (grey, faint) thumbnails at the foot of the window; colour comes back under the pointer. A click looks closer: the picture alone, the rest stepped back; arrows move between them, Esc or a click returns. kin fetches them (the page may only load from kin) | `image()`, `figure()`, `look()`, `#strip`, `#look` | gallery, lightbox |
| **picture addresses** | pictures a page or search holds, given to the model as `[picture: what <address>]` (a page's own og:image, its photos; Wikimedia Commons for a search asking for photos) so it shows them instead of linking to pages | `page_text()`, `picture_address()`, `commons_pictures()` | image results |
| **ways** (strip, moment, margin, lead) | how an answer's pictures sit, chosen by the model with a word after the address: `![..](url "moment")`. strip: small thumbnails at the foot, apart from the words. moment: the picture fills the middle for a moment, then settles into the strip. margin: beside the words, the rest a soft pile behind. lead: wide, above the words | `WAYS`, `.media.<way>`, `arrived()` | layout, mode |
| **moving with the work** (reaching, reading, making, waiting, remembering) | the Shoal shows what kin is up to: the body leaning out into a broad plume while it searches or fetches, a wide soft body with a slow light passing through while it reads, recalls or looks, a dense lattice, a soft sheet slowly turning, while it writes, makes, learns an ability or uses one, a soft breathing ring while it waits on the person (sign-in); turning slowly the other way, each mote drawn in and out again, while it thinks back (remembering); slowly folding and reshaping while it decides. Always one soft body: never thin or sparse lines of motes, never stray motes | `moving()`, `kin.set()`, the working note's `doing` | status, spinner |
| **film** / **watch** | a video an answer brings (a YouTube or Vimeo address, or a .mp4, .webm or .mov file), written like a picture: `![what](address)`. It sits as its still with a play mark, leading unless another way is chosen. A click watches it: the rest steps back, and kin's **player** plays it over the window in the place the page holds; Esc, a click off it or the cross ends it. With sound, never on its own (ADR 0016) | `film()`, `watch()`, `unwatch()`, `filmOf()` in blocks.js, `#watch`; film.vow; `film_poster`, `film_play`, `film_stop` doors; the `film` folder | video player, embed, lightbox |
| **look** | kin sees the window you were in, when you ask about something on your screen; only the latest look is kept, and kin never clicks or types in other apps (ADR 0015) | `look`, `seen_window`, the `seen` document | screenshot, computer use |
| **notice** / **attending** | kin drawing the eye: the Shoal leaves its rest and flows as a flock round the edge of something on the screen for a few seconds, then goes back. Used when pictures arrive; for anything kin wants seen | `notice()`, `kin.attend()` | highlight, pulse |
| **recall** | asking what kin keeps ("what do you know about me?"): answered from everything it keeps | `Ask.Recall`, `kept()` | memory screen |
| **forget** | telling kin to drop or change something it keeps; part of a line can go and the rest stays | `Ask.Change`, action field `forget`, `forget_ids()` | delete, edit |
| **revisit** | going back to a past thread ("what were we saying about Lisbon?", "back to what we were saying at lunchtime"): it becomes the thread again. A time named ("at lunchtime", "yesterday", "on Monday") narrows it to the threads from then, on the person's clock (ADR 0024) | `Ask.Revisit`, `past_thread()`, `back_when()` in time.vow, `within()`, kind `past` | history, chats list |
| **look back** | asking what was said or talked about before, to hear it ("what did you just say?", "what were we talking about yesterday?"): kin's last words are said again with no model call; a time is answered from the trail lines from then, in a few lines, never a transcript (ADR 0024) | `Ask.LookBack`, `last_words()`, `looked_back()`, `back_block()` | history, transcript, scrollback |
| **at hand** | what the conversation is about, on the edge: the person's own things an answer was about (an event, a person, a message, a file, a photo), each with kin's one line on **why** it is here, at most 5, going with the conversation and coming back with it; and above them the few (at most 3) **kept** beyond it when asked to keep something in mind. In every step's prompt, where "it", "this", "her" mean them first. Letting one go, or all of them, leaves the things themselves in the store (ADR 0025) | `Thread.hand`, `handed()`, `hand_all()`, `hand_lines()`, kind `hand` (kept), action fields `hand`, `keep`, `unhand`, a few words that name one of their things exactly become that thing (`hand_named()`); each shown by its **mark** (`hand_mark()`: an event's time or day, how many are left on a list, a message's sender), doors `at_hand()`, `let_go_of()`, `let_go_of_all()`, `hand()`, `keepHand()` | pinned, favourites, context panel |
| **drop** | anything handed to kin by dragging it on (or pasting): a photo, a file, a Mail message (a **message**: from, to, date, subject, words), a Contacts card (a person, the one kin knows already if it has their email or name), a link (saved) or some words (a note). Kept as what it is, put at hand where the flock greets it, and held beside the line saying what it is until the next words go with it (ADR 0026) | drops.vow `dropped()`, doors `take()` / `hand()`, kind `message`, `takeWords()` in kin.js | attachment, upload, import |
| **bring to mind** | resting on something at hand: it comes back beside it as a recollection, never a box (a picture with soft edges, who someone is, a list's first lines, a subject's words, and when it was kept) while the flock gathers round it | `bringToMind()`, `outOfMind()`, `#recall`, field `recall` and `since` of `at_hand()` | popover, tooltip, preview |
| **gathered** | the past laid out to pick up when the person asks to see it: talks (a line each, gone back to on a touch), files and pages (their words or a glimpse of the page), photos, films. Never a history kept on screen: only when asked. A touch on a thing puts it at hand (ADR 0027) | gather.vow, action `gather` with field `what`, block `gathered`, `Blocks.gathered()`, `pickUp()` in kin.js | history, list, archive, gallery |
| **watched** | a film kin played, kept so "what was I watching last night" has an answer | kind `watched`, door `watched()` | history, recents |
| **feeling** | how a moment feels to kin, one word it gives with each answer (calm, warm, bright, playful, curious, focused, tender, concerned). Never said: it moves the flock's pace and shape and tints the light a few percent, eased over seconds (ADR 0028) | feel.vow, action field `feel`, kind `feel`, door `feeling()`, `feelNow()` and `FEELS` in kin.js, `--mood` in style.css | mood, emotion, sentiment |
| **temperament** | the feeling kin has had most with this person, which the flock keeps between moments; and a flock that has known them longer has more birds in it | `temperament()`, `kin.grow()` | personality, profile |
| **widen** / **narrow** | the screen growing a step only as far as the moment needs (nothing, a line, an answer, at hand, pins, a spread, the whole screen) and going back down to nothing when it has passed (ADR 0029) | | layout, mode, view |
| **pin** | a small live thing kin keeps in view down the right edge because the person asked (the weather, their next meeting, a list, a match, a focus timer): a word for it, what it is now, a line under it, and a **picture** kin draws for it as an SVG line icon in the ink, never in colour (a cloud and rain, two badges, a calendar leaf, a stopwatch that turns). Like a widget it has a **size**, small, medium or large, but no box. It can keep the **link** it comes from, opened when tapped, and a timer counts down **until** a time. One **on** their own thing reads from the store each time; one from the world keeps the words that **ask** for it and is **kept fresh**, looked up again in a quiet lane of its own once it is 15 minutes old. The right edge has room for eight places (a small pin takes one, a medium two, a large four); past it the oldest go. A timer keeps a **reminder** at its end, so kin tells them even when closed, and takes it with it when it goes. Tapped, one with a link opens it and one on their own thing comes to hand. kin **offers** a pin, once, for something they have asked for at about this hour three times; faint until looked at, stepping back while an answer is read; taken down with a word or under the hand, leaving the thing in the store (ADR 0029) | pins.vow, kind `pin`, `pin_size()`, `pin_svg()`, `pin_link()`, action fields `pin` (with `size`, `svg`, `link`, `until`), `unpin`, `Thread.pin`, `pins_from()`, `pin_lines()`, doors `pins()`, `unpin()`, `pin_fresh()`, `pin_done()`; `keepPins()`, `freshen()` in kin.js; `#pins` | widget, tile, card |
| **spread** | a few things side by side for one task (the packing list, the bookings, a map), centred as one | | workspace, dashboard, split view |
| **the whole screen** | an app or thing given the full window for as long as the work needs it, then given back | | full screen mode, fullscreen app |
| **surface** | the app that has kin's attention taking over the whole screen, edge to edge: the room itself eases into the app's shade, and back as the screen narrows. Never a window, frame or box | `--surface`, `body.surface` | window, panel, card, frame |
| **parts** | what the page knows how to draw, in kin's look: words, list, table, chart, form, picture, film, map, 3D object, timeline, editor, pin. The model picks and fills them; it never writes HTML | | components, widgets, elements |
| **spot** | where a pin or part has learned to sit for this person; kept, so adapting never shuffles | | position, slot |
| **map** | places from the store drawn on plain muted tiles kept through a door; a still until looked at | | |
| **3D object** | a glTF or USDZ file kept in the store, drawn softly lit in kin's greys; turns when looked at | | model, mesh |
| **the edge** | the left side of the window, the screen's fourth place, where what is at hand sits: quiet until touched or used | `#hand`, `keepHand()` | sidebar, tray, dock |
| **doubt** | a habit corrected once is doubted; corrected again, it is dropped | `doubt()`, recipe field `doubts` | |
| **passed over** | a habit kin raised unasked and the person moved past; twice, and kin stops raising it | `passed_over()`, recipe field `passed` | |
| **case** | a recorded conversation test: turns played against a fresh kin with the model's answers replayed, then checks on what it showed and kept | tests/cases/, tests/cassettes/, tests/run.py, test.sh | scenario, fixture |
| **record** | one plain line for everything kin or an ability did, at the person's time, linked to what it touched; "what have you done today?" is answered from it (ADR 0021) | table `record`, `record()`, `record_since()`, `record_words()`, `record_lines()` | log, audit trail, history |
| **asking first** / **yes** | a send (a fetch that is not a read, or using an ability that may send) is held and shown as one line with "Yes, do it"; each yes is for that one send. Saying Keep it to a new ability covers using it for the task in hand; a standing run of an ability that may send asks once, when it is set, unless it was kept in this same task (`agreed` on the run); after that its uses go unasked too, and the keeper runs nothing else that may send. Reads by POST (JMAP get/query, GraphQL queries) are not sends | kind `asking`, input `send`, `carry_out()`, `asks_first()`, `sends()`, `send_words()` | confirmation, approval |
| **reads only** | an ability whose network is `Net(read, ...)`: the compiler holds it to GET and HEAD, its card says "(reading only)", and it runs without asking, even on its own; only these may run from the keeper | `sends_out()`, `card_kept()` | read-only, safe |
| **grace** | how long a dropped thing can still be brought back: 30 days | `GRACE_DAYS` | trash, recycle bin |
| **what kin can reach** | the settings row listing each kept ability, sign-in and learned key with what it may do; Remove turns one off for good | `reach()`, `turn_off()`, `#s-reach` | permissions, integrations |
| **export** / **import** | everything the person has, as a folder in Downloads (kin.json, a Markdown file per kind, photos), and kin.json taken back in without doubling up | export.vow, `export_all()`, `import_all()`, `store_dump()`, `store_take()` | backup, sync |
| **fold** / **origin** | how what an ability brings comes into kin: each thing checked, matched by where it came from ("read_mail:18c2f", "cal:E1"), recorded (ADR 0022) | fold.vow, `to_keep()`, `fold()`, `thing_from()`, field `origin` | import, sync |
| **run** | a kept ability set to run on its own every so often; the keeper runs it, kin open or closed, and keeps its state between runs | kind `run`, `run_minutes()`, `next_run()`, `due_runs()`, `call_ability()`, `ran()` | cron job, background task |
| **tested before kept** | an ability is kept only once its own examples pass | grow.sh's `vowc test`, `tested()` | |
| **shared things** | an app kin made reading and keeping the person's things through kin | `kin.things()`, `kin.keep()`, `app_things()`, `app_keep()` | app storage |
| **linked by shape** | a link naming its thing by kind and body, kept if new or matched by name | `kept_links()` | — |
| **show line** | the one line a show may carry, said above what it shows | `show` text | caption |
| **version** (kin's) | kin's own release number, shown in settings | `version()` in main.vow | build number |
| **Built by Odokai** | the small credit in the settings' corner, linking to odok.ai | `.made`, `#odokai` | footer, badge |
| **release** | a Kin.app whole in itself (page, kin.sh, grow.sh and the Vow compiler inside), published by tagging a version | `release.sh`, `.github/workflows/release.yml` | build, dist |
| **update** | the person's wish, from settings, for the latest kin: left in `update/`, where grow.sh runs the installer | `check_update()`, `install_update()`, `install.sh` | upgrade |
