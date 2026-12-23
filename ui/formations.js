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
  function mark({ n, px }, cx, cy, size = 240, across = 30) {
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

  // dots along a curve given as a function of 0..1, about GAP apart
  function along(curve, length) {
    const n = Math.max(2, Math.round(length / GAP)), out = [];
    for (let i = 0; i <= n; i++) out.push(curve(i / n));
    return out;
  }

  // a small round eye of dots, or a closed one (a short line) when it winks or smiles with its eyes
  const eye = (x, y, r, shut) => shut
    ? along((u) => [x - r + 2 * r * u, y + r * 0.3 * Math.sin(Math.PI * u) * (shut === "smile" ? -1 : 1)], 2 * r)
    : [[x, y], [x - GAP * 0.8, y], [x + GAP * 0.8, y], [x, y - GAP * 0.8], [x, y + GAP * 0.8]];

  // how each face holds its eyes and mouth: the mouth's curve (positive smiles), how wide it is, whether it is
  // round, and the eyes
  const FACES = {
    happy: { curve: 0.5, wide: 1, eyes: "smile" },
    calm: { curve: 0.25, wide: 0.8 },
    playful: { curve: 0.45, wide: 1, eyes: "wink" },
    curious: { round: 0.12, eyes: "up" },
    focused: { curve: 0, wide: 0.6 },
    concerned: { curve: -0.3, wide: 0.7, brows: true },
    sad: { curve: -0.45, wide: 0.8 },
  };

  // a face of dots, size pixels across, centred on (cx, cy): two eyes and a mouth, no outline
  function face(kind, cx, cy, size = 110) {
    const f = FACES[kind] || FACES.calm, r = size * 0.09, ex = size * 0.22, ey = cy - size * 0.14 - (f.eyes === "up" ? size * 0.03 : 0);
    const out = [
      ...eye(cx - ex, ey, r, f.eyes === "smile" ? "smile" : false),
      ...eye(cx + ex, ey, r, f.eyes === "smile" ? "smile" : f.eyes === "wink" ? "line" : false),
    ];
    if (f.brows) {
      out.push(...along((u) => [cx - ex - r + 2 * r * u, ey - r * 2.2 + u * r * 0.8], 2 * r));
      out.push(...along((u) => [cx + ex - r + 2 * r * u, ey - r * 1.4 - u * r * 0.8], 2 * r));
    }
    const my = cy + size * 0.2;
    if (f.round) {
      const mr = size * f.round;
      out.push(...along((u) => [cx + mr * Math.cos(2 * Math.PI * u), my + mr * Math.sin(2 * Math.PI * u)], 2 * Math.PI * mr));
    } else {
      const w = size * 0.32 * f.wide;
      out.push(...along((u) => [cx - w + 2 * w * u, my + f.curve * size * 0.3 * Math.sin(Math.PI * u)], 2 * w));
    }
    return out;
  }

  // a soft arrow of dots toward (x, y), from the side `from` ([x, y]) is on, stopping short of it: a short shaft and
  // an open head
  function arrow(x, y, from, length = 70) {
    const dx = x - from[0], dy = y - from[1], d = Math.hypot(dx, dy) || 1, ux = dx / d, uy = dy / d;
    const tipX = x - ux * 18, tipY = y - uy * 18, head = 22;
    const out = along((u) => [tipX - ux * length * u, tipY - uy * length * u], length);
    for (const s of [-1, 1]) {
      const a = Math.atan2(uy, ux) + Math.PI + s * 0.6;
      out.push(...along((u) => [tipX + Math.cos(a) * head * u, tipY + Math.sin(a) * head * u], head));
    }
    return out;
  }

  return { fit, matrix, mark, face, arrow, FACES };
})();
