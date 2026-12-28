// formations: what kin's flock can form on the screen, each as dots ([[x, y]] in window pixels), for presence.js's
// form(). The flock is kin's personality: a formation is how it shows something, briefly and calmly, never a picture
// that stays. A dot matrix of a line drawing (a pin's icon), a face for how it feels, an arrow toward a thing.
"use strict";

const Formations = (() => {
  // the space between dots, in pixels: close enough to read as one shape, wide enough to read as dots
  const GAP = 10;

  // a line drawing kin made, fitted to what it really draws: a model's drawing often reaches past its own viewBox, and
  // an image of it would be cut off there. Its viewBox becomes the drawing's own bounds with room for its strokes, so
  // nothing of it is ever cropped. Measured once per drawing, off the screen; the drawing as it was if it cannot be
  const fitted = new Map();
  function fit(svg) {
    if (!svg) return svg;
    if (fitted.has(svg)) return fitted.get(svg);
    let out = svg;
    try {
      const doc = new DOMParser().parseFromString(svg, "image/svg+xml"), root = doc.documentElement;
      if (root.nodeName.toLowerCase() === "svg") {
        const box = document.createElementNS("http://www.w3.org/2000/svg", "svg");
        box.setAttribute("style", "position:absolute;left:-9999px;top:0;width:0;height:0;overflow:hidden");
        for (const n of [...root.childNodes]) box.append(document.importNode(n, true));
        document.body.append(box);
        const b = box.getBBox();
        box.remove();
        const sw = Math.max(1, ...[...svg.matchAll(/stroke-width="([\d.]+)"/g)].map((m) => Number(m[1])));
        const pad = sw, w = b.width + 2 * pad, h = b.height + 2 * pad, side = Math.max(w, h);
        if (b.width || b.height) {
          root.setAttribute("viewBox", [b.x - pad - (side - w) / 2, b.y - pad - (side - h) / 2, side, side].map((v) => +v.toFixed(2)).join(" "));
          root.removeAttribute("width"); root.removeAttribute("height");
          out = new XMLSerializer().serializeToString(root);
        }
      }
    } catch (_) { out = svg; }
    fitted.set(svg, out);
    return out;
  }

  // a line drawing (an svg) as a dot matrix, size pixels across, centred on (cx, cy), across dots wide or about GAP
  // apart: drawn small, its strokes thickened to about a dot, and a dot wherever it is. Should the drawing not paint or
  // read back, its own lines are walked instead. Resolves to [] when it cannot be drawn either way
  function matrix(svg, cx, cy, size = 120, across = 0) {
    const n = across || Math.max(8, Math.round(size / GAP)), gap = size / n, f = fit(svg);
    const vb = ((f.match(/viewBox="([^"]+)"/) || [])[1] || "0 0 24 24").split(/[\s,]+/).map(Number);
    const side = Math.max(vb[2] || 24, vb[3] || 24), stroke = (side / n * 1.1).toFixed(3);
    const thick = f.replace(/currentColor/gi, "#000").replace(/stroke-width="[\d.]+"/g, `stroke-width="${stroke}"`)
      .replace("<svg", `<svg stroke-width="${stroke}"`);
    const at = (i, j) => [cx + (i - n / 2 + 0.5) * gap, cy + (j - n / 2 + 0.5) * gap];
    return new Promise((done) => {
      const img = new Image();
      img.onload = () => {
        try {
          const c = document.createElement("canvas");
          c.width = c.height = n;
          const x = c.getContext("2d", { willReadFrequently: true });
          x.drawImage(img, 0, 0, n, n);
          const px = x.getImageData(0, 0, n, n).data, out = [];
          for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) if (px[(j * n + i) * 4 + 3] > 60) out.push(at(i, j));
          done(out.length ? out : walked(f, n, at));
        } catch (_) { done(walked(f, n, at)); }
      };
      img.onerror = () => done(walked(f, n, at));
      img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(thick.includes("xmlns") ? thick : thick.replace("<svg", '<svg xmlns="http://www.w3.org/2000/svg"'));
    });
  }

  // the dots of a drawing found by walking its own lines (each shape's length, its transforms kept), n cells across;
  // [] when it cannot be
  function walked(svg, n, at) {
    const out = [];
    try {
      const root = new DOMParser().parseFromString(svg, "image/svg+xml").documentElement;
      const vb = (root.getAttribute("viewBox") || "0 0 24 24").split(/[\s,]+/).map(Number);
      const [vx, vy] = vb, side = Math.max(vb[2] || 24, vb[3] || 24);
      const box = document.createElementNS("http://www.w3.org/2000/svg", "svg");
      box.setAttribute("viewBox", `${vx} ${vy} ${side} ${side}`);
      box.setAttribute("width", String(n)); box.setAttribute("height", String(n));
      box.setAttribute("style", "position:absolute;left:-9999px;top:0;overflow:hidden");
      for (const c of [...root.childNodes]) box.append(document.importNode(c, true));
      document.body.append(box);
      const seen = new Set();
      for (const el of box.querySelectorAll("path, line, polyline, polygon, circle, ellipse, rect")) {
        if (typeof el.getTotalLength !== "function") continue;
        const len = el.getTotalLength(), steps = Math.max(2, Math.ceil(len / (side / n / 3)));
        for (let k = 0; k <= steps; k++) {
          const q = el.getPointAtLength(len * k / steps);
          const i = Math.floor((q.x - vx) / side * n), j = Math.floor((q.y - vy) / side * n), key = i * 4096 + j;
          if (i < 0 || j < 0 || i >= n || j >= n || seen.has(key)) continue;
          seen.add(key);
          out.push(at(i, j));
        }
      }
      box.remove();
    } catch (_) { return out; }
    return out;
  }

  // an app's mark, found in its own icon ({n, px}: n by n pixels of rrggbbaa), as dots across cells wide, size pixels
  // across, centred on (cx, cy). An icon is mostly a tile with a mark on it: the tile's colour is read near its edge, as a
  // plane so a shaded tile is still one tile, and the mark is what stands out from it. One with no tile (a round logo, a
  // drawing) is drawn by its lines instead: its outline and where its colours meet. [] when there is nothing to draw
  function mark({ n, px }, cx, cy, size = 240, across = 30, parted = false) {
    const v = new Float32Array(n * n * 4);
    for (let i = 0; i < v.length; i++) v[i] = parseInt(px.substr(i * 2, 2), 16);
    const solid = (x, y) => x >= 0 && y >= 0 && x < n && y < n && v[(y * n + x) * 4 + 3] > 200;
    const deep = (x, y, r) => solid(x - r, y) && solid(x + r, y) && solid(x, y - r) && solid(x, y + r);
    const all = [];
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (solid(x, y)) all.push([x, y]);
    if (!all.length) return [];
    // the tile: a plane of colour through the pixels just inside the edge
    const thin = Math.round(n * 0.03), ring = all.filter(([x, y]) => deep(x, y, thin) && !deep(x, y, thin + Math.round(n * 0.05)));
    const plane = [0, 1, 2].map((c) => {
      let m = ring.length, sx = 0, sy = 0, sc = 0;
      for (const [x, y] of ring) { sx += x; sy += y; sc += v[(y * n + x) * 4 + c]; }
      sx /= m; sy /= m; sc /= m;
      let xx = 0, yy = 0, xy = 0, xc = 0, yc = 0;
      for (const [x, y] of ring) { const a = x - sx, b = y - sy, k = v[(y * n + x) * 4 + c] - sc; xx += a * a; yy += b * b; xy += a * b; xc += a * k; yc += b * k; }
      const det = xx * yy - xy * xy || 1, gx = (xc * yy - yc * xy) / det, gy = (yc * xx - xc * xy) / det;
      return (x, y) => sc + gx * (x - sx) + gy * (y - sy);
    });
    const off = (x, y) => Math.hypot(...plane.map((p, c) => v[(y * n + x) * 4 + c] - p(x, y)));
    const even = Math.sqrt(ring.reduce((s, [x, y]) => s + off(x, y) ** 2, 0) / (ring.length || 1));
    const on = new Uint8Array(n * n);
    let many = 0;
    if (even < 42) for (const [x, y] of all) if (deep(x, y, thin) && off(x, y) > 64) { on[y * n + x] = 1; many++; }
    // parted: a gap is left where two colours of the mark meet, so one of many colours is not a blot
    if (parted) {
      const r = Math.max(1, Math.round(n * 0.04)), was = on.slice(), c3 = (i) => [v[i * 4], v[i * 4 + 1], v[i * 4 + 2]];
      const differ = (i, j) => was[i] && was[j] && Math.hypot(...c3(i).map((c, k) => c - c3(j)[k])) > 88;
      for (const [x, y] of all) if (x >= r && y >= r && x < n - r && y < n - r && (differ(y * n + x - r, y * n + x + r) || differ((y - r) * n + x, (y + r) * n + x))) on[y * n + x] = 0;
    }
    if (many < all.length * 0.025 || many > all.length * 0.72) {
      on.fill(0);
      const gap = (x, y, X, Y) => !solid(X, Y) ? 999 : Math.hypot(...[0, 1, 2].map((c) => v[(y * n + x) * 4 + c] - v[(Y * n + X) * 4 + c]));
      for (const [x, y] of all) if (Math.max(gap(x, y, x + 2, y), gap(x, y, x - 2, y), gap(x, y, x, y + 2), gap(x, y, x, y - 2)) > 88) on[y * n + x] = 1;
    }
    let l = n, r = 0, t = n, b = 0;
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (on[y * n + x]) { l = Math.min(l, x); r = Math.max(r, x + 1); t = Math.min(t, y); b = Math.max(b, y + 1); }
    if (r <= l) return [];
    const side = Math.max(r - l, b - t), x0 = (l + r - side) / 2, y0 = (t + b - side) / 2, cell = side / across, out = [];
    for (let j = 0; j < across; j++) for (let i = 0; i < across; i++) {
      let hit = 0;
      for (let q = 0; q < 16; q++) {
        const x = Math.floor(x0 + (i + (q % 4 + 0.5) / 4) * cell), y = Math.floor(y0 + (j + ((q >> 2) + 0.5) / 4) * cell);
        if (x >= 0 && y >= 0 && x < n && y < n && on[y * n + x]) hit++;
      }
      if (hit >= 7) out.push([cx + (i + 0.5 - across / 2) * size / across, cy + (j + 0.5 - across / 2) * size / across]);
    }
    return out;
  }

  // how each face holds its eyes and mouth: the mouth's curve (positive smiles), how wide it is, whether it is
  // round, and the eyes
  const FACES = {
    happy: { curve: 0.5, wide: 1, eyes: "smile" },
    calm: { curve: 0.25, wide: 0.8 },
    playful: { curve: 0.45, wide: 1, eyes: "wink" },
    bright: { curve: 0.45, wide: 1 },
    curious: { round: 0.095, eyes: "up" },
    focused: { curve: 0, wide: 0.6 },
    concerned: { curve: -0.3, wide: 0.7, brows: true },
    sad: { curve: -0.45, wide: 0.8 },
  };

  // ---- a picture, each mote in its own place ----
  // A picture of a thing (its emoji, a brand's own mark, a drawing) as the flock makes it: stippled, as an engraver would.
  // Motes stand close where it is dark, thin where it is light, and closest along its edges, so it reads at a glance and
  // still has its form. print: the picture is black ink on white, so only its ink is drawn, on any paper. On a dark paper the motes are the light, so it is the other way about. `across` pixels at its
  // longer side, centred on (cx, cy); [] when there is nothing to draw
  const SIDE = 400, GRID = 168, MOTES = 5600;
  // words to be read ("09:41 Friday 9 January") stand one line under another, each as wide as there is room for, broken
  // where the smallest letters come out largest: [{said, size}]. wide: how wide words are, for letters of size 1
  const LEAD = 0.92, MOST = 0.78, UNEVEN = 1.9;
  function laid(text, wide) {
    const words = text.split(/\s+/).filter(Boolean);
    while (words.length > 10) { const short = words.slice(1).map((w, i) => words[i].length + w.length), i = short.indexOf(Math.min(...short)); words.splice(i, 2, `${words[i]} ${words[i + 1]}`); }
    let best = null;
    for (let cuts = 0; cuts < 2 ** (words.length - 1); cuts++) {
      const lines = [[]];
      words.forEach((w, i) => { lines[lines.length - 1].push(w); if (i < words.length - 1 && cuts >> i & 1) lines.push([]); });
      const said = lines.map((l) => l.join(" ")), fits = said.map((l) => Math.min(SIDE * MOST, SIDE * 0.96 / wide(l))), least = Math.min(...fits);
      const sizes = fits.map((f) => Math.min(f, least * UNEVEN)), down = Math.min(1, SIDE * 0.96 / (sizes.reduce((a, b) => a + b, 0) * (sizes.length > 1 ? LEAD : 1)));
      if (!best || least * down > best.least + 0.5) best = { least: least * down, lines: said.map((l, i) => ({ said: l, size: sizes[i] * down })) };
    }
    return best.lines;
  }
  // the colour there is most of in a picture of flat colours, where most of it is just what is beside it; null when it is
  // shaded, as a photo is: [r, g, b, a] a pixel, side across
  const MOSTLY = 0.7;
  function ground(all, side) {
    const kinds = new Map(); let same = 0, many = 0;
    for (let i = 0; i < side * side - 1; i++) {
      const p = i * 4;
      if (all[p + 3] < 200) continue;
      many++; if (all[p + 7] >= 200 && Math.max(Math.abs(all[p] - all[p + 4]), Math.abs(all[p + 1] - all[p + 5]), Math.abs(all[p + 2] - all[p + 6])) < 2) same++;
      const key = (all[p] >> 4) * 256 + (all[p + 1] >> 4) * 16 + (all[p + 2] >> 4), k = kinds.get(key) || kinds.set(key, { n: 0, at: p }).get(key); k.n++;
    }
    if (same < many * MOSTLY) return null;
    const { at } = [...kinds.values()].sort((a, b) => b.n - a.n)[0];
    return [all[at], all[at + 1], all[at + 2]];
  }
  async function picture(what, cx, cy, across, print = false) {
    const from = document.createElement("canvas"); from.width = from.height = SIDE;
    const x = from.getContext("2d", { willReadFrequently: true });
    if (what.startsWith("data:image")) {
      const img = new Image(); img.src = what;
      try { await img.decode(); } catch (_) { return []; }
      const s = SIDE / Math.max(img.naturalWidth, img.naturalHeight), a = img.naturalWidth * s, b = img.naturalHeight * s;
      x.imageSmoothingQuality = "high";
      x.drawImage(img, (SIDE - a) / 2, (SIDE - b) / 2, a, b);
      if (print) {
        const d = x.getImageData(0, 0, SIDE, SIDE);
        for (let i = 0; i < d.data.length; i += 4) {
          const ink = 255 * Math.min(1, Math.max(0, (150 - (d.data[i] + d.data[i + 1] + d.data[i + 2]) / 3) / 70));
          d.data[i] = d.data[i + 1] = d.data[i + 2] = 0; d.data[i + 3] = Math.min(d.data[i + 3], ink);
        }
        x.putImageData(d, 0, 0);
      }
    } else if (/^\s*<svg/.test(what)) {
      const f = fit(what), img = new Image();
      img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent((f.includes("xmlns=") ? f : f.replace("<svg", '<svg xmlns="http://www.w3.org/2000/svg"')).replace(/currentColor/gi, "#000").replace("<svg", `<svg width="${SIDE}" height="${SIDE}"`));
      try { await img.decode(); } catch (_) { return []; }
      x.drawImage(img, 0, 0, SIDE, SIDE);
    } else {
      // an emoji as every Mac draws it; a word, in quotes, in heavy letters as wide as there is room for
      const word = /^"(.+)"$/s.exec(what.trim());
      const face = (size) => { x.font = word ? `700 ${size}px -apple-system, sans-serif` : `${size}px "Apple Color Emoji", sans-serif`; };
      x.textAlign = "center"; x.textBaseline = "middle";
      const wide = (said) => { face(100); return x.measureText(said).width / 100; };
      let y = 0;
      const lines = laid(word ? word[1] : what.trim(), wide), tall = lines.reduce((sum, l) => sum + l.size, 0) * LEAD;
      for (const { said, size } of lines) { face(size); x.fillText(said, SIDE / 2, SIDE / 2 - tall / 2 + y + size * LEAD / 2); y += size * LEAD; }
    }
    // what is really drawn, brought to a grid: its cover and its light, cell by cell
    const all = x.getImageData(0, 0, SIDE, SIDE).data;
    let l = SIDE, r = 0, t = SIDE, b = 0;
    for (let i = 0; i < SIDE * SIDE; i++) if (all[i * 4 + 3] > 60) { const u = i % SIDE, v = (i / SIDE) | 0; if (u < l) l = u; if (u > r) r = u; if (v < t) t = v; if (v > b) b = v; }
    if (r <= l || b <= t) return [];
    // a view in an even border, as a photo is printed (many emoji are), is what is inside it
    const mu = (l + r) >> 1, mv = (t + b) >> 1, side = Math.max(r - l, b - t), hue = (u, v) => [0, 1, 2].map((c) => all[(v * SIDE + u) * 4 + c]), edge = hue(l + Math.round(side * 0.04), mv);
    const border = [[l, mv, 1, 0], [r, mv, -1, 0], [mu, t, 0, 1], [mu, b, 0, -1]].map(([u, v, du, dv]) => {
      let n = Math.round(side * 0.04);
      while (n < side * 0.2 && Math.hypot(...hue(u + du * n, v + dv * n).map((c, k) => c - edge[k])) < 60) n++;
      return n;
    });
    const like = (u, v) => all[(v * SIDE + u) * 4 + 3] > 200 && Math.hypot(...hue(u, v).map((c, k) => c - edge[k])) < 60, near = Math.round(side * 0.04);
    const round = [0.15, 0.3, 0.5, 0.7, 0.85].every((f) => { const u = Math.round(l + (r - l) * f), v = Math.round(t + (b - t) * f); return like(u, t + near) && like(u, b - near) && like(l + near, v) && like(r - near, v); });
    if (round && Math.min(...border) > side * 0.05 && Math.max(...border) < side * 0.16) { const [a, c, d, e] = border.map((n) => n + 3); l += a; r -= c; t += d; b -= e; }
    const long = Math.max(r - l, b - t) + 1, w = Math.max(1, Math.round((r - l + 1) / long * GRID)), h = Math.max(1, Math.round((b - t + 1) / long * GRID));
    const small = document.createElement("canvas"); small.width = w; small.height = h;
    const y = small.getContext("2d", { willReadFrequently: true });
    y.imageSmoothingQuality = "high";
    y.drawImage(from, l, t, r - l + 1, b - t + 1, 0, 0, w, h);
    const px = y.getImageData(0, 0, w, h).data, cover = new Float32Array(w * h), light = new Float32Array(w * h), lights = [];
    for (let i = 0; i < w * h; i++) {
      cover[i] = px[i * 4 + 3] / 255; light[i] = (0.3 * px[i * 4] + 0.59 * px[i * 4 + 1] + 0.11 * px[i * 4 + 2]) / 255;
      if (cover[i] > 0.6) lights.push(light[i]);
    }
    if (!lights.length) return [];
    // a sign on a coloured tile (many emoji are) is the sign alone: what stands out from the tile's one colour
    const rgb = (i) => [px[i * 4], px[i * 4 + 1], px[i * 4 + 2]];
    let view = false;   // a tile that is a view of something (fireworks at night), not a sign on one colour
    if (lights.length > w * h * 0.88 && Math.abs(w - h) < GRID * 0.06) {
      const sides = [];
      for (let k = Math.round(w * 0.2); k < w * 0.8; k++) for (const e of [0.05, 0.95]) sides.push(rgb(Math.round(e * (h - 1)) * w + k), rgb(Math.min(h - 1, k) * w + Math.round(e * (w - 1))));
      const tile = [0, 1, 2].map((c) => sides.map((p) => p[c]).sort((a, b) => a - b)[sides.length >> 1]);
      const off = (p) => Math.hypot(p[0] - tile[0], p[1] - tile[1], p[2] - tile[2]);
      const stands = new Set([...cover.keys()].filter((i) => cover[i] > 0.6 && off(rgb(i)) > 70));
      if (sides.filter((p) => off(p) < 45).length > sides.length * 0.9 && stands.size > w * h * 0.03) for (let i = 0; i < w * h; i++) { if (!stands.has(i)) cover[i] = 0; }
      else view = true;
    }
    const inked = getComputedStyle(document.body).color.match(/[\d.]+/g).map(Number), dark = inked[0] + inked[1] + inked[2] > 384;
    // a mark is a few flat colours, often as dark as each other (claret and blue): what shows in it is what stands out from
    // the one there is most of, so that is its light and dark
    const main = !print && !view && what.startsWith("data:image") ? ground(all, SIDE) : null;
    if (main) {
      const off = (i) => Math.hypot(...rgb(i).map((c, k) => c - main[k])) / 442;
      lights.length = 0;
      for (let i = 0; i < w * h; i++) { light[i] = dark ? off(i) : 1 - off(i); if (cover[i] > 0.6) lights.push(light[i]); }
    }
    lights.sort((a, c) => a - c);
    // and so is a photo taken at night with nothing to lift out of it
    if (!print && what.startsWith("data:image") && lights.length > w * h * 0.88 && lights[lights.length >> 1] < 0.3) view = true;
    const lo = lights[Math.floor(lights.length * 0.04)], hi = lights[Math.floor(lights.length * 0.96)], flat = hi - lo < 0.06;
    const at = (a, u, v) => u < 0 || v < 0 || u >= w || v >= h ? 0 : a[v * w + u];
    // a photo is shaded as an engraver would: each part against what is around it, so a face in shade is still a face
    const photo = !print && !main && (view || what.startsWith("data:image")), local = new Float32Array(w * h);
    if (photo) {
      const span = Math.max(0.12, hi - lo), r = Math.round(GRID / 9), sumL = new Float64Array((w + 1) * (h + 1)), sumC = new Float64Array((w + 1) * (h + 1)), sumQ = new Float64Array((w + 1) * (h + 1));
      for (let v = 0; v < h; v++) for (let u = 0; u < w; u++) {
        const i = v * w + u, on = cover[i] > 0.5 ? 1 : 0, p = (v + 1) * (w + 1) + u + 1, put = (s, n) => { s[p] = n + s[p - 1] + s[p - w - 1] - s[p - w - 2]; };
        put(sumL, on * light[i]); put(sumC, on); put(sumQ, on * light[i] * light[i]);
      }
      for (let v = 0; v < h; v++) for (let u = 0; u < w; u++) {
        const a = Math.max(0, u - r), b = Math.min(w, u + r + 1), c = Math.max(0, v - r), d = Math.min(h, v + r + 1);
        const over = (s) => s[d * (w + 1) + b] - s[c * (w + 1) + b] - s[d * (w + 1) + a] + s[c * (w + 1) + a];
        const n = Math.max(1, over(sumC)), mean = over(sumL) / n, spread = Math.max(0.14 * span, Math.sqrt(Math.max(0, over(sumQ) / n - mean * mean)));
        const i = v * w + u, near = (light[i] - mean) / spread / 3.2 + 0.5, far = (light[i] - lo) / span;
        local[i] = Math.min(1, Math.max(0, 0.62 * near + 0.38 * far));
      }
    }
    // a view is what stands out in it, its lights at night or its shapes by day, on any ground, and never its square
    const bright = view ? lights[lights.length >> 1] < 0.5 : dark;
    const want = new Float32Array(w * h);
    let sum = 0;
    for (let v = 0; v < h; v++) for (let u = 0; u < w; u++) {
      const i = v * w + u, c = cover[i];
      if (c < 0.3) continue;
      const tone = flat ? 0.5 : Math.min(1, Math.max(0, dark ? (light[i] - lo) / (hi - lo) : (hi - light[i]) / (hi - lo)));
      // an edge is where its cover ends, or its light changes
      const rim = Math.min(1, 4 * c - at(cover, u - 1, v) - at(cover, u + 1, v) - at(cover, u, v - 1) - at(cover, u, v + 1));
      const lit = (p, q) => at(cover, p, q) < 0.5 ? light[i] : at(light, p, q);
      const turn = flat ? 0 : Math.min(1, 3.2 * Math.hypot(lit(u + 1, v) - lit(u - 1, v), lit(u, v + 1) - lit(u, v - 1)) / Math.max(0.25, hi - lo));
      const shade = photo ? (bright ? local[i] : 1 - local[i]) : 0;
      want[i] = c * (photo ? 0.02 * !view + 1.5 * shade ** (view ? 4 : dark ? 1.7 : 2.4) + 0.55 * rim * !view : 0.1 + 0.62 * tone ** 1.4 + 1.1 * Math.max(rim, turn));
      sum += want[i];
    }
    // as many as there are motes, no two in one cell: what a cell cannot hold passes on to the ones beside it
    const k = MOTES / sum, cell = across / GRID, out = [];
    for (let i = 0; i < w * h; i++) want[i] *= k;
    for (let v = 0; v < h; v++) {
      const way = v % 2 ? -1 : 1;
      for (let n = 0; n < w; n++) {
        const u = way > 0 ? n : w - 1 - n, i = v * w + u, on = want[i] > 0.5 + 0.3 * (strewn(i, 12.9898) - 0.5) ? 1 : 0, left = want[i] - on;
        if (on) out.push([cx + (u - w / 2 + 0.5 + 0.7 * (strewn(i, 78.233) - 0.5)) * cell, cy + (v - h / 2 + 0.5 + 0.7 * (strewn(i, 39.425) - 0.5)) * cell]);
        for (const [p, q, share] of [[u + way, v, 7 / 16], [u - way, v + 1, 3 / 16], [u, v + 1, 5 / 16], [u + way, v + 1, 1 / 16]])
          if (p >= 0 && p < w && q < h && cover[q * w + p] >= 0.3) want[q * w + p] += left * share;
      }
    }
    // in no order, so a flock of fewer motes still makes the whole of it
    for (let i = out.length - 1; i > 0; i--) { const j = Math.floor(strewn(i, 4.1414) * (i + 1)); [out[i], out[j]] = [out[j], out[i]]; }
    return out;
  }

  // evenly spread numbers of 0..1 that are the same each time, so a stroke is strewn and never in rows
  const strewn = (i, k) => { const s = Math.sin(i * k) * 43758.5453; return s - Math.floor(s); };
  // one stroke in kin's own hand, as its mark is: motes strewn along a curve (0..1 to [x, y]), full in the middle and fine
  // at both ends, wide pixels at its fullest
  function stroke(curve, wide, count) {
    return Array.from({ length: count }, (_, i) => {
      const u = (i + strewn(i, 78.233)) / count, [x, y] = curve(u), [x2, y2] = curve(Math.min(1, u + 0.01)), [x1, y1] = curve(Math.max(0, u - 0.01));
      const d = Math.hypot(x2 - x1, y2 - y1) || 1, off = (strewn(i, 12.9898) + strewn(i, 39.425) - 1) * wide * (0.25 + 0.75 * Math.sin(Math.PI * u));
      return [x - (y2 - y1) / d * off, y + (x2 - x1) / d * off];
    });
  }

  // a face, size pixels across, centred on (cx, cy): two eyes and a mouth, each one stroke, no outline
  const FACE_MOTES = 620;
  function face(kind, cx, cy, size = 180) {
    const f = FACES[kind] || FACES.calm, r = size * 0.085, ex = size * 0.21, ey = cy - size * 0.15 - (f.eyes === "up" ? size * 0.04 : 0), wide = size * 0.075;
    const line = (x1, y1, x2, y2, bow = 0) => (u) => [x1 + (x2 - x1) * u, y1 + (y2 - y1) * u - bow * Math.sin(Math.PI * u)];
    const eye = (x, shut) => shut ? [line(x - r, ey, x + r, ey, shut === "smile" ? r * 0.8 : 0), wide * 0.8, 2.4 * r]
      : [line(x, ey - r * 0.7, x, ey + r * 0.7), wide * 1.5, 2.2 * r];
    const strokes = [eye(cx - ex, f.eyes === "smile" ? "smile" : ""), eye(cx + ex, f.eyes === "smile" ? "smile" : f.eyes === "wink" ? "line" : "")];
    if (f.brows) strokes.push([line(cx - ex - r, ey - r * 1.7, cx - ex + r, ey - r * 2.4), wide * 0.7, 2 * r], [line(cx + ex - r, ey - r * 2.4, cx + ex + r, ey - r * 1.7), wide * 0.7, 2 * r]);
    const my = cy + size * 0.18, w = size * 0.3 * (f.wide || 1), mr = size * (f.round || 0);
    strokes.push(f.round ? [(u) => [cx + mr * Math.cos(2 * Math.PI * u), my + mr * Math.sin(2 * Math.PI * u)], wide * 0.8, 2 * Math.PI * mr] : [line(cx - w, my, cx + w, my, -f.curve * size * 0.3), wide, 2 * w]);
    // each stroke has motes for its length, so the whole face is of one weight
    const all = strokes.reduce((n, s) => n + s[2], 0);
    return strokes.flatMap(([curve, thick, long]) => stroke(curve, thick, Math.round(FACE_MOTES * long / all)));
  }

  // the signal: a picture of what kin is doing that the whole flock becomes, as a solid shape and never an outline. Each
  // is drawn on a square of 100: ink fills, and a gap is cut out of it where a part must be told from the next
  const line = (d, w) => ({ d, w }), cut = (d, w) => ({ d, w, cut: true });
  const disc = (x, y, r) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`;
  const SHAPES = {
    search: [line(disc(41, 41, 25), 17), line("M66 66 88 88", 19)],
    globe: [line(disc(50, 50, 43)), cut("M50 4C20 28 20 72 50 96", 5), cut("M50 4C80 28 80 72 50 96", 5), cut("M4 50H96", 5)],
    page: [line("M46 24C36 15 20 13 6 17V79C20 75 36 77 46 86Z"), line("M54 24C64 15 80 13 94 17V79C80 75 64 77 54 86Z")],
    screen: [line("M14 14H86Q94 14 94 22V62Q94 70 86 70H14Q6 70 6 62V22Q6 14 14 14Z"), line("M50 70V84", 16), line("M30 86H70", 9)],
    folder: [line("M6 26Q6 18 14 18H36L45 28H86Q94 28 94 36V76Q94 84 86 84H14Q6 84 6 76Z"), cut("M4 41H96", 5)],
    pencil: [line("M10 90 17 65 69 13Q75 7 81 13L87 19Q93 25 87 31L35 83Z"), cut("M60 20 80 40", 5), cut("M15 64 36 85", 4)],
    save: [line("M50 8V50", 19), line("M22 40H78L50 68Z"), line("M12 66V86H88V66", 13)],
    hammer: [line("M22 14H66Q84 16 90 36L74 34 68 42H22Z"), line("M46 50V92", 17)],
    brush: [line("M90 10 48 56", 15), line("M46 52C30 50 24 60 22 72 20 82 14 86 8 88 26 96 50 92 54 74 56 64 52 56 46 52Z")],
    sprout: [line("M50 92V46", 10), line("M50 60C22 62 10 46 8 24 34 22 50 34 50 60Z"), line("M52 46C52 22 66 10 92 8 94 34 80 48 52 46Z")],
    clock: [line(disc(50, 50, 43)), cut("M50 22V52L70 64", 8)],
    glass: [line("M20 10H80", 11), line("M20 90H80", 11), line("M26 20H74C74 38 56 42 54 50 56 58 74 62 74 80H26C26 62 44 58 46 50 44 42 26 38 26 20Z")],
    window: [line("M16 12H84Q94 12 94 22V78Q94 88 84 88H16Q6 88 6 78V22Q6 12 16 12Z"), cut("M4 32H96", 5), cut("M17 22H18M30 22H31", 7)],
    round: [line(disc(50, 50, 43))],
    broken: [line("M16 12H84Q94 12 94 22V78Q94 88 84 88H16Q6 88 6 78V22Q6 12 16 12Z"), cut("M4 32H96", 5), cut("M56 4 42 36 60 54 40 96", 13)],
  };
  // every picture is made of the same motes at the same density, so each is drawn at the size that gives it the same
  // ink: a slender one a little larger, a full one a little smaller
  const INK = 9000, KEEPS = 640, FINE = 120;
  const chance = (n) => { const x = Math.sin(n * 78.233) * 43758.5453; return x - Math.floor(x); };
  // places spread evenly over a shape (an image's data, FINE pixels square), each as far from the rest as it can be
  function spread(px, most) {
    const inside = [];
    for (let i = 0; i < FINE * FINE; i++) if (px[i * 4 + 3] > 127) inside.push(i);
    if (!inside.length) return [];
    const unit = Math.max(0.6, Math.min(most, Math.sqrt(INK / inside.length))), out = [];
    let seed = 1;
    while (out.length < KEEPS) {
      let best = null, far = -1;
      for (let k = 0; k < 14; k++) {
        const at = inside[Math.floor(chance(seed++) * inside.length)], x = at % FINE + chance(seed++), y = Math.floor(at / FINE) + chance(seed++);
        let near = Infinity;
        for (const q of out) { const d = (q[0] - x) ** 2 + (q[1] - y) ** 2; if (d < near) near = d; }
        if (near > far) { far = near; best = [x, y]; }
      }
      out.push(best);
    }
    const mx = inside.reduce((n, i) => n + i % FINE, 0) / inside.length, my = inside.reduce((n, i) => n + Math.floor(i / FINE), 0) / inside.length;
    return out.map(([x, y]) => [(x - mx) * unit, (y - my) * unit]);
  }
  const sheet = () => { const c = document.createElement("canvas"); c.width = c.height = FINE; return c.getContext("2d", { willReadFrequently: true }); };
  function signal(name) {
    const x = sheet();
    x.scale(FINE / 100, FINE / 100);
    x.lineCap = "round"; x.lineJoin = "round";
    for (const { d, w, cut } of SHAPES[name]) {
      x.globalCompositeOperation = cut ? "destination-out" : "source-over";
      x.lineWidth = w || 0;
      if (w) x.stroke(new Path2D(d)); else x.fill(new Path2D(d));
    }
    return spread(x.getImageData(0, 0, FINE, FINE).data, 1.5);
  }
  // the same, `size` across and centred on (cx, cy), for the whole flock to form as it goes to work beside that app
  function bigMark(icon, cx, cy, size) {
    const dots = signalMark(icon);
    if (!dots.length) return [];
    const xs = dots.map((p) => p[0]), ys = dots.map((p) => p[1]), l = Math.min(...xs), r = Math.max(...xs), t = Math.min(...ys), b = Math.max(...ys);
    const k = size / Math.max(r - l, b - t, 1);
    return dots.map(([x, y]) => [cx + (x - (l + r) / 2) * k, cy + (y - (t + b) / 2) * k]);
  }
  // an app's own mark the same way, from its icon
  function signalMark(icon) {
    const x = sheet(), n = 60, cell = FINE / n;
    for (const [px, py] of mark(icon, FINE / 2, FINE / 2, FINE, n, true)) x.fillRect(px - cell / 2, py - cell / 2, cell + 0.5, cell + 0.5);
    return spread(x.getImageData(0, 0, FINE, FINE).data, 1.3);
  }

  // a soft ring of dots, `across` wide, that the flock keeps time in: evenly strewn, never in rows, thicker to its middle line
  const RING_DOTS = 620, TURN = Math.PI * (3 - Math.sqrt(5));
  function ring(x, y, across) {
    return Array.from({ length: RING_DOTS }, (_, i) => {
      const spread = Math.sin(i * 78.233) * 43758.5453, u = (spread - Math.floor(spread)) * 2 - 1;
      const r = across / 2 * (0.86 + 0.14 * u * Math.abs(u)), a = i * TURN;
      return [x + r * Math.cos(a), y + r * Math.sin(a)];
    });
  }

  // two soft bodies, `apart` from middle to middle, each leaning toward the other: two things kin has noticed (ADR 0072).
  // A dot keeps its side whatever the distance, so brought close they fly into one
  const PAIR_R = 96;
  function pair(x, y, apart) {
    return Array.from({ length: RING_DOTS }, (_, i) => {
      // a wing: full toward the other, thinning and falling away behind, strewn and never in rows
      const side = i % 2 ? 1 : -1, back = Math.pow(strewn(i, 78.233), 1.5) * 1.6 - 0.45, across = strewn(i, 12.9898) + strewn(i, 39.425) - 1;
      const u = PAIR_R * back, v = PAIR_R * across * 0.5 * (1 - 0.42 * Math.max(0, back));
      return [x + side * (apart / 2 + u), y + v - 0.32 * u + 0.004 * u * u];
    });
  }

  return { fit, matrix, picture, mark, face, ring, pair, signal, signalMark, bigMark, FACES };
})();
