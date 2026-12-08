# Bechdel Script Test: design

How bechdel.joekarlsson.com (the Astro site in `site/`) looks as built, for agents changing it. Every value here is read from the code; the file is named in each section. `DECISIONS.md` outranks this file: where they disagree, DECISIONS.md is right and this file is stale. The tokens themselves live in `site/src/styles/global.css`, which says "Every color, font, size and space comes from these tokens."

## 1. Overview

A video-store shelf at night: hot pink on black, tall Anton capitals like a movie poster, and a warm serif (Fraunces) to read. Films are VHS tapes on planks with tilted Passes / Fails stickers; findings sit on chalk-coloured "paper" cards turned a degree off square; a crayon-pink scribble underlines the big moments. Pink always means passes, grey always means fails.

It is dark only (`color-scheme: only dark`), not a neutral dashboard, not rounded cards with soft shadows, and never says "AI analysis" (DECISIONS.md, 2026-11-07).

## 2. Colors

All in `:root` of `site/src/styles/global.css`.

| Name | Hex | Role | Source |
|---|---|---|---|
| `--ink` | #000000 | Page ground; text on paper and pink | `site/src/styles/global.css` |
| `--shelf` | #111111 | The tape box behind a poster | `site/src/styles/global.css` |
| `--panel` | #1c1c1c | Blank poster ground, readouts, dark panels | `site/src/styles/global.css` |
| `--plank` | #3a3a3a | The shelf plank under each tape, chart tracks and gridlines | `site/src/styles/global.css` |
| `--chalk` | #ece6da | Body text on black; the "paper" card ground; men's side in charts | `site/src/styles/global.css` |
| `--muted` | #a3a3a3 | Notes, axis ticks (8.3:1 on black) | `site/src/styles/global.css` |
| `--pink` / `--pass` | #ff4fd8 | The accent: passes, links, the wordmark, women's side, focus ring, scribbles | `site/src/styles/global.css` |
| `--pink-on-chalk` | #b3007f | Pink text and links on paper cards (5.2:1) | `site/src/styles/global.css` |
| `--tangerine` | #ff8a1f | Only "disputed" and flags | `site/src/styles/global.css` |
| `--fail` | #8f8f8f | Fails: stickers, stamps, bars (6.5:1 on black) | `site/src/styles/global.css` |
| `--fail-on-chalk` | #5c5c5c | Fail text and marks on paper | `site/src/styles/global.css` |
| `--score-low` | #4a4a4a | Bottom of the score ramp | `site/src/styles/global.css` |
| `--cut` | #6a6a6a | Script lines cut on screen (3.1:1 on the panel) | `site/src/styles/global.css` |
| `--tone` | `color-mix(in oklab, pink t%, --score-low)` | Any score from 0 to 1: set `--t` on the element | `[style*='--t']` in `site/src/styles/global.css` |

Accent rationing: pink is the one accent and it carries meaning (passes, women, the thing to click), so it never marks a failure. Tangerine is reserved for disputed verdicts and flags only, and Numbers' changed-on-screen films stay pink, not tangerine (DECISIONS.md, 2026-11-12). On paper cards pink switches to `--pink-on-chalk`, since #ff4fd8 is only 2.3:1 on chalk.

## 3. Typography

Self-hosted woff2 in `site/public/fonts/`, declared in `site/src/styles/global.css` with `font-display: swap`; the Latin Anton, Fraunces and Fraunces Figures 400 files are preloaded from `site/src/layouts/Base.astro`. `Fraunces Figures` is Fraunces' digits re-spaced to equal widths (`site/scripts/make-tabular-figures.py`) because Fraunces has no tabular figures; it comes first in `--book` and covers only U+0030-0039. Metric-matched fallbacks (`Anton Impact`, `Anton Fallback`, `Fraunces Fallback` on Georgia / Noto Serif) stop reflow when the fonts land. No italic face is loaded, so `cite` is set upright.

