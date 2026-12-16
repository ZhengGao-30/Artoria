# Native chat typography and color

Read before changing anything under `src/renderer/src/components/native-chat/`. Core rules: [`docs/STYLEGUIDE.md`](../STYLEGUIDE.md). `pnpm lint` enforces the type scale, softened-foreground, and focus-ring rules below (`config/ast-grep/rules/native-chat-*.yml`).

## Chat type scale

The native chat uses these steps and no others. Never write an arbitrary size (`text-[13px]`) inside `components/native-chat/`.

| Step             | Default | Use it for                                                                                                 |
| ---------------- | ------- | ---------------------------------------------------------------------------------------------------------- |
| `text-sm`        | 13px    | Anything the user reads: message prose, tool and agent activity rows, card titles and bodies, the composer |
| `text-xs`        | 12px    | Labels, timestamps, counters, secondary lines under a row                                                  |
| `text-2xs`       | 11px    | Captions, attribution, uppercase category labels                                                           |
| `text-3xs`       | 10px    | Badges and mono pills                                                                                      |
| `text-chat-code` | 12px    | Code blocks, diffs, commands and tool output                                                               |

The chat root (`.native-chat-appearance`) redefines these steps from the Text size setting, so every tier scales together; `text-chat-code` follows the Code text size setting. `text-sm` is the Text size itself, on one line height for UI chrome (20px at 13px) while message prose and list items follow the Line height setting (`--chat-prose-line-height`, defaulting to the same 20px at 13px). The smaller steps, the spacing unit, icons, padding and row heights follow the UI size: the Text size, except 14px at the 13px default, so they keep their earlier sizes (spacing 4px).

- Use spacing-scale utilities (`size-3.5`, `min-h-6.5`, `pl-3.25`), not pixel lengths (`min-h-[26px]`), or the element stays fixed while the rest scales.
- Size an element with one of these utilities only: a CSS rule that sets `font-size` outside a layer silently overrides them.

## Astral chat (星穹 layout)

Single-agent chats carry `data-astral-chat` (`NativeChatSurface`) and take the Astral layout from `appearance/native-chat-astral.css`; colours come from `appearance/astral-chat-tokens.css` (`--astral-*`, with `--astral-agent` set per knight through `data-astral-agent`).

- **Spine:** both speakers are left-aligned on one vertical star-line drawn as a background on the transcript column, so virtualized rows never break it. The person's turns are tinted plates with a cut corner toward the spine; the knight's runs hang from her avatar with her name in her colour and a model pill.
- **Astral additions to the scale:** only the fixed sizes in `native-chat-astral.css` (knight name 13.5px, spine labels 12px and 11px, the person's node 11.5px). Message prose still uses `text-sm` from the Text size setting; don't add new pixel sizes in components.
- **Tool runs** are one sunk card with hairline-ruled rows; the working line is a pill in the agent's colour; reasoning glyphs use the gold star colour.
- **Console composer** (`composer/editor/native-chat-console.css`): a flat `--astral-raise` box with a 1px `--art-line-2` edge (1px `--ring` at 60% while focused), 12px radius, no gradient hairline and no glow. While the transcript is scrolled away from the bottom the dock is `GlassSurface tier="dock"` so the transcript visibly passes under it; at the bottom it is the opaque `--glass-solid-dock`. A 27px name tab on its top-left ("对 Claude 说" with her mood avatar and live state, `NativeChatConsoleNameTab`): flat `--art-raise` with a 1px `--agent` top edge; a strip of 6px chips underneath (bay chip, knight and model, thinking, permission, attach, mic, context ring) and the send button, a flat `--art-gold` circle with the `--art-gold-ink` arrow. No foam or wave edge.
- **Anime layer, the dome rule:** character art in the chat appears only framed: the knight's avatar on the spine and the console tab (circles), and her portrait in a `DomeWindow` in the empty chat and the duty desk. There is no backdrop: never place a mascot behind the transcript or dim art into the canvas. With 二次元装饰 off the dome shows its sky and constellation and avatars fall back to brand marks.

## Text colour, hover and focus

- **Primary text on the chat canvas** uses `text-chat-foreground`, and `text-chat-foreground-strong` for titles, hover and emphasis; both follow the Contrast setting. Markdown bold and headings keep the surrounding text color and stand out by weight. Don't soften `text-foreground` by hand (`text-foreground/85`). `text-foreground` is for text on a lifted surface inside the chat.
- **Secondary text on the chat canvas** (transcript rows, notices, labels between messages) uses `text-chat-foreground-faint`. `text-muted-foreground` is for text on a lifted surface inside the chat: cards, menus, popovers and the docks above the composer.
- **Row hover** in the transcript is `hover:bg-accent/20`. Buttons, menu items and card controls use `hover:bg-accent`.
- **Focus rings:** full-width transcript rows use the inset ring (`focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring`) so it isn't clipped by the scroll container; standalone controls use `focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring`. A chat that follows the app palette uses the app `--ring` (the accent, ≥ 3:1 on the chat canvas and raised fills); a terminal-coloured chat sets `--ring` inline to 90% of the terminal foreground over the canvas. Use solid `ring-ring` or `ring-ring/80`; don't lower the opacity.
- **Theme overrides:** plugin themes can set `--chat-bold-foreground`, `--chat-muted-foreground`, `--chat-inline-code`, `--chat-inline-code-foreground`, `--chat-code-block`, `--chat-selection` and `--chat-selection-foreground`. They feed `text-chat-foreground-faint`, `bg-chat-inline-code-surface`, `bg-chat-code-surface` and the chat root's `::selection`, so use those rather than reading the theme tokens directly.
- **Selection** inside the chat is the link hue (lilac in Night, violet in Dawn) mixed into the canvas, with selected text in the full foreground so every role stays 4.5:1. Don't add per-component `selection:` colors in transcript text.
- **State colours:** warnings use `text-chat-warning`; diff lines use `text-chat-diff-added` / `text-chat-diff-removed`; what the reader has not seen yet uses `text-chat-unread`. They are mixed toward the foreground so they pass text contrast in light and dark. Don't use raw palette colours (`text-yellow-500`) or the git decoration tokens for text on a tinted row.
