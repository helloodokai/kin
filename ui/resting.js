// The line kin's caret rests as while they are looking elsewhere (ADR 0089): how far it lifts at u along it, 0 to 1. It
// breathes, and every few seconds something small goes through it, never the same twice running. Pure but for which is next.
"use strict";
const Resting = (() => {
  const EVERY = 5600, FIRST = 2200, LASTS = 2600;
  const near = (d, wide) => Math.exp(-((d / wide) ** 2));
  // each in pixels, up, at u along the line and t through it, 0 to 1
  const ripple = (u, t) => { const at = 1.4 * t - 0.2; return 5 * near(u - at, 0.05) - 2 * near(u - at + 0.1, 0.05); };
  const skips = (u, t) => 10 * (1 - t) * Math.abs(Math.sin(4 * Math.PI * t)) * near(u - 1.05 * t, 0.022);   // a stone across water
  const plucked = (u, t) => 6 * Math.sin(3 * Math.PI * u) * Math.sin(10 * Math.PI * t) * Math.exp(-2.4 * t) * (1 - t);
  const PLAYS = [ripple, skips, plucked];
  let turn = -1, play = null, back = false;
  const breath = (u, now) => 1.2 * Math.sin(9 * u + now / 1100) + 0.7 * Math.sin(21 * u - now / 800);
  return {
    PLAYS,
    // since: how long it has been a line. What it does now, as a lift for each place along it, and whether that is quick
    now(since, now) {
      const n = Math.floor((since - FIRST) / EVERY), t = n < 0 ? 1 : ((since - FIRST) % EVERY) / LASTS;
      if (n < 0) turn = -1;
      else if (n !== turn) { turn = n; const others = PLAYS.filter((p) => p !== play); play = others[Math.floor(Math.random() * others.length)]; back = Math.random() < 0.5; }
      const quick = t < 1;
      return { quick, lift: (u) => breath(u, now) + (quick ? play(back ? 1 - u : u, t) : 0) };
    },
  };
})();
