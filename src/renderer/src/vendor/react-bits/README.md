# react-bits (vendored, re-implemented)

Small effects modeled on components from [React Bits](https://reactbits.dev) by David Haz
(<https://github.com/DavidHDev/react-bits>):

| File                                                                          | Modeled on | Notes                                                                                                                                                                                                                                                                                                                                       |
| ----------------------------------------------------------------------------- | ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `ClickSpark.tsx`                                                              | ClickSpark | Shared contract `<ClickSpark color? count? radius?>`: a pastel four-point star burst at the pointer (or the control's center for keyboard clicks) via WAAPI on body-level nodes removed when done; layout-neutral `display: contents` wrapper; off at motion `off`.                                                                         |
| `ShinyText.tsx` + `shiny-text.css`                                            | ShinyText  | Shared contract `<ShinyText as? className?>`: one pastel shine sweep on mount and on hover (`background-clip: text`, wraps with the text); plain text at motion `off`. Deliberate exception to the transform/opacity rule: a single 1.1s `background-position` sweep over a short label, never looped, and off under Reduce visual effects. |
| `ShellPetals.tsx`                                                             | Particles  | Canvas of drifting sakura petals and four-point stars (max 18) behind the shell; 30fps cap, pauses when hidden, blurred or off-screen.                                                                                                                                                                                                      |
| `components/anime/AnimeBlurWords.tsx`                                         | BlurText   | Word-by-word blur-in for the empty-chat greeting (`motion`, `Intl.Segmenter` words).                                                                                                                                                                                                                                                        |
| `components/native-chat/composer/editor/native-chat-composer-antigravity.css` | StarBorder | Composer focus glow: one rotating conic square under a card-colored plate.                                                                                                                                                                                                                                                                  |
| `components/anime/use-anime-parallax.ts`                                      | Magnet     | A few px of pointer parallax on the stage mascot, one transform write per frame.                                                                                                                                                                                                                                                            |
| `components/anime/anime-star-burst.ts`                                        | ClickSpark | The chat's send burst: a ring of four-point stars from the Send button plus a one-beat squish, via WAAPI on body-level nodes removed when done; one burst per send.                                                                                                                                                                         |

These are original React/CSS re-implementations of the visual ideas, written for this app's tokens, not copies of
upstream source.

## License

React Bits is licensed **MIT + Commons Clause License Condition v1.0** (verified 2026-12-12 from
`LICENSE.md` on `main`; copyright (c) 2026 David Haz). Use, including commercial use, is allowed as part of an
application, website, or product; selling, sublicensing, or redistributing the components themselves (alone, in a
bundle, or ported) is not. See [`LICENSE.md`](./LICENSE.md).

Because the code here is re-implemented rather than copied, and only ships inside this app, it stays within those
terms. Never paste upstream source into this folder, and do not publish it as a standalone component kit.

Usage rules: keep effects off hot render paths (no list rows, no terminal/editor panes) and gate every effect on
`useAnimeMotion()` from `components/anime/use-anime-motion.ts`.
