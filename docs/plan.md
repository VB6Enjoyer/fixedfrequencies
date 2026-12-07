# Development plan: Marginalia (v1)

The first version of fixedfrequencies: a scrapbook wall of lyric excerpts on paper scraps,
built fully in the frontend from a JSON file, deployed to GitHub Pages. Later themes and features
live in [`ideas.md`](ideas.md).

Each step below is one small, reviewable PR with its own tests and changelog entry. Steps are
ordered so the site is viewable from step 3 onward and gets richer with each one.

## Decisions already made

- **Stack:** Vite + vanilla TypeScript, no UI framework. Output is plain static files.
- **Hosting:** GitHub Pages, deployable elsewhere (Vercel, Render) without changes.
- **Content:** one `content.json`, songs holding their own lyrics. Mostly other artists' lyrics,
  so every excerpt is short and always credited and linked.
- **Look:** paper, ink, tape and stains built with CSS and SVG filters (proven in the prototype),
  no image textures required.
- **Sound:** none in v1.
- **Out of scope for v1:** other themes, guestbook, widgets, draggable stickers, filters,
  embedded players. All recorded in `ideas.md`.

## Step 1: Project scaffold

**Goal:** an empty site that builds, tests and runs locally.

- Add Vite, TypeScript (strict) and Vitest; `npm run dev`, `npm run build`, `npm test`.
- Folder layout: `src/data/` (loading, validation), `src/theme/marginalia/` (rendering, styles),
  `src/lib/` (shared helpers), `public/content/` (JSON, covers, stickers).
- Rename the package from the template name; update `README.md` with what the project is and how
  to run it.
- Add a CI job that runs typecheck, tests and build on PRs.

**Done when:** `npm run build` produces a static page and `npm test` runs a placeholder test in CI.

## Step 2: Content model and validation

**Goal:** a content file that is easy to edit by hand and fails loudly when it's wrong.

- `public/content/content.json`, shaped as:
  ```json
  {
    "site": { "title": "fixedfrequencies", "translationLanguage": "en" },
    "songs": [
      {
        "title": "…",
        "artist": "…",
        "album": "…",
        "year": 1998,
        "cover": "covers/la-tarde.jpg",
        "links": { "spotify": "…", "youtube": "…" },
        "lyrics": [{ "text": "…", "lang": "es", "translation": "…" }]
      }
    ],
    "stickers": [{ "src": "stickers/star.png", "alt": "…" }]
  }
  ```
  Required: song `title`, `artist`, at least one lyric with `text`. Everything else optional.
  Optional per-lyric overrides (`paper`, `font`, `ink`) and `tags` (unused in v1, kept for
  future filters).
- A JSON Schema for the file, referenced via `$schema` so editors (VS Code etc.) autocomplete
  and flag mistakes while typing.
- A loader that fetches, validates and converts the file into typed objects. Each lyric gets a
  stable ID derived from artist + title + text, so URLs survive reordering.
