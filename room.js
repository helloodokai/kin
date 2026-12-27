// What every page of kin's site shares: the room (light or dark, or a colour of its own), the marks, words that form as
// they come into view, and the player a film opens in.
"use strict";

const root = document.documentElement;
const on = (el, yes) => el && el.classList.toggle("on", !!yes);
const HOME = document.currentScript.src.replace(/room\.js.*$/, "");

// the marks, inline so they take the ink colour
document.querySelectorAll("[data-svg]").forEach(async (el) => { el.innerHTML = await (await fetch(HOME + el.dataset.svg)).text(); });

// light or dark: follows the Mac until chosen (theme.js keeps it)
const themeButton = document.getElementById("theme");
const dark = () => root.dataset.theme === "dark" || (root.dataset.theme !== "light" && matchMedia("(prefers-color-scheme: dark)").matches);
const label = () => { themeButton.textContent = dark() ? "light" : "dark"; };
themeButton.onclick = () => { root.dataset.theme = dark() ? "light" : "dark"; localStorage.setItem("kin-theme", root.dataset.theme); label(); };
matchMedia("(prefers-color-scheme: dark)").addEventListener("change", label);
label();

// the room takes a colour, as kin does when asked, and has its own back after (""). A film in front decides while it is open
const Room = (() => {
  let asked = "", film = "", shown = "";
  const paint = () => { const c = film || asked; if (c !== shown) { shown = c; Paint.under(c); } };
  return { to(c) { asked = c || ""; paint(); }, film(c) { film = c || ""; paint(); } };
})();

// words form as they come into view and dissolve as they leave
const seen = new IntersectionObserver((es) => es.forEach((e) => on(e.target, e.isIntersecting)), { threshold: 0.12 });
document.querySelectorAll(".company .form, .more .form, .open .form, .end .form, .page .form").forEach((el) => seen.observe(el));

// a film opens here, over the page, and only then is YouTube asked for anything. Without this script it is a plain link
const player = Object.assign(document.createElement("dialog"), { className: "player" });
player.innerHTML = '<button type="button" aria-label="Close the film">&times;</button>';
document.body.append(player);
let leaving = 0;
document.addEventListener("click", (e) => {
  const a = e.target.closest("a[data-film]");
  if (!a || e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
  e.preventDefault();
  clearTimeout(leaving);
  player.querySelector("iframe")?.remove();
  const film = document.createElement("iframe"), name = a.querySelector(".name");
  film.src = `https://www.youtube-nocookie.com/embed/${a.dataset.film}?autoplay=1&rel=0`;
  film.title = name ? name.textContent : a.textContent;
  film.allow = "autoplay; encrypted-media; picture-in-picture; fullscreen";
  film.referrerPolicy = "strict-origin-when-cross-origin";
  player.append(film);
  player.setAttribute("aria-label", film.title);
  Room.film(a.dataset.room);
  if (!player.open) player.showModal();
  requestAnimationFrame(() => on(player, true));
});
function closeFilm() {
  on(player, false); Room.film("");
  leaving = setTimeout(() => { player.close(); player.querySelector("iframe")?.remove(); }, 420);
}
player.querySelector("button").onclick = closeFilm;
player.addEventListener("cancel", (e) => { e.preventDefault(); closeFilm(); });
