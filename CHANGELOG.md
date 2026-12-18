# Changelog

All notable changes to this project are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added

- Vite + TypeScript site scaffold (`index.html`, `src/`) with `dev`, `build`, `preview`, `typecheck` and `test` scripts.
- Vitest test setup with a DOM environment (`vite.config.ts`).
- `CI` GitHub Actions workflow that typechecks, tests and builds on pull requests and pushes to `main`.
- Project README describing the site and how to run it.
- `LICENSE`: the project is released into the public domain under The Unlicense.
- Placeholder content in `public/content/content.json`: 10 original excerpts across 8 fictional songs, in English, Spanish, Portuguese, French and Japanese, plus 5 original album covers (`public/content/covers/`) and 5 stickers (`public/content/stickers/`). A test keeps the shipped file valid and checks that every image it names exists.
- The page now loads `content/content.json` and shows its lyrics, or shows a readable error page listing what to fix (`src/error-view.ts`).
- Content schema (`src/data/content.schema.json`) for `content.json`: songs with their lyric excerpts, optional album, year, cover, Spotify/YouTube links, translations and tags, plus stickers. Editors that support JSON Schema autocomplete and check the file while you type.
- Content loader and validator (`src/data/`): every problem in `content.json` is reported in plain language, naming the song, lyric and field affected. Listening links must use `https://`.
- Stable, URL-safe IDs for every lyric (e.g. `kitchen-static-0kshc64`), unaffected by reordering the file.
- Commit, PR-title and changelog enforcement (commitlint, Husky, GitHub Actions).
- PR template organized by Keep a Changelog categories.
- Code quality, comment, testing and security rules for Claude in `.claude/rules/`.
- Working-style rules in `CLAUDE.md` (read before editing, smallest change, verify before claiming done).
- `/changelog` and `/pr` slash commands in `.claude/commands/`.
- Prettier formatting, `.editorconfig`, a pre-commit hook (lint-staged) and a `Format` CI check.
- Optional `paper` and `ink` fields on each lyric in `content.json` to choose how it looks (e.g. `"paper": "sticky-note", "ink": "typewriter"`) instead of leaving it to chance.
- Marginalia theme (`src/theme/marginalia/`): every lyric is drawn as a textured paper scrap (torn notebook page, aged paper, kraft, index card, sticky note or receipt) written in ballpoint, fountain pen, pencil, marker, typewriter or old print, with tape. Paper, ink, tilt and tape are picked at random per lyric but stay the same on every visit.
- Self-hosted handwriting and typewriter fonts (Caveat, Homemade Apple, IM Fell English, Reenie Beanie, Special Elite) with their licences, so the site makes no requests to Google.
- Scattered desk layout (`src/theme/marginalia/layout.ts`): scraps are strewn across a wood-grain desk in loose, tilted columns, with paper edges and tape overlapping but never covering another lyric's text. Phones get a loose single column. The arrangement is the same on every visit and rearranges when the window width changes.
- Click a scrap, or tab to it and press Enter or Space, to flip it over and read the song, artist, album, year, English translation and Spotify/YouTube links on the back (`src/theme/marginalia/scrap.ts`, `interactions.ts`). One scrap is flipped at a time; clicking the desk or pressing Escape turns it back. Hovering a scrap pencils the song's name in its margin.
- Shareable links to a lyric: the address follows the flipped scrap (e.g. `/#la-tarde-1kdhylm`), and opening such a link scrolls to that scrap and flips it.
- Accessibility for the scraps: each has a real button with its song named for screen readers, back-side links can't be reached until the scrap is flipped, links say they open in a new tab, and flipping cross-fades instead of spinning when reduced motion is requested.
- Album covers on the wall (`src/theme/marginalia/decorations.ts`): a song's `cover` from `content.json` appears as an instant photo with its album name, or a magazine cut-out, on the edge of the song's first scrap.
- Stickers from `content.json`'s `stickers` list, spread along the wall with a die-cut white border and shadow. A sticker's `alt` text is read to screen readers; leave it empty for purely decorative ones.
- Your own photos on the wall: a `photos` list in `content.json` shows each picture as an instant photo with an optional handwritten `caption`, as a square, portrait or landscape print (`shape`), spread along the wall and never covering lyric text (`src/theme/marginalia/decorations.ts`). The sample content has two placeholder photos (`public/content/photos/`).
- Paper clips holding some scraps instead of tape, and coffee rings on the desk beside others.
- Covers and stickers never cover lyric text, load lazily, and let clicks through to the scrap underneath. If an image is missing, the console names the file to fix.
- Optional `description`, `repository` and `url` fields in `content.json`'s `site`: what the site is, where to copy it from, and where it's published. `repository` and `url` must use `https://`.
- An "About this wall" index card at the start of the wall (`src/theme/marginalia/about.ts`) with the site's description, how to flip a scrap, and a credit that all lyrics belong to their artists and songwriters.
- A footer with a "Make your own" link to the site's repository (`site.repository`, this project's by default).
- Favicon and home-screen icon (`public/favicon.svg`, `public/apple-touch-icon.png`), and a desk-brown browser colour.
- The site is published to GitHub Pages at <https://vb6enjoyer.github.io/fixedfrequencies/> on every push to `main` (`.github/workflows/deploy.yml`). The README explains the one-time Pages setting for a fork.
- A "Make your own" guide in the README: fork the site, turn on Actions and Pages, edit `content.json`, add covers and stickers and replace the preview picture, all from GitHub's website.
- A content guide (`docs/content-guide.md`) covering every `content.json` field, choosing a lyric's paper and ink, images, shared links, and what each common error message means.
- Description and link-preview tags written into `index.html` at build time from `site.description` (`build/prerender-shell.ts`). When `site.url` is set, shared links also show a picture of the wall (`public/social-preview.jpg`).
- An optional drop-in, turned on with `"dropIn": true` in `site` or the editor's "Drop notes onto the wall while scrolling" checkbox: scraps, covers, photos and stickers are put up as they scroll into view. Each one zooms down onto the wall, and its tape or paper clip goes on last. Things that come into view together land one after another. It's off by default, since it makes scrolling less smooth on slower computers. Not with reduced motion, and a printed page shows everything (`src/theme/marginalia/placement.ts`, `wall.ts`, `marginalia.css`, `src/data/content.schema.json`, `src/editor/form.ts`, `docs/content-guide.md`).
- A content editor at `editor/` on every copy of the site (`editor/index.html`, `src/editor/`): open the site's `content.json`, a file from your computer or a new one, edit the site settings, songs, lyrics, stickers and photos in a form, pick pictures from your computer, and watch the real wall update in a preview beside it. Problems are listed in the wall's own words. **Download** gives `content.json`, or `content.zip` with any new pictures, ready to upload to `public/content/`. Changes are kept in the browser as you make them, pictures included, and offered back when you return until you download or discard them (`src/editor/draft-store.ts`). The README explains how.
- Optional `coverStyle` field on each song in `content.json` to choose how its album cover is shown: `"instant-photo"`, with the album name written under it, or `"magazine-cutout"` (`src/data/content.schema.json`). The content editor has a "Cover style" menu for it.
- Optional `hidden` field on each lyric in `content.json`: `true` keeps the lyric in the file but leaves it off the site (`src/data/normalize.ts`). The content editor has a "Hide on the site" box for it.
- Optional `shuffle` setting in `content.json`'s `site`: `true` puts the songs, stickers and photos in a new order on every visit, keeping each song's lyrics together (`src/data/shuffle.ts`). The content editor has a "Shuffle on every visit" box for it.
- Optional `tagFilter` setting in `content.json`'s `site`: `true` adds a "Filter by tag" card under the title, listing every tag with its number of lyrics, so visitors can untick tags to hide their lyrics (`src/theme/marginalia/tag-filter.ts`). The content editor has a "Let visitors filter by tag" box for it.
- In the content editor, songs, lyrics, stickers and photos are reordered by dragging their ⠿ handle (or with the arrow keys on it), or by typing a new position; songs are numbered even when folded. Songs, stickers and photos have a **Duplicate** button that adds a copy after them (`src/editor/reorder.ts`, `src/editor/form.ts`). These replace the Up and Down buttons.
- Covers, photos and stickers can be picked up for a closer look: clicking one (or pressing Enter on it) lifts it off the wall and holds it up in the middle of the window, as large as fits but no larger than its picture. Clicking anywhere or Escape puts it back (`src/theme/marginalia/closeup.ts`).

