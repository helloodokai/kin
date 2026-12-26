// What a space is made of (ADR 0092). Whatever a thing comes from (a line kin writes, a real 3D file, the ground of a real
// place) it becomes the same: a surface of triangles, {pos, idx, nor}, that motes can lie on, hide behind and be pressed.
// Nothing here draws, and nothing here knows of any one subject.
"use strict";

const Solids = (() => {
  // ---- sums: a number in a line may be a sum of t (seconds), i and n (which of how many), u and v (across a sheet). It is
  // read here, never run as code: only these names and these workings are known, and anything else is refused ----
  const fract = (x) => x - Math.floor(x), rand = (x, y = 0) => fract(Math.sin(x * 127.1 + y * 311.7 + 1.7) * 43758.5453);
  const mix = (a, b, x) => a + (b - a) * x, clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
  const smooth = (a, b, x) => { const s = clamp((x - a) / (b - a || 1e-9)); return s * s * (3 - 2 * s); };
  const noise = (x, y = 0) => { const a = Math.floor(x), b = Math.floor(y), p = smooth(0, 1, x - a), q = smooth(0, 1, y - b); return mix(mix(rand(a, b), rand(a + 1, b), p), mix(rand(a, b + 1), rand(a + 1, b + 1), p), q); };
  const DOES = { sin: Math.sin, cos: Math.cos, tan: Math.tan, asin: Math.asin, acos: Math.acos, atan: Math.atan, atan2: Math.atan2, abs: Math.abs, sqrt: Math.sqrt, exp: Math.exp, log: Math.log, pow: Math.pow, floor: Math.floor, ceil: Math.ceil, round: Math.round, sign: Math.sign, min: Math.min, max: Math.max, hypot: Math.hypot, mod: (a, b) => a - b * Math.floor(a / b), fract, rand, noise, mix, clamp, smooth, step: (a, x) => (x < a ? 0 : 1) };
  const KNOWN = { pi: Math.PI, tau: 2 * Math.PI, e: Math.E }, VARIES = ["t", "i", "n", "u", "v"];
  const ORDER = [["||"], ["&&"], ["<", ">", "<=", ">=", "==", "!="], ["+", "-"], ["*", "/", "%"]];
  const WORKS = { "||": (a, b) => +(!!a || !!b), "&&": (a, b) => +(!!a && !!b), "==": (a, b) => +(Math.abs(a - b) < 1e-9), "!=": (a, b) => +(Math.abs(a - b) >= 1e-9), "+": (a, b) => a + b, "-": (a, b) => a - b, "*": (a, b) => a * b, "/": (a, b) => a / b, "%": (a, b) => a - b * Math.floor(a / b), "<": (a, b) => +(a < b), ">": (a, b) => +(a > b), "<=": (a, b) => +(a <= b), ">=": (a, b) => +(a >= b) };

  // values given names once ({"let": ...}) and used by any part after, so that what goes together stays together. One may
  // be a list, picked from by number: gaps[i]. A name that cannot be read is let go, and the others kept
  let names = {};
  const listed = (v) => (Array.isArray(v) ? v : typeof v === "string" && /^\s*\[?[-\d.\s]+(,[-\d.\s]+)+\]?\s*$/.test(v) ? v.replace(/[[\]]/g, "").split(",") : null);
  function lets(given) {
    // one may be told before another it goes by, so what cannot be worked out yet is come back to
    let left = Object.entries(given).filter(([name]) => /^[a-z_]\w*$/i.test(name) && !VARIES.includes(name) && !Object.hasOwn(DOES, name));
    for (let was = -1; left.length && left.length !== was;) {
      was = left.length;
      left = left.filter(([name, v]) => { try { const l = listed(v); names = { ...names, [name]: l ? { list: l.map((x) => sum(x)) } : sum(v) }; return false; } catch (_) { return true; } });
    }
    for (const [name] of left) console.warn("a name in a space was let go:", name);
  }
  const forget = () => { names = {}; };
  // x, y and z of a surface or of loose motes, each a sum that may go by the ones beside it
  const across = (g) => own(() => {
    const got = {};
    for (let round_ = 0; round_ < 3; round_++) for (const k of ["x", "z", "y"]) if (!got[k]) try { got[k] = sum(g[k] ?? 0); names = { ...names, [k]: got[k] }; } catch (e) { if (round_ === 2) throw e; }
    return ["x", "y", "z"].map((k) => got[k]);
  });
  // done with names of its own, which nothing outside it sees; those there are already, it may go by
  const own = (f) => { const was = names; try { return f(); } finally { names = was; } };
  const called = (p) => (Object.hasOwn(names, p) ? names[p] : names[Object.keys(names).find((k) => k.toLowerCase() === p.toLowerCase())]);
  // a sum as {at(env), of: the names it goes by}; a plain number goes by none
  function sum(given) {
    if (typeof given === "number" && Number.isFinite(given)) return { at: () => given, of: "" };
    const said = String(given ?? "").replace(/\*\*/g, "^").replace(/math\./gi, "").replace(/["']/g, "").replace(/[-+*/^,;\s]+$/, "").replace(/±/g, "(mod(i,2)*2-1)*");     // ± is one each side
    const parts = said.match(/\d*\.?\d+(?:e[-+]?\d+)?|[a-z_]\w*|[<>=!]=|&&|\|\||[<>]|[-+*/%^(),?:]|\S/gi) || [];
    let k = 0, of = "";
    const wrong = () => { throw new Error(`not a sum: ${String(given).slice(0, 60)}`); };
    const eat = (c) => { if (parts[k] !== c) wrong(); k++; };
    function whole() { const a = level(0); if (parts[k] !== "?") return a; k++; const b = whole(); eat(":"); const c = whole(); return (e) => (a(e) ? b(e) : c(e)); }
    function level(n) {
      if (n === ORDER.length) return minus();
      let a = level(n + 1);
      while (ORDER[n].includes(parts[k])) { const does = WORKS[parts[k++]], l = a, r = level(n + 1); a = (e) => does(l(e), r(e)); }
      return a;
    }
    function minus() { if (parts[k] === "-") { k++; const a = minus(); return (e) => -a(e); } if (parts[k] === "+") k++; return power(); }
    function power() { const a = one(); if (parts[k] !== "^") return a; k++; const b = minus(); return (e) => Math.pow(a(e), b(e)); }
    function one() {
      const w = parts[k++];
      if (w === undefined) wrong();
      const goes = (s) => { for (const x of s.of) if (!of.includes(x)) of += x; return s.at; }, mine = called(w), p = w.toLowerCase();
      if (/^[\d.]/.test(p)) { const x = Number(p); if (!Number.isFinite(x)) wrong(); return () => x; }
      if (p === "(") { const a = whole(); eat(")"); return a; }
      if (p === "[") {           // a list written where it is picked from: [2, 5, 9][i]
        const all = []; while (parts[k] !== "]") { all.push(whole()); if (parts[k] === ",") k++; else if (parts[k] !== "]") wrong(); }
        k++; eat("["); const which = whole(); eat("]"); if (!all.length) wrong();
        return (e) => all[Math.min(all.length - 1, Math.max(0, Math.round(which(e))))](e);
      }
      if (parts[k] === "(" && Object.hasOwn(DOES, p)) {
        k++; const does = DOES[p], a = [];
        while (parts[k] !== ")") { a.push(whole()); if (parts[k] === ",") k++; else if (parts[k] !== ")") wrong(); }
        k++;
        return a.length === 1 ? (e) => does(a[0](e)) : a.length === 2 ? (e) => does(a[0](e), a[1](e)) : (e) => does(...a.map((f) => f(e)));
      }
      if (mine && mine.list) {     // picked from, or by its name alone one for each of many
        const all = mine.list.map(goes);
        if (parts[k] !== "[") { if (!of.includes("i")) of += "i"; return (e) => all[e.i % all.length](e); }
        k++; const which = whole(); eat("]"); return (e) => all[Math.min(all.length - 1, Math.max(0, Math.round(which(e))))](e);
      }
      if (mine) return goes(mine);
      if (Object.hasOwn(KNOWN, p)) return () => KNOWN[p];
      if (p === "rand") { if (!of.includes("i")) of += "i"; return (e) => rand(e.i); }
      if (p === "j" || p === "k") { if (!of.includes("i")) of += "i"; return (e) => e.i; }     // which of the many, by another letter
      if (VARIES.includes(p)) { if (!of.includes(p)) of += p; return (e) => e[p]; }
      return wrong();
    }
    const f = whole();
    if (k !== parts.length && parts[k] !== ",") wrong();
    return { at: (e) => { const x = f(e); return Number.isFinite(x) ? x : 0; }, of };
  }
  // a line of JSON left open, or closed in the wrong order or once too often, closed as it was opened
  function closed(line) {
    line = line.replace(/"(\w+)"\s*:\s*"\1"\s*:/g, '"$1":');
    const open = []; let out = "";
    for (const part of line.match(/"(?:[^"\\]|\\.)*"|[^"]/g) || []) {
      if (part === "{" || part === "[") open.push(part === "{" ? "}" : "]");
      if (part === "}" || part === "]") { if (!open.includes(part)) continue; while (open[open.length - 1] !== part) out += open.pop(); open.pop(); }
      out += part;
    }
    return (out + open.reverse().join("")).replace(/,(\s*[}\]])/g, "$1");
  }
  // a line of JSON whose sums were written without their quotes, with them
  function quoted(line) {
    line = line.replace(/"(-?\d*\.?\d+)(?=\s*[\],])/g, "$1").replace(/([[,]\s*-?\d*\.?\d+)"(?=\s*[\],])/g, "$1");     // a number with a quote on one side of it
    let out = "", bare = "", deep = 0;
    const put = () => { const w = bare.trim(); out += !w || /^(true|false|null)$/.test(w) || Number.isFinite(Number(w)) ? bare : JSON.stringify(w); bare = ""; };
    for (const part of line.match(/"(?:[^"\\]|\\.)*"|[^"]/g) || []) {
      if (part === "(") deep++; else if (part === ")") deep--;
      if (part.length > 1 || (deep <= 0 && "[]{},".includes(part)) || (part === ":" && !bare.trim())) { put(); out += part; } else bare += part;
    }
    put();
    return out;
  }
  // three of them together; one alone stands for all three when it is a size
  function three(given, usual, alike = false) {
    if (typeof given === "string" && /^\s*\[.*\]\s*$/s.test(given)) try { given = JSON.parse(quoted(given)); } catch (_) { /* a sum that begins with a list is one */ }
    if (Array.isArray(given) && given.length === 1 && Array.isArray(given[0])) given = given[0];
    const held = typeof given === "string" && called(given.trim()), all = held && held.list ? held.list.map((_, k) => `${given.trim()}[${k}]`) : listed(given);
    const list = given === undefined || given === null ? usual : all && !(alike && all.length === 1) ? all : alike ? [all ? given[0] : given, all ? given[0] : given, all ? given[0] : given] : null;
    if (!list || list.length < 2) throw new Error("three numbers are needed");
    const [x, y, z] = [0, 1, 2].map((k) => sum(list[k] ?? usual[k]));
    return { at: (e) => [x.at(e), y.at(e), z.at(e)], of: x.of + y.of + z.of };
  }

  // ---- surfaces ----
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const unit = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

  // which way a surface faces at each corner, worked out from its triangles where it did not come with it
  function facing(pos, idx) {
    const nor = new Float32Array(pos.length);
    for (let k = 0; k < idx.length; k += 3) {
      const [a, b, c] = [idx[k] * 3, idx[k + 1] * 3, idx[k + 2] * 3], ux = pos[b] - pos[a], uy = pos[b + 1] - pos[a + 1], uz = pos[b + 2] - pos[a + 2], vx = pos[c] - pos[a], vy = pos[c + 1] - pos[a + 1], vz = pos[c + 2] - pos[a + 2];
      const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx;
      for (const o of [a, b, c]) { nor[o] += x; nor[o + 1] += y; nor[o + 2] += z; }
    }
    for (let k = 0; k < nor.length; k += 3) { const l = Math.hypot(nor[k], nor[k + 1], nor[k + 2]) || 1; nor[k] /= l; nor[k + 1] /= l; nor[k + 2] /= l; }
    return nor;
  }
  const solid = (pos, idx, more) => { const p = Float32Array.from(pos), x = Uint32Array.from(idx); return { pos: p, idx: x, nor: facing(p, x), ...more }; };
  // a sheet of corners, across by down, from a place for each
  function sheet(across, down, place, more = {}) {
    const pos = new Float32Array((across + 1) * (down + 1) * 3), idx = [];
    const lay = (out, e) => { let o = 0; for (let b = 0; b <= down; b++) for (let a = 0; a <= across; a++) { const p = place(a / across, b / down, e); out[o++] = p[0]; out[o++] = p[1]; out[o++] = p[2]; } };
    for (let b = 0; b < down; b++) for (let a = 0; a < across; a++) { const p = b * (across + 1) + a, q = p + across + 1; idx.push(p, p + 1, q, p + 1, q + 1, q); }
    lay(pos);
    const x = Uint32Array.from(idx);
    return { pos, idx: x, nor: facing(pos, x), lay, ...more };
  }
  const round = (outline, height) => {       // an outline drawn on the ground, stood up
    let area = 0; const o = outline.map(([x, z]) => [Number(x), Number(z)]);
    if (o.length > 3 && o[0][0] === o[o.length - 1][0] && o[0][1] === o[o.length - 1][1]) o.pop();
    o.forEach((p, k) => { const q = o[(k + 1) % o.length]; area += p[0] * q[1] - q[0] * p[1]; });
    if (area > 0) o.reverse();
    const pos = [], idx = [];
    o.forEach((p, k) => { const q = o[(k + 1) % o.length], s = pos.length / 3; pos.push(p[0], 0, p[1], q[0], 0, q[1], q[0], height, q[1], p[0], height, p[1]); idx.push(s, s + 1, s + 2, s, s + 2, s + 3); });
    for (const y of [height, 0]) { const s = pos.length / 3; for (const p of o) pos.push(p[0], y, p[1]); for (const [a, b, c] of cut(o)) idx.push(...(y ? [s + a, s + b, s + c] : [s + a, s + c, s + b])); }
    return { pos, idx };
  };
  // an outline cut into triangles, an ear at a time
  function cut(o) {
    const left = o.map((_, k) => k), out = [], turn = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
    let tries = 0;
    while (left.length > 3 && tries++ < o.length * 4) {
      let found = false;
      for (let k = 0; k < left.length && !found; k++) {
        const [a, b, c] = [left[(k + left.length - 1) % left.length], left[k], left[(k + 1) % left.length]];
        if (turn(o[a], o[b], o[c]) >= 0) continue;
        if (left.some((p) => p !== a && p !== b && p !== c && turn(o[a], o[b], o[p]) <= 0 && turn(o[b], o[c], o[p]) <= 0 && turn(o[c], o[a], o[p]) <= 0)) continue;
        out.push([a, b, c]); left.splice(k, 1); found = true;
      }
      if (!found) break;
    }
    if (left.length >= 3) for (let k = 1; k < left.length - 1; k++) out.push([left[0], left[k], left[k + 1]]);
    return out;
  }

  // a smooth line through places: where it is at x (0 to 1), its way there, and two ways across it that never twist
  function line(P, steps) {
    const last = P.length - 1, at = (x) => {
      if (last === 1) return [0, 1, 2].map((k) => mix(P[0][k], P[1][k], x));
      const s = clamp(x) * last, i = Math.min(last - 1, Math.floor(s)), f = s - i, a = P[Math.max(0, i - 1)], b = P[i], c = P[i + 1], d = P[Math.min(last, i + 2)];
      return [0, 1, 2].map((k) => 0.5 * (2 * b[k] + (c[k] - a[k]) * f + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * f * f + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * f * f * f));
    };
    const out = [];
    let side = null;
    for (let k = 0; k <= steps; k++) {
      const p = at(k / steps), way = unit(sub(at(Math.min(1, (k + 0.4) / steps)), at(Math.max(0, (k - 0.4) / steps))));
      side = unit(side ? add(side, way, -dot(side, way)) : cross(way, Math.abs(way[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0]));
      out.push({ p, side, up: cross(way, side) });
    }
    return out;
  }
  const places = (given) => { if (!Array.isArray(given) || given.length > 200) throw new Error("along needs places"); const P = given.map((p) => three(p, [0, 0, 0])); if (P.length === 1 && /[uv]/.test(P[0].of)) return Array.from({ length: 25 }, (_, k) => ({ at: (e) => P[0].at({ ...e, u: k / 24, v: k / 24 }), of: P[0].of })); if (P.length < 2) throw new Error("along needs two places or more"); return P; };

  // a tube along places, as thick at each as it is told; open to its ends, which are closed with a point
  function tube(given) {
    const P = places(given.along), R = (Array.isArray(given.r) ? given.r : [given.r ?? 0.1]).map(sum), of = [...P, ...R].map((x) => x.of).join("");
    const long = P.length === 2 ? (R.length > 2 ? R.length * 4 : 2) : Math.min(160, (P.length - 1) * 10), about = 14;
    const lay = (e) => {
      const L = line(P.map((p) => p.at(e)), long), r = R.map((x) => Math.abs(x.at(e)));
      return (a, b) => {
        // the ends round over: the first and last rows close to a point
        const k = Math.round(b * (long + 2)), j = clamp(k - 1, 0, long), at = L[j], x = (j / long) * (r.length - 1), i = Math.min(r.length - 2, Math.floor(x));
        const thick = k === 0 || k === long + 2 ? 0 : r.length === 1 ? r[0] : mix(r[i], r[i + 1], smooth(0, 1, x - i)), th = a * 2 * Math.PI;
        return add(add(at.p, at.side, Math.cos(th) * thick), at.up, Math.sin(th) * thick);
      };
    };
    return moves(of, (env) => { let f = lay(env), was = env; return sheet(about, long + 2, (a, b, e) => { if (e && e !== was) { was = e; f = lay(e); } return f(a, b); }); });
  }
  // a surface whose own sums go by the time is laid again as it goes
  const moves = (of, make) => ({ of, make });

  const plain = (v) => sum(v ?? 0).at({ t: 0, i: 0, n: 1, u: 0, v: 0 });     // a number of a form that keeps still
  const still = (mesh) => moves("", () => mesh);
  const SHAPES = {
    box: () => {
      const pos = [], idx = [];
      for (const [n, a, b] of [[[1, 0, 0], [0, 1, 0], [0, 0, 1]], [[-1, 0, 0], [0, 0, 1], [0, 1, 0]], [[0, 1, 0], [0, 0, 1], [1, 0, 0]], [[0, -1, 0], [1, 0, 0], [0, 0, 1]], [[0, 0, 1], [1, 0, 0], [0, 1, 0]], [[0, 0, -1], [0, 1, 0], [1, 0, 0]]]) {
        const s = pos.length / 3;
        for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) for (let k = 0; k < 3; k++) pos.push((n[k] + a[k] * x + b[k] * y) / 2);
        idx.push(s, s + 1, s + 2, s, s + 2, s + 3);
      }
      return still(solid(pos, idx));
    },
    ball: () => still(sheet(40, 24, (a, b) => { const th = -a * 2 * Math.PI, f = b * Math.PI; return [Math.sin(f) * Math.cos(th) / 2, -Math.cos(f) / 2, Math.sin(f) * Math.sin(th) / 2]; })),
    cylinder: () => SHAPES.lathe({ profile: [[0, -0.5], [0.5, -0.5], [0.5, 0.5], [0, 0.5]] }),
    cone: () => SHAPES.lathe({ profile: [[0, -0.5], [0.5, -0.5], [0, 0.5]] }),
    ring: (g) => { const thick = sum(g.thick ?? 0.1).at({ t: 0, i: 0, n: 1 }) / 2; return still(sheet(64, 12, (a, b) => { const p = -a * 2 * Math.PI, q = b * 2 * Math.PI, r = 0.5 - thick + Math.cos(q) * thick; return [r * Math.cos(p), Math.sin(q) * thick, r * Math.sin(p)]; })); },
    // a line, [how far out, how high], turned round the upright; its corners stay corners
    lathe: (g) => {
      const P = g.profile; if (!Array.isArray(P) || P.length < 2 || P.length > 200) throw new Error("profile needs two places or more");
      const line = P.map(([r, y]) => [plain(r), plain(y)]), about = 48, pos = [], idx = [];
      for (let k = 0; k < line.length - 1; k++) {
        const s = pos.length / 3;
        for (const [r, y] of [line[k], line[k + 1]]) for (let a = 0; a <= about; a++) { const th = -a / about * 2 * Math.PI; pos.push(r * Math.cos(th), y, r * Math.sin(th)); }
        for (let a = 0; a < about; a++) { const p = s + a, q = p + about + 1; idx.push(p, p + 1, q, p + 1, q + 1, q); }
      }
      return still(solid(pos, idx));
    },
    slab: (g) => { if (!Array.isArray(g.outline) || g.outline.length < 3 || g.outline.length > 400) throw new Error("outline needs three places or more"); const { pos, idx } = round(g.outline.map(([x, z]) => [plain(x), plain(z)]), plain(g.height) || 0.1); return still(solid(pos, idx)); },
    tube,
    // what branches, one high from its foot: a tree, coral, roots, vessels, a river seen from above, a nerve. trunk is how much
    // one stem carries on up through it, from none to 1; droop bends every limb down; leaf is how big what grows on its ends is
    branch: (g) => {
      const n = (k, usual, lo, hi) => { const v = Number(g[k] ?? usual); return clamp(Number.isFinite(v) ? v : usual, lo, hi); };
      const forks = Math.round(n("forks", 3, 2, 8)), levels = Math.round(n("levels", 4, 1, 5)), spread = n("spread", 35, 0, 150) * Math.PI / 180, trunk = n("trunk", 0, 0, 1), droop = n("droop", 0, -90, 120) * Math.PI / 180, thick = n("r", 0.035, 0.002, 0.07), leaf = n("leaf", 0.035, 0, 0.07);
      const pos = [], idx = []; let seed = 1; const next = () => rand(seed++);
      const limb = (from, way, long, r, level) => {
        const side = unit(cross(way, Math.abs(way[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0])), stem = level === levels && trunk > 0, bend = level === levels ? 0 : droop / levels, steps = stem ? 10 : 4, up = [];
        let p = from, d = way;
        for (let k = 0; k <= steps; k++) {
          const a = pos.length / 3, w = cross(d, side), fat = r * (1 - (stem ? 0.85 : 0.35) * k / steps);
          for (let h = 0; h < 6; h++) { const q = h / 3 * Math.PI, c = add(add(p, side, Math.cos(q) * fat), w, Math.sin(q) * fat); pos.push(...c); if (k) idx.push(a + h - 6, a + (h + 1) % 6 - 6, a + h, a + (h + 1) % 6 - 6, a + (h + 1) % 6, a + h); }
          up.push([p, d]); d = unit(add(add(d, [0, -1, 0], bend / steps * 2), [next() - 0.5, next() - 0.5, next() - 0.5], 0.12)); p = add(p, d, long / steps);
        }
        const away = (d, by, round) => { const x = unit(cross(d, Math.abs(d[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0])), y = cross(d, x); return unit(add(add(d.map((v) => v * Math.cos(by)), x, Math.sin(by) * Math.cos(round)), y, Math.sin(by) * Math.sin(round))); };
        if (level > 1) {
          const many = stem ? Math.round(forks * 7) : forks, turn = next() * 6.28;
          for (let k = 0; k < many; k++) {
            const h = stem ? 0.22 + 0.76 * k / many : 1, [q, e] = up[Math.round(h * steps)], less = stem ? (1 - h) * (1 - trunk * 0.62) + 0.05 : 0.66 + next() * 0.2;
            limb(q, away(e, spread * (0.75 + next() * 0.5) * (trunk && !stem ? 0.45 : 1), turn + k * (stem ? 2.4 : 6.283 / many) + next() * 0.5), long * less, r * (stem ? (1 - h * 0.8) * 0.4 : 0.62), stem ? Math.min(2, level - 1) : level - 1);
          }
        }
        if (leaf && level < 3) for (const [q] of up.slice(level === 1 ? 1 : 3)) for (let k = 0; k < 9; k++) {
          const c = add(q, [next() - 0.5, next() - 0.5, next() - 0.5], leaf * 2.4), a = unit([next() - 0.5, next() - 0.5, next() - 0.5]), b = unit(cross(a, [0.3, 1, 0.2])), s = pos.length / 3;
          pos.push(...add(c, a, leaf * 0.5), ...add(c, b, leaf * 0.28), ...add(c, a, -leaf * 0.5), ...add(c, b, -leaf * 0.28)); idx.push(s, s + 1, s + 2, s, s + 2, s + 3);
        }
      };
      limb([0, 0, 0], [0, 1, 0], 1, thick, levels);
      let high = 0; for (let k = 1; k < pos.length; k += 3) high = Math.max(high, pos[k]);
      return still({ ...solid(pos.map((v) => v / high), idx), wild: true });
    },
    // a flat patch lying on what is under it, 1 across, its edge never quite round: a pond, a clearing, a lake, a rug of moss;
    // ripple is how far it moves, as water does
    patch: (g) => { const uneven = clamp(Number(g.uneven ?? 0.5) || 0, 0, 1) * 0.3, ripple = clamp(Number(g.ripple ?? 0) || 0, 0, 1) * 0.012; return moves(ripple ? "t" : "", () => sheet(72, 14, (a, b, e) => { const th = -a * 2 * Math.PI, r = b * 0.5 * (1 - uneven * (0.5 + 0.5 * Math.sin(th * 2 + 1) * Math.cos(th * 3))), x = r * Math.cos(th), z = r * Math.sin(th), t = e ? e.t : 0; return [x, ripple * (Math.sin(x * 38 + t * 1.3) * Math.cos(z * 31 - t) + 1), z]; }, { open: true })); },
    // a stone, 1 across; rough is how far from round it is
    rock: (g) => { const rough = clamp(Number(g.rough ?? 0.5) || 0, 0, 1); return still({ ...sheet(40, 24, (a, b) => { const th = -a * 2 * Math.PI, f = b * Math.PI, d = [Math.sin(f) * Math.cos(th), -Math.cos(f), Math.sin(f) * Math.sin(th)], r = 0.5 * (1 - rough * 0.55 * (noise(d[0] * 1.7 + 5, d[1] * 1.7 + d[2] * 1.3) + 0.4 * noise(d[2] * 4 + 9, d[0] * 4 - d[1] * 3))); return d.map((v) => v * r); }), wild: true }); },
    sheet: (g) => {
      const f = across(g), [u0, u1] = g.u || [0, 1], [v0, v1] = g.v || [0, 1], fine = f.some((x) => x.of.includes("t")) ? 40 : 90;
      const e = { t: 0, i: 0, n: 1, u: 0, v: 0 };
      return moves(f.map((x) => x.of).join(""), (env) => sheet(fine, fine, (a, b, now) => { Object.assign(e, now || env); e.u = mix(Number(u0), Number(u1), a); e.v = mix(Number(v0), Number(v1), b); return [f[0].at(e), f[1].at(e), f[2].at(e)]; }, { open: true }));
    },
  };

  // ---- a part: one line of a space, made ready. {part, shape, at, turn, size, many, in, tone, clear, says} ----
  const MANY = 1500, TONES = ["ink", "warm", "cool", "accent", "faint"];
  // one number alone is how far round it is turned
  const turned = (v) => (typeof v === "number" || (typeof v === "string" && !listed(v) && !(called(v.trim()) || {}).list) ? [0, v, 0] : v);
  function part(given) {
    const shape = (String(given.shape || "").toLowerCase().match(/no shape|[a-z]+/) || [""])[0], many = Math.round(clamp(Number(given.many) || 1, 1, MANY));
    const at = three(given.at, [0, 0, 0]), turn = three(turned(given.turn), [0, 0, 0]), size = three(given.size, [1, 1, 1], true);
    const common = { part: String(given.part || shape), says: String(given.says || ""), within: String(given.in || ""), on: String(given.on || ""), tone: Math.max(0, TONES.indexOf(given.tone)), clear: given.clear === true, many, at, turn, size, moves: (at.of + turn.of + size.of).includes("t") };
    if (shape === "flow") {       // motes going along a line, for whatever runs: water, air, blood, traffic, a current
      const along = places(given.along), r = sum(given.r ?? 0.05), speed = sum(given.speed ?? 0.2);
      return { ...common, flow: { along: (e) => line(along.map((p) => p.at(e)), 80), r, speed, moves: along.some((p) => p.of.includes("t")) }, share: Number(given.share) || 1 };
    }
    if (shape === "dots") {       // loose motes, each at a place of its own: stars, dust, a cloud
      const f = across(given);
      return { ...common, dots: { place: (e) => f.map((x) => x.at(e)), count: Math.round(clamp(Number(given.dots) || 600, 1, 12000)), moves: f.some((x) => x.of.includes("t")) } };
    }
    if (!shape || ["joint", "group", "none", "no shape", "pivot"].includes(shape)) return { ...common, joint: true };       // nothing to see: a place for others to be fixed to
    if (!Object.hasOwn(SHAPES, shape)) throw new Error(`no shape is called ${shape}`);
    const made = SHAPES[shape](given), env = { t: 0, i: 0, n: many, u: 0, v: 0 };
    // one whose own form differs for each of many is all of them made as one
    if (made.of.includes("i") && many > 1) return { ...common, many: 1, ...together(Array.from({ length: Math.min(many, 240) }, (_, i) => ({ ...env, i })), made), at: moved(at), turn: moved(turn) };
    const mesh = made.make(env); if (!mesh.pos.every(Number.isFinite)) throw new Error("its places are not numbers");
    return { ...common, mesh, lay: made.of.includes("t") ? mesh.lay : null, size: meant(shape, mesh, common, given.size) };
  }
  // three sizes are how large it ends up, whatever measure it was drawn to. They may have been told as it lies once turned:
  // what is round about its middle is as wide as it is deep, and what was drawn has its own proportions, so that shows which
  const ROUND_ = ["cylinder", "cone", "ring", "lathe"], DRAWN = ["lathe", "slab", "sheet", "tube"];
  function meant(shape, mesh, { size, turn, many }, given) {
    if (!Array.isArray(given) || given.length < 2) return size;
    const e = { t: 0, i: 0, n: many, u: 0, v: 0 }, asked = size.at(e).map(Math.abs), drawn = DRAWN.includes(shape), lo = [1 / 0, 1 / 0, 1 / 0], hi = lo.map((v) => -v);
    for (let k = 0; k < mesh.pos.length; k++) { lo[k % 3] = Math.min(lo[k % 3], mesh.pos[k]); hi[k % 3] = Math.max(hi[k % 3], mesh.pos[k]); }
    const is = lo.map((v, h) => hi[h] - v), scale = !drawn || asked.every((v) => v === 1) ? [1, 1, 1] : is.map((v) => (v > 1e-6 ? 1 / v : 0));
    const f = new Float32Array(12); stands({ at: { at: () => [0, 0, 0] }, turn }, e, f, 0);
    // which of its own ways each way of the world is, when it is turned by quarters
    const from = [0, 1, 2].map((own) => [0, 1, 2].reduce((m, h) => (Math.abs(f[own * 3 + h]) > Math.abs(f[own * 3 + m]) ? h : m), 0)), quarter = [0, 1, 2].every((own) => Math.abs(f[own * 3 + from[own]]) > 0.98) && new Set(from).size === 3;
    const off = (s) => (ROUND_.includes(shape) ? Math.abs(Math.log((s[0] || 1e-6) / (s[2] || 1e-6))) : 0) + (drawn ? (([a, b, c]) => Math.max(a, b, c) - Math.min(a, b, c))(s.map((v, h) => Math.log((v || 1e-6) / (is[h] || v || 1e-6)))) : 0);
    const way = quarter && off(from.map((h) => asked[h])) < off(asked) - 0.2 ? from : [0, 1, 2];
    // drawn much longer one way than another, and told a size nothing like it: it keeps the form it was drawn in, that large
    const long = is.filter((v) => v > 1e-6), sized = way.map((h, own) => asked[h] / is[own]).filter(Number.isFinite).sort((a, b) => a - b);
    if (drawn && Math.max(...long) > 3 * Math.min(...long) && off(way.map((h) => asked[h])) > 1.4) { const by = sized[Math.floor(sized.length / 2)]; return { at: () => [by, by, by], of: "" }; }
    return { at: (x) => { const s = size.at(x); return way.map((h, own) => (scale[own] || 1) * (scale[own] ? s[h] : 1)); }, of: size.of };
  }
  const moved = (x) => (x.of.includes("i") ? { at: () => [0, 0, 0], of: "" } : x);
  function together(envs, made) {
    const all = envs.map((e) => made.make(e)), mesh = joined(all), each = all[0].pos.length;
    return { mesh, lay: made.of.includes("t") ? (out, e) => envs.forEach((x, k) => all[k].lay(out.subarray(k * each, (k + 1) * each), { ...x, t: e.t })) : null };
  }
  // several surfaces as one, each remembered by its name so it can still be pressed
  function joined(list) {
    let P = 0, X = 0;
    for (const m of list) { P += m.pos.length; X += m.idx.length; }
    const pos = new Float32Array(P), nor = new Float32Array(P), idx = new Uint32Array(X), names = [], lit = list.some((m) => m.light) ? new Float32Array(P / 3).fill(1) : null;
    let p = 0, x = 0;
    for (const m of list) {
      pos.set(m.pos, p); nor.set(m.nor, p); if (m.light) lit.set(m.light, p / 3);
      for (let k = 0; k < m.idx.length; k++) idx[x + k] = m.idx[k] + p / 3;
      if (m.name) names.push([x / 3, m.name]); else if (names.length && names[names.length - 1][1]) names.push([x / 3, ""]);
      p += m.pos.length; x += m.idx.length;
    }
    return { pos, nor, idx, names, ...(lit && { light: lit }) };
  }
  // where one of many stands at a time: its three turned ways and its place, as twelve numbers. Its size is its own, and
  // never passes to what is fixed to it
  function stands(p, e, out, o) {
    const [x, y, z] = p.at.at(e), [a, b, c] = p.turn.at(e).map((d) => d * Math.PI / 180);
    const ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b), cc = Math.cos(c), sc = Math.sin(c);
    // round z first, then x, then y: a lean, a tip, then a turn
    const m = [cb * cc + sb * sa * sc, ca * sc, -sb * cc + cb * sa * sc, -cb * sc + sb * sa * cc, ca * cc, sb * sc + cb * sa * cc, sb * ca, -sa, cb * ca];
    for (let k = 0; k < 3; k++) for (let h = 0; h < 3; h++) out[o + k * 3 + h] = m[k * 3 + h];
    out[o + 9] = x; out[o + 10] = y; out[o + 11] = z;
  }
  function within(a, i, b, k, out, o) {      // b as it stands inside a
    const r = new Float32Array(12);
    for (let c = 0; c < 4; c++) for (let h = 0; h < 3; h++) r[c * 3 + h] = a[i + h] * b[k + c * 3] + a[i + 3 + h] * b[k + c * 3 + 1] + a[i + 6 + h] * b[k + c * 3 + 2] + (c === 3 ? a[i + 9 + h] : 0);
    out.set(r, o);
  }

  // how high a surface comes at a place, as it stands: what is set down on it rests there. slots is where each of it is
  function top(m, slots, many) {
    const N = 160, P = new Float32Array(m.pos.length / 3 * many * 3), lo = [1 / 0, 1 / 0], hi = [-1 / 0, -1 / 0], V = m.pos.length / 3;
    for (let i = 0; i < many; i++) for (let v = 0; v < V; v++) { const o = i * 12, k = (i * V + v) * 3; for (let h = 0; h < 3; h++) P[k + h] = slots[o + h] * m.pos[v * 3] + slots[o + 3 + h] * m.pos[v * 3 + 1] + slots[o + 6 + h] * m.pos[v * 3 + 2] + slots[o + 9 + h]; for (const [h, c] of [[0, 0], [1, 2]]) { lo[h] = Math.min(lo[h], P[k + c]); hi[h] = Math.max(hi[h], P[k + c]); } }
    const w = [0, 1].map((h) => (hi[h] - lo[h]) / N || 1), Y = new Float32Array((N + 1) * (N + 1)).fill(NaN);
    for (let i = 0; i < many; i++) for (let f = 0; f < m.idx.length; f += 3) {
      const [a, b, c] = [0, 1, 2].map((h) => { const k = (i * V + m.idx[f + h]) * 3; return [(P[k] - lo[0]) / w[0], P[k + 1], (P[k + 2] - lo[1]) / w[1]]; }), area = (b[0] - a[0]) * (c[2] - a[2]) - (c[0] - a[0]) * (b[2] - a[2]); if (Math.abs(area) < 1e-9) continue;
      for (let x = Math.ceil(Math.min(a[0], b[0], c[0]) - 1e-4); x <= Math.max(a[0], b[0], c[0]) + 1e-4; x++) for (let z = Math.ceil(Math.min(a[2], b[2], c[2]) - 1e-4); z <= Math.max(a[2], b[2], c[2]) + 1e-4; z++) {
        const q = ((x - a[0]) * (c[2] - a[2]) - (c[0] - a[0]) * (z - a[2])) / area, r = ((b[0] - a[0]) * (z - a[2]) - (x - a[0]) * (b[2] - a[2])) / area; if (q < -1e-3 || r < -1e-3 || q + r > 1.001) continue;
        const y = a[1] + (b[1] - a[1]) * q + (c[1] - a[1]) * r, k = z * (N + 1) + x; if (!(Y[k] >= y)) Y[k] = y;
      }
    }
    return (x, z) => { const u = Math.round((x - lo[0]) / w[0]), v = Math.round((z - lo[1]) / w[1]), y = u < 0 || v < 0 || u > N || v > N ? NaN : Y[v * (N + 1) + u]; return Number.isNaN(y) ? 0 : y; };
  }

  // ---- real things ----
  // how light each corner is is all kin keeps of a picture laid on a surface: motes show light, never colour
  const lightness = (r, g, b) => 0.3 * r + 0.59 * g + 0.11 * b;
  async function glb(bytes, picture, unpack) {
    const view = new DataView(bytes);
    if (bytes.byteLength < 20 || view.getUint32(0, true) !== 0x46546c67) throw new Error("not a 3D file kin can read");
    const long = view.getUint32(12, true), g = JSON.parse(new TextDecoder().decode(new Uint8Array(bytes, 20, long))), body = 20 + long + 8;
    const packed = (p) => p.extensions && p.extensions.KHR_draco_mesh_compression, open = JSON.stringify(g.meshes || []).includes("KHR_draco_mesh_compression") ? await unpack() : null;
    if ((g.extensionsRequired || []).some((x) => /meshopt/i.test(x))) throw new Error("it is packed in a way kin cannot read");
    const KINDS = { 5120: Int8Array, 5121: Uint8Array, 5122: Int16Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array }, WIDE = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 };
    const read = (n) => {
      const a = g.accessors[n], b = g.bufferViews[a.bufferView], K = KINDS[a.componentType], w = WIDE[a.type], start = body + (b.byteOffset || 0) + (a.byteOffset || 0), step = b.byteStride || w * K.BYTES_PER_ELEMENT, out = new Float32Array(a.count * w), whole = a.normalized ? { 5120: 127, 5121: 255, 5122: 32767, 5123: 65535 }[a.componentType] : 1;
      const from = new Uint8Array(w * K.BYTES_PER_ELEMENT), as = new K(from.buffer);
      if (a.componentType === 5125) { const d = new Uint32Array(a.count * w); for (let k = 0; k < d.length; k++) d[k] = view.getUint32(start + k * 4, true); return d; }
      for (let k = 0; k < a.count; k++) { from.set(new Uint8Array(bytes, start + k * step, from.length)); for (let h = 0; h < w; h++) out[k * w + h] = as[h] / whole; }
      return out;
    };
    const pictures = await Promise.all((g.images || []).map(async (im) => { if (im.bufferView === undefined) return null; const b = g.bufferViews[im.bufferView]; return picture(new Uint8Array(bytes, body + (b.byteOffset || 0), b.byteLength), im.mimeType).catch(() => null); }));
    const out = [];
    const walk = (n, m, name) => {
      const d = g.nodes[n], own = times(m, d.matrix || placed(d)), called = d.name || name;
      for (const p of d.mesh === undefined ? [] : g.meshes[d.mesh].primitives) {
        if ((p.mode ?? 4) !== 4 || p.attributes.POSITION === undefined) continue;
        const k3 = packed(p), v3 = k3 && g.bufferViews[k3.bufferView], came = k3 && open(new Int8Array(bytes, body + (v3.byteOffset || 0), v3.byteLength), k3.attributes);
        const pos = came ? came.pos : read(p.attributes.POSITION), idx = came ? came.idx : p.indices === undefined ? Uint32Array.from({ length: pos.length / 3 }, (_, k) => k) : Uint32Array.from(read(p.indices));
        for (let k = 0; k < pos.length; k += 3) { const [x, y, z] = [pos[k], pos[k + 1], pos[k + 2]]; for (let h = 0; h < 3; h++) pos[k + h] = own[h] * x + own[4 + h] * y + own[8 + h] * z + own[12 + h]; }
        const stuff = (g.materials || [])[p.material]?.pbrMetallicRoughness || {}, base = stuff.baseColorFactor || [1, 1, 1], flat = lightness(base[0], base[1], base[2]), tex = stuff.baseColorTexture, pic = tex && pictures[(g.textures[tex.index] || {}).source], uv = came ? pic && came.uv : pic && p.attributes[`TEXCOORD_${tex.texCoord || 0}`] !== undefined ? read(p.attributes[`TEXCOORD_${tex.texCoord || 0}`]) : null;
        const light = new Float32Array(pos.length / 3).fill(flat);
        if (uv) for (let k = 0; k < light.length; k++) { const x = Math.floor(fract(uv[k * 2]) * pic.width), y = Math.floor(fract(uv[k * 2 + 1]) * pic.height), o = (y * pic.width + x) * 4; light[k] = flat * lightness(pic.data[o], pic.data[o + 1], pic.data[o + 2]) / 255; }
        out.push({ pos, idx, nor: facing(pos, idx), light, name: tidy(g.meshes[d.mesh].name || called) });
      }
      for (const c of d.children || []) walk(c, own, called);
    };
    const roots = (g.scenes || [{}])[g.scene || 0]?.nodes || g.nodes.map((_, k) => k);
    for (const n of roots) walk(n, [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1], "");
    if (!out.length) throw new Error("there is no surface in it");
    return evenly(joined(out.length > 1 ? out : out.map((m) => ({ ...m, name: "" }))));
  }
  // its own darks and lights spread over all there is to show them with, so a brown thing is not all black
  function evenly(m) {
    const all = Float32Array.from(m.light).sort(), lo = all[Math.floor(all.length * 0.03)], hi = all[Math.floor(all.length * 0.97)];
    for (let k = 0; k < m.light.length; k++) m.light[k] = hi - lo < 0.02 ? 0.75 : 0.25 + 0.8 * clamp((m.light[k] - lo) / (hi - lo));
    return m;
  }
  // a surface turned by a quaternion and moved, as its makers stand it
  function stood(m, [x, y, z, w] = [0, 0, 0, 1], [a, b, c] = [0, 0, 0]) {
    const d = placed({ rotation: [x, y, z, w], translation: [a, b, c] }), to = (v, k, move) => { const p = v[k], q = v[k + 1], r = v[k + 2]; for (let h = 0; h < 3; h++) v[k + h] = d[h] * p + d[4 + h] * q + d[8 + h] * r + move * d[12 + h]; };
    for (let k = 0; k < m.pos.length; k += 3) { to(m.pos, k, 1); to(m.nor, k, 0); }
    return m;
  }
  // a name someone gave a piece of a model, as words; one a program gave it is none
  const tidy = (s) => { const w = String(s || "").replace(/([a-z])([A-Z])/g, "$1 $2").replace(/[_.-]+/g, " ").replace(/\b\d+\b/g, "").replace(/\s[lr]$/i, "").replace(/\s+/g, " ").trim(); return /^(mesh|object|node|default|geometry|material|group|scene|root|polysurface|cube|plane|sphere|cylinder|untitled)?$/i.test(w) || /\d{3}|[0-9a-f]{8}/i.test(w) ? "" : w.toLowerCase(); };
  const placed = (d) => { const [x, y, z, w] = d.rotation || [0, 0, 0, 1], s = d.scale || [1, 1, 1], t = d.translation || [0, 0, 0]; return [(1 - 2 * (y * y + z * z)) * s[0], 2 * (x * y + z * w) * s[0], 2 * (x * z - y * w) * s[0], 0, 2 * (x * y - z * w) * s[1], (1 - 2 * (x * x + z * z)) * s[1], 2 * (y * z + x * w) * s[1], 0, 2 * (x * z + y * w) * s[2], 2 * (y * z - x * w) * s[2], (1 - 2 * (x * x + y * y)) * s[2], 0, ...t, 1]; };
  const times = (a, b) => { const o = new Array(16).fill(0); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) o[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k]; return o; };

  // a surface that came packed (Draco), as {pos, idx, uv}: given the library that opens them
  const opens = (D) => (bytes, of) => {
    const dec = new D.Decoder(), m = new D.Mesh(), it = dec.DecodeArrayToMesh(bytes, bytes.byteLength, m);
    try {
      if (!it.ok() || !m.ptr) throw new Error("it is packed in a way kin cannot read");
      const n = m.num_points(), floats = (id, w) => { const size = n * w * 4, at = D._malloc(size); dec.GetAttributeDataArrayForAllPoints(m, dec.GetAttributeByUniqueId(m, id), D.DT_FLOAT32, size, at); const out = new Float32Array(D.HEAPF32.buffer, at, n * w).slice(); D._free(at); return out; };
      const size = m.num_faces() * 12, at = D._malloc(size); dec.GetTrianglesUInt32Array(m, size, at);
      const idx = new Uint32Array(D.HEAPF32.buffer, at, m.num_faces() * 3).slice(); D._free(at);
      return { pos: floats(of.POSITION, 3), idx, uv: of.TEXCOORD_0 === undefined ? null : floats(of.TEXCOORD_0, 2) };
    } finally { D.destroy(m); D.destroy(dec); }
  };

  // ---- real places: metres east (x), up (y) and south (z) of the middle of what was asked for ----
  const ROUND = 40075016.686;
  function ground(at, across, heights) {      // heights(lat, lon) in metres
    const flat = Math.cos(at.lat * Math.PI / 180), low = heights(at.lat, at.lon), fine = 150;
    const high = (x, z) => heights(at.lat - z / ROUND * 360, at.lon + x / (ROUND * flat) * 360) - low;
    return { high, mesh: sheet(fine * 2, fine, (a, b) => { const r = across / 2 * b, x = r * Math.cos(a * 2 * Math.PI), z = r * Math.sin(a * 2 * Math.PI); return [x, high(x, z), z]; }) };
  }
  // what stands and runs there, from the map: buildings as tall as it says they are, and roads and water lying on the ground
  function town(map, at, across, high) {
    const flat = Math.cos(at.lat * Math.PI / 180), here = (p) => [(p.lon - at.lon) / 360 * ROUND * flat, (at.lat - p.lat) / 360 * ROUND], half = across / 2;
    const built = [], roads = { pos: [], idx: [] }, named = [];
    for (const w of map.elements || []) {
      const t = w.tags || {}, P = (w.geometry || []).filter(Boolean).map(here);
      if (P.length < 2) continue;
      const mid = P.reduce((a, p) => [a[0] + p[0] / P.length, a[1] + p[1] / P.length], [0, 0]);
      if (t.building || t["building:part"]) {
        if (P.length < 4 || Math.hypot(...mid) > half) continue;
        const tall = parseFloat(t.height) || (parseFloat(t["building:levels"]) || 3) * 3.3, foot = Math.min(...P.map((p) => high(p[0], p[1])));
        const s = round(P, tall), m = solid(s.pos.map((v, k) => (k % 3 === 1 ? v + foot : v)), s.idx);
        built.push({ ...m, name: t["name:en"] || t.name || "" });
        if (t.name) named.push({ name: t["name:en"] || t.name, tall, at: [mid[0], foot + tall / 2, mid[1]] });
      } else if (t.highway) {
        const wide = { motorway: 9, trunk: 8, primary: 7, secondary: 6, tertiary: 5 }[t.highway] || 3;
        for (let k = 0; k < P.length - 1; k++) {
          const [a, b] = [P[k], P[k + 1]]; if (Math.max(Math.hypot(...a), Math.hypot(...b)) > half) continue;
          const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, n = [(b[1] - a[1]) / l * wide / 2, -(b[0] - a[0]) / l * wide / 2], s = roads.pos.length / 3;
          for (const [p, d] of [[a, 1], [a, -1], [b, -1], [b, 1]]) { const x = p[0] + n[0] * d, z = p[1] + n[1] * d; roads.pos.push(x, high(x, z) + 0.4, z); }
          roads.idx.push(s, s + 2, s + 1, s, s + 3, s + 2);
        }
      }
    }
    named.sort((a, b) => b.tall - a.tall);
    return { buildings: built.length ? joined(built) : null, roads: roads.idx.length ? solid(roads.pos, roads.idx) : null, named };
  }

  // ---- where motes lie on a surface: evenly over it, with some along its corners, which is how a plain thing is known ----
  const CREASE = Math.cos(35 * Math.PI / 180);
  function corners(m) {
    const at = new Map(), key = (k) => `${Math.round(m.pos[k * 3] * 1e4)},${Math.round(m.pos[k * 3 + 1] * 1e4)},${Math.round(m.pos[k * 3 + 2] * 1e4)}`, ids = new Map(), id = (k) => { const s = key(k); if (!ids.has(s)) ids.set(s, ids.size); return ids.get(s); };
    const same = new Int32Array(m.pos.length / 3); for (let k = 0; k < same.length; k++) same[k] = id(k);
    const p = (k) => [m.pos[k * 3], m.pos[k * 3 + 1], m.pos[k * 3 + 2]], out = [];
    for (let f = 0; f < m.idx.length; f += 3) {
      const v = [m.idx[f], m.idx[f + 1], m.idx[f + 2]], n = cross(sub(p(v[1]), p(v[0])), sub(p(v[2]), p(v[0]))), l = Math.hypot(...n); if (l < 1e-12) continue;
      const face = [n[0] / l, n[1] / l, n[2] / l];
      for (let k = 0; k < 3; k++) {
        const a = v[k], b = v[(k + 1) % 3], e = same[a] < same[b] ? same[a] * 1e6 + same[b] : same[b] * 1e6 + same[a]; if (same[a] === same[b]) continue;
        const had = at.get(e);
        if (!had) at.set(e, { a, b, face, tri: f / 3, sharp: true }); else had.sharp = dot(had.face, face) < CREASE;
      }
    }
    for (const e of at.values()) if (e.sharp) out.push(e);
    return out;
  }
  // each mote as its triangle and how far it is toward two of its corners, in no order, so that fewer of them is a thinner whole
  // each thing named in a surface as a surface of its own, [[name, surface]]; what has no name is under the one given
  function apart(m, rest) {
    const pieces = new Map();
    (m.names.length ? m.names : [[0, rest]]).forEach(([from, name], k) => { const to = m.names[k + 1] ? m.names[k + 1][0] : m.idx.length / 3, l = pieces.get(name || rest) || []; l.push([from * 3, to * 3]); pieces.set(name || rest, l); });
    return [...pieces].map(([name, runs]) => {
      const seen = new Map(), idx = [];
      for (const [from, to] of runs) for (let k = from; k < to; k++) { const v = m.idx[k]; if (!seen.has(v)) seen.set(v, seen.size); idx.push(seen.get(v)); }
      const pos = new Float32Array(seen.size * 3), nor = new Float32Array(seen.size * 3), light = m.light && new Float32Array(seen.size);
      for (const [v, n] of seen) { for (let h = 0; h < 3; h++) { pos[n * 3 + h] = m.pos[v * 3 + h]; nor[n * 3 + h] = m.nor[v * 3 + h]; } if (light) light[n] = m.light[v]; }
      return [name, { pos, nor, idx: Uint32Array.from(idx), names: [], light }];
    });
  }
  function lie(m, count, edged) {
    const tri = new Uint32Array(count), a = new Float32Array(count), b = new Float32Array(count), faces = m.idx.length / 3, sums = new Float64Array(faces + 1);
    const p = (k) => [m.pos[k * 3], m.pos[k * 3 + 1], m.pos[k * 3 + 2]];
    for (let f = 0; f < faces; f++) { const n = cross(sub(p(m.idx[f * 3 + 1]), p(m.idx[f * 3])), sub(p(m.idx[f * 3 + 2]), p(m.idx[f * 3]))); sums[f + 1] = sums[f] + Math.hypot(...n) / 2; }
    const E = edged ? corners(m) : [], ends = new Float64Array(E.length + 1);
    E.forEach((e, k) => { ends[k + 1] = ends[k] + Math.hypot(...sub(p(e.a), p(e.b))); });
    const pick = (S, x) => { let lo = 0, hi = S.length - 1; const want = x * S[hi]; while (lo < hi - 1) { const mid = (lo + hi) >> 1; if (S[mid] <= want) lo = mid; else hi = mid; } return lo; };
    const some = E.length ? Math.min(0.34, 0.12 + E.length / 400) : 0;
    for (let k = 0; k < count; k++) {
      if (Math.random() < some) {
        const e = E[pick(ends, Math.random())], x = Math.random(), V = [m.idx[e.tri * 3], m.idx[e.tri * 3 + 1], m.idx[e.tri * 3 + 2]], w = V.map((v) => (v === e.a ? 1 - x : v === e.b ? x : 0));
        tri[k] = e.tri; a[k] = w[1]; b[k] = w[2]; continue;
      }
      let x = Math.random(), y = Math.random(); if (x + y > 1) { x = 1 - x; y = 1 - y; }
      tri[k] = pick(sums, Math.random()); a[k] = x; b[k] = y;
    }
    return { tri, a, b, area: sums[faces] };
  }

  // the first thing a line of sight meets on a surface: how far, and which triangle; far is as far as it need look
  function meets(m, from, way, far) {
    let best = null;
    const P = m.pos;
    for (let f = 0; f < m.idx.length; f += 3) {
      const A = m.idx[f] * 3, B = m.idx[f + 1] * 3, C = m.idx[f + 2] * 3, ux = P[B] - P[A], uy = P[B + 1] - P[A + 1], uz = P[B + 2] - P[A + 2], vx = P[C] - P[A], vy = P[C + 1] - P[A + 1], vz = P[C + 2] - P[A + 2];
      const hx = way[1] * vz - way[2] * vy, hy = way[2] * vx - way[0] * vz, hz = way[0] * vy - way[1] * vx, d = ux * hx + uy * hy + uz * hz; if (Math.abs(d) < 1e-12) continue;
      const sx = from[0] - P[A], sy = from[1] - P[A + 1], sz = from[2] - P[A + 2], x = (sx * hx + sy * hy + sz * hz) / d; if (x < 0 || x > 1) continue;
      const qx = sy * uz - sz * uy, qy = sz * ux - sx * uz, qz = sx * uy - sy * ux, y = (way[0] * qx + way[1] * qy + way[2] * qz) / d; if (y < 0 || x + y > 1) continue;
      const k = (vx * qx + vy * qy + vz * qz) / d; if (k > 1e-6 && k < far) { far = k; best = { far: k, tri: f / 3 }; }
    }
    return best;
  }
  const named = (m, tri) => { let name = ""; for (const [from, n] of m.names || []) { if (from > tri) break; name = n; } return name; };

  // the ground under a place, rolling as much as it is said to (0 to 1), level where they stand and closing round at its edge
  const land = (hills, unit) => sheet(150, 150, (a, b) => { const x = (a - 0.5) * 150, z = (b - 0.5) * 150, far = Math.hypot(x, z); return [x * unit, unit * ((noise(x * 0.07 + 9, z * 0.07 + 4) - 0.5) * 9 * hills * smooth(5, 34, far) + noise(x * 0.4, z * 0.4) * 0.12 + smooth(38, 75, far) * (2 + 7 * hills)), z * unit]; }, { open: true });
  // a way across it, lying on it: through these places, this wide
  function path(through, wide, high) {
    const L = line(through.map(([x, z]) => [x, 0, z]), 60);
    return sheet(6, 60, (a, b) => { const k = Math.round(b * 60), p = L[k].p, q = L[Math.min(60, k + 1)].p, o = L[Math.max(0, k - 1)].p, d = unit([q[0] - o[0], 0, q[2] - o[2]]), s = (a - 0.5) * wide * (0.9 + 0.2 * noise(k * 0.3, a > 0.5 ? 5 : 9)), x = p[0] - d[2] * s, z = p[2] + d[0] * s; return [x, high(x, z) + wide * 0.02, z]; }, { open: true });
  }
  return { land, path, sum, glb, quoted, closed, apart, top, lets, forget, own, part, stands, within, lie, meets, named, tidy, opens, stood, ground, town, joined, facing, lightness, rand, unit, cross, sub, add, dot, clamp, mix, smooth, SHAPES: [...Object.keys(SHAPES), "flow", "dots"], TONES };
})();
