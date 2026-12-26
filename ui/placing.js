// Where things stand in a place (ADR 0093). A model says it in words, as a person would (ahead left, near; a row on both
// sides; scattered, far; over the pond), and this works out where that is, so that each is seen at a size worth seeing,
// nothing stands in another, what is ahead stays open to view, and a thing faces them. They stand at 0, 0 and look to
// minus z. All of it is by the measure of a person: unit is how much of its own measure a metre is. Nothing here draws.
"use strict";

const Placing = (() => {
  const TURN = 180 / Math.PI, FAR = { near: [2.4, 0.35, 5, 14, 1.25], middle: [6, 0.9, 11, 30, 1.8], far: [17, 1.7, 26, 62, 2.6] };     // how far off it is, and more for how tall it is and (the last) how wide; then from where to where many are scattered
  const has = (s, w) => new RegExp(`\\b(?:${w})\\b`, "i").test(s);
  const range = (s) => FAR[has(s, "near|close|beside|foreground") ? "near" : has(s, "far|distant|distance|horizon|background") ? "far" : "middle"];
  function bearing(s) {
    const side = has(s, "left") ? -1 : has(s, "right") ? 1 : 0, ahead = has(s, "ahead|front|forward|centre|center|middle");
    return (has(s, "behind|back") ? 180 - side * 45 : side * (ahead || !has(s, "beside") ? (ahead ? 24 : 52) : 75)) / TURN;
  }
  const wide = ([w, , d]) => Math.max(w, d) / 2, free = (taken, x, z, r) => taken.every((t) => Math.hypot(t.x - x, t.z - z) > (t.r + r) * 0.92);
  // one thing: the nearest place to where it was said to be that is free
  function one(taken, where, size, unit, turn) {
    const r = wide(size), [near, tall, , , across] = range(where), want = bearing(where), start = r * across + near * unit + tall * size[1];
    let best = null;
    for (let out = 0; out < 14; out++) for (let k = 0; k < 9; k++) {
      const b = want + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 7 / TURN, d = start * (1 + out * 0.09), x = Math.sin(b) * d, z = -Math.cos(b) * d, cost = out + k * 0.8;
      if ((!best || cost < best.cost) && free(taken, x, z, r)) best = { x, z, b, cost };
    }
    const at = best || { x: Math.sin(want) * start * 2.3, z: -Math.cos(want) * start * 2.3, b: want };
    // it faces them, turned a little, so it is seen to have a side
    return [{ x: at.x, z: at.z, r, turn: turn ?? -at.b * TURN + (at.x < 0 ? 22 : -22) }];
  }
  // a row going away from them on one side, or on both, each facing across it
  function row(taken, where, size, unit, many, gap) {
    const both = has(where, "both|sides|either") || !has(where, "left|right"), run = Math.ceil(many / (both ? 2 : 1)), step = size[0] + (gap ?? 0) , behind = Math.max(0, ...taken.filter((t) => t.row).map((t) => t.row)), off = Math.max(has(where, "far") ? 11 * unit : 4.2 * unit, behind + 0.4 * unit) + size[2] / 2;
    return Array.from({ length: many }, (_, i) => { const side = both ? (i % 2 ? 1 : -1) : has(where, "left") ? -1 : 1, k = both ? Math.floor(i / 2) : i; return { x: side * off, z: size[0] / 2 + 1.5 * unit - (k + 0.5) * step + (run < 3 ? -step : 0), r: wide(size), turn: -side * 90, row: off + size[2] / 2 }; });
  }
  // many of them round about, thicker further off, leaving open what is ahead
  function scattered(taken, where, size, unit, many, rand) {
    const r = wide(size) * 0.7, [from, to] = range(where).slice(2, 4).map((v) => v * unit), side = has(where, "left") ? -1 : has(where, "right") ? 1 : 0, front = Math.max(0, ...taken.filter((t) => Math.abs(Math.atan2(t.x, -t.z)) < 0.6).map((t) => Math.hypot(t.x, t.z)));
    const out = [];
    for (let k = 0; out.length < many && k < many * 12; k++) {
      const a = side ? side * (0.25 + rand(k, 1) * 1.7) : (rand(k, 1) - 0.5) * 2 * Math.PI, d = r + from + (to - from) * Math.sqrt(rand(k, 2)), x = Math.sin(a) * d, z = -Math.cos(a) * d;
      if (size[1] > unit && Math.abs(Math.atan2(x, -z)) < 0.42 && d < front) continue;     // not before what they came to see
      if (free(taken, x, z, r)) out.push({ x, z, r, turn: rand(k, 3) * 360, by: 0.8 + rand(k, 4) * 0.45 });
    }
    return out;
  }
  return { one, row, scattered, has, wide };
})();
