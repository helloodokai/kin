// ui/vow.d.ts: written by vowc from main.vow each time it checks, builds or runs it. Do not edit.

/** The program's pub functions. Each call goes to the program and its promise holds the result; a panic, a broken requires or a wrong argument rejects it. */
declare const vow: {
  /**
   * what the perch shows: whether kin is watching, any pause, and what kin thinks they are doing
   * Effects: reads the clock; full database access.
   */
  readonly perch: () => Promise<string>;
  /**
   * watching paused for this many minutes (0: until they resume)
   * Effects: reads the clock; full database access.
   */
  readonly pause_watching: (minutes: number) => Promise<string>;
  /**
   * Effects: reads the clock; full database access.
   */
  readonly resume_watching: () => Promise<string>;
  /**
   * an offer taken from the perch: kin's window opens and asks it, as if they had typed it
   * Effects: reads the clock; full database access.
   */
  readonly take_offer: () => Promise<string>;
  /**
   * the offer they just took, once, for kin's window to ask ("" when there is none)
   * Effects: full database access.
   */
  readonly taken_offer: () => Promise<string>;
  /**
   * not now: the offer goes, and kin tells the next look it was turned down
   * Effects: reads the clock; full database access.
   */
  readonly decline_offer: () => Promise<string>;
  /**
   * the window they are in, for the perch to show the moment it opens: its app and title, and what kin last saw them
   * doing there. Its picture comes after (perch_picture), as taking one takes a moment
   * Effects: full database access; sees the screen and every window.
   */
  readonly perch_glance: () => Promise<string>;
  /**
   * a talk message with each window it read cut down to a mark, so only the newest read is whole
   * Effects: none (pure).
   * Example: without_reads("read it:\n<<window\nHello Ruth\nwindow>>\nParts: none") == "read it:\n(an earlier read of the window)\nParts: none"
   * Example: without_reads("no reads here") == "no reads here"
   */
  readonly without_reads: (text: string) => Promise<string>;
  /**
   * the window of the app a step names: the app by its name, any case, else a window whose title has the name in it
   * (Gmail is a page in Google Chrome, not an app); -1 when nothing on screen is it
   * Effects: none (pure).
   * Example: app_window("[{\"app\": \"Google Chrome\", \"title\": \"Inbox (3) - Gmail\", \"width\": 1200, \"height\": 800}]", "Gmail") == 0
   * Example: app_window("[{\"app\": \"Claude\", \"title\": \"Claude\", \"width\": 1200, \"height\": 800}, {\"app\": \"Google Chrome\", \"title\": \"News\", \"width\": 1200, \"height\": 800}]", "chrome") == 1
   * Example: app_window("[{\"app\": \"Google Chrome\", \"title\": \"Gmail\", \"width\": 30, \"height\": 20}]", "Gmail") == -1
   * Example: app_window("[{\"app\": \"Mail\", \"title\": \"Inbox\", \"width\": 900, \"height\": 600}]", "Slack") == -1
   */
  readonly app_window: (ws: string, named: string) => Promise<number>;
  /**
   * of found parts, the front window's only: ui_find gives those of every window an app has, front first, each window
   * named before its parts, while ui_text reads the front one; a part of a window behind is never pressed for it
   * Effects: none (pure).
   * Example: front_window("[{\"role\": \"standard window\", \"name\": \"New tab\"}, {\"role\": \"button\", \"name\": \"Back\"}, {\"role\": \"standard window\", \"name\": \"Inbox\"}, {\"role\": \"button\", \"name\": \"Send\"}]") == "[{\"role\": \"standard window\", \"name\": \"New tab\"}, {\"role\": \"button\", \"name\": \"Back\"}]"
   * Example: front_window("[{\"role\": \"button\", \"name\": \"Back\"}]") == "[{\"role\": \"button\", \"name\": \"Back\"}]"
   * Example: front_window("[]") == "[]"
   */
  readonly front_window: (found: string) => Promise<string>;
  /**
   * the parts of a window that can be pressed, from ui_find, as "role: name" lines, each once, at most 100: its
   * controls (buttons, links, tabs and the like) first, then the rows and cells of its lists, so a long list never
   * crowds out the controls that say how things stand
   * Effects: none (pure).
   * Example: pressable("[{\"role\": \"button\", \"name\": \"Reply\"}, {\"role\": \"text\", \"name\": \"Hello\"}, {\"role\": \"link\", \"name\": \"Older\"}, {\"role\": \"button\", \"name\": \"Reply\"}]") == "button: Reply\nlink: Older"
   * Example: pressable("[{\"role\": \"row\", \"name\": \"Song one\"}, {\"role\": \"button\", \"name\": \"Play\"}]") == "button: Play\nrow: Song one"
   * Example: pressable("[]") == ""
   */
  readonly pressable: (found: string) => Promise<string>;
  /**
   * the fields of a window that can be filled, from ui_find, as "role: name" lines (search boxes, text fields), each
   * once, at most 30; a field with no name cannot be found again, so it is left out (ADR 0037)
   * Effects: none (pure).
   * Example: fillable("[{\"role\": \"search text field\", \"name\": \"Titles, people, genres\"}, {\"role\": \"button\", \"name\": \"Search\"}, {\"role\": \"text field\", \"name\": \"\"}]") == "search text field: Titles, people, genres"
   * Example: fillable("[]") == ""
   */
  readonly fillable: (found: string) => Promise<string>;
  /**
   * a part's name alone, when it was given as the list shows it ("link: Reply")
   * Effects: none (pure).
   * Example: without_role("link: Russia 1985-1999: TraumaZone") == "Russia 1985-1999: TraumaZone"
   * Example: without_role("pop-up button: Not Secure") == "Not Secure"
   * Example: without_role("Russia 1985-1999: TraumaZone") == "Russia 1985-1999: TraumaZone"
   * Example: without_role("Search") == "Search"
   */
  readonly without_role: (name: string) => Promise<string>;
  /**
   * the first words of a part's name, before any separator, to find it by when the whole name was not exact
   * Effects: none (pure).
   * Example: first_part("Solo Piano • Chilly Gonzales") == "Solo Piano"
   * Example: first_part("Solo Piano Album") == "Solo Piano Album"
   * Example: first_part("The Thinking Game - Documentary") == "The Thinking Game"
   * Example: first_part(" - Live") == "- Live"
   */
  readonly first_part: (name: string) => Promise<string>;
  /**
   * of the parts ui_find found, the one to press for a name that was not quite theirs: one named exactly the name's
   * first part, else the shortest name that holds it; "" when none
   * Effects: none (pure).
   * Example: nearest_part("[{\"role\": \"heading\", \"name\": \"Solo Piano Radio\"}, {\"role\": \"group\", \"name\": \"Solo Piano\"}]", "Solo Piano • Chilly Gonzales") == "Solo Piano"
   * Example: nearest_part("[{\"role\": \"link\", \"name\": \"Solo Piano III\"}, {\"role\": \"link\", \"name\": \"Solo Piano II\"}]", "Solo Piano Album") == ""
   * Example: nearest_part("[{\"role\": \"link\", \"name\": \"Solo Piano III\"}, {\"role\": \"link\", \"name\": \"Solo Piano II\"}]", "Solo Piano") == "Solo Piano II"
   * Example: nearest_part("[]", "x") == ""
   */
  readonly nearest_part: (found: string, name: string) => Promise<string>;
  /**
   * of found parts, the first named exactly this, or -1
   * Effects: none (pure).
   * Example: first_named("[{\"name\": \"Play 13TH\"}, {\"name\": \"play\"}, {\"name\": \"Play\"}]", "Play") == 1
   * Example: first_named("[{\"name\": \"More\"}]", "Play") == -1
   */
  readonly first_named: (found: string, name: string) => Promise<number>;
  /**
   * of found parts, the one to press when more than one shown is named exactly this, else -1: the clearly biggest (a
   * page's own Play over the small one in a playing bar), else the last (a dialog over a page comes after it); parts
   * too small to see are not there
   * Effects: none (pure).
   * Example: last_named("[{\"name\": \"Play\", \"width\": 80, \"height\": 40}, {\"name\": \"Play 13TH\", \"width\": 80, \"height\": 40}, {\"name\": \"play\", \"width\": 60, \"height\": 40}]", "Play") == 2
   * Example: last_named("[{\"name\": \"Play\", \"width\": 80, \"height\": 40}, {\"name\": \"More info\", \"width\": 80, \"height\": 40}]", "Play") == -1
   * Example: last_named("[{\"name\": \"Play\", \"width\": 80, \"height\": 40}, {\"name\": \"Play\", \"width\": 0, \"height\": 40}]", "Play") == -1
   * Example: last_named("[{\"name\": \"Play\", \"width\": 32, \"height\": 33}, {\"name\": \"Play\", \"width\": 56, \"height\": 56}, {\"name\": \"Play\", \"width\": 16, \"height\": 1}]", "Play") == 1
   * Example: last_named("[{\"name\": \"Play\", \"width\": 56, \"height\": 56}, {\"name\": \"Play\", \"width\": 32, \"height\": 33}]", "Play") == 0
   * Example: last_named("[{\"name\": \"Play\", \"width\": 50, \"height\": 40}, {\"name\": \"Play\", \"width\": 50, \"height\": 45}]", "Play") == 1
   */
  readonly last_named: (found: string, name: string) => Promise<number>;
  /**
   * whether this same part would not press, with nothing done in the app since that could have brought it back
   * Effects: none (pure).
   * Example: missed_here("could not press TraumaZone in Google Chrome: it is not there", "TraumaZone", "Google Chrome")
   * Example: missed_here("could not press TraumaZone in Google Chrome: it is not there\n\nread their window, Google Chrome", "TraumaZone", "Google Chrome")
   * Example: not missed_here("could not press TraumaZone in Google Chrome: it is not there\n\nscrolled Google Chrome", "TraumaZone", "Google Chrome")
   * Example: not missed_here("could not press Play in Google Chrome: it is not there", "TraumaZone", "Google Chrome")
   * Example: not missed_here("", "TraumaZone", "Google Chrome")
   */
  readonly missed_here: (recent: string, name: string, app: string) => Promise<boolean>;
  /**
   * whether the step just taken pressed this same part, so pressing it again would only undo it or do nothing
   * Effects: none (pure).
   * Example: pressed_last("Gogol 2:02\n\npressed Gogol in Spotify; its window now is above", "Gogol", "Spotify")
   * Example: not pressed_last("pressed Gogol in Spotify; its window now is above\n\nscrolled Spotify", "Gogol", "Spotify")
   * Example: not pressed_last("pressed Solo Piano in Spotify; its window now is above", "Gogol", "Spotify")
   * Example: not pressed_last("", "Gogol", "Spotify")
   */
  readonly pressed_last: (recent: string, name: string, app: string) => Promise<boolean>;
  /**
   * a likely ask for the window they are in, shown faintly on the perch's line until they type their own
   * Effects: none (pure).
   * Example: perch_hint("Google Chrome", "Re: Friday - lewis@example.com - Gmail") == "Draft a reply to this email"
   * Example: perch_hint("Mail", "Inbox") == "Draft a reply to this email"
   * Example: perch_hint("Slack", "general") == "Draft a reply to this"
   * Example: perch_hint("Safari", "How tides work - Wikipedia") == "Sum up this page"
   * Example: perch_hint("Calendar", "December") == "What have I got today?"
   * Example: perch_hint("Code", "main.vow") == "Explain what this does"
   * Example: perch_hint("Notes", "Shopping") == "Tidy this up"
   * Example: perch_hint("Google Chrome", "Team calendar") == "What have I got today?"
   * Example: perch_hint("Google Chrome", "Plan - Google Docs") == "Tidy this up"
   * Example: perch_hint("Arc", "News") == "Sum up this page"
   * Example: perch_hint("", "") == "Ask kin about this"
   */
  readonly perch_hint: (app: string, title: string) => Promise<string>;
  /**
   * a small picture of the window they are in, seen now and never kept; "" when there is none or kin can't see
   * Effects: sees the screen and every window.
   */
  readonly perch_picture: () => Promise<string>;
  /**
   * they ask from the perch: kin looks at their window now, while it is still in front, and keeps the ask for kin's
   * window to take, which works it as its own and tells the perch the answer (perch_answer)
   * Effects: full database access; sees the screen and every window.
   */
  readonly perch_ask: (text: string) => Promise<boolean>;
  /**
   * the ask from the perch not yet taken, once, for kin's window: {text, app, title, seen}, or ""
   * Effects: full database access.
   */
  readonly perch_asked: () => Promise<string>;
  /**
   * kin's window tells the perch what it answered ("" while it works)
   * Effects: full database access.
   */
  readonly perch_answered: (text: string) => Promise<boolean>;
  /**
   * what the perch shows of its ask: {asked, app, answer, working}
   * Effects: full database access.
   */
  readonly perch_answer: () => Promise<string>;
  /**
   * typed into the app they asked from, on their click of that one button in the perch, where their cursor is
   * Effects: controls the mouse and keyboard in any app; full database access.
   */
  readonly perch_type: (text: string) => Promise<boolean>;
  /**
   * the perch's ask is done with: what it showed goes
   * Effects: full database access.
   */
  readonly perch_clear: () => Promise<boolean>;
  /**
   * whether a window's read shows a page at the address's site: a browser's read starts with its address bar
   * Effects: none (pure).
   * Example: went_to("bbc.co.uk/news\nHome\nNews", "https://www.bbc.co.uk/news")
   * Example: went_to("www.netflix.com/search?q=documentary\nDocumentaries", "https://www.netflix.com/search?q=documentary")
   * Example: not went_to("firecrawl.dev/app\nDashboard", "https://www.bbc.co.uk/news")
   * Example: not went_to("", "https://www.bbc.co.uk/news")
   */
  readonly went_to: (read: string, url: string) => Promise<boolean>;
  /**
   * open the camera (true) for a photo field, or close it (false); false if there is none or the person said no
   * Effects: uses the camera.
   */
  readonly eyes: (on: boolean) => Promise<boolean>;
  /**
   * what an app kept last time, as a JSON object ("{}" when nothing yet)
   * Effects: full database access.
   */
  readonly app_data: (id: number) => Promise<string>;
  /**
   * a file kin gives the person: saved in their Downloads (run.sh links it beside kin) under a plain name, never over
   * a file already there, then opened in its usual app; the path, or "" if it could not be written
   * Effects: reads files only under "Downloads"; writes, creates or deletes files only under "Downloads"; opens links, files and apps.
   */
  readonly save_file: (name: string, body: string) => Promise<string>;
  /**
   * a document's Markdown, given to the person as a Markdown or plain text file, by its name (save_file does the rest)
   * Effects: reads files only under "Downloads"; writes, creates or deletes files only under "Downloads"; opens links, files and apps.
   */
  readonly save_words: (name: string, markdown: string) => Promise<string>;
  /**
   * a document kin made, to be given to the person as a PDF: its page (self-contained HTML, pictures inside it) is
   * left in print/ for grow.sh, beside kin, which prints it to their Downloads and opens it. The page's place in print/, for pdf_came; "" if refused
   * Effects: reads files only under "print"; writes, creates or deletes files only under "print".
   */
  readonly print_pdf: (name: string, html: string) => Promise<string>;
  /**
   * what came of a PDF print_pdf began: "" while it is being printed, then "yes" once it is in their Downloads, or "no"
   * Effects: reads files only under "print".
   */
  readonly pdf_came: (base: string) => Promise<string>;
  /**
   * keep an app's data (a JSON object up to 200 kB): its data document, which kin can change with put too; false if refused
   * Effects: full database access.
   */
  readonly app_save: (id: number, data: string) => Promise<boolean>;
  /**
   * the person's things of a kind, for an app kin made (ADR 0022): [{"id", ...the thing}], newest first
   * Effects: full database access.
   */
  readonly app_things: (app: number, kind: string) => Promise<string>;
  /**
   * one of the person's things kept by an app kin made: new, or a change to the one with that id. Checked against its
   * kind's shape and recorded as the app's doing. {"id"} or {"problem"}
   * Effects: full database access.
   */
  readonly app_keep: (app: number, kind: string, thing: string, id: number) => Promise<string>;
  /**
   * store a document of a kind and give its id
   * Effects: full database access.
   */
  readonly put: (kind: string, body: string) => Promise<number>;
  /**
   * one stored document by id
   * Effects: full database access.
   */
  readonly read_doc: (id: number) => Promise<string>;
  /**
   * stored documents whose kind or text matches the words
   * Effects: full database access.
   */
  readonly search: (query: string) => Promise<string>;
  /**
   * remove a stored document
   * Effects: full database access.
   */
  readonly drop: (id: number) => Promise<boolean>;
  /**
   * put a stored document back as it was before its last change, or bring back a dropped one
   * Effects: full database access.
   */
  readonly undo: (id: number) => Promise<boolean>;
  /**
   * a picture from the web for the page, as a data: address (the page may only load from kin); "" if it is not one
   * Effects: network access (any host).
   */
  readonly image: (url: string) => Promise<string>;
  /**
   * a film's still for the answer, as a data: address: YouTube's own, Vimeo's from its oEmbed; "" for a file or none
   * Effects: network access (any host).
   */
  readonly film_poster: (url: string) => Promise<string>;
  /**
   * watch a film: kin leaves the wish in film/ and grow.sh starts the player (kin-film, in Kin.app), which shows it
   * over kin's window less these margins, where the page has stepped back for it. false if it is not a film
   * Effects: reads files only under "film"; writes, creates or deletes files only under "film".
   */
  readonly film_play: (url: string, top: number, side: number, bottom: number) => Promise<boolean>;
  /**
   * the latest release on GitHub, and whether it is newer than this kin: {"current", "latest", "newer", "error"}
   * Effects: network only to api.github.com.
   */
  readonly check_update: () => Promise<string>;
  /**
   * the person chose to update: the wish is left in update/ for grow.sh, beside kin, which runs the installer
   * (kin itself never runs a program). It fetches the latest release, puts it in place of this kin, keeping
   * everything kin knows, and opens it again
   * Effects: reads files only under "update"; writes, creates or deletes files only under "update".
   */
  readonly install_update: () => Promise<boolean>;
  /**
   * the film ends: the player dissolves
   * Effects: reads files only under "film"; writes, creates or deletes files only under "film".
   */
  readonly film_stop: () => Promise<boolean>;
  /**
   * what the settings screen shows: the model, where it runs, its thinking, web search, the decision model,
   * which keys are kept, and the theme. Never a key itself.
   * Effects: full database access; calls AI models; reads secrets (each can only be sent to its own host).
   */
  readonly settings: () => Promise<string>;
  /**
   * kin's colour picked from swatches (ADR 0035): #rrggbb, feeling or default; anything else is refused
   * Effects: full database access.
   */
  readonly set_colour: (colour: string) => Promise<boolean>;
  /**
   * the flock's settings as the page holds them (ADR 0036), kept whole once made safe; nothing kept is refused
   * Effects: full database access.
   */
  readonly set_flock: (settings: string) => Promise<boolean>;
  /**
   * system, light or dark; anything else is refused
   * Effects: full database access.
   */
  readonly set_theme: (theme: string) => Promise<boolean>;
  /**
   * the voice kin speaks in, by one of its names for them (voice.vow); the next call is in it
   * Effects: full database access.
   */
  readonly set_voice: (name: string) => Promise<boolean>;
  /**
   * the key kin asked for (key_ask): kept once its provider has answered with it, and kin starts on that provider's
   * model. Gives the blocks to show: ready, or the same question again with what went wrong
   * Effects: full database access; reads environment variables; calls AI models; network access (any host); reads secrets (each can only be sent to its own host).
   */
  readonly start_with: (key: string) => Promise<string>;
  /**
   * a model provider's address, typed into the settings; "" goes back to the provider's own. kin uses it from its
   * next start, as with a new model
   * Effects: full database access; reads environment variables; calls AI models; reads secrets (each can only be sent to its own host).
   */
  readonly set_address: (provider: string, url: string) => Promise<boolean>;
  /**
   * a short-lived key for one live voice call (voice.vow): the page starts the call with it, and the person's own
   * OpenAI key never leaves the keychain. It lasts a minute, long enough to start the call and no longer.
   * Effects: full database access; network only to api.openai.com; reads secrets (each can only be sent to its own host).
   */
  readonly voice_key: () => Promise<string>;
  /**
   * the models each provider offers: Ollama's from this Mac, its cloud's from ollama.com's public list, OpenAI's and
   * Anthropic's from their own lists when their key is kept (each key goes only to its own host)
   * Effects: full database access; network access (any host); reads secrets (each can only be sent to its own host).
   */
  readonly models: () => Promise<string>;
  /**
   * the model, how much it thinks, and the model for classify and decide, used from the next call on; false if any
   * is not one the settings offer
   * Effects: full database access; reads environment variables; calls AI models; reads secrets (each can only be sent to its own host).
   */
  readonly set_model: (name: string, thinking: string, decide: string) => Promise<boolean>;
  /**
   * which web search kin uses; at once, no restart
   * how kin matches things by meaning: auto, mac, openai or off; it takes effect at once
   * Effects: full database access; reads environment variables; calls AI models; reads secrets (each can only be sent to its own host).
   */
  readonly set_embed: (choice: string) => Promise<boolean>;
  /**
   * Effects: full database access.
   */
  readonly set_search: (choice: string) => Promise<boolean>;
  /**
   * which of the Mac's stores kin may read, as the settings show them: {"calendar": true, ...}
   * Effects: full database access.
   */
  readonly set_mac: (part: string, on: boolean) => Promise<boolean>;
  /**
   * the Mac's stores the person said kin may read, mirrored into kin's things (ADR 0019). Gives
   * {"changed": n, "refused": ["calendar", ...]}: a store the Mac would not open (the person said no there) changes nothing
   * Effects: reads the calendar; reads the clock; reads contacts; full database access; reads reminders.
   */
  readonly mac_sync: () => Promise<string>;
  /**
   * a provider's key, typed into the settings: into the keychain, never the store
   * Effects: full database access; reads environment variables; calls AI models; reads secrets (each can only be sent to its own host).
   */
  readonly set_model_key: (provider: string, value: string) => Promise<boolean>;
  /**
   * take a provider's key out of the keychain
   * Effects: full database access; reads environment variables; calls AI models; reads secrets (each can only be sent to its own host).
   */
  readonly drop_model_key: (provider: string) => Promise<boolean>;
  /**
   * forget everything kin knows about them: what it was told, its habits, notes, past threads, the trail and
   * what is on screen. What they set (theme, model) stays, and so do keys and sign-ins, which are in the keychain,
   * and the abilities kin grew
   * Effects: full database access.
   */
  readonly forget_everything: () => Promise<boolean>;
  /**
   * everything the person has in kin, as files in a new folder in their Downloads (ADR 0021): kin.json, which a
   * fresh kin takes back whole, a Markdown file for each kind of thing, and their photos. Gives the folder, or ""
   * Effects: reads the clock; full database access; reads files only under "Downloads"; writes, creates or deletes files only under "Downloads".
   */
  readonly export_all: () => Promise<string>;
  /**
   * a kin.json from an export, taken in: what is already here is matched, the rest comes in new. How many came in
   * Effects: full database access.
   */
  readonly import_all: (text: string) => Promise<number>;
  /**
   * keep a key the person typed; its value goes to the keychain only. The name it was kept under, or "" if it was not.
   * Effects: full database access; reads secrets (each can only be sent to its own host).
   */
  readonly keep_secret: (name: string, value: string, host: string) => Promise<string>;
  /**
   * what kin can reach beyond the Mac, each with what it may do, in plain words (ADR 0021): kept abilities, sign-ins,
   * and keys kin learned. [{id, what, may}]; the provider keys are listed by the settings page itself
   * Effects: full database access.
   */
  readonly reach: () => Promise<string>;
  /**
   * turn one of them off for good: an ability no longer runs, a sign-in's tokens and a key leave the keychain
   * Effects: full database access; reads files only under "abilities"; writes, creates or deletes files only under "abilities"; reads secrets (each can only be sent to its own host).
   */
  readonly turn_off: (id: number) => Promise<boolean>;
  /**
   * make one HTTP request with any kept keys filled in, and store what came back
   * Effects: full database access; network access (any host); reads secrets (each can only be sent to its own host).
   */
  readonly fetch: (method: string, url: string, headers: string[], body: string) => Promise<string>;
  /**
   * the page tells kin how many cues fit down the edge of the screen, on opening and when the window changes
   * Effects: full database access.
   */
  readonly cue_room: (n: number) => Promise<boolean>;
  /**
   * Effects: reads the clock; full database access.
   */
  readonly cues: () => Promise<string>;
  /**
   * a pin's value that is not one yet: nothing, or a placeholder a model put in its place
   * Effects: none (pure).
   * Example: pin_unknown("")
   * Example: pin_unknown("checking now")
   * Example: pin_unknown("Loading…")
   * Example: not pin_unknown("13° clear")
   */
  readonly pin_unknown: (value: string) => Promise<boolean>;
  /**
   * a pin as the model gave it, its word in what: a model sometimes names it word, name, title or label instead
   * Effects: none (pure).
   * Example: json_str(pin_named("{\"word\": \"rice\", \"until\": \"2026-12-20T09:11\"}"), "what", "") == "rice"
   * Example: json_str(pin_named("{\"what\": \"bread\", \"name\": \"x\"}"), "what", "") == "bread"
   * Example: json_str(pin_named("{\"value\": \"9°\"}"), "what", "") == ""
   */
  readonly pin_named: (given: string) => Promise<string>;
  /**
   * the pins, oldest first, as the page draws them: [{id, what, on, value, line, ask, size, icon, link, until, stale}]; stale ones want looking up
   * again (`now` is the person's time, "2026-12-18T08:05")
   * Effects: reads the clock; full database access.
   */
  readonly pins: (now: string) => Promise<string>;
  /**
   * a pin taken down from the screen; whatever it showed stays in the store
   * Effects: full database access.
   */
  readonly unpin: (id: number) => Promise<boolean>;
  /**
   * a pin held open at the top of the edge, or put back among the others; only the person does this
   * Effects: full database access.
   */
  readonly pin_hold: (id: number, held: boolean) => Promise<boolean>;
  /**
   * the pins held open, in the order the person arranged them (their ids, top first); each keeps its place
   * Effects: full database access.
   */
  readonly pins_arranged: (ids: string) => Promise<boolean>;
  /**
   * a pin from the world looked up again, quietly: a lane of its own the page takes steps in (turn with this id
   * as away, and {"pin": its word}) and lets go of with pin_done. Its id, or 0 when the pin has nothing to look up
   * Effects: full database access.
   */
  readonly pin_fresh: (id: number) => Promise<number>;
  /**
   * the quiet lane a pin was looked up in, gone
   * Effects: full database access.
   */
  readonly pin_done: (lane_id: number) => Promise<boolean>;
  /**
   * feeling: how kin feels now and its temperament over time, for the flock and the light, and the colour they gave it
   * (ADR 0035): {now, often, days, colour}
   * (now is "" when the last feeling is more than a few hours old: the moment has passed)
   * Effects: full database access.
   */
  readonly feeling: () => Promise<string>;
  /**
   * watched: a film kin played, kept so "what was I watching last night" has an answer
   * Effects: full database access.
   */
  readonly watched: (url: string, title: string) => Promise<boolean>;
  /**
   * take: something dropped on kin (ADR 0026), kept as what it is: {id, label}, the label being what kin says it is
   * holding beside the composer. It is cued with the words it is given with. A card for someone kin knows already is that person, not a second one.
   * Effects: full database access.
   */
  readonly take: (name: string, text: string) => Promise<string>;
  /**
   * cue: the person picked a thing up (from what kin gathered): it is cued in the conversation, or is kept
   * when there is none
   * Effects: full database access.
   */
  readonly cue: (id: number) => Promise<boolean>;
  /**
   * let_go_of: the person let a cue go (the thing itself stays in the store)
   * Effects: full database access.
   */
  readonly let_go_of: (key: string) => Promise<boolean>;
  /**
   * let_go_of_all: the person let go of every cue at once (the things themselves stay in the store)
   * Effects: full database access.
   */
  readonly let_go_of_all: () => Promise<boolean>;
  /**
   * marks: habits offered on opening as quiet things to tap, at most three, not the one already looked at;
   * {"type": "marks", "marks": [{"label": ..., "says": ...}]}, or "" when there are none. A habit not used
   * for two weeks is no longer offered.
   * Effects: full database access.
   */
  readonly marks: (now: string) => Promise<string>;
  /**
   * what the person might say next, as a JSON list of short lines in their own words, formed faintly in the composer
   * for them to take. With nothing on screen: their habits for this hour, with no model. With an answer on
   * screen: a quick guess at the follow-ups, from what they asked, what they see and what kin knows of them.
   * usage: model calls and tokens this run of kin has used, {"calls": n, "in": n, "out": n}
   * Effects: calls AI models.
   */
  readonly usage: () => Promise<string>;
  /**
   * let go: end the thread from the screen; the next request starts fresh. The thread is put away, so it can be
   * come back to; what lasts (about, learned, habits) stays.
   * Effects: full database access.
   */
  readonly let_go: () => Promise<boolean>;
  /**
   * gist: a few words on what the current conversation is about and how it is going, "" before there is one
   * Effects: full database access.
   */
  readonly gist: () => Promise<string>;
  /**
   * Effects: reads the clock; full database access; calls AI models; reads secrets (each can only be sent to its own host).
   */
  readonly next: (now: string) => Promise<string>;
  /**
   * the work in hand goes off as an offshoot; the person's thread is free for something else. Its id
   * Effects: full database access.
   */
  readonly send_away: () => Promise<number>;
  /**
   * what an offshoot was about, in a few of their words: its gist, else what they asked
   * Effects: full database access.
   */
  readonly away_gist: (id: number) => Promise<string>;
  /**
   * an offshoot comes home: its work becomes the person's thread, and what they were on is put away (kept)
   * Effects: full database access.
   */
  readonly come_home: (id: number) => Promise<boolean>;
  /**
   * input is {"text": "..."} when the person types, {"title": "...", "form": {...}} when they submit a form,
   * or {"next": true} to take the next step of the work in cues; with "away": an offshoot's id, the step is
   * that offshoot's. The answer is a list of blocks; a last block {"type": "working", "text": ...} means the
   * work goes on and the page should call again.
   * Effects: reads the clock; controls the mouse and keyboard in any app; full database access; reads environment variables; reads files only under "Downloads"; reads files only under "abilities"; writes, creates or deletes files only under "Downloads"; writes, creates or deletes files only under "abilities"; calls AI models; network access (any host); opens links, files and apps; randomness; sees the screen and every window; reads secrets (each can only be sent to its own host).
   */
  readonly turn: (input: string) => Promise<string>;
  /**
   * the document a step's work stored, from its line ("..., stored as #12"), or 0
   * Effects: none (pure).
   * Example: stored_id("fetched https://a.b: status 200, stored as #12") == 12
   * Example: stored_id("used x: ok (stored as #7) kept") == 7
   * Example: stored_id("fetch failed") == 0
   */
  readonly stored_id: (line: string) => Promise<number>;
  /**
   * f(text) for each page_send(text) from the program's main loop.
   */
  readonly on: (f: (text: string) => void) => void;
};
/** Keys the page keeps in the keychain itself (page uses Secret("NAME")); the program never sees the value. */
declare const vowSecret: {
  readonly save: (name: string, value: string) => Promise<boolean>;
  readonly forget: (name: string) => Promise<boolean>;
};
/** Draws each camera frame on canvas (after camera_start in the program); returns a function that stops it. */
declare const vowCamera: {
  readonly preview: (canvas: HTMLCanvasElement, opts?: { mirror?: boolean; onFps?: (fps: number) => void }) => () => void;
};
/** The app's window: show() brings it forward, from a menu bar popover. */
declare const vowWindow: { readonly show: () => Promise<void> };
