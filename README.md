# kin

An assistant for the Mac that is almost nothing until you need it.

There's no window full of features. You say what you want, and kin works it out: it searches, reads, asks you
for what only you know, and shows you the answer, then gets out of the way. When it can't do something, it
learns to, and asks you once whether to keep what it learned. Things that take a while go off to the side and
come back when they're done, so you can carry on.

kin itself is a murmuration: a few hundred soft motes that move the way the work does.

Built with [Vow](https://github.com/helloodokai/vow), so everything kin learns is checked by the compiler before
it runs, inside limits you can read.

## Install

On a Mac with Apple silicon and macOS 15 or later, [download kin](https://github.com/helloodokai/kin/releases/latest/download/Kin.dmg)
and open it. Or in Terminal:

```sh
curl -fsSL https://raw.githubusercontent.com/helloodokai/kin/main/install.sh | sh
```

The first time it opens, kin uses a model already on your Mac if it finds one. If not, on a Mac with 32 GB or more it
offers to get the best one your Mac can run ([up](https://github.com/helloodokai/up) picks it): free, about 15 GB, and
what you say stays on your Mac. Or give it a key in Settings, under Providers: OpenAI, Anthropic, Google, Ollama or
SubQuadratic for thinking, OpenAI or Google for pictures, OpenAI for talking out loud.

kin tells you when there is a new version, and Update in its settings gets it (or run that line again). Everything kin knows stays in
`~/Library/Application Support/kin`. Growing new abilities needs Apple's command line tools; macOS offers
to install them the first time.

## Releasing

Raise the version in `update.vow`, merge, tag it (`git tag v0.2.0 && git push origin v0.2.0`), then build it on a Mac that
holds the Developer ID certificate and publish what lands in `dist`:

```sh
SIGN="Developer ID Application: NAME (TEAM)" NOTARY=kin VOW=path/to/vow UP=path/to/up ./release.sh
gh release create v0.2.0 dist/Kin.dmg dist/Kin-macos-arm64.zip --title "kin v0.2.0"
```

`NOTARY` is the name the Apple login was saved under (`xcrun notarytool store-credentials kin`). The release workflow tests
the tag and checks that it builds.

## More

- Site: https://helloodokai.github.io/kin/
- How it works: [SPEC.md](SPEC.md) and the decisions in [docs/decisions](docs/decisions)
- The look: [docs/look.html](docs/look.html), every motion live, plus the wordmark and mark
- Names for every part, a line each: [docs/vocabulary.md](docs/vocabulary.md)

kin is always written in lower case.

## Licence

Copyright © 2026 Odokai. kin is free software under the [GNU Affero General Public License v3.0](LICENSE): you can use,
change and share it, and if you ship or host a changed kin you must share your changes under the same licence.
For other terms, such as using kin inside a closed product, ask Odokai for a commercial licence.

The provider marks in ui/ are MIT, see [ui/icons-LICENSE.txt](ui/icons-LICENSE.txt). Contributing: [CONTRIBUTING.md](CONTRIBUTING.md).
