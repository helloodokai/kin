#!/usr/bin/env python3
"""Makes kin's site, web/public/, which is at both kin.odok.ai and helloodokai.github.io/kin, and keeps the page that was
at the second before it (site/, now at helloodokai.github.io/kin/original/) saying the same.

    python3 web/build.py           # after a change in web/src or in kin's flock (ui/)
    python3 web/build.py --check   # say what is behind, and change nothing
    python3 web/build.py --pages DIR   # lay out helloodokai.github.io/kin in DIR, a gh-pages checkout

web/src/shared.html is what both pages say; each part goes between its "shared" marks in both pages.
web/src/films.json is the kin playlist: it makes the films page, the films on kin.odok.ai's first page and the list of
newest ones on the original. A new film is one entry there and its picture in web/public/posters/SLUG.webp, 960 by 540.
"""
import hashlib, html, json, re, shutil, sys
from pathlib import Path

WEB = Path(__file__).resolve().parent
PUBLIC, SRC, KIN = WEB / "public", WEB / "src", WEB.parent
URL = "https://kin.odok.ai/"
LICENCES = {"CC BY 4.0": "https://creativecommons.org/licenses/by/4.0/", "CC BY-SA 2.0": "https://creativecommons.org/licenses/by-sa/2.0/"}
NEWEST = 6
FLOCK = ("murmuration.js", "presence.js", "formations.js", "theme.js")

data = json.loads((SRC / "films.json").read_text())
films = [f | {"soon": g.get("next", False)} for g in data["groups"] for f in g["films"]]
esc = lambda s: html.escape(s, quote=True)
clock = lambda n: f"{n // 60}:{n % 60:02d}"
watch = lambda f: f"https://www.youtube.com/watch?v={f['id']}"


def card(f, up):
    later = ' <span class="soon">next version</span>' if f["soon"] else ""
    return f'''      <li class="film-card form" id="{f["slug"]}">
        <a href="{watch(f)}" data-film="{f["id"]}" data-room="{f["room"]}">
          <img src="{up}posters/{f["slug"]}.webp" alt="" width="960" height="540" loading="lazy">
          <span class="name">{esc(f["title"])}</span> <span class="long">{clock(f["seconds"])}</span>{later}
        </a>
        <p>{esc(f["line"])}</p>
      </li>
'''


def credit(f):
    c = f["credit"]
    second = f' (<a href="{esc(c["url2"])}">and this</a>)' if "url2" in c else ""
    under = f', <a href="{LICENCES[c["licence"]]}">{c["licence"]}</a>' if c["licence"] else ""
    return f'      <li>{esc(f["title"])} <a href="{esc(c["url"])}">{esc(c["what"])}</a>{second}, by {esc(c["by"])}{under}, redrawn in dots.</li>'


def films_page():
    groups = []
    for g in data["groups"]:
        soon = g.get("next", False)
        note = " Filmed with the version after this one, so not in the download yet." if soon else ""
        cards = "".join(card(f | {"soon": soon}, "../") for f in g["films"])
        groups.append(f'''  <section class="group">
    <h2 class="form">{esc(g["name"])}</h2>
    <p class="form lede">{esc(g["line"])}{note}</p>
    <ul class="films">
{cards}    </ul>
  </section>''')
    seen = [{"@type": "VideoObject", "name": f["title"], "description": f["line"], "uploadDate": f["date"],
             "duration": f"PT{f['seconds'] // 60}M{f['seconds'] % 60}S", "thumbnailUrl": f"{URL}posters/{f['slug']}.webp",
             "embedUrl": f"https://www.youtube-nocookie.com/embed/{f['id']}", "url": f"{URL}films/#{f['slug']}"} for f in films]
    ld = json.dumps({"@context": "https://schema.org", "@graph": seen}, ensure_ascii=False).replace("</", "<\\/")
    page = (SRC / "films.html").read_text()
    for mark, put in {"GROUPS": "\n\n".join(groups), "CREDITS": "\n".join(credit(f) for f in films if "credit" in f),
                      "COUNT": str(len(films)), "PLAYLIST": data["playlist"], "LD": ld}.items():
        page = page.replace("{{" + mark + "}}", put)
    return page


