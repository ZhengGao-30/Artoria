# The Artoria website

Two static pages, no build step. `index.html` is Chinese and is served at the root, `en/index.html` is English. They share `css`, `js`, `lib` and `assets`.
With WebGL2 the table is drawn live; without it, without scripts, or when a visitor asks for less motion, the pictures in `assets/still` take its place (`?still` shows that version).

**Publish** `index.html`, `en/`, `css/`, `js/`, `lib/`, `assets/` and `.nojekyll`. Do not publish `work/` or the two git-ignored `.taste-*` notes.
`website` is excluded from the installer in `config/electron-builder.config.cjs`; keep it so.

## Where the words are

| Words                                                                   | File                                              |
| ----------------------------------------------------------------------- | ------------------------------------------------- |
| Everything that stands still                                            | `index.html`, `en/index.html`                     |
| Everything scripts print: slips, roles, permissions, her lines, buttons | `js/text.js`, one block per language              |
| How a typed task is split into slips, both languages in one rule set    | `js/plan.js`, tested by `node work/plan-test.mjs` |

A headline that is too long for a phone has a `.wide` and a `.tall` wording instead of a smaller size.

## Rebuilding

Run from `website/`. Python 3 with Pillow, numpy, scipy, opencv-python, fontTools, brotli, psutil and Playwright, and an installed Chrome.

| After a change of                    | Run                                                                                                                           |
| ------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------- |
| Chinese words                        | `python work/fetch_fonts.py <folder>` once, then `python work/build_fonts.py <folder>`                                        |
| camera, seats, light or a screenshot | `python work/stills.py wide`, `tablet`, `phone`                                                                               |
| the first screen                     | `python work/share.py`                                                                                                        |
| a standee                            | `python work/build_assets.py claude=new.png`, then the stills                                                                 |
| a screenshot of the app              | `python work/build_screens.py <folder with the captures>`, then `python work/stills.py wide app,team` (and `tablet`, `phone`) |

## The screenshots of the app

`assets/screen` holds real screenshots of Artoria v0.2.0, nothing drawn or retouched. They were taken from a separate hidden copy of the app with a new, empty data folder and a demo project
(`paper-repro`). The conversation, tasks, accounts and team in them are demo data written for this purpose. Never take them from an Artoria somebody uses: names, paths, chats and accounts would be in the picture.
`desk` is the main window, `team` the custom team workshop; `-m` is the narrow crop for phones. `build_screens.py` lists the captures it expects.

## Checks

`python work/checks.py` without arguments lists the parts. Each takes about a minute and uses one hidden browser on a local server that serves the site under `/Artoria/`, as GitHub Pages does.
`shots.py` photographs single stops, `order.py` a typed task while it is torn, `sheet.py` puts pictures side by side. Pictures go to the folder in the variable `OUT`, or to `work/out`; delete that folder afterwards.
`review/` holds the three pictures of the last review.

## Sources and licences

three.js 0.180.0 (MIT), the npm build copied unchanged into `lib/`. Typeface Glow Sans SC 0.93 (SIL OFL 1.1), cut down to the characters in use; the licence is in `assets/fonts`.
`assets/img/pet-look.webm` is the app's desktop pet, cropped, VP9 with alpha.