| Role | Font | Size | Weight | Line height | Where |
|---|---|---|---|---|---|
| Body | Fraunces (`--book`) | 1.1875rem / 19px (`--text`) | 400 | 1.5 | `body` |
| Small | Fraunces | 1.0625rem / 17px (`--text-small`), the smallest size used | 400 | 1.5 | `.note`, legends, tape meta |
| Lead | Fraunces | 1.3125rem (`--text-lead`) | 400 | 1.5 | `.page-lead`, home `.lead` |
| All headings | Anton (`--poster`), uppercase | per role | 400 | 1 | `h1`-`h4` |
| Home question h1 | Anton | clamp(3.25rem, 8vw, 6.5rem); clamp(2.25rem, 10vw, 3rem) under 600px | 400 | 0.95 | `site/src/pages/index.astro` |
| Page title | Anton | min(clamp(3.25rem, 8vw, 6.5rem), fit to longest word) | 400 | 0.95 | `.page-title` |
| Film title | Anton, chalk on ink highlight | min(clamp(3.5rem, 11vw, 10rem), fit); `.long` clamp(2.75rem, 7vw, 6.5rem) | 400 | 1.15 | `.hero h1` in `site/src/pages/films/[slug].astro` |
| Section title | Anton | clamp(2.25rem, 5vw, 3rem) | 400 | 1 | `.section-title`, `.prose h2` |
| Footer "Overdue since 1985" | Anton | clamp(3.5rem, 9vw, 7.5rem) | 400 | 0.9 | `.overdue` in `site/src/layouts/Base.astro` |
| Wordmark | Anton, pink | 3rem (2.25rem under 600px) | 400 | 1 | `.wordmark` in `site/src/layouts/Base.astro` |
| Nav links | Anton, uppercase, 0.02em tracking | 1.375rem (`--label-lg`); 1.25rem under 600px | 400 | inherit | `.site-header nav a` |
| Labels | Anton | 1.125rem / 1.375rem / 1.5rem (`--label`, `--label-lg`, `--heading-sm`) | 400 | inherit | form labels, tags, small headings |
| Tape title | Anton | 1.1875rem (17px under 560px), up to 3 lines | 400 | 1.1 | `.title` in `site/src/components/Tape.astro` |
| Score stamp | Anton | 2.75rem | 400 | 1 | `.stamp` in `site/src/pages/films/[slug].astro` |

