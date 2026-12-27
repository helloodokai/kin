kin's first site, kept at helloodokai.github.io/kin/original/. The site now is web/, at both addresses (web/README.md).
presence.js and formations.js are copies of ui/presence.js and ui/formations.js: copy them again when kin's motion changes.
brand/perch.png is a copy of ui/perch.png, the perch's icon in the menu bar.
brand/kin-mark.svg is the bank, drawn by art/bank-icon.py (`python3 art/bank-icon.py site/brand/kin-mark.svg 44 36`); favicon.svg is the same dots, light or dark.
shots/ are real kin screens: perch.jpg is ui/perch.html with sample data, the rest are from a journey run (journeys/runs/).
`python3 web/build.py --pages DIR` publishes it with the rest.
Parts between `<!-- shared: NAME -->` marks in index.html are also said on the site: change them in web/src and run `python3 web/build.py` (web/README.md).
