// kin on the pages that are read: small, keeping you company in the margin, or at the top where there is none.
"use strict";

const kin = Presence(document.getElementById("kin"), { count: 420, scale: 0.8, at: [innerWidth * 0.8, 170] });
const page = document.querySelector(".page");
function rest() {
  const side = page.getBoundingClientRect().right, words = page.querySelector(".answers");
  // beside the questions there is room all the way down; over the films it stays up by the title and leaves with it
  if (words && innerWidth > 900) kin.to(innerWidth * 0.78, innerHeight * 0.5);
  else kin.to(Math.min(side - 110, innerWidth * 0.78), (innerWidth > 900 ? 210 : 110) - scrollY);
}
rest();
addEventListener("scroll", rest, { passive: true });
addEventListener("resize", rest);
