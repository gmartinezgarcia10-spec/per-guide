# Third-party material in the app

Everything here ships inside `dist/index.html`. List it in the App Store listing's acknowledgements and on the app's "about" screen (phase 4).

| What | Where | Licence | Notes |
|---|---|---|---|
| Barlow Condensed (500, 600, 700) | `src/styles/fonts/` | SIL Open Font License 1.1, see `OFL-barlowcondensed.txt` | © 2017 The Barlow Project Authors |
| Public Sans (variable, plus italic) | `src/styles/fonts/` | SIL Open Font License 1.1, see `OFL-publicsans.txt` | © 2015 The Public Sans Project Authors |
| JetBrains Mono (variable) | `src/styles/fonts/` | SIL Open Font License 1.1, see `OFL-jetbrainsmono.txt` | © 2020 The JetBrains Mono Project Authors |
| Strait coastline | `src/chart/coast.json` | ODbL 1.0, credited on the chart ("© colaboradores de OpenStreetMap") | Decision 0005 |
| Light positions and characteristics | `src/chart/strait.ts` | OpenStreetMap (ODbL); US NGA Pub. 113 (public domain) | Facts, validated against the GVA answers |

The fonts are the Latin subsets served by Google Fonts. The OFL allows bundling and embedding them, provided the licence travels with them and they aren't sold on their own.

**Not cleared yet:** text derived from the printed manual (Castells et al., UPC). See "Rights" in `CLAUDE.md`. It blocks a paid release.
