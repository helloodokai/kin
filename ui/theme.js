// before first paint, so a chosen theme never flashes the other one
document.documentElement.dataset.theme = localStorage.getItem("kin-theme") || "system";

// kin's colour (ADR 0035): one background, named or picked by the person, and everything else drawn from it: an ink
// of the same hue that reads on it, a soft grey between the two, a faint line, and an accent of the same hue, deeper
// or lighter. The flock and the icons read the ink, so they follow by themselves. Painted at once from the last one
// kept, so kin opens in its colour, never the theme's first
const Paint = (() => {
  const VARS = ["--bg", "--ink", "--soft", "--line", "--accent"];
  const root = document.documentElement;
  const rgbOf = (c) => {
    const s = String(c).trim();
    if (/^#[0-9a-f]{6}$/i.test(s)) return [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16));
    const n = s.match(/[\d.]+/g);
    return n && n.length >= 3 ? n.slice(0, 3).map(Number) : null;
  };
  const hex = (c) => "#" + c.map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, "0")).join("");
  const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
  const lum = (c) => { const l = c.map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }); return 0.2126 * l[0] + 0.7152 * l[1] + 0.0722 * l[2]; };
  const hsl = (c) => {
    const [r, g, b] = c.map((v) => v / 255), mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn;
    if (!d) return [0, 0, l];
    const s = d / (1 - Math.abs(2 * l - 1));
    const h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
    return [(h * 60 + 360) % 360, s, l];
  };
  const fromHsl = (h, s, l) => {
    const k = (n) => (n + h / 30) % 12, a = s * Math.min(l, 1 - l);
    return [0, 8, 4].map((n) => 255 * (l - a * Math.max(-1, Math.min(k(n) - 3, 9 - k(n), 1))));
  };
  // the palette for a background: dark backgrounds get light ink, light ones dark ink, both quietly of its hue
  function palette(bg) {
    const dark = lum(bg) < 0.22, [h, s] = hsl(bg), grey = s < 0.08;
    const ink = fromHsl(h, Math.min(s, 0.16), dark ? 0.92 : 0.12);
    const accent = grey ? (dark ? [143, 193, 173] : [61, 107, 90]) : fromHsl(h, Math.max(0.32, Math.min(0.6, s + 0.12)), dark ? 0.74 : 0.3);
    return { dark, "--bg": hex(bg), "--ink": hex(ink), "--soft": hex(mix(bg, ink, 0.52)), "--line": hex(mix(bg, ink, 0.12)), "--accent": hex(accent) };
  }
  function apply(p) {
    if (!p) { for (const v of VARS) root.style.removeProperty(v); root.style.removeProperty("color-scheme"); delete root.dataset.paint; return; }
    for (const v of VARS) root.style.setProperty(v, p[v]);
    root.style.colorScheme = p.dark ? "dark" : "light";
    root.dataset.paint = p.dark ? "dark" : "light";
  }
  // the theme's own background, as it is without kin's colour, for the feeling's lightness
  function themeBg() {
    const kept = VARS.map((v) => root.style.getPropertyValue(v));
    for (const v of VARS) root.style.removeProperty(v);
    const bg = rgbOf(getComputedStyle(root).getPropertyValue("--bg"));
    VARS.forEach((v, i) => kept[i] && root.style.setProperty(v, kept[i]));
    return bg || [246, 245, 242];
  }
  let last = localStorage.getItem("kin-paint") || "";
  // a colour: #rrggbb, "feeling" with the feeling's hue, or "default"
  function to(colour, hue) {
    let p = null;
    if (/^#[0-9a-f]{6}$/i.test(colour || "")) p = palette(rgbOf(colour));
    // the feeling: its hue, softly, at the theme's own lightness, so it is never muddy
    else if (colour === "feeling" && hue) p = palette(fromHsl(hsl(rgbOf(hue))[0], 0.3, lum(themeBg()) < 0.22 ? 0.17 : 0.9));
    const key = p ? p["--bg"] : "";
    if (key === last && (p ? root.style.getPropertyValue("--bg") : !root.dataset.paint)) return false;
    last = key;
    localStorage.setItem("kin-paint", p ? JSON.stringify(p) : "");
    if (!over) apply(p);
    return true;
  }
  try { const kept = localStorage.getItem("kin-paint"); if (kept) apply(JSON.parse(kept)); } catch (_) { /* the theme's own */ }
  // a scene has the window: the room takes on its shade while it is there, and has its own back after ("")
  let over = "";       // the scene's shade while one is there: a change of kin's own colour waits for it to go
  function under(shade) {
    over = shade;
    const kept = localStorage.getItem("kin-paint");
    apply(shade ? palette(rgbOf(shade)) : kept ? JSON.parse(kept) : null);
  }
  return { to, under, palette: (c) => palette(rgbOf(c)) };
})();
