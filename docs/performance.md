# Performance

Measurements from the performance pass (step 7 of `docs/plan.md`). The goal: smooth on a
mid-range phone with about 100 scraps, Lighthouse performance ≥ 90 on mobile, and no long
scroll jank.

## How it was measured

All runs used a production build (`npm run build` + `vite preview`) in headless Chromium.

- **Sample:** the shipped `public/content/content.json` (10 lyrics, 5 covers, 5 stickers).
- **Large:** a generated file with 100 lyrics across 50 songs, 40 covers and 10 stickers.
- **Lighthouse 12:** mobile preset (simulated slow 4G and a 4× slower CPU), performance only.
  Scores vary between runs, so each figure is the median of several runs.
- **Time to wall:** time until the scraps are shown, on throttled slow 4G (150 ms round trip,
  1.6 Mbps) with a 4× slower CPU, at 390 × 844 and 3× pixel density. Median of 5 page loads.
- **Scroll:** a fast flick down the whole large wall (120 px every 16 ms) at 390 × 844, 3×
  pixel density and a 4× slower CPU. Main-thread frame times come from `requestAnimationFrame`.
  Dropped frames and frames with missing (not yet drawn) content come from a Chrome trace.

## Results

| Metric                         | Before | After |
| ------------------------------ | ------ | ----- |
| Lighthouse, sample             | 84     | 90–91 |
| Lighthouse, large              | 88     | 88    |
| First contentful paint, sample | 3.3 s  | 1.4 s |
| Largest contentful paint       | 3.5 s  | 3.5 s |
| First paint (throttled), large | 1.4 s  | 0.4 s |
| Time to wall, sample           | 2.8 s  | 2.8 s |
| Time to wall, large            | 3.3 s  | 3.2 s |
| Layout passes while loading    | 3      | 2     |
| Scroll frames over 50 ms       | 0–1    | 0–1   |
| Scroll frames dropped, large   | 2–3%   | 2–3%  |

The first four rows are Lighthouse's simulated numbers; the rest are measured. Two of the
eight runs on the sample still scored 84: on a local server every file arrives at once, so
Chromium sometimes runs the scripts before its first paint, and Lighthouse then counts the
title as waiting for everything.

## What changed

- **The title shows straight away.** The build writes the site title from `content.json` into
  `index.html` (`build/prerender-shell.ts`), so the page has something to show before any
  script runs.
- **`content.json` downloads alongside the scripts.** A `<link rel="preload">` starts it
  straight away, instead of after the scripts have run.
- **One less layout pass.** The wall no longer re-arranges itself each time a font finishes
  loading while it's still hidden (`src/theme/marginalia/wall-layout.ts`). The pass when it's
  shown covers those fonts anyway.

## What was tried and not kept

- **Preloading the fonts:** the wall appeared later (3.2 s instead of 2.8 s), because the
  fonts competed with the scripts for bandwidth.
- **One shared paper texture instead of a filter per scrap:** drawing a crumple tile once and
  reusing it cut drawing time while scrolling by only about 17%, and the paper visibly lost
  its soft crumples.
- **`content-visibility` on scraps:** it would clip the tape, torn edges and shadows that
  overhang each scrap.

## Where the remaining time goes

- **Largest paint (3.5 s):** the wall waits for its fonts (about 300 KB, all six files used),
  so no layout shift happens when they arrive. On simulated slow 4G, those bytes alone take
  about 1.5 s.
- **Blocking time on the large wall (about 280 ms):** laying out and painting 100 scraps on
  a 4× slower CPU. This keeps the large wall at 88; the shipped sample is above 90.
- **Scrolling:** smooth on the main thread (median frame 16.7 ms). Almost all drawing time
  comes from the SVG paper and ink filters: about 60% paper, about 30% ink. A fast flick
  drops about 2–3% of frames in software rendering; phones draw these filters on the GPU.