- Invalid content shows a readable error page (which song, which field, what's wrong) instead of
  a blank screen. Links are only accepted as `https:` URLs.
- Sample content with placeholder lyrics, for development and for forks to replace.

**Done when:** tests cover valid files, each kind of invalid file and the error messages; ID
generation is tested for stability.

## Step 3: The scrap

**Goal:** one lyric rendered as a convincing paper scrap, built from the prototype.

- Port the prototype's SVG filters into a single filter definitions module: torn, clean-cut and
  aged paper variants, ink wobble, grain, rough stain.
- Paper types: torn notebook page, aged paper, kraft tag, index card, sticky note, receipt.
- Ink and font pairings: ballpoint (blue), fountain pen (black), pencil, marker, typewriter,
  old print. Self-host the fonts (OFL-licensed woff2 files committed with their licences) so
  visitors never contact Google.
- **Seeded randomness:** each scrap's paper, font, ink, tilt, tape and size come from a PRNG
  seeded by the lyric ID. The wall looks hand-made but identical on every visit. Per-lyric
  overrides from the JSON win.
- Scrap size adapts to text length; long excerpts get larger or narrower paper rather than
  overflowing.
- Lyrics stay real, selectable text.

**Done when:** tests cover the seeded picker (same ID gives same style, overrides respected,
distribution covers all variants); a screenshot check shows every paper/font combination
renders without overflow.

## Step 4: The wall layout

**Goal:** scraps scattered across a scrolling desk, messy but readable.

- Placement algorithm: a jittered grid/column layout with random offsets and tilts, allowing
  small overlaps but never covering text. Seeded, so the arrangement is stable.
- Responsive: wide screens get the full scattered wall; narrow screens fall back to a loose
  single column that keeps the tilts and offsets.
- Relayout on resize without jumping scraps around unnecessarily.
- The desk background (wood grain + lamp glow) from the prototype.

**Done when:** tests check that no two scraps' text areas overlap at several viewport widths and
that layout is deterministic; screenshots at desktop, tablet and phone widths look right.

## Step 5: Interaction and accessibility

**Goal:** the core feature: finding out where a lyric is from.

- Hover (or focus) lifts the scrap and shows a small peek: song and artist, pencilled in the
  margin.
- Click, tap, Enter or Space flips the scrap. The back shows title, artist, album, year, the
  translation (if any) and Spotify / YouTube links.
- Only one scrap flipped at a time; Escape flips it back.
- Deep links: `#lyric-id` scrolls to and flips that scrap; flipping updates the URL so it can be
  shared.
- Accessibility: each scrap is a real button with a label; links on the back are reachable by
  keyboard only when flipped; visible focus styles; `lang` attributes on lyrics and translations;
  `prefers-reduced-motion` swaps the 3D flip for a fade.
- External links open in a new tab with `rel="noopener noreferrer"`.

**Done when:** tests cover flip state, deep-link parsing, Escape and keyboard behaviour; a
browser test flips a scrap by click and by keyboard and follows a deep link.

## Step 6: Decorations: covers, stickers, tape and stains

**Goal:** the scrapbook clutter that makes it feel alive.

- Album covers from `cover` render as small instant photos or magazine cut-outs near (or
  taped to) their song's scraps.
- Stickers from `stickers` scattered between scraps, with a die-cut white border and shadow
  generated by a filter.
- Tape strips, washi tape, paper clips and coffee rings placed by the seeded layout.
- All images served from the repo (`public/content/`), never hotlinked. Lazy-loaded, with
  `alt` text from the JSON.
- Decorations never cover lyric text and are skipped by screen readers when purely decorative.

**Done when:** tests cover decoration placement rules; screenshots show covers and stickers
placed without hiding text.

## Step 7: Performance pass

**Goal:** smooth on a mid-range phone with ~100 scraps.

- Measure first: Lighthouse and a scroll-performance trace with a large generated content file.
- Likely fixes, applied only if the measurements call for them: render each paper texture once
  and reuse it instead of filtering every scrap live; apply filters only to scraps near the
  viewport; `content-visibility` for offscreen scraps.
- Budgets: Lighthouse performance ≥ 90 on mobile, no long scroll jank.

**Done when:** before/after numbers are recorded in the PR and the budgets are met.

## Step 8: Page chrome

**Goal:** the bits around the wall.

- Site title written on masking tape at the top of the desk (from `site.title`).
- An "about" scrap: what the site is, plus a credit line that all lyrics belong to their artists.
- A footer with a "make your own" link to the repository.
- Favicon, page title, meta description and a social preview image.

**Done when:** a screenshot review passes and all links work.

## Step 9: Deploy to GitHub Pages

**Goal:** the site is live.

- GitHub Actions workflow that builds and deploys to Pages on pushes to `main`.
- Vite `base` path configured so the site works at `username.github.io/fixedfrequencies/` and
  on a custom domain.

**Done when:** the deployed site loads, flips scraps and follows deep links.

## Step 10: Fork guide

**Goal:** anyone can make their own copy.

- README section: fork, edit `content.json`, add covers and stickers, enable Pages.
- A content guide covering every field, the per-lyric overrides and common validation errors.
- Code licence chosen and added (see open questions).

**Done when:** following the guide on a fresh fork produces a working site.

## Open questions

1. **New dependencies (need your OK):** `vite`, `typescript`, `vitest`, `ajv` (validates the
   JSON against the schema so editors and the site share one definition), and
   `@playwright/test` for browser tests. Fonts are committed as files, not packages.
2. **CI changes (need your OK):** a test/build job in step 1 and a Pages deploy workflow in step 9.
3. **Licence:** the package is currently `UNLICENSED`. For a forkable site, MIT is the usual
   choice for the code. The content (your selection, covers) would stay separate.
4. **Translation language:** one translation per lyric into a single site-wide language
   (English by default, set in `site.translationLanguage`), or several languages per lyric?
   The plan assumes one.
5. **Initial content:** will you provide the first batch of real lyrics and covers, or should we
   develop with placeholders until step 8?
