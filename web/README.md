kin's site, at both kin.odok.ai and helloodokai.github.io/kin: the same files at each. `public/` is the site, plain files
with no build of their own; `src/` is what they are made from.

The page that was at helloodokai.github.io/kin first (`site/`) is kept, at helloodokai.github.io/kin/original/. What it and
the site both say is in `src/shared.html`, and the films are in `src/films.json`. After changing either, or kin's flock in `ui/`:

    python3 web/build.py           # fills in both sites
    python3 web/build.py --check   # says what is behind; run it by hand before a merge and before publishing

- `index.html` and `site.js`: the first page. Each pinned section is a scene, told in beats: what was typed, what kin said,
  the room's colour, what the flock became. Words in scenes from a film are the film's own, but for the mountain's answers.
- `ask.js`: the line on the first screen. No model, nothing sent anywhere: the flock draws, writes and changes colour, and says
  plainly when a thing needs kin itself. `#ask=a%20whale` on the address is an ask sent to someone else.
- `peak.js`, `matterhorn.bin`: the Matterhorn in motes, from Terrain Tiles; `src/matterhorn.py` made the heights.
- `films/`: made by `build.py`. A new film is one entry in `films.json` and its picture, `posters/SLUG.webp`, 960 by 540.
- `questions/`: written by hand. Its answers are also in the page's JSON-LD: change both.
- `dots/`: pictures the flock made in the films, as pairs of bytes across and down. `og.png` is the picture a shared link shows.

A film opens over the page and only then is YouTube asked for anything. Copy follows Odokai's voice (odokai-brand,
`docs/brand-voice.md`; `bun run voice FILE`).

To look at it: `python3 -m http.server -d web/public`.

It is served from the S3 bucket `kin-odok-ai` (eu-west-2, private) through CloudFront `E1LHDPJ8J2HE6N`. To publish, with
Odokai's AWS sign-in:

    aws s3 sync web/public s3://kin-odok-ai --delete --cache-control "public, max-age=0, must-revalidate"
    aws cloudfront create-invalidation --distribution-id E1LHDPJ8J2HE6N --paths "/*"

Then the same at helloodokai.github.io/kin, from the gh-pages branch. Always publish both, so they never differ:

    git worktree add /tmp/pages gh-pages
    python3 web/build.py --pages /tmp/pages
    git -C /tmp/pages add -A && git -C /tmp/pages commit -m "kin's site: WHAT CHANGED" && git -C /tmp/pages push

Links in `public/` are relative so that it works under /kin/. To put the first page back there, copy `site/` over a gh-pages
checkout instead, or revert the commit.