### Changed

- Covers, stickers and photos can now be linked from another site with a full `https://` address, such as an album cover from the Cover Art Archive, as well as stored in `public/content/` (`src/data/content.schema.json`, `docs/content-guide.md`). Linked images load without telling that site which page shows them. The content guide explains the trade-offs.
- The project now requires Node.js 22.12 or newer (`package.json` `engines`).
- The package is now an ES module (`"type": "module"`); the commitlint config moved to `commitlint.config.cjs`.
- The site title now appears as soon as the page opens, before any script runs: the build writes it into `index.html` from `content.json` (`build/prerender-shell.ts`). `content.json` also starts downloading right away instead of after the scripts.
- The wall is laid out one time fewer while the page loads (`src/theme/marginalia/wall-layout.ts`).
- The built site uses relative paths (`vite.config.ts`), so the same build works in a GitHub Pages project folder, under any fork's repository name, and on a custom domain.
- `content.json` now sets `site.url`, so shared links show a picture of the wall.
- The wall now spans wide screens, up to 2400px, with a slimmer margin (48px instead of about 190px on a 1920px screen), so scraps get wider columns and overlap less (`src/theme/marginalia/layout.ts`, `marginalia.css`).
- Turning a scrap over now lifts its tape or paper clip off and sticks it back on once the scrap lands, instead of leaving it floating in place. Not with reduced motion (`src/theme/marginalia/marginalia.css`, `interactions.ts`).
- The site title is now written in marker on a strip of masking tape across the top of the desk.
- Scrolling a wall with many lyrics stutters less: each paper's crumples and fibres are drawn once per page as a small image and reused by every scrap, instead of being worked out again for each scrap as it scrolls into view. Only the torn or cut outline is still drawn per scrap (`src/theme/marginalia/paper-texture.ts`, `filters.ts`, `marginalia.css`).
- Full-size covers linked from the Cover Art Archive (`…/front`) or Qobuz (`…_org.jpg`, `…_max.jpg`) now load as their 500 or 600-pixel versions on the wall, so the page downloads and draws far less; the larger file is fetched only for a closer look. If a smaller version is missing, the link as written is used (`src/lib/image-sizes.ts`, `src/theme/marginalia/decorations.ts`, `closeup.ts`, `docs/content-guide.md`).

### Fixed

- In Firefox, a turned-over scrap showed its front or its details mirrored instead of the song details. The ink is no longer blended into the paper, which Firefox can't combine with turning a scrap over in 3D (`marginalia.css`).
- A copy of the site with no covers or stickers, or without a `stickers` list, no longer fails to deploy (`src/data/sample-content.test.ts`). The deploy log now names images that `content.json` mentions but that aren't in `public/content/`.
- The CI workflow now passes in a copy of the site with its own content: the browser tests use a fixed test copy of the sample content (`e2e/fixtures/content/`) instead of `public/content/`. The README no longer says to turn CI off in a fork.
- Coffee rings no longer slide over the wood when you scroll: the desk now scrolls with the page instead of staying fixed behind it (`src/theme/marginalia/marginalia.css`).

[Unreleased]: https://github.com/VB6Enjoyer/fixedfrequencies/commits/main
