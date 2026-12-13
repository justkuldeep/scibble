# Scibble design review

The approved direction was a quiet, tactile printmaker’s desk. Players draw on warm paper with ink, while vermilion marks time, the artist and primary actions. Spaced mono slots are reserved for the word. The initial review covered the game before reviewing the rest of the flow.

| Pass | Finding and change |
| --- | --- |
| Spacing | Preserved the reference’s 300 / 736 / 340 px desktop columns and 24 px gaps at 1536 × 800. Matched the bottom edge of all three columns. |
| Color | Made the paper edge visible on the light theme, darkened light-theme signals and increased input border contrast. Focus rings use the foreground color. |
| Icons | Kept Tabler outlines and made brush width readable beside its dot. |
| Copy | Removed duplicate instructions during word choice and scoring. Shortened the room code placeholder. |
| Type | Reserved wide letter spacing for the hint. Set dialog body text to 16 px across screens and used tabular score figures. |
| Layout | Moved paper above open chat on phones. Checked the 360 × 740 viewport in Playwright. Removed the duplicate rankings list for two- and three-player podiums. |
| Details | Anchored the keyboard cursor to the actual drawing surface. Kept Save settings quieter than Start game. |
| Visuals | Kept the hand-drawn orbit on the home form and used real pointer strokes to exercise brush colors and replay in the five-player test. No generated artwork. |
| Motion | Limited changes to short guess feedback, score updates and a timer warning. Reduced motion disables the effects. |

## Reproduce the review

Build the app, set AUDIT=1 in your shell and run `pnpm test:e2e`. The tests produce captures in `.audit` for home, lobby, settings, word choice, live play, light appearance, mobile chat, turn end and podium. The table preview uses five browser contexts and an automated sample drawing, independent of the randomly selected word.

Keyboard tests cover drawing, fill, undo, chat submission and closing settings. The tests check a mobile browser viewport, not a physical phone with the soft keyboard open. A complete assistive technology and WCAG conformance audit remains outstanding.

Review method adapted from [unslop by Damir Sokolovsky](https://x.com/heydamir), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