def parts():
    found = re.split(r"<!-- part: (\w+) -->\n", (SRC / "shared.html").read_text())
    said = dict(zip(found[1::2], (p.rstrip("\n") + "\n" for p in found[2::2])))
    newest = sorted((f for f in films if not f["soon"]), key=lambda f: f["date"], reverse=True)[:NEWEST]
    said["films"] = "".join(f'      <a href="{watch(f)}">{esc(f["title"])}</a>\n' for f in newest) + f'      <a href="{URL}films/">all {len(films)} films</a>\n'
    said["strip"] = "".join(card(f, "") for f in films if f.get("strip"))
    return said


def filled(page, said):
    def put(m):
        if m[2] not in said: sys.exit(f"{page}: nothing shared is called {m[2]}")
        return m[1] + said[m[2]] + m[3]
    return re.sub(r"([ \t]*<!-- shared: (\w+) -->\n).*?([ \t]*<!-- /shared -->)", put, page.read_text(), flags=re.S)


def sitemap():
    pages = "".join(f"  <url><loc>{URL}{p}</loc></url>\n" for p in ("", "films/", "questions/"))
    return f'<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n{pages}</urlset>\n'


def pages(out):
    """The same files under /kin/. Only the 404 page names its files from the top, since it answers at any address."""
    if not (out / ".git").exists(): sys.exit(f"{out} is not a gh-pages checkout")
    for old in out.iterdir():
        if old.name != ".git": shutil.rmtree(old) if old.is_dir() else old.unlink()
    shutil.copytree(PUBLIC, out, dirs_exist_ok=True, ignore=shutil.ignore_patterns("robots.txt", "sitemap.xml"))
    lost = out / "404.html"
    lost.write_text(re.sub(r'(href|src)="/', r'\1="/kin/', lost.read_text()))
    shutil.copytree(KIN / "site", out / "original", ignore=shutil.ignore_patterns("README.md"))
    first = out / "original/index.html"
    first.write_text(first.read_text().replace("</title>\n", '</title>\n<meta name="robots" content="noindex">\n', 1))
    # GitHub lets a browser keep a file ten minutes: a changed script gets a new address, so no page runs with an old one
    stamp = lambda page: lambda m: f'{m[1]}?v={hashlib.sha1(((out if m[2].startswith("/kin/") else page.parent) / m[2].removeprefix("/kin/")).read_bytes()).hexdigest()[:8]}"'
    for page in out.rglob("*.html"):
        page.write_text(re.sub(r'((?:src|href)="((?!https?:)[^"?#]+\.(?:js|css)))"', stamp(page), page.read_text()))
    (out / ".nojekyll").touch()
    (out / "README.md").write_text("kin's site at helloodokai.github.io/kin, laid out by `python3 web/build.py --pages DIR` on main (web/README.md). Change it there, not here.\n")


said = parts()
made = {PUBLIC / "films/index.html": films_page(), PUBLIC / "sitemap.xml": sitemap()}
made |= {page: filled(page, said) for page in (PUBLIC / "index.html", KIN / "site/index.html")}
made |= {PUBLIC / name: (KIN / "ui" / name).read_text() for name in FLOCK}
behind = [p for p, text in made.items() if not p.exists() or p.read_text() != text]
missing = [f["slug"] for f in films if not (PUBLIC / "posters" / f"{f['slug']}.webp").exists()]
if missing: sys.exit(f"no picture for: {', '.join(missing)}")
if "--check" in sys.argv:
    for p in behind: print(f"behind: {p.relative_to(KIN)}")
    sys.exit("run python3 web/build.py" if behind else 0)
for p in behind: p.write_text(made[p]); print(f"wrote {p.relative_to(KIN)}")
if "--pages" in sys.argv: pages(Path(sys.argv[sys.argv.index("--pages") + 1]).resolve())
