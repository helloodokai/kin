// What kin says of the thing open in front of them (a space, a picture): a line at a time, each formed word by word
// at the foot of it, and where in it each line is, as kin finds them (ADR 0095).
const Lines = (() => {
  const LONGEST = 900;      // more than this is an answer to read, not something said
  const spoken = (b) => b.type === "say" && !b.swatches && !b.layout && String(b.text || "").length <= LONGEST && !/\n|!\[|\]\(/.test(String(b.text || "").trim());
  // the flock is wanted for another shape: what is open is let go
  const elsewhere = (blocks) => blocks.some((b) => b.held && (b.formation || b.thing));
  // an answer in lines short enough to be said one at a time
  const of = (text) => text.split(/(?<=[!?;]|(?<!\b\p{L})\.)\s+/u).reduce((all, one) => { const last = all[all.length - 1]; if (last && last.length + one.length < 90) all[all.length - 1] = `${last} ${one}`; else all.push(one); return all; }, []);
  const lasts = (text) => 2.4 + text.length * 0.058;      // how long a line stands before the next, in seconds
  const form = (at, text) => at.replaceChildren(...String(text).split(/(?<=\s)/).map((w, i) => { const s = Blocks.el("span", "w", w); s.style.setProperty("--i", Math.min(i, 60)); return s; }));
  // a line of a model's as what it says, or null. A comma left before the end of it, as smaller models leave one, is no reason to lose it
  const plain = (text) => {
    const t = text.trim().replace(/^[`,[\s]+|[`,\]\s]+$/g, ""), read = (s) => { try { return JSON.parse(s); } catch (_) { return null; } };
    return t.startsWith("{") ? read(t) || read(t.replace(/,\s*([}\]])/g, "$1")) : null;
  };
  // hears a model's lines as they are written: each is told to `on` as soon as it is whole
  function heard(on) {
    let text = "";
    return (piece, end = false) => { text += piece; const all = text.split(/\n|(?<=\})\s*(?=\{)/); text = end ? "" : all.pop(); for (const l of all) { const said = plain(l); if (said) on(said); } };
  }
  // where each of these lines is, asked of whoever answers first: ask is given them numbered
  async function find(lines, ask, on, stop) {
    const hear = heard(on);
    const job = await Seek.first(() => ask(lines.map((l, k) => `${k + 1}. ${l}`).join("\n")), (piece) => { if (!stop()) hear(piece); }, stop);
    if (job && !stop()) hear("", true);
  }
  return { spoken, elsewhere, of, lasts, form, plain, heard, find };
})();