Headings use `text-wrap: balance`; paragraphs and list items `text-wrap: pretty`. Titles are capped so their longest word fits the box (`--longest` with Anton's ~0.5em per capital), so "Schwarzenegger" and "BlacKkKlansman" never clip at 320 px.

## 4. Layout

- **Width:** `--page: 1240px`, centred, padded by `--gutter: clamp(16px, 4vw, 40px)` (`.page`).
- **Spacing scale:** `--space-1`..`--space-8` = 0.25, 0.5, 1, 1.5, 2, 3, 4, 6rem; `--mark-gap: 2px` between chart marks; `--section: clamp(4.5rem, 9vw, 7rem)` before every section.
- **Measure:** prose and leads 34em (about 70 characters), notes 36em.
- **Shelf grid:** `.poster-grid` `repeat(auto-fill, minmax(150px, 1fr))`, gap 3rem by 1.5rem.
- **Header:** wordmark left, four Anton links right, wrapping.
- **Title with poster bloom:** a 3fr / 2fr grid on wide screens; stacked with the bloom 20rem tall on narrow ones.

## 5. Responsive behavior

All paths under `site/src/`. Breakpoints are `max-width` unless marked min.

- **Breakpoints:**
  - **360 px (22.5rem)**: the year chart drops its narrow-screen axis labels (`components/YearChart.astro:231`).
  - **420 px**: the four header links sit in a 2-by-2 grid at full size instead of wrapping (`layouts/Base.astro:229`, DECISIONS.md 2026-12-04).
  - **480 px (30rem)**: horizontal bar charts move each label above its bar over a fixed 8rem value column (`styles/global.css:608`); the year chart drops minor axis labels (`YearChart.astro:226`); people rankings and the numbers page's stacked rows go one column (`components/PeopleRanking.astro:125`, `pages/numbers.astro:1000`).
  - **560 px**: the shelf's columns are at least 7rem and a third of the row, so two tapes from 320 to about 375 px and three from about 385 px, titles always full size (`styles/global.css:310`, DECISIONS.md 2026-12-04); tapes tighten padding, shrink title and meta to small text and hide the rules word (`components/Tape.astro:166`). Min 561 px: the 404's six best-known tapes fill one row (`pages/404.astro:233`).
  - **600 px**: the wordmark drops to 2.25rem and header links to 1.25rem (`Base.astro:196`, `:219`); the home hero gets a shorter question and a compact rules card (`pages/index.astro:269`); film-page exhibits start folded (`scripts/exhibits.ts:12`); the film page's side poster is hidden when the hero already shows the film (`pages/films/[slug].astro:1790`) and the score sits beside its stamp (`:2564`); the poster bloom cycles 40 posters instead of 120, also under Save-Data (`components/PosterBloom.astro:44`).
  - **760 px**: the numbers page's hundred-film grid goes one column (`pages/numbers.astro:889`).
  - **Min 900 px / min 1000 px / min 1180 px**: About's "how it works" goes two columns (`pages/about.astro:370`); the title and poster bloom go side by side (`styles/global.css:520`); About's portrait floats into the right margin (`about.astro:356`).
- **Phone (390 px) and 320 px:** one column; nothing scrolls sideways at either width (home, a film page, Numbers and About checked headless on 2026-12-08). Long one-word titles are capped by `--longest` so they never clip.
- **Wide (2560 px):** `.page` stops at `--page: 1240px` and centres (`styles/global.css:195`) on the black page; the film hero's still and pink band run full width.
- **Touch:** 44 px minimum on header links (`Base.astro:213`), footer links, lone links (the home page's "how" links since 2026-12-08), form fields and buttons. The shelf tapes lift and tilt only on `(hover: hover) and (pointer: fine)` (`Tape.astro:202`). Year and scene charts, whose bars are a few pixels wide on a phone, pick the nearest bar under a finger and scrub as it slides; mice keep hover (`scripts/year-chart.ts:21`, `scripts/timeline.ts:47`). Under reduced motion a finger still gets a short fade, a mouse none (`scripts/motion.ts:8`).
- **Canvas:** the poster bloom fills its box (`clientWidth` by `clientHeight`) at a device pixel ratio capped at 1.5 (`PosterBloom.astro:135`).

## 6. Shapes and depth

- **Corners:** square by default. Small radii only on chart bars: 4px on `.hb-track` / `.hb-bar` (`global.css`), 2-4px tops on histogram and timeline bars (`site/src/pages/numbers.astro`, `films/[slug].astro`, `PeopleRanking.astro`).
- **Tilt instead of shadow:** paper cards and stickers sit off square: rules card 2deg (1deg on phones), film Bechdel card -0.4deg, exhibits `.tilt-l` -0.8deg / `.tilt-r`, verdict stamp -2deg, score stamp -3deg, tape sticker 6deg, blank-poster label -3deg, home "How we check" cards -1deg and 1deg.
- **Borders:** 3px pink underline on form fields; 3px ink rule over the film page's opinions; 2px chalk on the side switch; 1px plank on the bloom's pause button.
- **Shadows:** none.

## 7. Components

The global focus style is `:focus-visible { outline: 3px solid var(--pink); outline-offset: 3px }`, switched to ink inside `.paper` because pink is 2.3:1 on chalk. "Global ring" below means that.

**Buttons**

| Variant | Rest | Hover | Pressed | Keyboard focus | Disabled |
|---|---|---|---|---|---|
| Show more (`.more-button`, `index.astro`) | Pink fill, ink Anton 1.5rem caps | Chalk fill | `scale: 0.97` over 60ms | Global ring | Not styled |
| Text button (`.link-button`, `index.astro`) | Pink underlined text | Not styled | Not styled | Global ring | Not styled |
| Copy link (`.copy`, `ShareLinks.astro`) | Pink text | Chalk text | Swaps to "copied" with a 240ms pulse | Global ring | Not styled |
| Her side / His side (`.side-switch`, `films/[slug].astro`) | Ink, chalk text, 2px chalk border | Not styled | `scale: 0.97`; pressed side: chalk fill, or pink fill for hers | Global ring | Not styled |
| Year chart years (`.years button`, `YearChart.astro`) | Bare | Not styled | `aria-pressed`: chalk tick under it | Own `:focus-visible` rule | Not styled |
| Timeline column (`.col`, `films/[slug].astro`) | Bars | Bars `brightness(1.25)` | `aria-pressed`: brighter bars, 2px chalk inset outline | Global ring, 1px offset | Not styled |
| Exhibit fold (`.fold-button`) | Heading text, pink + / − | Not styled | Expands | Global ring (ink on paper) | n/a |
| Glossary term (`.term`, `Term.astro`) | Inherits text colour | Pink | Opens definition | Global ring | n/a |
| Bloom pause (`.bloom-pause`) | Ink, chalk, 1px plank border | Not styled | Not styled | Global ring | n/a |

**Links**

| Variant | Rest | Hover | Pressed | Keyboard focus | Disabled |
|---|---|---|---|---|---|
| Body link on black | Pink, underlined (0.15em offset) | Chalk | Not styled | Global ring | n/a |
| Link on paper | `--pink-on-chalk` | Ink | Not styled | Ink ring | n/a |
| Header nav | Chalk Anton caps, no underline | Pink, like a glossary term (`site/src/layouts/Base.astro`) | Not styled | Global ring | Current page: pink, 3px underline at 6px |
| Footer nav | Pink | Chalk | Not styled | Global ring | n/a |
| Skip link | Off screen | n/a | n/a | Drops in as a pink Anton block | n/a |

**Cards**

| Variant | Rest | Hover | Pressed | Keyboard focus | Disabled |
|---|---|---|---|---|---|
| Tape (`Tape.astro`) | 2:3 poster in a #111 box, chalk label, grey plank, tilted Passes/Fails sticker | Box lifts 6px and turns -1deg (fine pointers only); title underlined | Box `scale: 0.97` over 60ms | Same lift and underline | n/a |
| Blank tape (no poster) | Panel ground, chalk label rotated -3deg | As tape | As tape | As tape | n/a |
| Paper card (`.paper`) | Chalk ground, ink text, slight tilt | n/a | n/a | Ink ring on what's inside | n/a |
| Verdict stamp (film hero) | Ink block, pink (pass) or grey (fail) Anton, -2deg | n/a | n/a | n/a | n/a |
| Tag (`.tag`) | Anton label: pink agree, tangerine disagree, ink "Not rated" / "Early draft" / "Flagged" | n/a | n/a | n/a | n/a |

**Inputs** (`.field`, `site/src/pages/index.astro`)

| Variant | Rest | Hover | Pressed | Keyboard focus | Disabled |
|---|---|---|---|---|---|
| Search and filter selects | Black ground, chalk 19px text, 3px pink underline, Anton caps label above | Not styled | n/a | Global ring | Not styled |

**Distinctive pieces**

- **Film hero:** full-width pink band with the backdrop still in greyscale, contrast 1.4, `mix-blend-mode: multiply`; the title is chalk on an ink highlight (`box-decoration-break: clone`).
- **Poster bloom (`PosterBloom.astro`):** posters grow out from the middle on a canvas beside a title, failing films grey, with a caption and a Pause button. On the 404 and hub headers only.
- **Scribble (`Scribble.astro`):** a hand-drawn pink SVG underline (7px stroke, roughened with `feTurbulence`) or arrow (3px). Decoration, hidden from screen readers.
- **Horizontal bars (`.hbars`):** 1.25rem plank track, pink bar (grey for fail, chalk for neutral), chalk reference tick, value beside it.
- **Year chart (`YearChart.astro`):** full-width, title states the finding, low and high marked, dots only for years with ten or more films, a dashed five-year line where it's thin.

## 8. Motion

Tokens in `site/src/styles/global.css`: `--ease-enter: cubic-bezier(0.22, 1, 0.36, 1)`, `--ease-exit: cubic-bezier(0.3, 0, 0.6, 0.6)`, `--ease-move: cubic-bezier(0.45, 0, 0.55, 1)`, `--duration-enter: 220ms`, `--duration-exit: 175ms` (exits about 20% shorter).

- **Folds** (people rankings, contents, red-flag charges, film-page exhibits): height and opacity on the enter curve opening, ease-move height with exit-curve fade closing, via `interpolate-size` and `::details-content`. Data tables and the cast list open instantly on purpose.
- **Fold mark + / −:** crossfade with scale 0.8 and 2px blur, 150ms.
- **Tape lift:** 160ms enter curve on hover, back in 130ms ease-move; press 100ms / 60ms scale.
- **Show more and side switch press:** `scale: 0.97`, 60ms.
- **Shelf filtering:** dims to 0.5 only if results take over 200ms (150ms exit curve after a 200ms delay).
- **Page change:** a view-transition crossfade, 120ms out, 160ms in.
- **Copy link:** 240ms pulse on copy.
- **Poster bloom:** continuous canvas animation with a Pause button; holds still under reduced motion.
- **Reduced motion:** all CSS animation off and transitions at 0s. On a touch screen folds, the fold mark and the page crossfade keep a 150ms opacity fade (an instant change under a thumb reads as a glitch); with a mouse view transitions are off too. Scripted motion asks `motionKind()` in `site/src/scripts/motion.ts` (`full`, `fade` or `none`).

## 9. Do's and don'ts

From `DECISIONS.md`:

- **Do** make room on small phones, never shrink text: two tapes across from 320 to about 375px, three from 390px, titles at full 17px; header links 2-by-2 under 420px (2026-12-04).
- **Do** show a film that isn't on the shelf as "we haven't checked it" with the closest shelf films and a bechdeltest.com search link, only for film-shaped addresses; no FAIL stamp there, the bloom stays; never present a guess as fact (2026-12-04).
- **Do** give the plain 404 a "Best known on the shelf" row of six tapes with their stickers (2026-12-04).
- **Do** run a chart's title the full width of its chart, never wrapped in a narrow column ("I hate when you do this", 2026-12-03).
- **Do** make the year charts the big hero graphs on Numbers; keep text short, "How far to trust these" as one line under the title (2026-12-03).
- **Do** show a different on-screen verdict as a flag ("Flagged" in the "Not rated" tag style), not a finding (2026-12-03).
- **Do** start year charts at the earliest film; no dot for years under ten films (2026-11-08, 2026-12-03).
- **Do** rank star women and men apart, each against their own (2026-12-03).
- **Do** keep "How we check a film" as three paper cards under the shelf; the shelf stays right under the question (2026-12-02).
- **Do** mark early-draft scripts with an "Early draft" tag in the "Not rated" style (2026-11-22).
- **Do** put hub page lead numbers in pink (2026-11-19).
- **Do** use the poster bloom on the 404 and hub headers only, with no pink edges on the posters (2026-11-19).
- **Don't** put Review or rating stars in structured data (2026-11-18).
- **Do** keep changed-on-screen films pink on Numbers, not tangerine: "pink suits a feminist site" (2026-11-12).
- **Do** show page vs screen as charts and marked-up lines, not paragraphs; fold long lists behind a few examples (2026-11-12).
- **Don't** use "AI analysis" language on the site (2026-11-07).
- **Do** lead a film page with the verdict, labeled plainly as the Bechdel score (2026-11-06).

Patterns the code avoids on purpose: light mode, drop shadows, rounded cards, an italic face (none is loaded), tangerine for anything but disputes and flags, and text under 17px.

## 10. Example prompts

1. "Add a section to the Numbers page: an Anton caps `.section-title` (clamp(2.25rem, 5vw, 3rem)) running the full width of its chart, stating the finding; a `.hbars` chart with pink `#ff4fd8` bars for passes and `--fail` #8f8f8f for fails on 1.25rem `--plank` tracks; a `.legend` at 17px; `--section` space above. No paragraph before the chart."
2. "Add a paper card to the film page: `.paper` (chalk #ece6da ground, ink text), padding `--space-5`, turned -0.8deg with `.tilt-l`, Anton h3, Fraunces 19px body, links in `--pink-on-chalk` #b3007f, a fold button with the pink + / − mark that opens on `--duration-enter` 220ms with `--ease-enter`."
3. "Add a new row of tapes: reuse `Tape.astro` inside `.poster-grid` (min 150px columns, two or three across on phones, titles never shrunk), each tape with its tilted Passes (pink) or Fails (grey) sticker, lifting 6px and -1deg on hover and focus."

## 11. Known gaps

- Hover is not visibly styled on the side switch, exhibit fold buttons, the text button, the bloom's Pause button, the year-chart buttons and the form fields.
- Disabled is not styled anywhere; no control in the code sets `disabled` today.
- Pressed (`:active`) is styled only on tapes, Show more and the side switch.
- Component and page styles are scoped `<style>` blocks; `site/src/pages/films/[slug].astro` (about 1,400 lines of CSS) and `site/src/pages/numbers.astro` have many chart-specific rules this file only summarises.
- The analyzer's local labeling page (`scripts/screen-label-web.html`) is a dev tool and isn't covered.
