// Finding something real for a space (ADR 0093): a true 3D model, a real place on the map, or a photo to stand in. Each is
// looked for in several libraries at once, so one that is busy or down is not missed, only what anyone may use and change
// is kept, and kin looks at a sheet of what came before it takes one: with none that is truly it, it takes none. Nothing
// here draws in the space, and nothing here knows of any one subject.
"use strict";

const Seek = (() => {
  let tells = null, stages = null;

  // ---- asking and bringing ----
  const PLACES = ["https://thumb.wikimedia.org/", "https://media.sketchfab.com/", "https://3d-api.si.edu/"], from = (url) => PLACES.some((p) => url.startsWith(p));     // where kin brings pictures from itself; any other goes the way of every picture on the web
  const brought = new Map();
  // Wikimedia answers someone it does not know ten times a minute, three at a time (its own rules): kin keeps to that, and
  // when it is told it asked too soon it waits, once
  const GATE = /^https:\/\/[a-z]+\.wiki[mp]edia\.org\//, AGAIN = 9000, after = [Promise.resolve(), Promise.resolve(), Promise.resolve()]; let turn = 0;
  const gated = (go) => { const k = turn++ % after.length, job = after[k].then(go); after[k] = job.catch(() => {}); return job; };
  const came = async (job) => { await tells([job]); return vow.space_came(job); };
  async function fetched(url) {
    const job = Number(await vow.space_fetch(url)); if (!job) throw new Error("kin does not go there for a space");
    return came(job);
  }
  const unpacked = (got) => Uint8Array.from(atob(got), (c) => c.charCodeAt(0));
  async function bytes(url) {
    if (brought.has(url)) return brought.get(url);
    const ask = async () => { const got = await fetched(url); if (got !== "!" || !GATE.test(url)) return got; await new Promise((r) => setTimeout(r, AGAIN)); return fetched(url); };
    const got = await (GATE.test(url) ? gated(ask) : ask()); if (!got || got === "!") throw new Error("it did not come");
    const out = unpacked(got);
    brought.set(url, out.buffer); if (brought.size > 60) brought.delete(brought.keys().next().value);
    return out.buffer;
  }
  const json = async (url) => JSON.parse(new TextDecoder().decode(await bytes(url)));
  const script = (src) => new Promise((r, no) => { const s = document.createElement("script"); s.src = src; s.onload = r; s.onerror = () => no(new Error(`${src} did not come`)); document.head.append(s); });
  // the same question is answered at once or after half a minute's thought, as a model's mind takes it. With nothing said in
  // a few seconds it is asked again beside the first, and the one that speaks first is heard
  async function first(ask, onPiece, stop, after = 3000) {
    const one = Number(await ask()); if (!one) return 0;
    return new Promise((end) => {
      const jobs = []; let won = 0, slow = 0;
      const over = (j) => { clearInterval(slow); for (const o of jobs) if (o !== j) vow.space_drop(o).catch(() => {}); end(j); };
      const listen = (j) => { jobs.push(j); tells([j], (m) => { if (!m.piece || (won && won !== j)) return; if (!won) { won = j; clearInterval(slow); } onPiece(m.piece); }, () => stop() || (won && won !== j)).then(() => { if (won ? won === j : jobs[0] === j || stop()) over(j); }); };
      slow = setInterval(async () => { if (jobs.length >= 3 || stop()) return clearInterval(slow); const j = Number(await ask()); if (won || stop() || !j) vow.space_drop(j).catch(() => {}); else listen(j); }, after);
      listen(one);
    });
  }
  const asked = async (ask, stop) => { const job = await first(ask, () => {}, stop); return job ? JSON.parse(await vow.space_answer(job)) : {}; };
  // the best of each list before the second of any
  function dealt(lists, key, most) {
    const out = new Map();
    for (let k = 0; k < 40 && out.size < most; k++) for (const l of lists) if (l[k] && !out.has(key(l[k])) && out.size < most) out.set(key(l[k]), l[k]);
    return [...out.values()];
  }
  // what the libraries gave, less those with nothing. When none gave any and one never answered, it is not that there is none
  const BUSY = "the libraries did not answer";
  function all(asks) { return Promise.all(asks.map((a) => a.catch(() => null))).then((got) => ({ lists: got.filter((l) => l && l.length), missed: got.includes(null) })); }

  // ---- a sheet of them, each with its number, for kin to look at ----
  const SHEET = 12, SLOW = 3000, WIDEST = 1280;     // how long one is waited for, in ms: a site that is slow is left out
  async function sheet(list, w, h) {
    const across = 4, c = document.createElement("canvas"), x = c.getContext("2d"), pictures = await Promise.all(list.map((it) => Promise.race([pictured(it.small).catch(() => null), new Promise((r) => setTimeout(r, SLOW, null))]))), kept = list.filter((_, k) => pictures[k]), shown = pictures.filter(Boolean);
    had = new Map(kept.map((it, k) => [it.small, shown[k]]));
    c.width = across * w; c.height = Math.ceil(kept.length / across) * h; x.fillStyle = "#777"; x.fillRect(0, 0, c.width, c.height);
    shown.forEach((p, k) => {
      const left = k % across * w, top = Math.floor(k / across) * h, by = Math.min(w / p.width, h / p.height), [a, b] = [p.width * by, p.height * by];
      x.drawImage(p, left + (w - a) / 2, top + (h - b) / 2, a, b);
      x.fillStyle = "#000"; x.fillRect(left, top, 34, 26); x.fillStyle = "#fff"; x.font = "bold 19px sans-serif"; x.fillText(String(k + 1), left + 6, top + 20);
    });
    return { kept, picture: kept.length ? c.toDataURL("image/jpeg", 0.85).split(",")[1] : "" };
  }
  async function image(src) { const i = new Image(); i.src = src; await i.decode(); return createImageBitmap(i); }
  let had = new Map();     // the pictures on the last sheet, no larger than they are opened up at, so what was chosen is not asked for again
  async function pictured(url) {
    if (had.has(url)) return had.get(url);
    const p = from(url) ? await createImageBitmap(new Blob([await bytes(url)])) : await image(await Blocks.source(url));
    return p.width > WIDEST ? createImageBitmap(p, { resizeWidth: WIDEST, resizeQuality: "high" }) : p;
  }
  // a sheet at a time, until one is truly it: two at most
  async function chosen(mine, list, w, h, stop, within = false) {
    for (let from = 0; from < list.length && from < 2 * SHEET; from += SHEET) {
      const { kept, picture } = await sheet(list.slice(from, from + SHEET), w, h); if (stop()) return null;
      if (!kept.length) continue;
      stages("choosing");
      const said = await asked(() => vow.space_choose(mine, kept.map((it, k) => `${k + 1}. ${it.title}${it.photo ? ` (${it.by})` : it.liked ? ` (liked by ${it.liked})` : ""}`).join("\n"), picture, within), stop), it = kept[Number(said.n) - 1];
      if (it) return { ...it, inside: !!said.inside, on: [...new Set([said.on || []].flat().map((n) => kept[Number(n) - 1]))].filter((o) => o && o !== it) };
      if (stop()) return null;
    }
    return null;
  }

  // ---- things: 3D models people made, whose files are kept in Objaverse, and museums' own scans ----
  const MODELS_AT = "https://huggingface.co/datasets/allenai/objaverse/resolve/main/glbs/", LARGEST = 40e6;
  let kept = null;
  // where in Objaverse the file with this number is, "" when it is not there: a list of them all, in order, five bytes each
  async function file(uid) {
    kept = kept || script("lib/models.js").then(() => Uint8Array.from(atob(MODELS), (c) => c.charCodeAt(0)));
    const rows = await kept, want = parseInt(uid.slice(0, 8), 16); let lo = 0, hi = rows.length / 5;
    const at = (k) => (rows[k * 5] * 2 ** 24) + (rows[k * 5 + 1] << 16) + (rows[k * 5 + 2] << 8) + rows[k * 5 + 3];
    while (lo < hi) { const m = (lo + hi) >> 1; if (at(m) < want) lo = m + 1; else hi = m; }
    return lo < rows.length / 5 && at(lo) === want ? `${MODELS_AT}000-${String(rows[lo * 5 + 4]).padStart(3, "0")}/${uid}.glb` : "";
  }
  const bare = (html, most = 60) => { const d = new DOMParser().parseFromString(String(html || ""), "text/html"); return d.body.textContent.replace(/\s+/g, " ").trim().slice(0, most); };
  // a maker's notes without their marks and addresses: they name the parts of the thing better than its look does
  const plainer = (s) => String(s || "").replace(/!?\[([^\]]*)\]\([^)]*\)/g, "$1").replace(/https?:\/\/\S+/g, "").replace(/[*_#`>|]+/g, "");
  async function models(q) {
    const { results = [] } = await json(`https://api.sketchfab.com/v3/search?type=models&downloadable=true&count=24&q=${encodeURIComponent(q)}`), out = [];
    for (const r of results) {
      const small = [...((r.thumbnails || {}).images || [])].sort((a, b) => Math.abs(a.width - 256) - Math.abs(b.width - 256))[0], licence = String((r.license || {}).label || ""), size = (((r.archives || {}).glb) || {}).size || 0;
      if (!small || r.isAgeRestricted || size > LARGEST || !(r.faceCount > 2000 && r.faceCount < 600000)) continue;
      const at = await file(r.uid); if (at) out.push({ title: r.name, liked: r.likeCount, small: small.url, file: at, by: `${r.name} by ${(r.user || {}).displayName || "its maker"}, ${licence.replace("CC Attribution", "CC BY")}, Sketchfab`, about: bare(plainer(r.description), 500) });
    }
    return out;
  }
  const ORGANS = "https://apps.humanatlas.io/api/v1/reference-organs";     // the Human Reference Atlas: each organ, true, every structure in it named
  const MUSEUM = "https://3d-api.si.edu/api/v1.0/content/file/search?file_type=glb&rows=100&q=";
  const plainly = (s) => String(s).toLowerCase().split(/[^a-z]+/).filter((w) => w && !["human", "the", "a", "an", "left", "right", "male", "female", "joint"].includes(w)).map((w) => w.replace(/s$/, "")).join(" ");
  async function organ(name) {
    const sex = /\bmale\b|\bman/i.test(name) ? "Male" : "Female", it = (await json(ORGANS).catch(() => [])).filter((o) => o.object && o.object.file && plainly(o.label) === plainly(name)).sort((a, b) => (b.sex === sex) - (a.sex === sex))[0];
    return it ? { file: it.object.file, clear: true, by: "Human Reference Atlas, CC BY 4.0" } : null;
  }
  async function scans(name) {
    const { rows = [] } = await json(MUSEUM + encodeURIComponent(name)), homes = new Map();
    for (const r of rows) { const [home] = String((r.content || {}).uri).match(/^https:\/\/3d-api\.si\.edu\/.*3d_package:[-\w]+\//) || []; if (home && r.content.usage === "Web3D") homes.set(home, r.title); }
    return [...homes].slice(0, 4).map(([scan, title]) => ({ title: `${title} (a museum's own scan)`, small: `${scan}scene-image-thumb.jpg`, scan, by: `${title}, Smithsonian` }));
  }
  // those that are truly it first: the ones with most of a name it goes by in their titles ("ISS" as much as "International
  // Space Station"), and of two alike the one more people liked. A word that is only part of a longer name is no name of it
  function ranked(lists, named) {
    const words = (t) => new Set(t.toLowerCase().match(/[\p{L}\p{N}]{3,}/gu)), all = named.map(words), part = (a, b) => a.size < b.size && [...a].every((w) => b.has(w));
    const names = all.filter((n, k) => n.size && (!k || !all.some((o) => part(n, o)))), fit = (it) => { const has = words(it.title); return Math.max(0, ...names.map((n) => [...n].filter((w) => has.has(w)).length / n.size)); };
    const best = lists.map((l) => [...l].sort((a, b) => fit(b) - fit(a) || (b.liked || 0) - (a.liked || 0)));
    return dealt(best, (m) => m.scan || m.file, 8 * SHEET).sort((a, b) => fit(b) - fit(a));
  }
  async function thing(g, mine, stop) {
    const known = await organ(g.find); if (known || stop()) return known && { part: g.part, ...known };
    const { q = [], inside = false } = await asked(() => vow.space_seek(mine), stop), within = !!g.works || inside === true; if (stop()) return null;
    // a museum shows how a thing is, seldom how it works
    const { lists, missed } = await all([...(within ? [] : [scans(g.find)]), ...[...new Set([...q.slice(0, 3).map(String), g.find])].map(models)]);
    if (!lists.length && missed) throw new Error(BUSY);
    const it = await chosen(mine, ranked(lists, [g.find.replace(/^(the|an?) /i, ""), ...q.map(String)]), 256, 192, stop, within);
    return it && { part: g.part, ...(it.scan ? { scan: it.scan } : { file: it.file, about: it.about }), by: it.by };
  }

  // ---- somewhere to stand: photographs, from anywhere on the web when they gave kin a key to look there. Without one, Wikimedia Commons and Openverse at once. Neither answers someone without an
  // account very often, so what Wikipedia shows of it, and then the shelves of Commons, are only gone to when those had few ----
  const COMMONS = "https://commons.wikimedia.org/w/api.php?format=json&action=", WIKI = "https://en.wikipedia.org/w/api.php?format=json&action=", OF_IT = "&prop=imageinfo&iiprop=url|size|mime|extmetadata&iiextmetadatafilter=LicenseShortName|Artist&iiurlwidth=1280";
  const ENOUGH = 8;
  function told(answer) {
    if (answer.error) throw new Error(BUSY);
    return Object.values((answer.query || {}).pages || {}).sort((a, b) => (a.index || 0) - (b.index || 0)).flatMap((p) => {
      const i = (p.imageinfo || [])[0], meta = i && i.extmetadata || {}; if (!i) return [];
      return [{ title: p.title.replace(/^File:|\.\w+$/g, "").slice(0, 90), i, by: `${bare((meta.Artist || {}).value) || "its photographer"}, ${bare((meta.LicenseShortName || {}).value)}, Wikimedia Commons` }];
    });
  }
  const photos = (answer) => told(answer).filter(({ i }) => i.mime === "image/jpeg" && i.width >= 1280 && i.width >= i.height * 1.2 && i.width <= i.height * 2.6 && from(i.thumburl))
    .map(({ title, i, by }) => ({ title, small: i.thumburl.replace("/1280px-", "/330px-"), photo: i.thumburl, by }));
  const searched = async (q) => photos(await json(`${COMMONS}query&generator=search&gsrnamespace=6&gsrlimit=20&gsrsearch=${encodeURIComponent(`${q} filetype:bitmap`)}${OF_IT}`));
  async function shelved(q) {
    const [, [shelf] = []] = await json(`${COMMONS}opensearch&namespace=14&limit=1&search=${encodeURIComponent(q)}`);
    return shelf ? photos(await json(`${COMMONS}query&generator=categorymembers&gcmtype=file&gcmlimit=50&gcmtitle=${encodeURIComponent(shelf)}${OF_IT}`)) : [];
  }
  async function shownOf(q) {
    const found = Object.values((await json(`${WIKI}query&generator=search&gsrlimit=3&prop=info&gsrsearch=${encodeURIComponent(q)}`)).query?.pages || {}).map((p) => p.title);
    return found.length ? photos(await json(`${WIKI}query&generator=images&gimlimit=50&titles=${encodeURIComponent(found.join("|"))}${OF_IT}`)) : [];
  }
  const openly = async (q) => ((await json(`https://api.openverse.org/v1/images/?page_size=20&category=photograph&aspect_ratio=wide&q=${encodeURIComponent(q)}`)).results || []).filter((r) => r.width >= 1000).map((r) => ({ title: String(r.title).slice(0, 90), small: r.url, photo: r.url, by: `${r.creator || "its photographer"}, CC ${String(r.license).toUpperCase()}, ${r.source || "Openverse"}` }));
  // each with whose page it stands on; none without a key
  async function anywhere(q) {
    const job = Number(await vow.space_photos(q)); if (!job) return [];
    const got = await came(job); if (!got || got === "!") throw new Error(BUSY);
    const { images = [] } = JSON.parse(new TextDecoder().decode(unpacked(got))).data || {};
    return images.filter((i) => /^https:/.test(i.imageUrl) && i.imageWidth >= 960 && i.imageWidth > i.imageHeight * 1.2 && i.imageWidth < i.imageHeight * 2.6).map((i) => ({ title: String(i.title).slice(0, 90), small: i.imageUrl, photo: i.imageUrl, by: new URL(i.url).hostname.replace(/^www\./, "") }));
  }
  // one the web had from Commons is its maker's by name there
  async function named(all) {
    const file = (p) => { const [, name] = /^https:\/\/\w+\.wikimedia\.org\/wikipedia\/commons\/(?:thumb\/)?\w\/\w\w\/([^/?#]+)/.exec(p.photo) || []; return name ? decodeURIComponent(name).replace(/_/g, " ") : ""; }, files = [...new Set(all.map(file).filter(Boolean))];
    if (!files.length) return all;
    const known = told(await json(`${COMMONS}query&titles=${encodeURIComponent(files.map((f) => `File:${f}`).join("|"))}${OF_IT}`).catch(() => ({})));
    return all.map((p) => { const it = known.find((k) => file(p) && file(p).replace(/\.\w+$/, "").slice(0, 90) === k.title); return it ? { ...p, by: it.by } : p; });
  }
  async function photo(g, mine, stop) {
    if (g.photo) return { ...g, by: "Your own photo" };
    const { q = [g.stand] } = await asked(() => vow.space_seek(mine), stop), said = [...new Set(q.map(String))].slice(0, 3); if (stop()) return null;
    const lists = [], many = () => dealt(lists, (p) => p.photo, 2 * SHEET); let out = false;
    // one after another, until there are enough to choose from
    for (const more of [() => [anywhere(said[0])], () => [searched(said[0]), openly(said[0])], () => [shownOf(said[0])], () => [shelved(said[said.length - 1])], () => [shownOf(said[1] || g.stand)]]) {
      if (many().length >= ENOUGH || stop()) break;
      const got = await all(more()); lists.push(...got.lists); out = out || got.missed;
    }
    if (!lists.length && out && !stop()) throw new Error(BUSY);
    const it = await chosen(mine, many(), 320, 216, stop); if (stop()) return null;
    const one = ({ photo, by }) => ({ photo, by, inside: it.inside });
    if (it) { const [first, ...on] = (await named([it, ...it.on])).map(one); return stop() ? null : { stand: g.stand, ...first, on }; }
    // nobody has one of it: painted, when they gave kin a key for that
    const job = Number(await vow.space_paint(mine)); if (!job) return null;
    await tells([job], () => {}, stop);
    const n = stop() ? 0 : Number(await vow.space_painted(job));
    return n ? { stand: g.stand, photo: `photo:${n}`, by: "Painted for you" } : null;
  }

  // a real place on the map: as it was said, then plainer, without what was put beside it, then the first of its names with the last.
  // Many places share a name, and one with "the" before it mostly goes without on the map: the best known is the one meant
  async function place(g, stop) {
    const said = String(g.place).replace(/^the /i, ""), bits = said.split(",").map((x) => x.trim()), lone = bits[0].split(/ (?:and|&) /)[0], tries = [...new Set([said, [lone, ...bits.slice(1)].join(", "), [lone, bits[bits.length - 1]].join(", "), lone])];
    for (const q of tries) {
      const all = stop() ? [] : await json(`https://nominatim.openstreetmap.org/search?format=json&limit=5&q=${encodeURIComponent(q)}`).catch(() => []), [it] = all.sort((a, b) => b.importance - a.importance);
      if (it) return { ...g, ...whole(it, g.across), called: it.display_name, by: "© OpenStreetMap contributors" };
    }
    return null;
  }

  // how wide a place is and where its middle is, by its own bounds, unless they asked for so much of it round its best known
  // point. A country's bounds may take in islands an ocean away: then it is that point too
  const LEAST = 1500, FARTHEST = 2500000, DEGREE = 111320;
  function whole(it, across) {
    const at = { lat: Number(it.lat), lon: Number(it.lon) }, [s, n, w, e] = (it.boundingbox || []).map(Number);
    if (across || ![s, n, w, e].every(Number.isFinite)) return { ...at, across: across || LEAST };
    const wide = Math.max(n - s, (e - w) * Math.cos((n + s) / 2 * Math.PI / 180)) * DEGREE * 1.1;
    if (wide < LEAST) return { ...at, across: LEAST };
    return wide > FARTHEST ? { ...at, across: FARTHEST } : { lat: (n + s) / 2, lon: (e + w) / 2, across: Math.round(wide) };
  }

  // what a line asks for (find, stand or place), as the line that has it, or null when there is no true one
  const what = (g, mine, stop) => (g.find ? thing(g, mine, stop) : g.stand ? photo(g, mine, stop) : place(g, stop));
  return { what, image, pictured, bytes, json, script, first, from, begins: (hear, at) => { tells = hear; stages = at; } };
})();
