// The line on kin.odok.ai's first screen: say something and the flock becomes it. There is no model here and nothing is sent
// anywhere: kin's own flock and the few things below are all of it, so an answer only ever says what this page did, and
// anything it can't do is left to kin on your Mac. A link can carry one ask to someone else: #ask=a%20whale.
"use strict";

const Ask = (() => {
  const LONGEST = 60;
  // pictures from the films, in their own rooms, with what kin said there
  const FILMED = [
    [/\bwhales?\b/, "whale", "#202845", "Here she comes."],
    [/\b(slow cat|cats?|kitten|kitty)\b/, "cat", "#f0e29f", "Here he is, taking his time."],
    [/\b(dinosaurs?|t[ .-]?rex)\b/, "dinosaur", "#f7c5dd", "There. Big teeth, small arms."],
    [/\b(tea|cuppa|brew)\b/, "tea", "#f0ede5", "Just how you like it."],
    [/\b(moon)\b/, "moon", "#15161a", "There it is, in all its late night glory."],
    [/\b(watch)\b(?! (me|it|this|over))/, "watch", "#ecece4", "All of it, spread out so you can see."],
  ];
  // the rest are drawn from the emoji this computer already has
  const PICTURES = {
    "🐕": "dog puppy", "🐎": "horse pony", "🦊": "fox", "🦉": "owl", "🐘": "elephant", "🦒": "giraffe", "🦁": "lion", "🐅": "tiger", "🐻": "bear", "🐼": "panda", "🐧": "penguin", "🦆": "duck", "🦢": "swan",
    "🦅": "eagle", "🐦": "bird robin", "🦜": "parrot", "🐟": "fish", "🦈": "shark", "🐙": "octopus", "🐢": "turtle tortoise", "🐸": "frog", "🐍": "snake", "🦋": "butterfly", "🐝": "bee", "🐌": "snail", "🐑": "sheep lamb",
    "🐄": "cow", "🐖": "pig", "🐇": "rabbit bunny", "🐿️": "squirrel", "🦔": "hedgehog", "🐁": "mouse", "🦌": "deer stag reindeer", "🐪": "camel", "🐒": "monkey", "🐬": "dolphin", "🦀": "crab", "🐉": "dragon", "🦄": "unicorn",
    "🌳": "tree oak", "🎄": "christmas", "🌹": "rose", "🌻": "sunflower flower", "🌷": "tulip", "🍄": "mushroom", "🍁": "leaf leaves", "🌵": "cactus", "🌍": "earth world globe planet", "🪐": "saturn", "⭐": "star", "☀️": "sun sunshine", "🌈": "rainbow",
    "⚡": "lightning", "❄️": "snowflake snow", "☁️": "cloud", "🌊": "wave", "🔥": "fire flame", "⛰️": "mountain", "🌋": "volcano", "☕": "coffee", "🍎": "apple", "🍌": "banana", "🍓": "strawberry", "🍒": "cherry cherries", "🍕": "pizza",
    "🍔": "burger", "🍦": "icecream", "🎂": "cake birthday", "🥐": "croissant", "🍷": "wine", "🍺": "beer pint", "🥚": "egg", "🚲": "bike bicycle", "🚗": "car", "🚂": "train", "✈️": "plane aeroplane airplane", "🚀": "rocket", "⛵": "boat sailing",
    "🚢": "ship", "🎈": "balloon", "🏠": "house home", "🏰": "castle", "🗼": "tower", "🎸": "guitar", "🎹": "piano", "🎻": "violin", "🎺": "trumpet", "🥁": "drum", "⚽": "football", "🎾": "tennis", "🎩": "hat", "👑": "crown", "🔑": "key",
    "💡": "lightbulb bulb", "⏰": "alarm", "📚": "books book", "✏️": "pencil", "☂️": "umbrella", "🎁": "present gift", "🤖": "robot", "👻": "ghost", "🎃": "pumpkin", "💀": "skull", "👽": "alien", "🧙": "wizard", "🧜‍♀️": "mermaid", "⛄": "snowman", "🎅": "santa",
    "❤️": "heart love", "🎆": "fireworks firework",
  };
  const NAMED = new Map(Object.entries(PICTURES).flatMap(([picture, words]) => words.split(" ").map((w) => [w, picture])));
  // rooms: a colour by its name, or a place with a light of its own
  const ROOMS = [
    [/\bsunset|dusk\b/, "#e8a07a"], [/\b(sunrise|dawn|first light|morning)\b/, "#f6d9c4"], [/\b(sea|ocean)\b/, "#1f4a5c"], [/\b(forest|woods)\b/, "#2b4534"], [/\b(night|midnight|space)\b/, "#12141f"], [/\b(rain|rainy|storm)\b/, "#59646e"],
    [/\bred\b/, "#b3302a"], [/\borange\b/, "#e58a3c"], [/\b(yellow|butter)\b/, "#f0dc82"], [/\bgold(en)?\b/, "#e0b04a"], [/\b(lime)\b/, "#c6e36a"], [/\bgreen\b/, "#3f6f53"], [/\b(teal|turquoise)\b/, "#2d7a78"], [/\bblue\b/, "#2d5291"], [/\b(navy)\b/, "#1b2745"],
    [/\b(purple|violet)\b/, "#5c3f86"], [/\b(lilac|lavender)\b/, "#cfc3e6"], [/\bpink\b/, "#f7c5dd"], [/\b(brown|chocolate)\b/, "#4c3428"], [/\b(cream|beige)\b/, "#efe6d3"], [/\b(grey|gray)\b/, "#8d8f92"], [/\bblack\b/, "#0e0e10"], [/\bwhite\b/, "#fafafa"], [/\bdark\b/, "#141413"], [/\blight\b/, "#f6f5f2"],
  ];
  const SUMS = { "+": (a, b) => a + b, plus: (a, b) => a + b, "-": (a, b) => a - b, minus: (a, b) => a - b, x: (a, b) => a * b, "×": (a, b) => a * b, "*": (a, b) => a * b, times: (a, b) => a * b, "/": (a, b) => a / b, "÷": (a, b) => a / b, "divided by": (a, b) => a / b };
  const written = (words) => ({ make: (x, y, size) => Formations.picture(`"${words.replace(/"/g, "")}"`, x, y, size * 1.15) });
  const pictured = (what) => ({ make: (x, y, size) => Formations.picture(what, x, y, size) });
  const faced = (kind) => ({ make: (x, y, size) => Formations.face(kind, x, y, size * 0.8) });
  const clock = () => new Date().toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
  const MORE = "This page can draw, write and change colour. kin on your Mac can do that one.";

  // what an ask comes to: {say, room, make or shape or ring, more: whether kin itself would do better}
  function answer(asked) {
    const q = asked.toLowerCase().replace(/[’‘]/g, "'").replace(/ice cream/g, "icecream").trim(), room = (ROOMS.find(([w]) => w.test(q)) || [])[1];
    // someone in trouble needs a person, not a flock
    if (/\b(kill(ing)? (myself|me)|suicid\w*|end (my life|it all)|want to die|hurt(ing)? myself|self[- ]?harm\w*)\b/.test(q))
      return { ring: true, plain: true, say: "This page is only a drawing, but there are people to talk to, now. In the UK and Ireland, Samaritans are on 116 123, free, day and night. Anywhere else, findahelpline.com has a number near you." };
    if (/\bmy name\b/.test(q) && !/\bmy name(?:'s| is) \S/.test(q)) return { ...faced("curious"), say: "Tell me it first: my name is, and then your name.", plain: true };
    const write = /^(?:please )?(?:write|spell|say)\s+(?!me\b|a\b|an\b)["“]?(.+?)["”]?[.!]?$/i.exec(asked.trim());
    if (write) return { ...written(write[1]), room, say: "There you are." };
    const name = /^(?:hi,? |hello,? )?(?:my name is|my name's|i'm called|call me)\s+([\p{L}' -]{1,24})[.!]?$/iu.exec(asked.trim());
    if (name) return { ...written(name[1]), say: `Hello, ${name[1].trim()}. It suits you.` };
    const sum = /(-?\d+(?:\.\d+)?)\s*(\+|-|x|×|\*|\/|÷|plus|minus|times|divided by)\s*(-?\d+(?:\.\d+)?)/.exec(q);
    if (sum) { const n = SUMS[sum[2]](+sum[1], +sum[3]); if (Number.isFinite(n)) { const said = String(+n.toFixed(4)); return { ...written(said), say: `${said}.` }; } }
    const film = FILMED.find(([w]) => w.test(q));
    if (film) return { shape: film[1], room: room || film[2], say: film[3] };
    if (/\bbreath(e|ing)?\b|\bcalm me\b|\bstressed\b|\banxious\b/.test(q)) return { ring: true, say: "In as it opens. Out as it closes. No hurry." };
    if (/\bnew year/.test(q)) {
      const now = new Date(), next = new Date(now.getFullYear() + 1, 0, 1), days = Math.ceil((next - now) / 864e5);
      return now.getMonth() === 0 && now.getDate() === 1 ? { ...pictured("🎆"), room: "#12141f", say: "It's here. Happy New Year." } : { ...written(`${days} ${days === 1 ? "day" : "days"}`), room, say: `Then it's ${next.getFullYear()}.` };
    }
    if (/\bwhat('s| is)? ?(the )?time\b|\btime is it\b/.test(q)) return { ...written(clock()), room, say: "By your own clock." };
    if (/\bwhat (day|date)\b|\bthe date\b/.test(q)) return { ...written(new Date().toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" })), room, say: "All day." };
    if (/\bawake\b/.test(q)) return { ...faced("bright"), room, say: "Wide awake, always. How's it going out there?" };
    if (/\bwink\b|\bdo you like me\b/.test(q)) return { ...faced("playful"), room, say: "What do you think?" };
    if (/\b(smile|happy|joke|laugh)\b/.test(q)) return { ...faced("happy"), room, say: "Like this?" };
    if (/\b(sad|lonely|tired|rough|awful|bad day)\b/.test(q)) return { ...faced("concerned"), room, say: "I'm sorry. Sit here a while. I'm not going anywhere." };
    if (/\bthank(s| you)?\b|\bgood (kin|job)\b/.test(q)) return { ...faced("happy"), room, say: "Any time." };
    if (/^(hi|hello|hey|hiya|morning|good (morning|evening|afternoon)|evening)\b/.test(q)) return { ...faced("bright"), say: "Hello. Ask me to draw you something." };
    if (/\bwho are you\b|\bwhat are you\b|\bwhat is kin\b|\byour name\b/.test(q)) return { ...written("kin"), say: "kin. A calm assistant for your Mac, and this is what I look like.", more: true };
    // whatever they typed as a picture, or named
    const typed = /\p{Extended_Pictographic}(?:\uFE0F|\u200D\p{Extended_Pictographic}|\p{Emoji_Modifier})*/u.exec(asked);
    if (typed) return { ...pictured(typed[0]), room, say: "There it is." };
    const words = q.match(/[a-z]+/g) || [], named = words.map((w) => NAMED.get(w) || NAMED.get(w.replace(/s$/, "")) || NAMED.get(w.replace(/es$/, ""))).filter(Boolean).pop();
    if (named) return { ...pictured(named), room, say: "There it is." };
    if (room) return { room, say: "Better?" };
    // a word or two, said bare or asked for: not known as a picture, so written
    const thing = /^(?:please )?(?:can you )?(?:draw|show|make|paint|sketch|give)(?: me)?(?: us)? (?:a |an |the |some )?(.+?)[?.!]*$/.exec(q);
    if (thing && thing[1].split(" ").length < 4) return { ...written(thing[1]), say: "I only know a few pictures here. On your Mac I'd sketch that for you.", more: true };
    if (!thing && words.length < 3 && !/\?/.test(q)) return { ...written(asked.trim()), say: "There you are." };
    return { ...faced("curious"), say: MORE, more: true };
  }

  const hero = document.querySelector("[data-scene=hero]"), box = hero.querySelector(".composer"), line = box.querySelector("input"), hint = box.querySelector(".hint");
  const echo = hero.querySelector(".echo"), told = hero.querySelector(".told"), said = told.querySelector(".said"), more = told.querySelector(".mac"), send = told.querySelector(".send"), back = hero.querySelector(".back");
  let now = null, count = 0, typingFor = 0;

  // the guesses: what you might say, one after another, until you say something. Enter on an empty line takes the one there
  const GUESSES = ["draw me a whale", "are you awake?", "my name is Ada", "breathe with me", "turn the room gold", "a fox", "how long until the new year?", "do you like me?"];
  let guess = 0;
  const hinted = () => { hint.textContent = GUESSES[guess]; on(hint, !line.value); };
  setInterval(() => { if (line.value || document.hidden || typingFor) return; on(hint, false); setTimeout(() => { guess = (guess + 1) % GUESSES.length; hinted(); }, 620); }, 4200);

  function ask(words, from = false) {
    const asked = words.trim().slice(0, LONGEST);
    if (!asked) return;
    now = { ...answer(asked), asked, id: ++count };
    echo.textContent = from ? `Someone sent you this: ${asked}` : asked;
    on(told, false);
    const mine = now;
    setTimeout(() => {
      if (now !== mine) return;
      said.textContent = mine.say;
      more.hidden = !mine.more; send.hidden = !!mine.plain; send.textContent = "Send this to someone";
      on(told, true);
    }, from ? 1500 : 900);
    line.value = ""; hinted();
    root.classList.add("asked");
    on(echo, true); on(back, true);
  }
  function clear() {
    if (!now) return;
    now = null; root.classList.remove("asked");
    on(echo, false); on(told, false); on(back, false);
    if (location.hash.startsWith("#ask=")) history.replaceState(null, "", location.pathname + location.search);
  }

  box.addEventListener("submit", (e) => { e.preventDefault(); stopTyping(); ask(line.value || GUESSES[guess]); if (matchMedia("(pointer: coarse)").matches) line.blur(); });
  line.addEventListener("input", () => { stopTyping(); hinted(); kin.stir(innerWidth / 2, innerHeight * 0.8, 0.5); });
  hero.querySelectorAll(".try button").forEach((b) => { b.onclick = () => { stopTyping(); ask(b.dataset.ask || b.textContent); }; });
  back.onclick = () => { clear(); line.focus({ preventScroll: true }); };
  // start typing and it is for kin, as it is in kin
  addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !document.querySelector("dialog[open]")) { stopTyping(); clear(); return; }
    if (e.key.length !== 1 || e.key === " " || e.metaKey || e.ctrlKey || e.altKey || /^(INPUT|BUTTON|A)$/.test(document.activeElement.tagName) || scrollY > innerHeight * 0.4) return;
    line.focus({ preventScroll: true });
  });

  // sent on: the ask itself is the link, so nothing is kept anywhere
  send.onclick = async () => {
    const url = `${location.origin}${location.pathname}#ask=${encodeURIComponent(now.asked)}`;
    if (navigator.share && matchMedia("(pointer: coarse)").matches) { try { await navigator.share({ url }); return; } catch (e) { if (e.name === "AbortError") return; } }
    try { await navigator.clipboard.writeText(url); send.textContent = "Link copied. Paste it to them"; } catch (_) { send.textContent = url; }
  };
  // and arriving by one: it is typed out for them, then asked
  function stopTyping() { clearInterval(typingFor); typingFor = 0; }
  function arrive() {
    if (!location.hash.startsWith("#ask=")) return;
    let words = "";
    try { words = decodeURIComponent(location.hash.slice(5)).replace(/\s+/g, " ").trim().slice(0, LONGEST); } catch (_) { return; }
    if (!words) return;
    scrollTo(0, 0); stopTyping(); clear(); line.value = ""; on(hint, false);
    let k = 0;
    const type = () => { line.value = words.slice(0, ++k); if (k >= words.length) { stopTyping(); typingFor = setTimeout(() => { typingFor = 0; ask(words, true); }, 500); } };
    typingFor = setTimeout(() => { typingFor = setInterval(type, 55); }, 1700);
  }
  addEventListener("hashchange", arrive);
  hinted(); arrive();
  return { get now() { return now; }, clear, answer };
})();
