// before first paint, so a chosen theme never flashes the other one
document.documentElement.dataset.theme = localStorage.getItem("kin-theme") || "system";

// kin's colour (ADR 0035): one background, named or picked by the person, and everything else drawn from it: an ink
// of the same hue that reads on it, a soft grey between the two, a faint line, and an accent of the same hue, deeper
// or lighter. The flock and the icons read the ink, so they follow by themselves. Painted at once from the last one
// kept, so kin opens in its colour, never the theme's first. The ink can be theirs too (ADR 0078)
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
  // an ink they chose, or the accent, moved away from the background only as far as it needs to be read on it
  const READS = 4.5;
  const between = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
  function readable(ink, bg) {
    const [h, s, l] = hsl(ink), dark = lum(bg) < 0.22;
    for (let at = l; at >= 0 && at <= 1; at += dark ? 0.02 : -0.02) { const c = fromHsl(h, s, at); if (between(c, bg) >= READS) return c; }
    return dark ? [255, 255, 255] : [0, 0, 0];
  }
  // the palette for a background: dark backgrounds get light ink, light ones dark ink, both quietly of its hue
  function palette(bg, chosen = null) {
    const dark = lum(bg) < 0.22, [h, s] = hsl(bg), grey = s < 0.08;
    const ink = chosen ? readable(chosen, bg) : fromHsl(h, Math.min(s, 0.16), dark ? 0.92 : 0.12);
    const accent = readable(grey ? (dark ? [143, 193, 173] : [61, 107, 90]) : fromHsl(h, Math.max(0.32, Math.min(0.6, s + 0.12)), dark ? 0.74 : 0.3), bg);
    return { dark, "--bg": hex(bg), "--ink": hex(ink), "--soft": hex(mix(bg, ink, 0.52)), "--line": hex(mix(bg, ink, 0.12)), "--accent": hex(accent) };
  }
  // an ink on the theme's own background leaves the rest to the theme
  const inked = (ink) => { const { "--ink": i, "--soft": s, "--line": l } = palette(themeBg(), ink); return { "--ink": i, "--soft": s, "--line": l }; };
  function apply(p) {
    for (const v of VARS) if (p && p[v]) root.style.setProperty(v, p[v]); else root.style.removeProperty(v);
    if (!p || !p["--bg"]) { root.style.removeProperty("color-scheme"); delete root.dataset.paint; return; }
    root.style.colorScheme = p.dark ? "dark" : "light";
    root.dataset.paint = p.dark ? "dark" : "light";
  }
  // the theme's own background, as it is without kin's colour, for the feeling's lightness
  function themeBg() {
    const kept = VARS.map((v) => root.style.getPropertyValue(v)), glide = root.style.transition;
    root.style.transition = "none";       // where it is, not where a glide has got to
    for (const v of VARS) root.style.removeProperty(v);
    const bg = rgbOf(getComputedStyle(root).getPropertyValue("--bg"));
    VARS.forEach((v, i) => kept[i] && root.style.setProperty(v, kept[i]));
    getComputedStyle(root).getPropertyValue("--bg");
    root.style.transition = glide;
    return bg || [246, 245, 242];
  }
  let last = localStorage.getItem("kin-paint") || "", asked = null;
  // a colour: #rrggbb, "feeling" with the feeling's hue, or "default"; and an ink: #rrggbb, or "default" for its own
  function to(colour, hue, ink) {
    asked = [colour, hue, ink];
    const chosen = /^#[0-9a-f]{6}$/i.test(ink || "") ? rgbOf(ink) : null;
    let p = chosen ? inked(chosen) : null;
    if (/^#[0-9a-f]{6}$/i.test(colour || "")) p = palette(rgbOf(colour), chosen);
    // the feeling: its hue, softly, at the theme's own lightness, so it is never muddy
    else if (colour === "feeling" && hue) p = palette(fromHsl(hsl(rgbOf(hue))[0], 0.3, lum(themeBg()) < 0.22 ? 0.17 : 0.9), chosen);
    const key = p ? JSON.stringify(p) : "";
    if (key === last && (p ? root.style.getPropertyValue("--ink") : !root.dataset.paint)) return false;
    last = key;
    localStorage.setItem("kin-paint", key);
    if (!over) apply(p);
    return true;
  }
  // colours glide as they change, but kin opens in its own from the first frame, never on the way there from the theme's
  root.style.transition = "none";
  try { const kept = localStorage.getItem("kin-paint"); if (kept) apply(JSON.parse(kept)); } catch (_) { /* the theme's own */ }
  getComputedStyle(root).getPropertyValue("--bg");
  root.style.transition = "";
  // the theme changed under it: what leans on the theme's background is worked out again
  const again = () => { if (asked) to(...asked); };
  matchMedia("(prefers-color-scheme: dark)").addEventListener("change", again);
  // a scene has the window: the room takes on its shade while it is there, and has its own back after ("")
  let over = "";       // the scene's shade while one is there: a change of kin's own colour waits for it to go
  function under(shade) {
    over = shade;
    const kept = localStorage.getItem("kin-paint");
    apply(shade ? palette(rgbOf(shade)) : kept ? JSON.parse(kept) : null);
  }
  return { to, under, palette: (c) => palette(rgbOf(c)) };
})();
