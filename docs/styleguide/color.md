# Color roles in detail

Deep reference for [`docs/STYLEGUIDE.md`](../STYLEGUIDE.md#color). Values live in `src/renderer/src/assets/main.css` (`:root` = 晨曦 Dawn, `.dark` = 夜穹 Night, the default); the agent / reduce-effects / plugin-theme switches are in `artoria-theme.css`; `artoria-accents.css` swaps the main character's ramp (see [Main character](#main-character)). Colour v2: the bases are neutral (R = G = B), and the only hue in the chrome is the main character's accent. The values below are a reading copy: when they disagree, the CSS wins.

## The no-blue rule

Blue and cyan are never used for primary, accent, focus, selection, links, unread, charts or glow, with **one exception**: DeepSeek's accent is the blue of her art, and it appears only while DeepSeek is the chosen main character. Artoria (the default) and every other character are free of blue and cyan, and no surface is ever tinted blue. Otherwise blue survives only as data colours: git decorations, diff colours and the git graph, terminal ANSI colours, and third-party brand marks (Discord mentions, Slack mock-ups). `--agent-deepseek` is a neutral grey unless DeepSeek is the main character.

## Neutral scales

Pure greys. In Night the reading pane is darker than the ground; side panes and raised controls step lighter.

| Role                                      | Token(s)                                                                                                      | Night                             | Dawn                                                      |
| ----------------------------------------- | ------------------------------------------------------------------------------------------------------------- | --------------------------------- | --------------------------------------------------------- |
| App bg (window ground, sky bar, titlebar) | `--art-sky-0/1`, `--art-canvas` (flat), `--shell-frame`, `--glass-solid-bar`                                  | `#101010`                         | `#f3f3f3`                                                 |
| Surface 1: reading                        | `--background`, `--art-read`, `--editor-surface`, `--glass-solid-dock`                                        | `#0a0a0a`                         | `#ffffff`                                                 |
| Surface 2: side panes, cards, sidebar     | `--card`, `--art-panel-solid`, `--sidebar`, `--worktree-sidebar`, `--muted`, `--panel-surface`, `--art-sky-2` | `#161616`                         | `#fafafa`                                                 |
| Surface 3: raise (hover, chips, selected) | `--art-raise`, `--accent`, `--secondary`, `--hover-fill`, `--composer-surface`, `--popover`                   | `#1f1f1f`                         | `#efefef` (`--popover`, `--glass-solid-float`: `#ffffff`) |
| Raise 2 (switch-off track, pressed)       | `--art-raise-2`, `--raised-fill`                                                                              | `#2a2a2a`                         | `#e5e5e5`                                                 |
| Sunk (code, tool cards)                   | `--art-sunk`                                                                                                  | `#060606`                         | `#f6f6f6`                                                 |
| Hairline                                  | `--art-line`, `--menu-border-default`, `--menu-separator-default`; solid `--border`                           | white 8%; `#222222`               | black 8%; `#e6e6e6`                                       |
| Border (stronger rule)                    | `--art-line-2`, `--tab-strip-divider`, `--floating-border-default` (12%), `--panel-border-default` (18%)      | white 14%; divider `#2e2e2e`      | black 14%; divider `#d9d9d9`                              |
| Input (control outline, ≥ 3:1)            | `--input`, `--split-divider` (hover `#a3a3a3` / `#5c5c5c`)                                                    | `#767676`                         | `#808080`                                                 |
| Text 1 / 2 / 3                            | `--foreground` / `--art-tx-2` / `--muted-foreground`                                                          | `#f2f2f2` / `#c4c4c4` / `#929292` | `#141414` / `#3d3d3d` / `#616161`                         |
| Disabled                                  | `--art-tx-4`                                                                                                  | `#5c5c5c`                         | `#a3a3a3`                                                 |
| Dialog scrim                              | `--dialog-scrim`                                                                                              | `rgb(0 0 0 / .55)`                | `rgb(0 0 0 / .18)`                                        |
| Success / warning / error                 | `--status-success` / `--status-warning` / `--destructive`                                                     | `#8fd6a4` / `#f5c451` / `#ff8a9a` | `#1b7a48` / `#a8791c` / `#c22a45`                         |
| Trust chrome (`--orca-security-*`)        | Neutral ink on the neutral surfaces; never plugin-themable                                                    | `#ededed` on `#0a0a0a`            | `#1a1a1a` on `#ffffff`                                    |

**Unread is neutral:** `--unread` and `--unread-bell` are text 1, `--unread-inverse` is `--background`, and `--activity-bell-dot` is text 3. A solid dot in text colour reads as "new" without a hue, so no character's accent can be mistaken for it.

**Contrast** (WCAG 2). Min is the worst case over app bg, surfaces 1–3, and the float and dock glass composited over pure black and pure white.

| Pair              | Night min                     | Dawn min                     | Need                                    |
| ----------------- | ----------------------------- | ---------------------------- | --------------------------------------- |
| Text 1            | 13.34                         | 15.45                        | 4.5                                     |
| Text 2            | 8.56                          | 9.11                         | 4.5                                     |
| Text 3            | 4.80 (float glass over white) | 5.20 (dock glass over black) | 4.5                                     |
| Input outline     | 3.29                          | 3.31                         | 3.0                                     |
| Disabled          | 2.23                          | 2.12                         | exempt (WCAG 1.4.3)                     |
| Hairline / border | 1.19 / 1.42                   | 1.19 / 1.37                  | decorative; never a control's only edge |

### Focus indicators

- Every focus indicator is ≥ 3:1 against the surface it sits on, in Night and Dawn, for every main character, and survives forced colours. Prefer `outline` in custom CSS; ring utilities are box-shadows, which forced colours remove, so `main.css` gives every `:focus-visible` a `Highlight` outline under `forced-colors: active`. Don't override that rule.
- Shell CSS (sky bar, sky shell, bay switch, narrow strip, crew, landing, settings tiles): `outline: 2px solid var(--ring); outline-offset: 2px` (use a negative offset inside clipped lists). The crew keeps its inner `--agent` ring inside the outline.
- Tailwind: `focus-visible:ring-ring/80` or a solid `ring-ring` / `border-ring` / `outline-ring`; never a lower opacity. The base layer's default outline colour is solid `--ring`.
- Native chat: chats that follow the app palette use the app `--ring` (so the accent applies). Terminal-coloured chats set `--ring` inline to 90% of the terminal foreground over the canvas so the /80 halo still clears 3:1 on typical terminal palettes.
- The tightest ring is Kimi in Dawn (3.93:1); check Kimi Dawn screenshots by eye on `--art-raise`.
- Selection is never drawn with a ring: selected tabs and segmented toggles carry the selection line (`.art-sel-line`, below), so a focus ring always means focus.

## The selection mark

One mark for every selected tab, nav item, bay, segmented option, theme tile and character tile: a 2px line in `--art-sel` (default `--mc-text`, the accent's text colour) as wide as its label, on the nearest edge, with the label at `--art-tx-1` and weight 600.

- `.art-sel-line` draws it on the bottom edge (`box-shadow: inset 0 -2px 0`); `[data-sel-edge="left"]` moves it to the left edge for vertical lists. `TabsTrigger`, `ToggleGroupItem` (segmented and underline), the palette's selected row, settings anchors, theme tiles, the 主角色 picker and segmented controls all use it.
- `.art-selected` is the selected _row_ in the shell and settings nav: a `--art-raise` tone step plus a 2px `--bay` (= `--mc-text`) line on the left.
- 2px rather than 1px so it clears 3:1 at 1x DPI in Dawn: `--mc-text` on `--art-raise` is ≥ 4.5:1 for every character.
- Hover is a neutral `--art-raise` step. No filled pills, gradients or rings for selection.

## Liquid Glass

The material of floating layers only (sky bar, menus, popovers, Select, hover cards, the palette, dialogs, toasts, the composer dock). Tokens live in `main.css` (both themes); they are neutral and the accent never enters the glass, so `artoria-accents.css` has no glass entries. The material itself is `artoria-glass.css`; components use `GlassSurface` ([components.md](./components.md#glasssurface)).

| Token                               | Night                                   | Dawn                                    | Use                                           |
| ----------------------------------- | --------------------------------------- | --------------------------------------- | --------------------------------------------- |
| `--glass-tint-bar`                  | `rgb(18 18 18 / .62)`                   | `rgb(255 255 255 / .66)`                | Sky bar, pane headers (sits on the ground)    |
| `--glass-tint-float`                | `rgb(28 28 28 / .95)`                   | `rgb(255 255 255 / .93)`                | Menus, popovers, palette, dialogs, toasts     |
| `--glass-tint-dock`                 | `rgb(10 10 10 / .9)`                    | `rgb(255 255 255 / .92)`                | Composer dock over the transcript             |
| `--glass-solid-bar/float/dock`      | `#101010` / `#1f1f1f` / `#0a0a0a`       | `#f3f3f3` / `#ffffff` / `#ffffff`       | `data-glass="off"`                            |
| `--glass-blur` / `--glass-saturate` | `20px` / `1.2`                          | `18px` / `1.1`                          | Backdrop filter                               |
| `--glass-rim`                       | 7% white top light + 10% white 1px ring | 80% white top light + 8% black 1px ring | Specular rim, kept in every state             |
| `--glass-shadow`                    | `0 18px 48px -16px rgb(0 0 0 / .72)`    | `0 18px 44px -16px rgb(0 0 0 / .18)`    | Float tier only; replaces the floating shadow |
| `--glass-noise-opacity`             | `.035`                                  | `.025`                                  | Grain (`full` only)                           |

- **Contrast rule:** text-bearing tints (`float`, `dock`) keep body, muted and accent text ≥ 4.5:1 and `--input` / `--ring` ≥ 3:1 with the tint composited over **pure black and pure white**, in both themes and for all seven characters. Worst cases: text 3 at 4.80:1 (Night float over white); accent text 5.61:1 (Grok, Night float over white). Recheck with a compositing script whenever a tint or text token changes.
- **Plugin themes** map `--glass-solid-*` to `--worktree-sidebar` / `--popover` / `--background`, and force `data-glass="off"`; the rim then uses the theme's `--floating-border`.

## Bays and agents

Bays carry no colour. A bay is marked by its gem icon (`.art-gem`, a neutral `--art-raise` tile) and its name, plus the accent selection line when selected. `--bay` resolves to `--mc-text` everywhere and `--bay-2` to `--art-tx-3`; `--bay-research` and `--bay-engineering` stay defined as aliases of `--mc-text` so stray selectors do not break. `html[data-bay]` is still written (scoping and tests) but carries no colour rules, and `[data-bay-scope]` is only a hook. `.art-banner` is a flat `--art-panel-solid`. The 舱位染色 setting (`modeTint`) is retired.

`[data-agent="artoria|claude|gpt|codex|gemini|grok|deepseek|kimi"]` sets `--agent` from `--agent-<id>`: each agent's own ramp at Night 400 / Dawn 700, so the main character's accent and her identity colour are the same. `--agent-deepseek` is `--art-tx-2` unless DeepSeek is the main character. Use `--agent` for a dome rim and sill, never for state.

## Main character

设置 › 外观 › 主角色 (`mainCharacter`: `artoria` default, `claude`, `gpt`, `gemini`, `grok`, `kimi`, `deepseek`; `src/shared/settings/main-character-settings.ts`). It is the app's face and its one accent; it does not pick an agent or change routing. Artoria is the `main.css` default and writes no attribute; the others set `html[data-main-character]` (every themed window: main, popout, space), and `artoria-accents.css` swaps `--mc-50…900` to that character's `--char-<id>-*` ramp. A v1 `accentColor` migrates on load (gold and lilac → Artoria, rose → Gemini, jade → Kimi), and `accentColor` / `modeTint` are dropped on the next save.

Each ramp is OKLCH at one hue measured from the character's art (L from .97 at 50 to .31 at 900, chroma on a bell profile, clamped to sRGB). The values are generated, not hand-tuned (`orca-assets/design/taste/v2/after/C1/palette-shipped.json`).

| Character | Hue, Cmax         | Night text / fill / ring (400) | Dawn text (700) | Dawn fill / ring (600) |
| --------- | ----------------- | ------------------------------ | --------------- | ---------------------- |
| Artoria   | 305, .165 violet  | `#bc88f4`                      | `#71449d`       | `#8b57be`              |
| Claude    | 45, .165 orange   | `#f47f46`                      | `#993d00`       | `#bc4e04`              |
| GPT       | 296, .10 lavender | `#aa98db`                      | `#625389`       | `#7a68a6`              |
| Gemini    | 336, .16 orchid   | `#e07cc9`                      | `#8b397b`       | `#aa4b96`              |
| Grok      | 14, .165 crimson  | `#f87586`                      | `#9d3245`       | `#bf4358`              |
| Kimi      | 286, .018 silver  | `#a3a3af`                      | `#5d5c66`       | `#73737e`              |
| DeepSeek  | 272, .16 blue     | `#859dff`                      | `#4454aa`       | `#566acd`              |

| Role token        | Night            | Dawn             | Use                                                             |
| ----------------- | ---------------- | ---------------- | --------------------------------------------------------------- |
| `--mc-text`       | 400              | 700              | Links, the selection line, the ✦, working, caret                |
| `--mc-fill`       | 400              | 600              | Primary / CTA, switch on, slider, progress, checkbox, radio     |
| `--mc-on`         | `#0a0a0a`        | `#ffffff`        | Text and icons on the fill; the switch and slider thumb         |
| `--mc-ring`       | 400              | 600              | Focus ring                                                      |
| `--mc-selection`  | fill @ 28%       | fill @ 22%       | Text selection                                                  |
| `--mc-fill-hover` | fill 88% + white | fill 88% + black | Fill hover: moves away from the on-text, so contrast only rises |

Contrast, worst case per base over every surface including glass over black and white: Night text ≥ 5.61 (Grok) and on-fill ≥ 7.43; Dawn text ≥ 5.53, on-fill ≥ 4.68 and ring ≥ 3.93 (all Kimi). DeepSeek: Night 5.88 / 7.79, Dawn 5.69 / 4.84 / ring 4.06.

Existing names re-point to the roles, so components need no edit: `--primary` / `--sidebar-primary` → `--mc-fill`; `--primary-foreground` → `--mc-on`; `--ring`, `--sidebar-ring`, `--worktree-sidebar-ring` → `--mc-ring`; `--art-gold`, `--art-brand-fill`, `--brand-blue` → `--mc-fill`; `--art-gold-hi` → `--mc-200`; `--art-gold-text`, `--art-star`, `--agent-working(-text)`, `--terminal-pane-locate`, `--ai-action-accent`, `--art-violet`, `--art-lilac` → `--mc-text`; `--art-gold-ink` → `--mc-on`; `--art-rose` → `--art-tx-2`; `--chart-1…5` → `--mc-200 / 300 / 500 / 600 / 800`; `--callout-note` → `--mc-700` (light chat scheme) or `--mc-400` (dark). `--art-gold*`, `--art-violet`, `--art-lilac` and `--art-rose` are deprecated aliases: new code uses `--mc-*`. Tailwind exposes `bg-mc-fill`, `text-mc-text`, `text-mc-on` and `ring-mc-ring`.

**May** carry the accent (the complete list): the one primary action per region; the focus ring; the selection mark; switch on, slider, progress, checkbox and radio checked; inline links; the ✦ and "working"; text selection; the composer caret and the Monaco cursor and find outline; the main character's own dome rim and sill; charts.

**Must not:** any surface, pane, sidebar, card, popover, glass tint, scrim, title bar, status bar or tab strip, or a `color-mix` of the accent into one; hairlines and borders; headings, body text, labels and icons at rest; hover states (always a neutral `--art-raise` step); chips, tags, badges, counts and the unread dot; state, git, diff, syntax, ANSI or other agents' identity colours; gradients, glows, shadows or ambient tints; more than one filled accent control per region. Budget: about 3% of a working screen's pixels, 5% at most, art excluded.

- **Grok:** her crimson is the destructive red, so under `data-main-character=grok` the `destructive` button renders as an outline (`artoria-accents.css`, matched on `[data-slot=button][data-variant=destructive]`).
- **DeepSeek:** prose links (`a:not([class])`) keep an underline, so links never rely on hue alone.
- **Exemptions:** plugin app themes win (`:not([data-plugin-app-theme])`); the trust chrome stays neutral ink. Static colours that cannot follow the character are neutral: the terminal cursor and selection (`agentlab-terminal-themes.ts`). The built-in Monaco themes read a per-character table generated from the ramps (`artoria-monaco-theme.ts`) and redefine themselves when `data-main-character` changes.

## Role table

Tokens come in pairs: a **surface** and a **foreground** that meets contrast on it. Always use them together.

| Role                                           | Use it for                                                       | Don't use it for                                    |
| ---------------------------------------------- | ---------------------------------------------------------------- | --------------------------------------------------- |
| `background` / `foreground`                    | Reading surface (chat, terminal, settings content), default text | The window canvas (`--art-canvas`), side panes      |
| `card` / `card-foreground`                     | Panels lifted off the reading surface                            | The canvas itself                                   |
| `popover` / `popover-foreground`               | Floating menus, dropdowns, hovercards                            | Inline UI                                           |
| `primary` / `primary-foreground`               | The single affirmative action in a flow (Save, Confirm)          | Decorative accents; hover states; secondary actions |
| `art-cta` (`Button variant="cta"`)             | The one accent call to action per region (新对话, send)          | More than one per region                            |
| `secondary` / `secondary-foreground`           | Lower-emphasis actions next to a primary                         | The affirmative action                              |
| `muted` / `muted-foreground`                   | De-emphasized text, captions, placeholders, disabled chrome      | Body copy; primary actions                          |
| `accent` / `accent-foreground`                 | Hover/active backgrounds for ghost buttons and list rows         | Solid filled buttons (use `secondary` instead)      |
| `destructive` / `destructive-foreground`       | Delete, discard, irreversible-action buttons; error states       | Cancel buttons (Cancel is not destructive)          |
| `border`                                       | Hairlines: dividers, card edges                                  | Heavy emphasis; that's `ring`                       |
| `input`                                        | Control outlines (fields, selects, checkboxes)                   | Decorative lines                                    |
| `ring`                                         | Focus-visible outlines                                           | Persistent decoration                               |
| `sidebar-selected` (`--sidebar-selected-fill`) | The selected row: a neutral `--art-raise` step                   | Hover                                               |
| `sidebar` (+ variants)                         | The worktree sidebar and its children                            | Other panels                                        |
| `editor-surface`                               | Background of Monaco / markdown editor panes                     | App chrome                                          |

The `sidebar` family (`--sidebar`, `--sidebar-foreground`, `--sidebar-primary`, `--sidebar-primary-foreground`, `--sidebar-accent`, `--sidebar-accent-foreground`, `--sidebar-border`, `--sidebar-ring`) is for use inside the worktree sidebar so its hover/selected/focus states stay consistent and don't bleed into other panels.

`editor-surface` is its own token (not just `background`) so plugin themes can give editors their own surface; built-in themes paint it the same as the reading surface. Reach for it whenever you're rendering an editor pane. Terminals and editors stay opaque: no glass or gradient behind them.

## Git decoration colors

For diff status, file-tree decorations, and the changes view, use the `--git-decoration-*` tokens: `added`, `modified`, `deleted`, `renamed`, `untracked`, `copied`, `ignored`. The palette mirrors the conventions users already know from other editors, so they aren't surprised.

Use these _only_ for git status. Don't reuse them for unrelated state colors — that breaks the convention.

Diff hunks (line, changed-character and gutter tints in chat diffs and Monaco's diff editor) use `--diff-added` / `--diff-removed` and their `-background`, `-emphasis` and `-gutter` tints instead. The hues default to the matching decoration colors, so themes can tune diffs separately from file status. Diff _text_ in chat uses `text-chat-diff-added` / `text-chat-diff-removed`.

## List rows: hover, selected, current

A common point of drift. Use these conventions for any list-style row (worktrees, command palette items, settings nav):

- **Idle:** transparent background.
- **Hover:** `bg-accent` (in the worktree sidebar, `bg-sidebar-accent`).
- **Keyboard-selected (cmdk highlight):** do **not** rely on flat `bg-accent` alone on glass or light surfaces. Use the jump-palette recipe in `main.css` (`.jump-palette-item[data-selected='true']`): a `--art-raise` tone step plus the 2px accent selection line on the left edge. It is exposed as `--jump-palette-selection-surface` for nested cutouts (status pips). The `data-selected` attribute is set by `cmdk` automatically.
- **Persistent "current" / "active" row:** inside the Astral shell (star-trail sidebar, settings nav) use `.art-selected` or `--sidebar-selected-fill` (neutral) with `data-current="true"`; in popovers and lists outside the shell use `bg-accent` plus `data-current="true"`.
- **Don't:** hardcode `bg-[#ededed]` / `bg-[#333333]` or invent a selected colour beyond these two. Mix from existing tokens (`foreground`/`background`/`accent`) so light/dark stay aligned.

## Color mixing

When you need a tint (e.g. a 12% primary wash on hover), use `color-mix` against the existing token, not a new hex. This keeps light/dark parity automatic:

```css
background: color-mix(in srgb, var(--primary) 12%, var(--background));
```

## Reduce effects, plugin themes, forced colours

- `html[data-glass]` (computed in `use-document-appearance.ts`): `full` by default; `blur` (no refraction, no grain) at motion `off` or while the window is idle or hidden; `off` (solid `--glass-solid-*` + rim, no backdrop filter) under Reduce Visual Effects, OS reduced transparency, forced colours and plugin themes. It is written only when an input changes, so a CDP override sticks for screenshots.
- `html[data-reduce-effects]` (the setting or OS reduced transparency): no backdrop filter anywhere, no glow, and pane highlights become a 1px hairline (the canvas is always flat).
- `html[data-plugin-app-theme]`: side panes and reading surfaces resolve to the plugin's `--worktree-sidebar` / `--background` / `--card`, the canvas to `--app-canvas`; plugin themes need not know the `--art-*` names. Security surfaces (`--orca-security-*`) are never restyled by plugins, and trust menus stay opaque.
- `forced-colors: active`: panes paint `Canvas`; glass paints `Canvas` with a `CanvasText` border, no blur or glow.
