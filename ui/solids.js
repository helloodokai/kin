// What a space is made of (ADR 0092). Whatever a thing comes from (a real 3D file, a scan, the ground of a real place, a
// photo opened up) it becomes the same: a surface of triangles, {pos, idx, nor}, that motes can lie on, hide behind and be
// pressed. Nothing here draws, and nothing here knows of any one subject.
"use strict";

const Solids = (() => {
  const fract = (x) => x - Math.floor(x), mix = (a, b, x) => a + (b - a) * x, clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
  const smooth = (a, b, x) => { const s = clamp((x - a) / (b - a || 1e-9)); return s * s * (3 - 2 * s); };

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
  function sheet(across, down, place) {
    const pos = new Float32Array((across + 1) * (down + 1) * 3), idx = [];
    let o = 0; for (let b = 0; b <= down; b++) for (let a = 0; a <= across; a++) for (const v of place(a / across, b / down)) pos[o++] = v;
    for (let b = 0; b < down; b++) for (let a = 0; a < across; a++) { const p = b * (across + 1) + a, q = p + across + 1; idx.push(p, p + 1, q, p + 1, q + 1, q); }
    return solid(pos, idx);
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

  const ball = (at, r) => sheet(16, 10, (a, b) => { const y = Math.cos(b * Math.PI), w = Math.sin(b * Math.PI); return add(at, [Math.cos(a * 2 * Math.PI) * w, y, Math.sin(a * 2 * Math.PI) * w], r); });
  // a tube along places, from one thickness to another, its ends closed
  function tube(along, from, to = from) {
    const last = along.length - 1; let side = null;
    const L = along.map((p, k) => { const way = unit(sub(along[Math.min(last, k + 1)], along[Math.max(0, k - 1)])); side = unit(side ? add(side, way, -dot(side, way)) : cross(way, Math.abs(way[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0])); return { p, side, up: cross(way, side) }; });
    return sheet(14, last + 2, (a, b) => { const k = Math.round(b * (last + 2)), at = L[clamp(k - 1, 0, last)], thick = k === 0 || k === last + 2 ? 0 : mix(from, to, clamp(k - 1, 0, last) / last), th = a * 2 * Math.PI; return add(add(at.p, at.side, Math.cos(th) * thick), at.up, Math.sin(th) * thick); });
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

  // motes show light, never colour, so of the colours a thing is painted in each corner keeps a tone
  const lightness = (r, g, b) => 0.3 * r + 0.59 * g + 0.11 * b;
  // a surface with a picture on it, cut finer until its corners are close enough together to hold what the picture shows:
  // each triangle in four, all of them alike, so no edge comes apart
  const FINE = 400000, DOTS = 2;      // triangles at most, and how many dots of the picture one may cover
  function finer({ pos, idx, uv }, pic) {
    for (;;) {
      let dots = 0; for (let f = 0; f < idx.length; f += 3) { const [a, b, c] = [idx[f] * 2, idx[f + 1] * 2, idx[f + 2] * 2]; dots += Math.abs((uv[b] - uv[a]) * (uv[c + 1] - uv[a + 1]) - (uv[c] - uv[a]) * (uv[b + 1] - uv[a + 1])) / 2 * pic.width * pic.height; }
      if (idx.length * 4 / 3 > FINE || dots / (idx.length / 3) <= DOTS) return { pos, idx, uv };
      const P = Array.from(pos), U = Array.from(uv), out = new Uint32Array(idx.length * 4), had = new Map();
      const half = (a, b) => {
        const key = a < b ? a * 4194304 + b : b * 4194304 + a; let m = had.get(key);
        if (m === undefined) { m = P.length / 3; had.set(key, m); for (let h = 0; h < 3; h++) P.push((pos[a * 3 + h] + pos[b * 3 + h]) / 2); for (let h = 0; h < 2; h++) U.push((uv[a * 2 + h] + uv[b * 2 + h]) / 2); }
        return m;
      };
      for (let f = 0; f < idx.length; f += 3) { const [a, b, c] = [idx[f], idx[f + 1], idx[f + 2]], x = half(a, b), y = half(b, c), z = half(c, a); out.set([a, x, z, x, b, y, z, y, c, x, y, z], f * 4); }
      pos = Float32Array.from(P); uv = Float32Array.from(U); idx = out;
    }
  }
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
    const out = [], glass = [];
    const walk = (n, m, name) => {
      const d = g.nodes[n], own = times(m, d.matrix || placed(d)), called = d.name || name;
      for (const p of d.mesh === undefined ? [] : g.meshes[d.mesh].primitives) {
        if ((p.mode ?? 4) !== 4 || p.attributes.POSITION === undefined) continue;
        const k3 = packed(p), v3 = k3 && g.bufferViews[k3.bufferView], came = k3 && open(new Int8Array(bytes, body + (v3.byteOffset || 0), v3.byteLength), k3.attributes);
        let pos = came ? came.pos : read(p.attributes.POSITION), idx = came ? came.idx : p.indices === undefined ? Uint32Array.from({ length: pos.length / 3 }, (_, k) => k) : Uint32Array.from(read(p.indices));
        for (let k = 0; k < pos.length; k += 3) { const [x, y, z] = [pos[k], pos[k + 1], pos[k + 2]]; for (let h = 0; h < 3; h++) pos[k + h] = own[h] * x + own[4 + h] * y + own[8 + h] * z + own[12 + h]; }
        const made = (g.materials || [])[p.material] || {}, older = made.extensions?.KHR_materials_pbrSpecularGlossiness, stuff = made.pbrMetallicRoughness || {};     // its colour is kept in one of two ways
        const base = (older ? older.diffuseFactor : stuff.baseColorFactor) || [1, 1, 1], tex = older ? older.diffuseTexture : stuff.baseColorTexture, pic = tex && pictures[(g.textures[tex.index] || {}).source];
        let uv = came ? pic && came.uv : pic && p.attributes[`TEXCOORD_${tex.texCoord || 0}`] !== undefined ? read(p.attributes[`TEXCOORD_${tex.texCoord || 0}`]) : null;
        if (uv) ({ pos, idx, uv } = finer({ pos, idx, uv }, pic));
        const own_ = p.attributes.COLOR_0 !== undefined && !came && !uv ? read(p.attributes.COLOR_0) : null, wide = own_ ? own_.length * 3 / pos.length : 0;
        const hue = new Float32Array(pos.length), through = made.alphaMode === "BLEND" || made.alphaMode === "MASK", thick = through ? new Float32Array(pos.length / 3) : null;
        for (let k = 0; k < hue.length / 3; k++) {
          const x = uv && Math.floor(fract(uv[k * 2]) * pic.width), y = uv && Math.floor(fract(uv[k * 2 + 1]) * pic.height), o = uv && (y * pic.width + x) * 4;
          for (let h = 0; h < 3; h++) hue[k * 3 + h] = base[h] * (uv ? pic.data[o + h] / 255 : own_ ? own_[k * wide + h] : 1);
          if (thick) thick[k] = (base[3] ?? 1) * (uv ? pic.data[o + 3] / 255 : wide === 4 ? own_[k * 4 + 3] : 1);
        }
        const [hard, clear] = parted(idx, thick, made.alphaMode === "BLEND", (made.extensions?.KHR_materials_transmission || {}).transmissionFactor > 0.5), piece = { pos, nor: facing(pos, idx), hue, name: tidy(g.meshes[d.mesh].name || called) };
        if (hard.length) out.push({ ...piece, idx: hard, thin: made.alphaMode === "BLEND" && thick.reduce((s, v) => s + v, 0) / thick.length < 0.75 }); if (clear.length) glass.push({ ...piece, idx: clear });
      }
      for (const c of d.children || []) walk(c, own, called);
    };
    const roots = (g.scenes || [{}])[g.scene || 0]?.nodes || g.nodes.map((_, k) => k);
    for (const n of roots) walk(n, [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1], "");
    for (const m of veils(out)) { out.splice(out.indexOf(m), 1); glass.push(m); }
    const all = out.concat(glass); if (!all.length) throw new Error("there is no surface in it");
    toned(all, out.length ? out : all);
    return evenly({ ...joined(all.length > 1 ? all : all.map((m) => ({ ...m, name: "" }))), ...(out.length && glass.length && { hides: out.reduce((s, m) => s + m.idx.length, 0) }) });
  }
  // its triangles that hide what is behind them, and those that can be seen through, as glass is. What is only cut out of a
  // leaf's picture is neither: it is not there
  function parted(idx, thick, blends, lets) {
    if (lets) return [[], idx]; if (!thick) return [idx, []];
    const of = (from, to) => idx.filter((_, k) => { const f = k - k % 3, much = (thick[idx[f]] + thick[idx[f + 1]] + thick[idx[f + 2]]) / 3; return much > from && much <= to; }), hard = of(0.35, 9);
    return [hard, blends ? (hard.length ? of(0.05, 0.35) : idx) : []];
  }
  // cloud round a world, varnish on a box: thin, and all round what it is over. What is painted under it is what is looked at
  function veils(pieces) {
    const box = ({ pos, idx }) => { const lo = [1 / 0, 1 / 0, 1 / 0], hi = [-1 / 0, -1 / 0, -1 / 0]; for (const v of idx) for (let h = 0; h < 3; h++) { const at = pos[v * 3 + h]; if (at < lo[h]) lo[h] = at; if (at > hi[h]) hi[h] = at; } return { lo, hi }; };
    const under = pieces.filter((m) => !m.thin).map(box);
    return pieces.filter((m) => m.thin).filter((m) => {
      const { lo, hi } = box(m), room = hi.map((v, h) => v - lo[h]), slack = 0.01 * Math.max(...room), held = under.filter((b) => lo.every((v, h) => b.lo[h] > v - slack && b.hi[h] < hi[h] + slack));
      return held.length && room.every((v, h) => Math.max(...held.map((b) => b.hi[h])) - Math.min(...held.map((b) => b.lo[h])) > 0.85 * v);
    });
  }
  // a tone for every colour. Two as light as each other, as a sea and the land in it often are, are still told apart: the
  // way the colours of one piece of it differ most, whichever they are, is added to how light they are, the way round the
  // two agree, over a piece and side by side on it. How its pieces differ from each other counts for a little: it may be all there is
  const HUE = 3.5, linear = (v) => (v > 0.04045 ? ((v + 0.055) / 1.055) ** 2.4 : v / 12.92);
  function perceived(r, g, b) {      // Oklab: how light, how green or red, how blue or yellow
    const [x, y, z] = [linear(r), linear(g), linear(b)], l = Math.cbrt(0.4122 * x + 0.5363 * y + 0.0514 * z), m = Math.cbrt(0.2119 * x + 0.6807 * y + 0.1074 * z), s = Math.cbrt(0.0883 * x + 0.2817 * y + 0.63 * z);
    return [0.2105 * l + 0.7936 * m - 0.0041 * s, 1.978 * l - 2.4286 * m + 0.4506 * s, 0.0259 * l + 0.7828 * m - 0.8087 * s];
  }
  function toned(pieces, known = pieces) {
    const all = pieces.map(({ hue }) => { const out = new Float32Array(hue.length); for (let k = 0; k < hue.length; k += 3) out.set(perceived(hue[k], hue[k + 1], hue[k + 2]), k); return out; });
    const middle = (lists) => { const sum = [0, 0, 0]; let n = 0; for (const c of lists) for (let k = 0; k < c.length; k++) { sum[k % 3] += c[k]; n += 1 / 3; } return sum.map((v) => v / n); }, spread = () => ({ ll: 0, lg: 0, lb: 0, gg: 0, gb: 0, bb: 0 });
    const tell = (to, l, g, b, much = 1) => { to.ll += much * l * l; to.lg += much * l * g; to.lb += much * l * b; to.gg += much * g * g; to.gb += much * g * b; to.bb += much * b * b; }, over = spread(), beside = spread(), whole = middle(known.map((m) => all[pieces.indexOf(m)]));
    known.forEach((m) => {
      const { idx } = m, c = all[pieces.indexOf(m)];
      for (const [mid, much] of [[middle([c]), 1], [whole, 0.001]]) for (let k = 0; k < c.length; k += 3) tell(over, c[k] - mid[0], c[k + 1] - mid[1], c[k + 2] - mid[2], much);
      for (let k = 0; k < idx.length; k++) { const a = idx[k] * 3, b = idx[k % 3 === 2 ? k - 2 : k + 1] * 3; tell(beside, c[a] - c[b], c[a + 1] - c[b + 1], c[a + 2] - c[b + 2]); }
    });
    const turn = Math.atan2(2 * over.gb, over.gg - over.bb) / 2, x = Math.cos(turn), y = Math.sin(turn);
    const agree = (s) => (x * s.lg + y * s.lb) / Math.sqrt(s.ll * (x * x * s.gg + 2 * x * y * s.gb + y * y * s.bb) || 1), much = agree(over) + agree(beside) < 0 ? -HUE : HUE;
    pieces.forEach((m, i) => { const c = all[i]; m.light = Float32Array.from({ length: c.length / 3 }, (_, k) => c[k * 3] + much * (x * c[k * 3 + 1] + y * c[k * 3 + 2])); delete m.hue; });
  }
  // its own darks and lights spread over all there is to show them with, so a brown thing is not all black: half by how light
  // each is, half by how much of it is darker, so what is only a little lighter than what is round it still stands out. How
  // much is by how wide, of what is not seen through: a pole is many small triangles, and cloud is not the land
  function evenly(m) {
    const FINE = 2048, { light, pos, idx } = m, end = m.hides ?? idx.length; let low = 1 / 0, high = -1 / 0;
    for (let k = 0; k < end; k++) { const v = light[idx[k]]; if (v < low) low = v; if (v > high) high = v; }
    const step = (high - low) / FINE || 1, slot = (v) => Math.floor(clamp((v - low) / step / FINE) * (FINE - 1)), much = new Float64Array(FINE), darker = new Float64Array(FINE);
    for (let k = 0; k < end; k += 3) {
      const a = idx[k], b = idx[k + 1], c = idx[k + 2], ux = pos[b * 3] - pos[a * 3], uy = pos[b * 3 + 1] - pos[a * 3 + 1], uz = pos[b * 3 + 2] - pos[a * 3 + 2], vx = pos[c * 3] - pos[a * 3], vy = pos[c * 3 + 1] - pos[a * 3 + 1], vz = pos[c * 3 + 2] - pos[a * 3 + 2];
      const wide = Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx); much[slot(light[a])] += wide; much[slot(light[b])] += wide; much[slot(light[c])] += wide;
    }
    const all = much.reduce((s, v) => s + v, 0) || 1; let so_far = 0, lo = 0, hi = FINE - 1;
    for (let k = 0; k < FINE; k++) { darker[k] = (so_far + much[k] / 2) / all; if (so_far < all * 0.03) lo = k; so_far += much[k]; if (so_far < all * 0.97) hi = Math.min(FINE - 1, k + 1); }
    m.painted = (hi - lo) * step >= 0.02;
    for (let k = 0; k < light.length; k++) light[k] = m.painted ? (clamp(((light[k] - low) / step - lo) / Math.max(1, hi - lo)) + darker[slot(light[k])]) / 2 : 0.75;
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
  // from as far off as wide country is seen, hills are too low to show: they are drawn up to this much of how wide it is, as a
  // relief map draws them. Where most of the edge of it is water, the water is left out, and the coast is its outline
  const RELIEF = 0.045, DEEP = -4;
  function ground(at, across, heights, wide) {      // heights(lat, lon) in metres
    const flat = Math.cos(at.lat * Math.PI / 180), fine = 150, there = (x, z) => heights(at.lat - z / ROUND * 360, at.lon + x / (ROUND * flat) * 360), low = wide ? 0 : there(0, 0);
    const spot = (a, b) => { const r = across / 2 * b; return [r * Math.cos(a * 2 * Math.PI), r * Math.sin(a * 2 * Math.PI)]; };
    let most = 0; if (wide) for (let a = 0; a < 40; a++) for (let b = 1; b <= 20; b++) most = Math.max(most, there(...spot(a / 40, b / 20)));
    const up = wide ? Math.max(1, across * RELIEF / Math.max(1, most)) : 1, high = (x, z) => (wide ? Math.max(0, there(x, z)) : there(x, z) - low) * up;
    const mesh = sheet(fine * 2, fine, (a, b) => { const [x, z] = spot(a, b); return [x, high(x, z), z]; });
    if (!wide) return { high, mesh };
    const dry = [], sea = (k) => there(mesh.pos[k * 3], mesh.pos[k * 3 + 2]) < DEEP;
    for (let f = 0; f < mesh.idx.length; f += 3) { const c = [mesh.idx[f], mesh.idx[f + 1], mesh.idx[f + 2]]; if (!c.every(sea)) dry.push(...c); }
    return { high, mesh: dry.length > mesh.idx.length * 0.02 ? solid(mesh.pos, dry) : mesh };
  }
  // the cities, towns and villages of wide country, each a small round of its own that says its name, the larger the more people
  // live there. The best known come first
  function towns(map, at, across, high) {
    const flat = Math.cos(at.lat * Math.PI / 180), size = { city: 3, town: 2, village: 1 };
    const all = (map.elements || []).map((e) => { const t = e.tags || {}; return { name: t["name:en"] || t.name, people: Number(t.population) || 0, size: size[t.place] || 1, at: [(e.lon - at.lon) / 360 * ROUND * flat, (at.lat - e.lat) / 360 * ROUND] }; });
    const kept = all.filter((t) => t.name && Math.hypot(...t.at) < across / 2).sort((a, b) => b.size - a.size || b.people - a.people).slice(0, 300);
    return kept.length ? { ...joined(kept.map((t) => ({ ...ball([t.at[0], high(...t.at) + across * 0.003, t.at[1]], across * (0.0012 + 0.0009 * t.size)), name: t.name }))), named: kept.map((t) => t.name) } : null;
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
  // chance leaves clumps and holes, and those hide what is painted on a thing: these steps never fall twice near one place,
  // and any first part of them is as even as the whole
  const evenly_ = (k, step) => (0.5 + k * step) % 1;
  const begins = (f) => { let h = Math.imul(f + 1, 0x9e3779b1); h = Math.imul(h ^ (h >>> 15), 0x85ebca6b); return ((h ^ (h >>> 13)) >>> 0) / 4294967296; };     // where in each triangle, so none starts as its neighbour does
  function lie(m, count, edged) {
    const tri = new Uint32Array(count), a = new Float32Array(count), b = new Float32Array(count), faces = m.idx.length / 3, sums = new Float64Array(faces + 1), had = new Uint32Array(faces);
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
      const f = pick(sums, evenly_(k, 0.6180339887)), n = had[f]++, loose = 0.7 * Math.sqrt(sums[faces] / count / Math.max(1e-12, sums[f + 1] - sums[f]));
      let x = (evenly_(n, 0.7548776662) + begins(f) + Math.random() * loose) % 1, y = (evenly_(n, 0.5698402910) + begins(f + faces) + Math.random() * loose) % 1; if (x + y > 1) { x = 1 - x; y = 1 - y; }
      tri[k] = f; a[k] = x; b[k] = y;
    }
    return { tri, a, b, area: sums[faces] };
  }

  // of places on a surface (lie), the ones to be seen from somewhere outside it first, `out` of them, then those only seen
  // from in it: looked at from every side, each hides what is well behind it in the same small square, small enough to tell them apart and wide enough to hold several
  const EVERY_SIDE = [-1, 0, 1].flatMap((x) => [-1, 0, 1].flatMap((y) => [-1, 0, 1].map((z) => [x, y, z]))).filter((v) => [1, 3].includes(v.filter(Boolean).length)).map((v) => unit(v));     // its six faces and eight corners
  function outward(m, { tri, a, b, area }, most) {
    const hides = (m.hides ?? m.idx.length) / 3, n = tri.length, at = new Float32Array(n * 3), lo = [1 / 0, 1 / 0, 1 / 0], hi = [-1 / 0, -1 / 0, -1 / 0];
    for (let k = 0; k < n; k++) for (let h = 0; h < 3; h++) {
      const v = at[k * 3 + h] = m.pos[m.idx[tri[k] * 3] * 3 + h] * (1 - a[k] - b[k]) + m.pos[m.idx[tri[k] * 3 + 1] * 3 + h] * a[k] + m.pos[m.idx[tri[k] * 3 + 2] * 3 + h] * b[k];
      if (v < lo[h]) lo[h] = v; if (v > hi[h]) hi[h] = v;
    }
    const mid = lo.map((v, h) => (v + hi[h]) / 2), r = Math.hypot(...lo.map((v, h) => hi[h] - v)) / 2 || 1, wide = Math.max(12, Math.min(256, Math.floor(Math.sqrt(n) / 5))), cell = 2 * r / wide;
    const seen = new Uint8Array(n), grid = new Float32Array(wide * wide), where = new Uint32Array(n), far = new Float32Array(n);
    for (const w of EVERY_SIDE) {
      const x = unit(Math.abs(w[1]) > 0.9 ? [1, 0, 0] : [w[2], 0, -w[0]]), y = cross(w, x); grid.fill(-1 / 0);
      for (let k = 0; k < n; k++) {
        const p = at[k * 3] - mid[0], q = at[k * 3 + 1] - mid[1], s = at[k * 3 + 2] - mid[2];
        const c = where[k] = Math.min(wide - 1, Math.max(0, Math.floor((p * x[0] + q * x[1] + s * x[2] + r) / cell))) + wide * Math.min(wide - 1, Math.max(0, Math.floor((p * y[0] + q * y[1] + s * y[2] + r) / cell)));
        far[k] = p * w[0] + q * w[1] + s * w[2]; if (far[k] > grid[c] && tri[k] < hides) grid[c] = far[k];
      }
      for (let k = 0; k < n; k++) if (far[k] > grid[where[k]] - cell * 1.5) seen[k] = 1;
    }
    const of = (want, most) => { const out = []; for (let k = 0; k < n && out.length < most; k++) if (seen[k] === want) out.push(k); return out; };
    let there = 0; for (const v of seen) there += v;
    const first = of(1, most), all = first.concat(of(0, Math.round(most / 3)));
    return { tri: Uint32Array.from(all, (k) => tri[k]), a: Float32Array.from(all, (k) => a[k]), b: Float32Array.from(all, (k) => b[k]), area, seen: there / n, out: first.length };
  }

  // the middle of a surface, how far it goes from there each way, and all told
  function extent({ pos }) {
    const lo = [1 / 0, 1 / 0, 1 / 0], hi = [-1 / 0, -1 / 0, -1 / 0];
    for (let k = 0; k < pos.length; k += 3) for (let h = 0; h < 3; h++) { const v = pos[k + h]; if (v < lo[h]) lo[h] = v; if (v > hi[h]) hi[h] = v; }
    return { mid: lo.map((v, h) => (v + hi[h]) / 2), half: lo.map((v, h) => (hi[h] - v) / 2), r: Math.hypot(...lo.map((v, h) => hi[h] - v)) / 2 };
  }
  // the motes of one thing in a space: where each lies, which way it faces, its tone and the named piece it is on (of), and
  // which whole piece (whole). on: where they go, when that is not simply all over it. amount: how many there may be;
  // beside: how much else there is there already
  function spread({ mesh, faint, weight, least, clear, within, on }, { amount, beside }) {
    const { pos: P, nor: N, idx: I, light: L } = mesh, names = mesh.names || [], area = Math.max(1e-12, lie(mesh, 1, false).area) * (faint ? 0.5 : 1) * (weight || 1);
    // the more of it there is beside the rest, the more it may need; what is first or alone may need it all. A plain thing
    // is known by its corners; the ground is not
    const many = Math.round(Math.min(amount, Math.max(least || 3000, 1.6 * amount * Math.sqrt(area / (beside + area))))), edged = !L && !mesh.wild;
    // what is solid has them where they are seen from outside; those in it are only drawn to someone who has gone in
    const { tri, a, b, seen = 1, out = tri.length } = on || (clear || within || mesh.wild ? lie(mesh, many, edged) : outward(mesh, lie(mesh, Math.round(many * 1.6), edged), many));
    const count = tri.length, pos = new Float32Array(count * 3), nor = new Float32Array(count * 3), of = new Float32Array(count * 2);
    for (let k = 0; k < count; k++) {
      const f = tri[k] * 3, A = I[f], B = I[f + 1], C = I[f + 2], y = a[k], z = b[k], x = 1 - y - z;
      for (let h = 0; h < 3; h++) { pos[k * 3 + h] = P[A * 3 + h] * x + P[B * 3 + h] * y + P[C * 3 + h] * z; nor[k * 3 + h] = N[A * 3 + h] * x + N[B * 3 + h] * y + N[C * 3 + h] * z; }
      of[k * 2] = L ? L[A] * x + L[B] * y + L[C] * z : 1; of[k * 2 + 1] = f < (mesh.hides ?? I.length) ? -1 : -2;
      if (names.length) { let lo = 0, hi = names.length; while (lo < hi) { const m = (lo + hi) >> 1; if (names[m][0] <= tri[k]) lo = m + 1; else hi = m; } of[k * 2 + 1] = lo - 1; }
    }
    // only what has no names of its own is pointed at by a box round it (ringed)
    const piece = clear || within || on || names.length ? null : pieces(mesh);
    return { ...extent(mesh), area: area * seen, count, out, pos, nor, of, whole: piece && Int32Array.from(tri, (t) => piece[I[t * 3]]) };
  }
  // what of a surface hides what is behind it, in blocks of no more than `most` corners each: a large one drawn as one
  // block has to be made room for all at once
  function blocks(m, most = 3e6) {
    const end = m.hides ?? m.idx.length; if (end <= most) return [{ pos: m.pos, light: m.light, idx: m.idx, count: end }];
    const out = [], at = new Int32Array(m.pos.length / 3).fill(-1);
    for (let from = 0; from < end; from += most) {
      const idx = m.idx.slice(from, Math.min(end, from + most)), had = []; for (let k = 0; k < idx.length; k++) { const v = idx[k]; if (at[v] < 0) { at[v] = had.length; had.push(v); } idx[k] = at[v]; }
      const pos = new Float32Array(had.length * 3), light = m.light && new Float32Array(had.length);
      had.forEach((v, k) => { for (let h = 0; h < 3; h++) pos[k * 3 + h] = m.pos[v * 3 + h]; if (light) light[k] = m.light[v]; at[v] = -1; });
      out.push({ pos, light, idx, count: idx.length });
    }
    return out;
  }
  // where each mote is in a picture of it seen from there, and how far off. x, y, z: the ways of that view; frame: what of the
  // window, wide by tall, the picture is of
  function seenFrom(pos, { eye, x: X, y: Y, z: Z, lens, wide, tall, frame }) {
    const n = pos.length / 3, at = { x: new Float32Array(n), y: new Float32Array(n), far: new Float32Array(n) };
    for (let k = 0; k < n; k++) {
      const v = [pos[k * 3] - eye[0], pos[k * 3 + 1] - eye[1], pos[k * 3 + 2] - eye[2]], z = at.far[k] = -dot(v, Z);
      at.x[k] = z > 0 ? ((dot(v, X) * lens.x / z + 1) / 2 * wide - frame.x) / frame.w : -1; at.y[k] = ((1 - dot(v, Y) * lens.y / z - lens.up) / 2 * tall - frame.y) / frame.h;
    }
    return at;
  }
  // how high ground is all over it, as numbers that can be handed on, and the same asked of those
  const ACROSS = 256;
  const gridded = (high, across) => ({ across, tops: Float32Array.from({ length: (ACROSS + 1) ** 2 }, (_, k) => high((k % (ACROSS + 1) / ACROSS - 0.5) * across, (Math.floor(k / (ACROSS + 1)) / ACROSS - 0.5) * across)) });
  const between = ({ across, tops }) => (x, z) => {
    const a = clamp(x / across + 0.5) * ACROSS, b = clamp(z / across + 0.5) * ACROSS, i = Math.min(ACROSS - 1, Math.floor(a)), j = Math.min(ACROSS - 1, Math.floor(b)), top = (p, q) => tops[q * (ACROSS + 1) + p];
    return mix(mix(top(i, j), top(i + 1, j), a - i), mix(top(i, j + 1), top(i + 1, j + 1), a - i), b - j);
  };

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

  // which piece of a surface each of its corners is on: what holds together by its corners is one piece, known by one of them.
  // A maker's file gives each face corners of its own, so those in the same place are the same corner
  function pieces(m) {
    const { pos: P, idx: I } = m, n = P.length / 3, up = Int32Array.from({ length: n }, (_, k) => k), room = 2 ** Math.ceil(Math.log2(n * 2 + 1)), at = new Int32Array(room).fill(-1);
    const top = (k) => { while (up[k] !== k) k = up[k] = up[up[k]]; return k; }, join = (a, b) => { up[top(b)] = top(a); };
    let wide = 0; for (const v of P) wide = Math.max(wide, Math.abs(v));
    const fine = 50000 / (wide || 1), cell = (k, h) => Math.round(P[k * 3 + h] * fine), same = (a, b) => cell(a, 0) === cell(b, 0) && cell(a, 1) === cell(b, 1) && cell(a, 2) === cell(b, 2);
    for (let k = 0; k < n; k++) {
      let h = (Math.imul(cell(k, 0), 73856093) ^ Math.imul(cell(k, 1), 19349663) ^ Math.imul(cell(k, 2), 83492791)) & (room - 1);
      while (at[h] >= 0 && !same(at[h], k)) h = (h + 1) & (room - 1);
      if (at[h] < 0) at[h] = k; else join(at[h], k);
    }
    for (let f = 0; f < I.length; f += 3) { join(I[f], I[f + 1]); join(I[f], I[f + 2]); }
    return up.map((_, k) => top(k));
  }

  // what a box in a picture of a surface is round, of places on it: how much each is in it, 0 to 255, or null for nothing.
  // x and y: where each is in the picture, 0 to 1 when it is in it; far: how far off; of: which piece it is on; deep: how far
  // behind what is in front of it a place may be and still be seen. A piece mostly in the box is in it whole, round the back
  // too, and so is one that is most of what is in the box, when a fair share of it is there: boxes are drawn a little off. Where the box is on some part of a larger piece, as on a scan, it is what is seen there, fading at the edge
  const MOSTLY = 0.6, SHARE = 0.35, SOME = 0.3;
  function ringed({ x, y, far, of }, [l, t, r, b], deep) {
    const n = x.length, shown = (k) => x[k] >= 0 && x[k] < 1 && y[k] >= 0 && y[k] < 1; let many = 0; for (let k = 0; k < n; k++) if (shown(k)) many++;
    const wide = Math.max(12, Math.min(256, Math.floor(Math.sqrt(many) / 3))), front = new Float32Array(wide * wide).fill(1 / 0), cell = (k) => Math.floor(x[k] * wide) + wide * Math.floor(y[k] * wide);
    for (let k = 0; k < n; k++) if (shown(k)) front[cell(k)] = Math.min(front[cell(k)], far[k]);
    const seen = (k) => shown(k) && far[k] < front[cell(k)] + deep, all = new Map(), boxed = new Map(), more = (m, k) => m.set(of[k], (m.get(of[k]) || 0) + 1);
    for (let k = 0; k < n; k++) if (seen(k)) { more(all, k); if (x[k] >= l && x[k] <= r && y[k] >= t && y[k] <= b) more(boxed, k); }
    const sum = [...boxed.values()].reduce((s, m) => s + m, 0), whole = new Set([...boxed].filter(([p, m]) => m >= all.get(p) * (m > sum / 2 ? SHARE : MOSTLY)).map(([p]) => p)), held = [...whole].reduce((s, p) => s + boxed.get(p), 0);
    if (!sum) return null;
    const out = (k) => Math.hypot((x[k] * 2 - l - r) / (r - l), (y[k] * 2 - t - b) / (b - t));
    return Uint8Array.from({ length: n }, held > sum * SOME ? (_, k) => (whole.has(of[k]) ? 255 : 0) : (_, k) => (seen(k) ? 255 * (1 - smooth(0.85, 1.15, out(k))) : 0));
  }

  // which way round it is best seen from first: the one that shows most of it, a little to one side so it has depth, and
  // from the front, as its maker has it, when that is as good. Of a thing with a picture on it, the side with most to see in it
  function side(m) {
    const n = m.pos.length / 3, step = Math.max(1, Math.floor(n / 6000)), CELLS = 40, [lo, hi] = [0, 1, 2].reduce(([l, h], k) => { let a = 1 / 0, b = -1 / 0; for (let v = k; v < m.pos.length; v += 3 * step) { a = Math.min(a, m.pos[v]); b = Math.max(b, m.pos[v]); } return [[...l, a], [...h, b]]; }, [[], []]);
    const mid = lo.map((v, k) => (v + hi[k]) / 2), wide = Math.hypot(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]) || 1;
    // how much there is to see on it that way: how far apart the tones of what faces them are, by how much of it is each, as
    // land and sea are, and how much is drawn on it: how far a tone goes over one triangle, along all of them, as on a clock's face
    const faces = [], skip = 3 * Math.max(1, Math.floor(m.idx.length / 3 / 60000));
    if (m.painted) for (let f = 0; f < (m.hides ?? m.idx.length); f += skip) {
      const [a, b, c] = [m.idx[f] * 3, m.idx[f + 1] * 3, m.idx[f + 2] * 3], at = (v) => [m.pos[v], m.pos[v + 1], m.pos[v + 2]], n = cross(sub(at(b), at(a)), sub(at(c), at(a))), out = dot(n, [m.nor[a], m.nor[a + 1], m.nor[a + 2]]) < 0 ? -1 : 1;
      const [x, y, z] = [m.light[a / 3], m.light[b / 3], m.light[c / 3]], turns = Math.max(x, y, z) - Math.min(x, y, z);
      faces.push(n[0] * out, n[2] * out, (x + y + z) / 3, turns < 0.15 ? 0 : turns / Math.sqrt(Math.hypot(...n) || 1));
    }
    const sides = Array.from({ length: 16 }, (_, k) => k * Math.PI / 8 - Math.PI), drawn = sides.map((yaw) => {
      const c = Math.cos(yaw), s = Math.sin(yaw); let much = 0, sum = 0, squares = 0, lines = 0;
      for (let k = 0; k < faces.length; k += 4) { const w = Math.max(0, faces[k] * s + faces[k + 1] * c), tone = faces[k + 2]; much += w; sum += w * tone; squares += w * tone * tone; lines += w * faces[k + 3]; }
      return [much ? Math.sqrt(Math.max(0, squares / much - (sum / much) ** 2)) : 0, lines];
    }), top = [0, 1].map((h) => Math.max(...drawn.map((d) => d[h])) || 1);
    let best = 0, most = -1;
    for (let k = 0; k < 16; k++) {
      const yaw = sides[k], c = Math.cos(yaw), s = Math.sin(yaw), seen = new Set();
      for (let v = 0; v < m.pos.length; v += 3 * step) seen.add(Math.floor(((m.pos[v] - mid[0]) * c - (m.pos[v + 2] - mid[2]) * s) / wide * CELLS) * 1000 + Math.floor((m.pos[v + 1] - mid[1]) / wide * CELLS));
      const much = seen.size * (1 + 0.12 * Math.cos(yaw)) * (1 + (drawn[k][0] / top[0] + drawn[k][1] / top[1]) / 2); if (much > most) { most = much; best = yaw; }
    }
    return best;
  }
  return { glb, apart, side, extent, spread, blocks, seenFrom, gridded, between, pieces, ringed, lie, outward, meets, named, tidy, opens, stood, ground, town, towns, joined, facing, solid, ball, tube, lightness, unit, cross, sub, add, dot, clamp, mix, smooth };
})();
