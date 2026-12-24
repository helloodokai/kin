// A chart kin shows (ADR 0013), {type: "bar" or "line", labels, series: [{name, values}]}: thin marks on a faint scale, each
// series named beside itself or above, and under the pointer (or the arrow keys) every value at that place is read out.
"use strict";
const Chart = (() => {
  const NS = "http://www.w3.org/2000/svg";
  const WIDE = 600, TALL = 250, TOP = 34, FLOOR = 216, LETTER = 6.4;     // a letter at the chart's size, near enough to leave room
  const COLOURS = 4;                                                     // past this many, the rest are drawn quiet

  const numberOf = (v) => v === null || v === undefined || v === "" ? NaN : typeof v === "number" ? v : Number(String(v).replace(/[^\d.eE+-]/g, "") || NaN);
  const said = (v) => Number.isNaN(v) ? "–" : v.toLocaleString(undefined, { maximumFractionDigits: 2 });
  const short = (v) => {
    const size = Math.abs(v), [by, mark] = size >= 1e9 ? [1e9, "bn"] : size >= 1e6 ? [1e6, "m"] : size >= 1e4 ? [1e3, "k"] : [1, ""];
    return said(Math.round((v / by) * 100) / 100) + mark;
  };
  const clipped = (s, most) => (s.length > most ? s.slice(0, most - 1).trimEnd() + "…" : s);

  // even steps of 1, 2 or 5 that hold every value: bars always stand on nothing
  function scaleOf(values, fromZero) {
    let lo = Math.min(...values), hi = Math.max(...values);
    if (fromZero) { lo = Math.min(lo, 0); hi = Math.max(hi, 0); }
    if (lo === hi) { lo -= fromZero ? 0 : 1; hi += 1; }
    const rough = (hi - lo) / 4, ten = 10 ** Math.floor(Math.log10(rough));
    const step = [1, 2, 5, 10].map((n) => n * ten).find((n) => n >= rough);
    const from = Math.floor(lo / step), to = Math.ceil(hi / step);
    const steps = Array.from({ length: to - from + 1 }, (_, i) => Number(((from + i) * step).toPrecision(12)));
    return { steps, y: (v) => FLOOR - ((v - steps[0]) / (steps[steps.length - 1] - steps[0])) * (FLOOR - TOP) };
  }

  const make = (tag, given, words) => {
    const e = document.createElementNS(NS, tag);
    for (const [k, v] of Object.entries(given)) e.setAttribute(k, v);
    if (words !== undefined) e.textContent = String(words);
    return e;
  };
  const tint = (k) => (k < COLOURS ? `var(--series-${k + 1})` : "var(--soft)");

  // a bar rounded where its value ends, square where it stands
  function barPath(x, w, base, end) {
    const r = Math.min(4, w / 2, Math.abs(base - end)), up = end < base ? 1 : -1;
    return `M${x},${base}V${end + r * up}Q${x},${end} ${x + r},${end}H${x + w - r}Q${x + w},${end} ${x + w},${end + r * up}V${base}Z`;
  }

  // names beside the ends of their lines, moved apart when the lines end close together
  function apart(ends) {
    const sorted = [...ends].sort((a, b) => a.y - b.y);
    for (let i = 1; i < sorted.length; i++) sorted[i].y = Math.max(sorted[i].y, sorted[i - 1].y + 15);
    const over = sorted.length ? sorted[sorted.length - 1].y - FLOOR : 0;
    if (over > 0) for (const e of sorted) e.y -= over;
    return sorted;
  }

  // figures given as a table: the first column is along the bottom, each other one a series; many of them read best as lines
  const fromTable = ({ type, columns, rows }) => ({ type: type || (rows.length > 7 ? "line" : "bar"), labels: rows.map((r) => r[0]),
    series: columns.slice(1).map((name, i) => ({ name, values: rows.map((r) => r[i + 1]) })) });

  function draw(given) {
    const data = given.series?.length || !given.rows?.length ? given : fromTable(given);
    const labels = (data.labels || []).map(String);
    const series = (data.series || []).map((s) => ({ name: String(s.name || ""), values: (s.values || []).map(numberOf) }));
    const all = series.flatMap((s) => s.values).filter((v) => !Number.isNaN(v));
    const svg = make("svg", { class: "chart", viewBox: `0 0 ${WIDE} ${TALL}`, role: "img", tabindex: "0" });
    if (!all.length) return svg;
    const bars = data.type === "bar", count = Math.max(labels.length, ...series.map((s) => s.values.length));
    const { steps, y } = scaleOf(all, bars);
    const named = !bars && series.length > 1 && series.length <= COLOURS;     // at the end of each line
    const left = Math.max(...steps.map((v) => short(v).length)) * LETTER + 12;
    const right = named ? WIDE - Math.min(120, Math.max(...series.map((s) => s.name.length)) * LETTER + 14) : WIDE - 8;
    const slot = (right - left) / (bars ? count : Math.max(1, count - 1));
    const x = (i) => left + slot * (bars ? i + 0.5 : i);

    for (const v of steps) svg.append(make("line", { x1: left, x2: right, y1: y(v), y2: y(v), class: v === 0 || v === steps[0] ? "axis floor" : "axis" }),
      make("text", { x: left - 10, y: y(v) + 4, "text-anchor": "end" }, short(v)));
    // as many labels as fit, evenly
    const every = Math.max(1, Math.ceil((Math.min(18, Math.max(0, ...labels.map((l) => l.length))) * LETTER + 14) / slot));
    labels.forEach((l, i) => { if (i % every === 0) svg.append(make("text", { x: x(i), y: FLOOR + 22, "text-anchor": "middle" }, clipped(l, 18))); });

    if (bars) {
      const gap = 2, w = Math.min(series.length > 1 ? 26 : 40, (slot * 0.68 - gap * (series.length - 1)) / series.length);
      const whole = series.length * w + (series.length - 1) * gap;
      series.forEach((s, k) => s.values.forEach((v, i) => {
        if (!Number.isNaN(v)) svg.append(make("path", { class: "bar", d: barPath(x(i) - whole / 2 + k * (w + gap), Math.max(1, w), y(0), y(v)),
          style: `--c:${tint(k)};--i:${i};--from:${v < 0 ? "top" : "bottom"}`, "data-at": i }));
      }));
    } else series.forEach((s, k) => {
      let pen = "M";
      const d = s.values.map((v, i) => { if (Number.isNaN(v)) { pen = "M"; return ""; } const at = `${pen}${x(i)},${y(v)}`; pen = "L"; return at; }).join("");
      svg.append(make("path", { class: "line", d, pathLength: 1, style: `--c:${tint(k)}` }));
    });

    if (named) {
      const ends = series.map((s) => { const last = s.values.findLast((v) => !Number.isNaN(v)); return { name: s.name, y: y(last === undefined ? steps[0] : last) }; });
      for (const e of apart(ends)) svg.append(make("text", { x: right + 10, y: e.y + 4, class: "name" }, clipped(e.name, 17)));
    }

    // above it: what the colours are, or, while they point at a place, every value there
    const above = make("g", { class: "above" }), hair = make("line", { y1: TOP - 6, y2: FLOOR, class: "hair" }), dots = make("g", { class: "dots" });
    svg.append(hair, dots, above);
    const write = (parts) => {
      let at = left;
      above.replaceChildren(...parts.flatMap(({ colour, strong, words }) => {
        const out = [];
        if (colour) { out.push(make("line", { x1: at, x2: at + 10, y1: 11, y2: 11, class: "key", style: `--c:${colour}` })); at += 16; }
        if (strong) { out.push(make("text", { x: at, y: 15, class: "value" }, strong)); at += strong.length * 7 + 6; }
        out.push(make("text", { x: at, y: 15 }, words)); at += words.length * LETTER + 18;
        return out;
      }));
    };
    const rest = () => write(named ? [] : series.length > 1 ? series.map((s, k) => ({ colour: tint(k), words: s.name })) : series[0].name ? [{ words: series[0].name }] : []);
    let place = -1;
    const read = (i) => {
      if (i === place) return;
      place = i;
      svg.classList.toggle("reading", i >= 0);
      for (const b of svg.querySelectorAll(".bar")) b.classList.toggle("here", Number(b.dataset.at) === i);
      dots.replaceChildren();
      if (i < 0) return rest();
      hair.setAttribute("x1", x(i)); hair.setAttribute("x2", x(i));
      if (!bars) series.forEach((s, k) => { if (!Number.isNaN(s.values[i] ?? NaN)) dots.append(make("circle", { cx: x(i), cy: y(s.values[i]), r: 4.5, style: `--c:${tint(k)}` })); });
      write([{ words: labels[i] || "" }, ...series.map((s, k) => ({ colour: series.length > 1 ? tint(k) : "", strong: said(s.values[i] ?? NaN), words: s.name }))]);
    };
    svg.addEventListener("pointermove", (ev) => {
      const at = new DOMPoint(ev.clientX, ev.clientY).matrixTransform(svg.getScreenCTM().inverse()).x;
      read(Math.max(0, Math.min(count - 1, bars ? Math.floor((at - left) / slot) : Math.round((at - left) / slot))));
    });
    svg.addEventListener("pointerleave", () => read(-1));
    svg.addEventListener("blur", () => read(-1));
    svg.addEventListener("keydown", (ev) => {
      const by = { ArrowRight: 1, ArrowLeft: -1 }[ev.key];
      if (by) { ev.preventDefault(); read(Math.max(0, Math.min(count - 1, place + by))); }
    });
    svg.setAttribute("aria-label", series.map((s) => `${s.name}: ${s.values.map((v, i) => `${labels[i] || i + 1} ${said(v)}`).join(", ")}`).join(". "));
    if (bars) svg.classList.add("bars");
    rest();
    return svg;
  }

  return { draw };
})();
